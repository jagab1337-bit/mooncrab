import { createHash } from 'node:crypto';
import {
  configured, createRedisCommand, setHeaders,
  type ApiRequest, type ApiResponse, type Environment, type HandlerOptions, type RedisCommand,
} from './availability.ts';
import { isLocale } from '../shared/locale-data.ts';

const CACHE_PREFIX = 'mooncrab:i18n:v1:';
const CACHE_TTL_SECONDS = 30 * 24 * 3600;
const MAX_ITEMS = 60;
const MAX_ITEM_CHARS = 4000;
const MAX_TOTAL_CHARS = 24000;

export interface TranslateOptions extends HandlerOptions {
  fetcher?: typeof fetch;
}

const GOOGLE_CODE: Record<string, string> = {
  fil: 'tl',
  ceb: 'ceb',
  'zh-Hans': 'zh-CN',
  'zh-Hant': 'zh-TW',
};

const DEEPL_CODE: Record<string, string> = {
  es: 'ES', fr: 'FR', de: 'DE', it: 'IT', pt: 'PT-PT', nl: 'NL',
  ja: 'JA', ko: 'KO', 'zh-Hans': 'ZH-HANS', 'zh-Hant': 'ZH-HANT',
  id: 'ID', ru: 'RU', ar: 'AR',
};

function cacheKey(target: string, text: string): string {
  const digest = createHash('sha256').update(text).digest('base64url').slice(0, 22);
  return `${CACHE_PREFIX}${target}:${digest}`;
}

async function translateWithDeepL(texts: string[], target: string, apiKey: string, fetcher: typeof fetch): Promise<string[] | null> {
  const code = DEEPL_CODE[target];
  if (!code) return null;
  const host = apiKey.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
  const response = await fetcher(`${host}/v2/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `DeepL-Auth-Key ${apiKey}` },
    body: JSON.stringify({ text: texts, target_lang: code }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) return null;
  const data = await response.json() as { translations?: Array<{ text?: string }> };
  if (!Array.isArray(data.translations) || data.translations.length !== texts.length) return null;
  return data.translations.map((item, i) => typeof item.text === 'string' && item.text.trim() ? item.text : texts[i]);
}

async function translateWithGoogleCloud(texts: string[], target: string, apiKey: string, fetcher: typeof fetch): Promise<string[] | null> {
  const tl = GOOGLE_CODE[target] ?? target;
  const url = `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`;
  const response = await fetcher(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: texts, target: tl, format: 'text' }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) return null;
  const data = await response.json() as { data?: { translations?: Array<{ translatedText?: string }> } };
  const rows = data.data?.translations;
  if (!Array.isArray(rows) || rows.length !== texts.length) return null;
  return rows.map((row, i) => typeof row.translatedText === 'string' && row.translatedText.trim() ? row.translatedText : texts[i]);
}

async function translateSingleGooglePublic(text: string, tl: string, fetcher: typeof fetch): Promise<string> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
  const response = await fetcher(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`google_public_${response.status}`);
  const data = await response.json() as unknown;
  if (!Array.isArray(data) || !Array.isArray(data[0])) throw new Error('google_public_parse');
  const translated = (data[0] as unknown[])
    .map(part => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
    .join('');
  return translated.trim() || text;
}

async function translateBatchGooglePublic(texts: string[], target: string, fetcher: typeof fetch): Promise<string[]> {
  const tl = GOOGLE_CODE[target] ?? target;
  const results = new Array<string>(texts.length);
  // Group short strings into batches using a numeric marker line so 30+ UI labels translate in 1–2 requests.
  const sep = '\n[[[90714]]]\n';
  const groups: Array<{ indices: number[]; joined: string }> = [];
  let currentIndices: number[] = [];
  let currentJoined = '';

  const flush = () => {
    if (currentIndices.length) {
      groups.push({ indices: currentIndices, joined: currentJoined });
      currentIndices = [];
      currentJoined = '';
    }
  };

  for (let i = 0; i < texts.length; i++) {
    const candidate = texts[i];
    if (candidate.includes('[[[90714]]]') || candidate.length > 1400) {
      flush();
      groups.push({ indices: [i], joined: candidate });
      continue;
    }
    const next = currentJoined ? `${currentJoined}${sep}${candidate}` : candidate;
    if (next.length > 2600 || currentIndices.length >= 16) {
      flush();
      currentIndices = [i];
      currentJoined = candidate;
    } else {
      currentIndices.push(i);
      currentJoined = next;
    }
  }
  flush();

  await Promise.all(groups.map(async group => {
    if (group.indices.length === 1) {
      const idx = group.indices[0];
      try { results[idx] = await translateSingleGooglePublic(texts[idx], tl, fetcher); }
      catch { results[idx] = texts[idx]; }
      return;
    }
    try {
      const joinedOut = await translateSingleGooglePublic(group.joined, tl, fetcher);
      const parts = joinedOut.split(/\s*\[\[\[\s*90714\s*\]\]\]\s*/);
      if (parts.length === group.indices.length) {
        group.indices.forEach((idx, pos) => { results[idx] = parts[pos].trim() || texts[idx]; });
        return;
      }
    } catch { /* fall through to per-item translation */ }
    await Promise.all(group.indices.map(async idx => {
      try { results[idx] = await translateSingleGooglePublic(texts[idx], tl, fetcher); }
      catch { results[idx] = texts[idx]; }
    }));
  }));

  return results;
}

export async function translateTexts(
  texts: string[],
  target: string,
  options: { env: Environment; command?: RedisCommand; fetcher: typeof fetch },
): Promise<string[]> {
  if (!texts.length || target === 'en') return texts;
  const { env, command, fetcher } = options;
  const canCache = Boolean(command && configured(env));
  const output = new Array<string>(texts.length);
  const missingIndices: number[] = [];
  const missingTexts: string[] = [];

  if (canCache && command) {
    try {
      const keys = texts.map(t => cacheKey(target, t));
      const cached = await command(['MGET', ...keys]);
      if (Array.isArray(cached)) {
        for (let i = 0; i < texts.length; i++) {
          if (typeof cached[i] === 'string' && cached[i].trim()) {
            output[i] = cached[i];
          } else {
            missingIndices.push(i);
            missingTexts.push(texts[i]);
          }
        }
      } else {
        texts.forEach((t, i) => { missingIndices.push(i); missingTexts.push(t); });
      }
    } catch {
      texts.forEach((t, i) => { missingIndices.push(i); missingTexts.push(t); });
    }
  } else {
    texts.forEach((t, i) => { missingIndices.push(i); missingTexts.push(t); });
  }

  if (missingTexts.length) {
    let translated: string[] | null = null;
    if (env.DEEPL_API_KEY?.trim()) {
      try { translated = await translateWithDeepL(missingTexts, target, env.DEEPL_API_KEY.trim(), fetcher); }
      catch { translated = null; }
    }
    if (!translated && env.GOOGLE_TRANSLATE_API_KEY?.trim()) {
      try { translated = await translateWithGoogleCloud(missingTexts, target, env.GOOGLE_TRANSLATE_API_KEY.trim(), fetcher); }
      catch { translated = null; }
    }
    if (!translated) {
      translated = await translateBatchGooglePublic(missingTexts, target, fetcher);
    }
    for (let i = 0; i < missingIndices.length; i++) {
      const idx = missingIndices[i];
      const value = translated[i] || missingTexts[i];
      output[idx] = value;
      if (canCache && command && value && value !== missingTexts[i]) {
        void command(['SET', cacheKey(target, missingTexts[i]), value, 'EX', CACHE_TTL_SECONDS]).catch(() => {});
      }
    }
  }

  return output;
}

export function createTranslateHandler(options: TranslateOptions = {}) {
  const env = options.env ?? process.env;
  const command = options.command ?? (configured(env) ? createRedisCommand(env) : undefined);
  const fetcher = options.fetcher ?? fetch;
  return async (req: ApiRequest, res: ApiResponse): Promise<void> => {
    setHeaders(res);
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      res.status(405).json({ error: 'Method not allowed.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const target = body.target;
    const rawTexts = body.texts;
    if (!isLocale(target) || !Array.isArray(rawTexts) || rawTexts.length === 0 || rawTexts.length > MAX_ITEMS) {
      res.status(400).json({ error: 'Provide a supported target language and 1–60 text strings.' });
      return;
    }
    let totalChars = 0;
    const texts: string[] = [];
    for (const item of rawTexts) {
      if (typeof item !== 'string' || item.length > MAX_ITEM_CHARS) {
        res.status(400).json({ error: 'Invalid text payload.' });
        return;
      }
      totalChars += item.length;
      if (totalChars > MAX_TOTAL_CHARS) {
        res.status(400).json({ error: 'Translation batch too large.' });
        return;
      }
      texts.push(item);
    }

    try {
      const translations = await translateTexts(texts, target, { env, command, fetcher });
      res.status(200).json({ target, translations });
    } catch {
      res.status(503).json({ error: 'Translation service is temporarily unavailable.' });
    }
  };
}
