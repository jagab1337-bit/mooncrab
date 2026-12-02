const CACHE_PREFIX = 'mooncrab-i18n-v1:';
const MAX_CACHE_ENTRIES = 450;
const BATCH_MAX_ITEMS = 45;
const BATCH_MAX_CHARS = 12000;

const originalText = new WeakMap<Text, string>();
const lastAppliedText = new WeakMap<Text, string>();
const originalPlaceholder = new WeakMap<Element, string>();
const lastAppliedPlaceholder = new WeakMap<Element, string>();

const memoryCache = new Map<string, Map<string, string>>();
let activeLang = 'en';
let generation = 0;
let observer: MutationObserver | undefined;
let scheduleTimer: ReturnType<typeof setTimeout> | undefined;
let applyingDom = false;

const SKIP_SELECTOR = [
  'script', 'style', 'noscript', 'svg', 'code', 'pre', 'textarea',
  '#phone-country',
  '.manage-root',
  '[data-no-translate]',
  '[data-i18n]',
  '[data-review-label]',
  '[data-policy-copy]',
  '[data-policy-agreement-copy]',
  '[data-language-trigger-label]',
  '[data-language-trigger-code]',
  '[data-language-caption]',
  '[data-language-select]',
  '[data-rate]',
  '.review-stars',
  '.review-author-name',
  'time',
].join(',');

const PRESERVED_EXACT = new Set([
  'KASAG', 'Mooncrab', 'Moon Crab', 'Mooncrab Siargao', 'Moon Crab Siargao',
  'Moon Crab Hostel · Siargao', 'Moon Crab Hostel • Siargao', 'MoonCrab Siargao',
  '2023 Mitsubishi Strada GLS', 'Mitsubishi Strada GLS', 'Strada Pickup',
  'Airbnb', 'Booking.com', 'Agoda', 'Facebook', 'Instagram', 'WhatsApp', 'Google',
  'mooncrabsiargao.com', 'General Luna', 'Siargao', 'Siargao Island',
  'Sayak Airport (IAO)', 'Surigao del Norte', 'Cloud 9',
]);

function shouldTranslateText(trimmed: string): boolean {
  if (!trimmed || trimmed.length < 2) return false;
  if (PRESERVED_EXACT.has(trimmed)) return false;
  // Skip pure punctuation, numbers, currency, times, coordinates, counters, emails, phones, URLs.
  if (!/\p{L}/u.test(trimmed)) return false;
  if (/^[\w.%+-]+@[\w.-]+\.[a-z]{2,}$/i.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return false;
  if (/^[A-Z0-9]{4}\+[A-Z0-9]{2,4}\b/.test(trimmed)) return false;
  if (/^(?:₱|\$|€|£)?[\d,.\s/–—:-]+(?:AM|PM)?$/i.test(trimmed)) return false;
  return true;
}

function getLangCache(lang: string): Map<string, string> {
  let cache = memoryCache.get(lang);
  if (cache) return cache;
  cache = new Map<string, string>();
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + lang);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string') cache.set(k, v);
      }
    }
  } catch { /* ignore storage restrictions */ }
  memoryCache.set(lang, cache);
  return cache;
}

function persistLangCache(lang: string, cache: Map<string, string>): void {
  try {
    while (cache.size > MAX_CACHE_ENTRIES) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) break;
      cache.delete(oldest);
    }
    const obj: Record<string, string> = {};
    for (const [k, v] of cache.entries()) obj[k] = v;
    localStorage.setItem(CACHE_PREFIX + lang, JSON.stringify(obj));
  } catch { /* ignore quota errors */ }
}

function splitWhitespace(value: string): { leading: string; core: string; trailing: string } {
  const match = value.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return { leading: match?.[1] ?? '', core: match?.[2] ?? '', trailing: match?.[3] ?? '' };
}

function isSkippedElement(el: Element | null): boolean {
  if (!el) return true;
  if (el.closest(SKIP_SELECTOR)) return true;
  return false;
}

function collectRoots(): Element[] {
  const roots: Element[] = [];
  const app = document.getElementById('app');
  if (app && !app.querySelector('.manage-root')) roots.push(app);
  document.querySelectorAll('body > dialog[open], body > .photo-viewer[open]').forEach(dialog => roots.push(dialog));
  return roots;
}

function collectNodes(roots: Element[]): { textNodes: Text[]; placeholderEls: HTMLElement[] } {
  const textNodes: Text[] = [];
  const placeholderEls: HTMLElement[] = [];

  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const textNode = node as Text;
      const parent = textNode.parentElement;
      if (isSkippedElement(parent)) continue;
      const current = textNode.nodeValue ?? '';
      // If JS updated this text node since our last apply, refresh its stored source text.
      if (!originalText.has(textNode) || (lastAppliedText.has(textNode) && current !== lastAppliedText.get(textNode))) {
        originalText.set(textNode, current);
      }
      const source = originalText.get(textNode) ?? current;
      const { core } = splitWhitespace(source);
      if (shouldTranslateText(core)) textNodes.push(textNode);
    }

    root.querySelectorAll<HTMLElement>('input[placeholder], textarea[placeholder]').forEach(el => {
      if (isSkippedElement(el) || el.matches('[data-language-search]')) return;
      const current = el.getAttribute('placeholder') ?? '';
      if (!originalPlaceholder.has(el) || (lastAppliedPlaceholder.has(el) && current !== lastAppliedPlaceholder.get(el))) {
        originalPlaceholder.set(el, current);
      }
      const source = originalPlaceholder.get(el) ?? current;
      if (shouldTranslateText(source.trim())) placeholderEls.push(el);
    });
  }

  return { textNodes, placeholderEls };
}

function setTranslatingIndicator(active: boolean): void {
  document.querySelectorAll<HTMLElement>('.language-trigger').forEach(el => {
    if (active) el.dataset.translating = 'true';
    else delete el.dataset.translating;
  });
}

function restoreEnglish(roots: Element[]): void {
  applyingDom = true;
  try {
    for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const textNode = node as Text;
        const orig = originalText.get(textNode);
        if (orig !== undefined && textNode.nodeValue === lastAppliedText.get(textNode)) {
          textNode.nodeValue = orig;
        }
        lastAppliedText.delete(textNode);
      }
      root.querySelectorAll<HTMLElement>('input[placeholder], textarea[placeholder]').forEach(el => {
        const orig = originalPlaceholder.get(el);
        if (orig !== undefined && el.getAttribute('placeholder') === lastAppliedPlaceholder.get(el)) {
          el.setAttribute('placeholder', orig);
        }
        lastAppliedPlaceholder.delete(el);
      });
    }
  } finally {
    applyingDom = false;
  }
}

function applyCachedTranslations(
  textNodes: Text[],
  placeholderEls: HTMLElement[],
  cache: Map<string, string>,
): string[] {
  const missing = new Set<string>();
  applyingDom = true;
  try {
    for (const node of textNodes) {
      const source = originalText.get(node) ?? node.nodeValue ?? '';
      const { leading, core, trailing } = splitWhitespace(source);
      const translated = cache.get(core);
      if (translated !== undefined) {
        const nextValue = `${leading}${translated}${trailing}`;
        if (node.nodeValue !== nextValue) node.nodeValue = nextValue;
        lastAppliedText.set(node, nextValue);
      } else {
        missing.add(core);
      }
    }

    for (const el of placeholderEls) {
      const source = originalPlaceholder.get(el) ?? el.getAttribute('placeholder') ?? '';
      const core = source.trim();
      const translated = cache.get(core);
      if (translated !== undefined) {
        if (el.getAttribute('placeholder') !== translated) el.setAttribute('placeholder', translated);
        lastAppliedPlaceholder.set(el, translated);
      } else {
        missing.add(core);
      }
    }
  } finally {
    applyingDom = false;
  }
  return [...missing];
}

async function fetchMissingTranslations(lang: string, texts: string[]): Promise<Map<string, string>> {
  const batches: string[][] = [];
  let current: string[] = [];
  let chars = 0;

  for (const text of texts) {
    if (current.length >= BATCH_MAX_ITEMS || (current.length > 0 && chars + text.length > BATCH_MAX_CHARS)) {
      batches.push(current);
      current = [];
      chars = 0;
    }
    current.push(text);
    chars += text.length;
  }
  if (current.length) batches.push(current);

  const translatedMap = new Map<string, string>();
  await Promise.all(batches.map(async batch => {
    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: lang, texts: batch }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) return;
      const data = await response.json() as { translations?: unknown };
      const list = data.translations;
      if (!Array.isArray(list) || list.length !== batch.length) return;
      batch.forEach((source, index) => {
        const value = list[index];
        if (typeof value === 'string' && value.trim()) translatedMap.set(source, value);
      });
    } catch { /* Graceful fallback to original copy if offline */ }
  }));

  return translatedMap;
}

export async function translateFullDocument(lang: string): Promise<void> {
  activeLang = lang;
  const currentGen = ++generation;
  document.documentElement.lang = lang;
  const isAdmin = Boolean(document.querySelector('.manage-root'));
  document.documentElement.dir = !isAdmin && lang === 'ar' ? 'rtl' : 'ltr';

  const roots = collectRoots();
  if (!roots.length) return;

  if (lang === 'en') {
    setTranslatingIndicator(false);
    restoreEnglish(roots);
    document.dispatchEvent(new Event('mooncrab-translation-applied'));
    return;
  }

  const cache = getLangCache(lang);
  const { textNodes, placeholderEls } = collectNodes(roots);
  const missing = applyCachedTranslations(textNodes, placeholderEls, cache);
  document.dispatchEvent(new Event('mooncrab-translation-applied'));

  if (!missing.length) {
    setTranslatingIndicator(false);
    return;
  }

  setTranslatingIndicator(true);
  try {
    const fetched = await fetchMissingTranslations(lang, missing);
    if (currentGen !== generation || activeLang !== lang) return;
    if (fetched.size) {
      for (const [k, v] of fetched.entries()) cache.set(k, v);
      persistLangCache(lang, cache);
      const latest = collectNodes(collectRoots());
      applyCachedTranslations(latest.textNodes, latest.placeholderEls, cache);
      document.dispatchEvent(new Event('mooncrab-translation-applied'));
    }
  } finally {
    if (currentGen === generation) setTranslatingIndicator(false);
  }
}

export function startTranslationObserver(getLanguage: () => string): void {
  if (observer || typeof MutationObserver === 'undefined') return;
  observer = new MutationObserver(() => {
    if (applyingDom || getLanguage() === 'en') return;
    clearTimeout(scheduleTimer);
    scheduleTimer = setTimeout(() => {
      if (getLanguage() !== 'en') void translateFullDocument(getLanguage());
    }, 90);
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}
