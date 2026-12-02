import './explore-carousel.css';

/** Native scrolling keeps swipes, trackpads and the no-script fallback usable. */
export function startExploreCarousel(): void {
  const carousel = document.querySelector<HTMLElement>('[data-explore-carousel]');
  if (!carousel || carousel.dataset.ready) return;
  carousel.dataset.ready = 'true';
  const track = carousel.querySelector<HTMLElement>('.island-carousel-track')!;
  const slides = [...track.querySelectorAll<HTMLElement>('.island-carousel-slide')];
  const thumbnails = [...carousel.querySelectorAll<HTMLButtonElement>('.island-carousel-thumbnail')];
  const rail = carousel.querySelector<HTMLElement>('.island-carousel-thumbnails')!;
  const previous = carousel.querySelector<HTMLButtonElement>('[data-carousel-previous]')!;
  const next = carousel.querySelector<HTMLButtonElement>('[data-carousel-next]')!;
  const count = carousel.querySelector<HTMLElement>('[data-carousel-count]')!;
  const title = carousel.querySelector<HTMLElement>('[data-carousel-title]')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const AUTOPLAY_INTERVAL_MS = 5000;
  const MANUAL_RESUME_DELAY_MS = 8000;
  let current = -1;
  let settleTimer: ReturnType<typeof setTimeout>;
  let autoPlayTimer: number | undefined;
  let hovered = false;
  let focused = false;
  let dragging = false;
  let inView = !('IntersectionObserver' in window);
  let manualPauseUntil = 0;

  const offset = (index: number) => slides[index].offsetLeft - slides[0].offsetLeft;
  const wrap = (index: number) => ((index % slides.length) + slides.length) % slides.length;
  const canAutoPlay = () => slides.length > 1 && inView && !motion.matches && !document.hidden && !hovered && !focused && !dragging;

  const stopAutoPlay = () => {
    if (autoPlayTimer !== undefined) {
      window.clearTimeout(autoPlayTimer);
      autoPlayTimer = undefined;
    }
  };

  const scheduleAutoPlay = (delay = AUTOPLAY_INTERVAL_MS) => {
    stopAutoPlay();
    if (!canAutoPlay()) return;
    const waitMs = Math.max(delay, manualPauseUntil - Date.now());
    autoPlayTimer = window.setTimeout(() => {
      autoPlayTimer = undefined;
      if (!canAutoPlay()) return;
      move(current + 1, true, false);
      scheduleAutoPlay(AUTOPLAY_INTERVAL_MS);
    }, waitMs);
  };

  function activate(index: number): void {
    if (current === index) return;
    current = index;
    if (slides.some((slide, i) => i !== index && slide.contains(document.activeElement))) track.focus({ preventScroll: true });
    slides.forEach((slide, i) => {
      slide.inert = i !== index;
      slide.setAttribute('aria-hidden', String(i !== index));
    });
    thumbnails.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    previous.disabled = slides.length <= 1;
    next.disabled = slides.length <= 1;
    count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    title.textContent = slides[index].dataset.title!;
    const thumb = thumbnails[index];
    if (rail.scrollWidth > rail.clientWidth + 2) {
      requestAnimationFrame(() => {
        rail.scrollTo({ left: thumb.offsetLeft - thumbnails[0].offsetLeft - (rail.clientWidth - thumb.offsetWidth) / 2, behavior: motion.matches ? 'auto' : 'smooth' });
      });
    }
    slides[(index + 1) % slides.length].querySelector<HTMLImageElement>('img')!.loading = 'eager';
  }

  function move(index: number, animate = true, manual = false): void {
    const prev = current;
    const target = wrap(index);
    activate(target);
    const distance = prev < 0 ? 0 : Math.abs(target - prev);
    // Adjacent slides slide smoothly; multi-slide wraps/jumps snap cleanly with the CSS opacity transition so Blink never stalls mid-snap.
    const behavior = animate && !motion.matches && distance <= 1 ? 'smooth' : 'instant';
    track.scrollTo({ left: offset(target), behavior });
    if (manual) {
      manualPauseUntil = Date.now() + MANUAL_RESUME_DELAY_MS;
      scheduleAutoPlay(MANUAL_RESUME_DELAY_MS);
    }
  }

  function synchronize(): void {
    clearTimeout(settleTimer);
    const nearest = slides.reduce((best, _, index) => Math.abs(offset(index) - track.scrollLeft) < Math.abs(offset(best) - track.scrollLeft) ? index : best, 0);
    activate(nearest);
  }

  previous.addEventListener('click', () => move(current - 1, true, true));
  next.addEventListener('click', () => move(current + 1, true, true));
  thumbnails.forEach((button, index) => button.addEventListener('click', () => move(index, true, true)));
  carousel.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const targets: Record<string, number> = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: slides.length - 1 };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    move(target, true, true);
  });
  track.addEventListener('scroll', () => { clearTimeout(settleTimer); settleTimer = setTimeout(synchronize, 140); }, { passive: true });
  track.addEventListener('scrollend', synchronize);
  new ResizeObserver(() => move(Math.max(0, current), false, false)).observe(track);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      const visible = entries.some(entry => entry.isIntersecting);
      if (visible === inView) return;
      inView = visible;
      if (inView) scheduleAutoPlay(AUTOPLAY_INTERVAL_MS);
      else stopAutoPlay();
    }, { threshold: 0.01 }).observe(carousel);
  }

  carousel.addEventListener('pointerenter', () => { hovered = true; stopAutoPlay(); });
  carousel.addEventListener('pointerleave', () => { hovered = false; scheduleAutoPlay(AUTOPLAY_INTERVAL_MS); });
  carousel.addEventListener('focusin', () => { focused = true; stopAutoPlay(); });
  carousel.addEventListener('focusout', () => {
    focused = carousel.matches(':focus-within');
    if (!focused) scheduleAutoPlay(AUTOPLAY_INTERVAL_MS);
  });
  track.addEventListener('pointerdown', () => { dragging = true; stopAutoPlay(); }, { passive: true });
  track.addEventListener('touchstart', () => { dragging = true; stopAutoPlay(); }, { passive: true });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    scheduleAutoPlay(MANUAL_RESUME_DELAY_MS);
  };
  window.addEventListener('pointerup', endDrag, { passive: true });
  window.addEventListener('pointercancel', endDrag, { passive: true });
  window.addEventListener('touchend', endDrag, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAutoPlay();
    else scheduleAutoPlay(AUTOPLAY_INTERVAL_MS);
  });
  motion.addEventListener('change', () => {
    if (motion.matches) stopAutoPlay();
    else scheduleAutoPlay(AUTOPLAY_INTERVAL_MS);
  });

  activate(0);
  scheduleAutoPlay(AUTOPLAY_INTERVAL_MS);
}
