import { reviewImageUrl, type PublicReview } from '../shared/reviews.ts';
import { CHANNELS, escapeHtml, externalArrow } from './business.ts';
import { reviewLabel, reviewLabelMarkup, translateReviewLabels } from './review-labels.ts';
import { currentLanguage } from './appearance.ts';
import './guest-reviews.css';

function formatPlatform(review: PublicReview): string {
  const raw = (review.sourceName ?? review.source ?? '').trim();
  if (!raw || raw === 'Direct') return reviewLabel('verifiedGuest');
  return raw;
}

function formatDate(date: string): string {
  if (!date) return '';
  return `<time datetime="${escapeHtml(date)}">${new Intl.DateTimeFormat(currentLanguage(), { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'))}</time>`;
}

function renderStars(review: PublicReview): string {
  if (review.rating === null) return '';
  const pct = review.scale === 5 ? Math.min(100, Math.max(0, review.rating * 20)) : Math.min(100, Math.max(0, review.rating * 10));
  const label = `${review.rating} out of ${review.scale}`;
  return `<span class="review-rating" aria-label="${escapeHtml(label)}"><span class="review-stars" aria-hidden="true" style="--review-rating:${pct}%">★★★★★</span>${review.scale === 10 ? `<span class="review-score">${review.rating}/${review.scale}</span>` : ''}</span>`;
}

export function reviewCard(review: PublicReview, images?: { thumb: string; full: string }): string {
  const full = images?.full ?? (review.photo ? reviewImageUrl(review, 'full') : '');
  const platform = formatPlatform(review);
  const dateMarkup = formatDate(review.date);
  const stars = renderStars(review);
  const featured = review.featured ? `<span class="review-featured-badge">${reviewLabelMarkup('featured')}</span>` : '';

  // Strictly uniform body: render review text (no duplicate embedded screenshot).
  // For screenshot-only entries without text, show a clean editorial caption so card anatomy stays identical.
  const trimmedText = review.text.trim();
  let bodyContent = '';
  if (trimmedText) {
    const paragraphs = trimmedText
      .split(/\n\s*\n/)
      .map(p => p.trim())
      .filter(Boolean);
    bodyContent = `<blockquote class="review-quote" dir="auto">${paragraphs
      .map((p, i, arr) => `<p>${i === 0 ? '“' : ''}${escapeHtml(p)}${i === arr.length - 1 ? '”' : ''}</p>`)
      .join('')}</blockquote>`;
  } else if (full) {
    const fallbackText = review.alt && review.alt.trim().length > 18
      ? review.alt.trim()
      : reviewLabel('screenshotNote');
    bodyContent = `<blockquote class="review-quote review-quote-note" dir="auto"><p>${escapeHtml(fallbackText)}</p></blockquote>`;
  }

  const authorName = review.name.trim() || reviewLabel('verifiedGuest');
  const metaParts = [platform];
  if (dateMarkup) metaParts.push(dateMarkup);
  else if (platform === reviewLabel('verifiedGuest')) metaParts[0] = reviewLabel('verifiedStay');

  const screenshotCaption = review.alt?.trim() || `${authorName} — ${platform} review`;
  const screenshotLink = full
    ? `<a class="review-action-link review-screenshot-link" href="${escapeHtml(full)}" data-photo-viewer data-caption="${escapeHtml(screenshotCaption)}" aria-haspopup="dialog" aria-label="${escapeHtml(reviewLabel('fullImage') + (review.alt ? ' · ' + review.alt : ''))}">${reviewLabelMarkup('fullImage')} <span class="review-link-arrow" aria-hidden="true">↗</span></a>`
    : '';
  const sourceLink = review.url
    ? `<a class="review-action-link review-source-link" href="${escapeHtml(review.url)}" target="_blank" rel="noopener noreferrer">${reviewLabelMarkup('readSource')} <span class="review-link-arrow" aria-hidden="true">↗</span></a>`
    : '';
  const actions = screenshotLink || sourceLink
    ? `<div class="review-footer-actions">${screenshotLink}${sourceLink}</div>`
    : '';

  return `<article class="review-card">
    <header class="review-header">
      <div class="review-header-meta">${stars}<span class="review-platform">${escapeHtml(platform)}</span></div>
      ${featured}
    </header>
    <div class="review-body">
      <div class="review-quote-clamp" data-review-clamp>${bodyContent}</div>
      <button type="button" class="review-read-more" data-review-expand aria-expanded="false" hidden>${reviewLabelMarkup('readMore')}</button>
    </div>
    <footer class="review-footer">
      <div class="review-author">
        <strong class="review-author-name" dir="auto">${escapeHtml(authorName)}</strong>
        <span class="review-author-meta">${metaParts.join(' · ')}</span>
      </div>
      ${actions}
    </footer>
  </article>`;
}

export function renderReviews(): string {
  return `<section class="section reviews-section" id="reviews" aria-labelledby="guest-reviews-title"><div class="wrap">
    <div class="section-top"><div><p class="eyebrow">A STAY, IN YOUR WORDS</p><h2 id="guest-reviews-title"><span data-review-label="heading">What our <em>guests say.</em></span></h2></div>
    <div class="review-navigation" hidden>
      <button type="button" data-review-step="-1" aria-label="${reviewLabel('previous')}">←</button>
      <button type="button" data-review-step="1" aria-label="${reviewLabel('next')}">→</button>
    </div></div>
    <div data-review-results><p role="status" class="review-status-msg">${reviewLabelMarkup('loading')}</p></div>
    <div class="review-dots" data-review-dots role="group" aria-label="Review carousel pagination" hidden></div>
  </div></section>`;
}

export function mountGuestReviews(): void {
  const section = document.getElementById('reviews');
  if (!section) return;
  const results = section.querySelector<HTMLElement>('[data-review-results]')!;
  const nav = section.querySelector<HTMLElement>('.review-navigation')!;
  const dots = section.querySelector<HTMLElement>('[data-review-dots]')!;
  const buttons = [...nav.querySelectorAll('button')];
  let version: string | undefined;
  let pending = false;
  let track: HTMLElement | undefined;
  let renderedStops = 0;

  const getTrackMetrics = () => {
    if (!track) return null;
    const firstCard = track.firstElementChild as HTMLElement | null;
    if (!firstCard) return null;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = firstCard.getBoundingClientRect().width + gap;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const totalCards = track.children.length;
    const stops = step > 0 && maxScroll > 2
      ? Math.min(totalCards, Math.max(2, Math.round(maxScroll / step) + 1))
      : 1;
    return { step, maxScroll, stops };
  };

  const syncClamps = () => {
    results.querySelectorAll<HTMLElement>('.review-body').forEach(body => {
      const clamp = body.querySelector<HTMLElement>('[data-review-clamp]');
      const trigger = body.querySelector<HTMLButtonElement>('[data-review-expand]');
      if (!clamp || !trigger) return;
      const expanded = body.classList.contains('is-expanded');
      if (expanded) {
        trigger.hidden = false;
        return;
      }
      // Measure overflow while clamped to 6 lines so only genuinely long reviews show "Read more".
      const overflows = clamp.scrollHeight > clamp.clientHeight + 2;
      trigger.hidden = !overflows;
    });
  };

  const syncDots = (metrics: ReturnType<typeof getTrackMetrics>) => {
    if (!track || !metrics || metrics.stops <= 1) {
      dots.hidden = true;
      if (renderedStops !== 0) {
        dots.replaceChildren();
        renderedStops = 0;
      }
      return;
    }
    const { step, maxScroll, stops } = metrics;
    if (renderedStops !== stops) {
      dots.innerHTML = Array.from({ length: stops }, (_, i) =>
        `<button type="button" class="review-dot" data-review-dot="${i}" aria-label="View review position ${i + 1} of ${stops}"></button>`
      ).join('');
      renderedStops = stops;
    }
    const active = track.scrollLeft >= maxScroll - 2
      ? stops - 1
      : Math.min(stops - 1, Math.max(0, Math.round(track.scrollLeft / step)));
    dots.querySelectorAll<HTMLButtonElement>('.review-dot').forEach((dot, i) => {
      const isCurrent = i === active;
      dot.classList.toggle('is-active', isCurrent);
      if (isCurrent) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    dots.hidden = false;
  };

  const syncControls = () => {
    const metrics = getTrackMetrics();
    const scrollable = Boolean(track && metrics && metrics.maxScroll > 2);
    nav.hidden = !scrollable;
    syncClamps();
    syncDots(metrics);
    if (!track) return;
    buttons[0].disabled = track.scrollLeft <= 2;
    buttons[1].disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  };

  const observer = new ResizeObserver(syncControls);
  observer.observe(results);

  const updateLabels = () => {
    translateReviewLabels(section);
    // Keep the existing English typographic accent.
    if (currentLanguage() === 'en') section.querySelector('[data-review-label="heading"]')!.innerHTML = 'What our <em>guests say.</em>';
    buttons.forEach((button, index) => button.setAttribute('aria-label', reviewLabel(index ? 'next' : 'previous')));
    results.querySelectorAll<HTMLAnchorElement>('.review-screenshot-link').forEach(link => {
      const caption = link.dataset.caption ?? '';
      link.setAttribute('aria-label', reviewLabel('fullImage') + (caption ? ' · ' + caption : ''));
    });
    results.querySelectorAll<HTMLButtonElement>('[data-review-expand]').forEach(button => {
      const expanded = button.getAttribute('aria-expanded') === 'true';
      button.innerHTML = reviewLabelMarkup(expanded ? 'showLess' : 'readMore');
    });
  };

  results.addEventListener('click', event => {
    const trigger = (event.target as Element).closest<HTMLButtonElement>('[data-review-expand]');
    if (!trigger) return;
    const body = trigger.closest<HTMLElement>('.review-body');
    if (!body) return;
    const expanded = body.classList.toggle('is-expanded');
    trigger.setAttribute('aria-expanded', String(expanded));
    trigger.innerHTML = reviewLabelMarkup(expanded ? 'showLess' : 'readMore');
  });

  async function refresh() {
    if (pending || document.hidden) return;
    pending = true;
    try {
      const response = await fetch('/api/config?reviews=1', { cache: 'no-store', signal: AbortSignal.timeout(7000) });
      if (!response.ok) throw new Error('Reviews unavailable');
      const { reviews } = await response.json() as { reviews: PublicReview[] };
      const updated = JSON.stringify(reviews);
      if (version === updated) return;
      const scrollLeft = track?.scrollLeft ?? 0;
      const trackVariant = reviews.length === 1
        ? ' review-track-single'
        : reviews.length === 2
          ? ' review-track-pair'
          : reviews.length >= 4
            ? ' review-track-carousel'
            : '';
      results.innerHTML = reviews.length
        ? `<div class="review-track${trackVariant}" data-review-count="${reviews.length}" dir="ltr">${reviews.map(review => reviewCard(review)).join('')}</div>`
        : `<div class="review-invitation"><p>${reviewLabelMarkup('empty')}</p><a class="text-link" href="${CHANNELS.maps}" target="_blank" rel="noopener noreferrer">${reviewLabelMarkup('google')} ${externalArrow}</a></div>`;
      track = results.querySelector<HTMLElement>('.review-track') ?? undefined;
      renderedStops = 0;
      if (track) {
        track.scrollLeft = scrollLeft;
        track.addEventListener('scroll', syncControls, { passive: true });
      }
      requestAnimationFrame(syncControls);
      version = updated;
    } catch {
      results.innerHTML = `<p role="status" class="review-status-msg">${reviewLabelMarkup('unavailable')}</p>`;
      version = undefined;
      track = undefined;
      renderedStops = 0;
      syncControls();
    } finally { pending = false; }
  }

  nav.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-review-step]');
    const metrics = getTrackMetrics();
    if (!track || !metrics || !button) return;
    track.scrollBy({
      left: Number(button.dataset.reviewStep) * metrics.step,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  });

  dots.addEventListener('click', event => {
    const dot = (event.target as Element).closest<HTMLButtonElement>('button[data-review-dot]');
    const metrics = getTrackMetrics();
    if (!track || !metrics || !dot) return;
    const index = Number(dot.dataset.reviewDot);
    if (!Number.isFinite(index)) return;
    const targetLeft = index === metrics.stops - 1 ? metrics.maxScroll : Math.min(metrics.maxScroll, index * metrics.step);
    track.scrollTo({
      left: targetLeft,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  });

  const refreshDates = () => {
    results.querySelectorAll<HTMLTimeElement>('time[datetime]').forEach(el => {
      const iso = el.getAttribute('datetime');
      if (!iso) return;
      try {
        el.textContent = new Intl.DateTimeFormat(currentLanguage(), { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'));
      } catch { /* keep existing */ }
    });
  };

  document.addEventListener('mooncrab-language-change', () => { updateLabels(); refreshDates(); requestAnimationFrame(syncControls); });
  document.addEventListener('mooncrab-translation-applied', () => { requestAnimationFrame(syncControls); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
  window.addEventListener('focus', () => void refresh());
  window.setInterval(() => void refresh(), 60_000);
  updateLabels();
  void refresh();
}
