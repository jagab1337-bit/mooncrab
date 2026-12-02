import { DIRECT_POLICY } from '../shared/booking-terms.ts';
import { calculatePickupPricing, PICKUP_RATES, type PickupPricingSnapshot } from '../shared/pickup-pricing.ts';
import { formatPhp } from '../shared/pricing.ts';
import { PICKUP_FAQS } from '../shared/seo.ts';
import { currentLanguage, translatePage } from './appearance.ts';
import { phoneFields } from './booking-ui.ts';
import { CONTACTS, DEFAULT_CONFIG, escapeHtml, externalArrow, getPublicConfig } from './business.ts';
import { arrow, book, footer, header, icon } from './site.ts';
import { applyRouteSeo } from './seo.ts';
import { track } from './analytics.ts';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';
import { renderContactCard } from './contact-card.ts';
import './pickup-booking.css';

function todayInManila(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  return `${parts.find(p => p.type === 'year')!.value}-${parts.find(p => p.type === 'month')!.value}-${parts.find(p => p.type === 'day')!.value}`;
}

const dateLabel = (value: string) =>
  new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${value}T00:00:00Z`));

function renderPickupFaq(): string {
  const items = PICKUP_FAQS.map(
    (item, index) =>
      `<details${index === 0 ? ' open' : ''}><summary>${escapeHtml(item.question)}<span aria-hidden="true">+</span></summary><div><p>${item.answerHtml ?? escapeHtml(item.answer)}</p></div></details>`,
  ).join('');
  return `<section class="pickup-faq-section" id="pickup-faq" aria-labelledby="pickup-faq-title">
    <div class="details-grid">
      <div class="details-heading">
        <p class="eyebrow">SIARGAO CAR &amp; PICKUP RENTAL FAQ</p>
        <h2 id="pickup-faq-title">Good to know before <em>you drive.</em></h2>
        <p>Quick answers about renting our red 2023 Mitsubishi Strada GLS in General Luna, Sayak Airport transfers, and long-term island rates.</p>
        <div class="pickup-faq-links">
          <a class="text-link" href="${book}">Book KASAG to unlock ₱2,700/day ${arrow}</a>
          <a class="under-link" data-contact="whatsappUrl" href="${CONTACTS.whatsappUrl}" target="_blank" rel="noopener noreferrer">Message us on WhatsApp ${externalArrow}</a>
        </div>
      </div>
      <div class="faq">${items}</div>
    </div>
  </section>`;
}

export function renderPickupBooking(app: HTMLElement): void {
  applyRouteSeo('/pickup');
  app.innerHTML = `${header()}<main id="main" class="booking-main pickup-booking-main wrap">
    <div class="booking-heading">
      <div><p class="eyebrow">SIARGAO CAR &amp; PICKUP TRUCK RENTAL · GENERAL LUNA</p><h1>Siargao self-drive<br><em>pickup rental.</em></h1></div>
      <p>Rent our red 2023 Mitsubishi Strada GLS in General Luna, Siargao.<br>₱3,000/day standard, ₱2,700/day for Moon Crab guests, and negotiable rates for over 1 week.</p>
    </div>
    <div class="booking-layout">
      <div class="booking-sidebar">
        <aside class="booking-room pickup-vehicle-card">
          <div class="pickup-vehicle-photos">
            <a class="photo-link" href="/images/full/pickup-ocean.webp" data-photo-viewer data-caption="Red 2023 Mitsubishi Strada GLS along the Siargao coast">
              <picture><source srcset="/images/pickup-ocean.webp" type="image/webp"><img class="pickup-img-ocean" src="/images/pickup-ocean.jpg" alt="Red 2023 Mitsubishi Strada GLS self-drive pickup truck for rent in General Luna, Siargao" width="576" height="1024" fetchpriority="high"></picture>
              <span class="photo-link-hint" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/></svg><span>View full photo</span></span>
            </a>
            <a class="photo-link" href="/images/full/pickup-tropical.webp" data-photo-viewer data-caption="Red 2023 Mitsubishi Strada GLS surrounded by Siargao palms">
              <picture><source srcset="/images/pickup-tropical.webp" type="image/webp"><img class="pickup-img-tropical" src="/images/pickup-tropical.jpg" alt="Red 2023 Mitsubishi Strada GLS car rental on a palm-lined road in General Luna, Siargao" width="1080" height="1440"></picture>
              <span class="photo-link-hint" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/></svg><span>View full photo</span></span>
            </a>
          </div>
          <div class="booking-room-info">
            <p class="eyebrow">CAR RENTAL GENERAL LUNA · SIARGAO</p>
            <h2>2023 Mitsubishi Strada GLS</h2>
            <p>Red 4x2 self-drive pickup truck · General Luna handover</p>
            <ul>
              <li>${icon('clock')} Minimum 1 day · long-term car rental up to 90 days</li>
              <li>${icon('people')} Spacious 4-door crew cab + rear cargo bed for boards &amp; luggage</li>
              <li>${icon('pin')} General Luna handover · ₱350/person Sayak Airport (IAO) transfer</li>
            </ul>
            <div class="published-rates">
              <div><strong>₱3,000</strong><small>per day · standard</small></div>
              <div><strong>₱2,700</strong><small>per day · Moon Crab guests</small></div>
              <div><strong>Negotiable</strong><small>more than 1 week</small></div>
            </div>
            <div class="monthly-inclusions">
              <strong>Long-term car rental in Siargao (over 1 week)</strong>
              Renting for more than 1 week? Rates are negotiable—select your dates and message us for a custom long-term deal.
            </div>
            <div class="rate-note">
              <strong>Staying at Moon Crab Siargao?</strong>
              <p>Book our KASAG private room in General Luna to unlock the exclusive ₱2,700/day guest rate (save ₱300/day off standard). Guest booking verification applies upon confirmation.</p>
              <a class="under-link pickup-book-room-link" href="${book}">Book KASAG to unlock ₱2,700/day ${arrow}</a>
            </div>
            <div class="deposit-note">
              <span class="eyebrow">RESERVING YOUR DATES</span>
              <strong>50% deposit, after confirmation.</strong>
              <p>We’ll confirm vehicle availability and your final rental total on WhatsApp before sending bank transfer or QR details.</p>
            </div>
          </div>
        </aside>
        ${renderContactCard('pickup')}
      </div>

      <section class="calendar-panel" aria-labelledby="pickup-calendar-title">
        <div class="booking-calendar">
          <div class="calendar-intro">
            <p class="eyebrow">01 / CHOOSE YOUR RENTAL DATES</p>
            <h2 id="pickup-calendar-title">When do you need the pickup?</h2>
            <p>Select your pickup date, then your return date. Rent a car in Siargao for 1 day or longer, and see your live rate estimate below.</p>
          </div>
          <div class="calendar-controls">
            <button type="button" class="icon-button" id="prev-month" aria-label="Previous month">←</button>
            <h3 id="calendar-month"></h3>
            <button type="button" class="icon-button" id="next-month" aria-label="Next month">→</button>
          </div>
          <div class="weekdays" aria-hidden="true">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span>${d}</span>`).join('')}</div>
          <div id="calendar-days" class="calendar-days" aria-label="Choose pickup dates"></div>
          <div class="calendar-legend">
            <span><i class="legend-free"></i>Available</span>
            <span><i class="legend-blocked"></i>Unavailable</span>
            <span><i class="legend-selected"></i>Your rental</span>
          </div>
          <div id="calendar-status" class="calendar-status" role="status" aria-live="polite"></div>
          <button type="button" id="retry-calendar" class="under-link retry-button" hidden>Try again ↗</button>
          <div class="date-summary">
            <div><span>PICKUP DATE</span><strong id="check-in">Choose a date</strong></div>
            <span class="summary-arrow" aria-hidden="true">→</span>
            <div><span>RETURN DATE</span><strong id="check-out">Choose a date</strong></div>
            <button class="under-link" type="button" id="clear-dates">Clear</button>
          </div>
          <aside class="estimate-popup" aria-label="Your estimated rental price" hidden>
            <button type="button" aria-label="Dismiss price summary">×</button>
            <div class="estimate-content" aria-live="polite"></div>
          </aside>
          <p id="stay-length" class="stay-length" aria-live="polite">Minimum 1 day, up to 90 days per request. Dates are in Philippine time.</p>
        </div>

        <form id="pickup-booking-form" class="booking-form">
          <p class="eyebrow">02 / RATE &amp; RENTER DETAILS</p>
          <label class="pickup-guest-toggle" for="pickup-guest-rate">
            <input type="checkbox" id="pickup-guest-rate" name="isMooncrabGuest">
            <span>
              <strong>I am a Moon Crab Hostel guest — apply ₱2,700/day guest rate</strong>
              <small>Standard rate is ₱3,000/day. Guest booking verification applies when confirming your reservation.</small>
            </span>
          </label>
          <div class="form-row">
            <label><span data-i18n="name">Your name</span><input name="name" autocomplete="name" maxlength="100" required placeholder="Full name"></label>
            <label><span data-i18n="email">Email address</span><input name="email" type="email" autocomplete="email" maxlength="254" required placeholder="you@example.com"></label>
          </div>
          ${phoneFields()}
          <label>A note for your host <span class="optional">(optional)</span><textarea name="message" maxlength="1000" rows="3" placeholder="Pickup time, KASAG booking reference if staying with us, or long-term rental questions…"></textarea></label>
          <div class="estimate-persistent" aria-live="polite"></div>
          <label class="consent"><input type="checkbox" name="consent" required><span>I agree to share these details with Moon Crab to respond to my pickup rental request.</span></label>
          <section class="booking-policy" aria-labelledby="booking-policy-title">
            <h3 id="booking-policy-title"><span data-i18n="policy">Booking &amp; Cancellation Policy</span></h3>
            <p><span data-policy-copy>${DIRECT_POLICY.deposit} ${DIRECT_POLICY.cancellation}</span> Reservations are subject to Moon Crab’s confirmation.</p>
            <label class="consent"><input type="checkbox" name="policyAccepted" required><span data-policy-agreement-copy>${DIRECT_POLICY.agreement}</span></label>
          </section>
          <button type="submit" class="button" id="request-pickup" disabled><span>Request the pickup</span> ${arrow}</button>
          <p class="request-note">Your host will confirm availability and your rental total before sending bank/QR details for a 50% deposit.</p>
          <p class="privacy-note">Only the host can view your name, email, and note. Please don’t include passwords, banking details, or sensitive information.</p>
          <div id="request-status" role="status" aria-live="polite"></div>
        </form>
      </section>
    </div>
    ${renderPickupFaq()}
  </main>${footer()}`;

  const today = todayInManila();
  const firstMonth = today.slice(0, 7);
  const [fy, fm] = firstMonth.split('-').map(Number);
  const lastDay = new Date(Date.UTC(fy, fm - 1 + 24, 0)).toISOString().slice(0, 10);
  let view = new Date(`${firstMonth}-01T00:00:00Z`);
  let checkIn = '';
  let checkOut = '';
  let busy = false;
  let requestId = crypto.randomUUID();
  let fetchGeneration = 0;
  let dataReady = false;
  let popupDismissed = false;
  let contacts = DEFAULT_CONFIG.contacts;
  const cache = new Map<string, Set<string>>();

  const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
  const monthKey = () => view.toISOString().slice(0, 7);
  const status = $('#calendar-status');
  const retry = $('#retry-calendar');
  const submit = $<HTMLButtonElement>('#request-pickup');
  const form = $<HTMLFormElement>('#pickup-booking-form');
  const guestToggle = $<HTMLInputElement>('#pickup-guest-rate');
  const persistent = form.querySelector<HTMLElement>('.estimate-persistent')!;
  const popup = $<HTMLElement>('.estimate-popup');
  const phoneInput = form.querySelector<HTMLInputElement>('[name="phone"]')!;
  const countrySelect = form.querySelector<HTMLSelectElement>('[name="phoneCountry"]')!;

  phoneInput.addEventListener('input', () => phoneInput.setCustomValidity(''));
  countrySelect.addEventListener('change', () => phoneInput.setCustomValidity(''));
  popup.querySelector('button')!.addEventListener('click', () => { popupDismissed = true; popup.hidden = true; });

  void getPublicConfig().then(cfg => { contacts = cfg.contacts; }).catch(() => {});

  function normalizedPhone(): string | null {
    const parsed = parsePhoneNumberFromString(phoneInput.value, countrySelect.value as CountryCode);
    if (!parsed?.isValid()) {
      phoneInput.setCustomValidity('Enter a valid phone number for the selected country.');
      phoneInput.reportValidity();
      return null;
    }
    phoneInput.setCustomValidity('');
    return parsed.number;
  }

  function renderPricingMarkup(pricing: PickupPricingSnapshot): string {
    const rateLabel = pricing.isMooncrabGuest
      ? 'Moon Crab Guest Rate · ₱2,700/day'
      : 'Standard Rate · ₱3,000/day';
    const longTermBanner = pricing.longTermNegotiable
      ? `<div class="pickup-longterm-banner"><strong>LONG-TERM RATE QUALIFIED · 1+ WEEK</strong>You selected ${pricing.days} days (over 1 week), so you qualify for a negotiable long-term rate. Submit your request and message us for a custom deal.</div>`
      : '';
    return `<span class="pickup-rate-pill">${rateLabel}</span>
      <p class="eyebrow">YOUR STRADA PICKUP RENTAL</p>
      <p class="estimate-dates">2023 Mitsubishi Strada GLS · ${escapeHtml(checkIn)} → ${escapeHtml(checkOut)}</p>
      <div class="estimate-lines">
        <p><span>${pricing.days} ${pricing.days === 1 ? 'day' : 'days'} × ${formatPhp(pricing.dailyRatePhp)}</span><strong>${formatPhp(pricing.totalPhp)}</strong></p>
      </div>
      <p class="estimate-total"><span>Estimated total · ${pricing.days} ${pricing.days === 1 ? 'day' : 'days'}</span><strong>${pricing.longTermNegotiable ? `${formatPhp(pricing.totalPhp)} (Negotiable)` : formatPhp(pricing.totalPhp)}</strong></p>
      <p class="estimate-deposit">Required 50% deposit after agreement: <b>${formatPhp(pricing.depositPhp)}</b></p>
      ${longTermBanner}
      <p class="pickup-longterm-note">Renting for more than 1 week? Rates are negotiable—message us for a custom long-term deal.</p>
      <small>${pricing.isMooncrabGuest ? 'Moon Crab guest booking verification applies upon confirmation.' : 'Standard self-drive rate. Switch on the Moon Crab guest toggle above if staying with us.'}</small>`;
  }

  function updateSummary(): void {
    $('#check-in').textContent = checkIn ? dateLabel(checkIn) : 'Choose a date';
    $('#check-out').textContent = checkOut ? dateLabel(checkOut) : 'Choose a date';
    const days = checkIn && checkOut ? Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86400000) : 0;
    $('#stay-length').textContent = days
      ? `${days} ${days === 1 ? 'day' : 'days'} with the Red Strada Pickup${days > PICKUP_RATES.longTermThresholdDays ? ' · Qualifies for negotiable 1+ week rate' : ''}.`
      : 'Minimum 1 day, up to 90 days per request. Dates are in Philippine time.';

    if (!checkIn || !checkOut || days < PICKUP_RATES.minimumDays || days > PICKUP_RATES.maxDays) {
      persistent.innerHTML = `<p class="eyebrow">RENTAL ESTIMATE</p>
        <p>${checkIn && !checkOut ? 'Choose your return date to see your estimated rental total.' : 'Choose your pickup and return dates above to see your live estimate.'}</p>
        <p class="pickup-longterm-note">Renting for more than 1 week? Rates are negotiable—message us for a custom long-term deal.</p>`;
      popup.hidden = true;
      submit.disabled = true;
      translatePage();
      return;
    }

    const pricing = calculatePickupPricing(days, guestToggle.checked);
    const markup = renderPricingMarkup(pricing);
    persistent.innerHTML = markup;
    popup.querySelector('.estimate-content')!.innerHTML = markup;
    popup.hidden = popupDismissed;
    submit.disabled = busy || !dataReady;
    translatePage();
  }

  guestToggle.addEventListener('change', () => {
    track('interaction');
    requestId = crypto.randomUUID();
    updateSummary();
  });
  form.addEventListener('input', () => {
    track('interaction');
    requestId = crypto.randomUUID();
    updateSummary();
  });
  document.addEventListener('mooncrab-language-change', () => updateSummary());

  function draw(): void {
    $('#calendar-month').textContent = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(view);
    $<HTMLButtonElement>('#prev-month').disabled = monthKey() <= firstMonth || busy;
    $<HTMLButtonElement>('#next-month').disabled = monthKey() >= lastDay.slice(0, 7) || busy;
    const year = view.getUTCFullYear();
    const month = view.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const offset = (view.getUTCDay() + 6) % 7;
    const grid = $('#calendar-days');
    grid.replaceChildren();
    for (let i = 0; i < offset; i++) {
      const gap = document.createElement('span');
      gap.className = 'calendar-gap';
      grid.append(gap);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${monthKey()}-${String(day).padStart(2, '0')}`;
      const blocked = cache.get(monthKey())?.has(iso) ?? false;
      const past = iso < today;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = String(day);
      btn.className = 'day';
      const selected = iso === checkIn || iso === checkOut;
      if (blocked) btn.classList.add('blocked');
      if (selected) btn.classList.add('selected');
      if (checkIn && checkOut && iso > checkIn && iso < checkOut) btn.classList.add('in-range');
      if (iso === today) btn.classList.add('today');
      const returnCandidate = !!checkIn && !checkOut && iso > checkIn && !past;
      btn.disabled = !dataReady || busy || past || (blocked && !returnCandidate);
      btn.setAttribute('aria-label', `${dateLabel(iso)}${past ? ', past date' : blocked ? returnCandidate ? ', unavailable overnight; may be selected as return date' : ', unavailable' : dataReady ? ', available' : ', availability not loaded'}`);
      btn.setAttribute('aria-pressed', String(selected));
      btn.addEventListener('click', () => { void select(iso); });
      grid.append(btn);
    }
    updateSummary();
  }

  async function getMonth(key: string, force = false): Promise<Set<string>> {
    if (!force && cache.has(key)) return cache.get(key)!;
    const response = await fetch(`/api/availability?resource=pickup&month=${encodeURIComponent(key)}`, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    const data = await response.json();
    if (!response.ok || data.configured !== true || !Array.isArray(data.blockedDates) || data.blockedDates.some((d: unknown) => typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d))) {
      throw new Error('unavailable');
    }
    const dates = new Set<string>(data.blockedDates);
    cache.set(key, dates);
    return dates;
  }

  async function load(): Promise<void> {
    const gen = ++fetchGeneration;
    dataReady = false;
    retry.hidden = true;
    status.className = 'calendar-status';
    status.textContent = 'Checking pickup calendar…';
    draw();
    try {
      await getMonth(monthKey(), true);
      if (gen !== fetchGeneration) return;
      dataReady = true;
      status.textContent = 'Live availability for the 2023 Mitsubishi Strada GLS. Choose your pickup date.';
    } catch {
      if (gen !== fetchGeneration) return;
      status.className = 'calendar-status status-warning';
      status.textContent = 'Our pickup calendar is not available just yet. Please check back soon.';
      retry.hidden = false;
    }
    draw();
  }

  async function select(iso: string): Promise<void> {
    $('#request-status').textContent = '';
    requestId = crypto.randomUUID();
    if (!checkIn || checkOut || iso <= checkIn) {
      if (cache.get(iso.slice(0, 7))?.has(iso)) return;
      checkIn = iso;
      checkOut = '';
      popupDismissed = false;
      status.textContent = 'Great. Now choose your return date.';
      draw();
      return;
    }
    const days = (Date.parse(iso) - Date.parse(checkIn)) / 86400000;
    if (days < PICKUP_RATES.minimumDays) { status.textContent = 'Minimum rental is 1 day. Please choose a later return date.'; return; }
    if (days > PICKUP_RATES.maxDays) { status.textContent = `Please choose a rental of up to ${PICKUP_RATES.maxDays} days.`; return; }
    busy = true;
    status.textContent = 'Checking every day of your rental…';
    draw();
    try {
      const months = new Set<string>();
      const dates: string[] = [];
      for (let d = new Date(`${checkIn}T00:00:00Z`); d.toISOString().slice(0, 10) < iso; d.setUTCDate(d.getUTCDate() + 1)) {
        const date = d.toISOString().slice(0, 10);
        dates.push(date);
        months.add(date.slice(0, 7));
      }
      await Promise.all([...months].map(m => getMonth(m, true)));
      if (dates.some(d => cache.get(d.slice(0, 7))!.has(d))) {
        status.textContent = 'Part of that range is unavailable. Please choose an earlier return date or a new pickup date.';
      } else {
        checkOut = iso;
        popupDismissed = false;
        track('dates');
        status.textContent = 'Your rental dates are selected. Confirm your rate and details below.';
      }
    } catch {
      dataReady = false;
      status.textContent = 'We couldn’t check all those dates. Please retry the calendar.';
      retry.hidden = false;
    }
    busy = false;
    draw();
  }

  function showPickupSuccess(
    data: { id: string; checkIn: string; checkOut: string; days: number; isMooncrabGuest: boolean; longTermNegotiable: boolean; pricing: PickupPricingSnapshot },
    renterName: string,
    renterEmail: string,
    renterPhone: string,
  ): void {
    const first = renterName.trim().split(/\s+/)[0] || 'there';
    const rateText = data.isMooncrabGuest ? 'Moon Crab Guest Rate (₱2,700/day)' : 'Standard Rate (₱3,000/day)';
    const totalText = data.longTermNegotiable
      ? `Negotiable — 1+ week (est. ${formatPhp(data.pricing.totalPhp)})`
      : formatPhp(data.pricing.totalPhp);
    const message = `Hi Moon Crab! I’m ${first}. I’d like to reserve the 2023 Mitsubishi Strada GLS pickup from ${data.checkIn} to ${data.checkOut} (${data.days} ${data.days === 1 ? 'day' : 'days'}). Rate: ${rateText}. Total: ${totalText}. Contact: ${renterEmail} · ${renterPhone}. Reference: ${data.id}.`;
    const whatsapp = new URL(contacts.whatsappUrl);
    if (whatsapp.hostname === 'wa.me' && !whatsapp.pathname.startsWith('/qr/')) {
      whatsapp.searchParams.set('text', message);
    }

    const dialog = document.createElement('dialog');
    dialog.className = 'request-dialog';
    dialog.setAttribute('aria-labelledby', 'pickup-dialog-title');
    dialog.innerHTML = `<button class="request-dialog-close" type="button" aria-label="Close pickup request summary" autofocus>×</button>
      <p class="eyebrow">MOON CRAB SIARGAO · PICKUP RENTAL</p>
      <h2 id="pickup-dialog-title">Thank you for reaching out, <em>${escapeHtml(first)}!</em></h2>
      <p>We’ve received your Strada pickup request. Chat with us on WhatsApp to confirm vehicle availability and finalize your rental.</p>
      <div class="request-dialog-summary">
        <p>2023 Mitsubishi Strada GLS · ${escapeHtml(data.checkIn)} → ${escapeHtml(data.checkOut)}</p>
        <p>${data.days} ${data.days === 1 ? 'day' : 'days'} · ${escapeHtml(rateText)}</p>
        <strong>Estimated total: ${escapeHtml(totalText)}</strong>
      </div>
      <p class="request-dialog-pending">${data.longTermNegotiable ? 'Since your rental is over 1 week, message us on WhatsApp for a custom long-term rate.' : 'Your pickup is not yet reserved. A 50% deposit is required after we confirm availability.'}</p>
      <a class="button" href="${escapeHtml(whatsapp.href)}" target="_blank" rel="noopener noreferrer">Chat With Us on WhatsApp ${externalArrow}</a>
      <small>${escapeHtml(contacts.phone)}</small>
      <p class="request-dialog-reference">Request reference: ${escapeHtml(data.id)}</p>`;
    const opener = document.activeElement as HTMLElement | null;
    document.body.append(dialog);
    dialog.showModal();
    document.documentElement.classList.add('request-dialog-open');
    dialog.querySelector('button')!.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      document.documentElement.classList.remove('request-dialog-open');
      dialog.remove();
      opener?.focus();
    });
  }

  $('#prev-month').addEventListener('click', () => { view.setUTCMonth(view.getUTCMonth() - 1); void load(); });
  $('#next-month').addEventListener('click', () => { view.setUTCMonth(view.getUTCMonth() + 1); void load(); });
  retry.addEventListener('click', () => { void load(); });
  $('#clear-dates').addEventListener('click', () => {
    if (busy) return;
    checkIn = '';
    checkOut = '';
    requestId = crypto.randomUUID();
    status.textContent = dataReady ? 'Choose your pickup date.' : status.textContent;
    draw();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !checkIn || !checkOut || !dataReady || !form.reportValidity()) return;
    const phone = normalizedPhone();
    if (!phone) return;
    busy = true;
    draw();
    const result = $('#request-status');
    result.className = 'request-status';
    result.textContent = 'Sending your pickup request…';
    const fields = new FormData(form);
    const renterName = String(fields.get('name')).trim();
    const renterEmail = String(fields.get('email')).trim();
    try {
      const response = await fetch('/api/booking-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resource: 'pickup',
          room: 'STRADA',
          checkIn,
          checkOut,
          isMooncrabGuest: guestToggle.checked,
          name: renterName,
          email: renterEmail,
          phone,
          whatsapp: fields.get('whatsapp') === 'on',
          message: String(fields.get('message')).trim(),
          idempotencyKey: requestId,
          policyVersion: DIRECT_POLICY.version,
          policyAccepted: fields.get('policyAccepted') === 'on',
          locale: currentLanguage(),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) {
          checkOut = '';
          cache.clear();
          result.textContent = 'Those dates have just become unavailable. Please choose another range.';
        } else if (response.status === 400 && typeof data.error === 'string') {
          result.textContent = data.error;
        } else if (response.status === 429) {
          result.textContent = 'You’ve sent a few requests already. Please try again in an hour.';
        } else {
          result.textContent = 'Your request could not be sent. Please try again shortly.';
        }
        result.classList.add('status-warning');
      } else if (typeof data.id === 'string' && data.status === 'pending' && data.pricing) {
        showPickupSuccess(data, renterName, renterEmail, phone);
        result.classList.add('status-success');
        result.textContent = `Your pickup request is with Moon Crab. Chat with us on WhatsApp to confirm availability. Reference: ${data.id}.`;
        form.reset();
        checkIn = '';
        checkOut = '';
        requestId = crypto.randomUUID();
        status.textContent = 'Your request has been sent. You can choose new dates for another enquiry.';
      } else {
        throw new Error('Unexpected response');
      }
    } catch {
      result.classList.add('status-warning');
      result.textContent = 'We couldn’t confirm delivery. Please retry with the same details.';
    }
    busy = false;
    draw();
    if (!checkOut && !result.classList.contains('status-success')) void load();
  });

  void load();
}
