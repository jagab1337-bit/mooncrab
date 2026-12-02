import { DIRECT_POLICY } from '../shared/booking-terms.ts';
import { DEFAULT_PRICING, formatPhp } from '../shared/pricing.ts';
import { PICKUP_RATES } from '../shared/pickup-pricing.ts';
import { CONTACTS, CHANNELS } from './business.ts';
import { renderSocial, renderChannelLinks } from './home-sections.ts';
import { renderExplorePreview } from './explore.ts';
import { renderReviews } from './guest-reviews.ts';
import { renderRoomCarousel } from './room-carousel.ts';
import { applyRouteSeo } from './seo.ts';
export const home = '/';
export const book = '/booking';
export const pickup = '/pickup';
const kasagRoomHdr = '/videos/kasag-tour-hdr.mp4';
const kasagRoomVideo = '/videos/kasag-tour.mp4';
const kasagRoomPoster = '/images/kasag-tour-poster.webp';
const kasagRoomDescription = 'A tour of Moon Crab Siargao, from the entrance to the KASAG bedroom and shared kitchen';
const kasagHeroHdr = '/videos/kasag-hero-hdr.mp4';
const kasagHeroSdr = '/videos/kasag-hero-sdr.mp4';
const kasagHeroPoster = '/videos/kasag-hero-poster.webp';
const kasagVideoDescription = 'Portrait island video featuring Moon Crab Siargao’s red 2023 Mitsubishi Strada GLS self-drive pickup truck along the Siargao coast';
const airportTransferMessage =
  'Hi Moon Crab Siargao! I’d like to arrange an airport pickup/drop-off transfer (₱350/person each way). Here are my flight details:\n- Date:\n- Flight number & time:\n- Number of passengers:\n- Pickup or drop-off:';
const toursInquiryMessage =
  'Hi Moon Crab Siargao! I’d like to coordinate local Siargao island tours and activities during my stay.\n- Preferred dates:\n- Tours / activities interested in:\n- Number of guests:';
const motorbikeInquiryMessage =
  'Hi Moon Crab Siargao! I’d like to ask about booking a motorbike rental through your local partners at the guest rate.\n- Rental dates:\n- Number of motorbikes:';

export function whatsappInquiryUrl(message: string, baseUrl = CONTACTS.whatsappUrl): string {
  const url = new URL(baseUrl);
  if (url.hostname === 'wa.me' && !url.pathname.startsWith('/qr/')) {
    url.searchParams.set('text', message);
  }
  return url.href;
}

export function airportTransferUrl(baseUrl = CONTACTS.whatsappUrl): string {
  return whatsappInquiryUrl(airportTransferMessage, baseUrl);
}

export function supportsHeroHdr(video?: HTMLVideoElement): boolean {
  if (typeof window === 'undefined' || typeof matchMedia !== 'function') return false;
  if (!matchMedia('(dynamic-range: high)').matches) return false;
  const probe = video ?? document.createElement('video');
  return probe.canPlayType('video/mp4; codecs="hvc1.2.4.L123.B0"') !== '';
}
const kasagHero = `<div class="hero-media-pair">
  <figure class="hero-art hero-art-video hero-art-kasag">
    <div class="hero-video-frame hero-card-frame">
      <img class="hero-video-poster" src="${kasagRoomPoster}" width="720" height="1280" fetchpriority="high"
        alt="KASAG private room in General Luna, Siargao at Moon Crab Hostel with wooden bed and leaf wall hanging">
      <video class="hero-video" data-video-hdr="${kasagRoomHdr}" data-video-sdr="${kasagRoomVideo}" poster="${kasagRoomPoster}" autoplay muted loop playsinline preload="metadata" width="720" height="1280"
        aria-label="${kasagRoomDescription}"></video>
    </div>
    <figcaption>
      <div class="hero-media-credit"><span>KASAG</span><span>ONE ROOM. YOUR OWN ISLAND RHYTHM.</span></div>
      <div class="hero-media-actions">
        <a href="${kasagRoomVideo}" data-expand-video data-viewer-title="KASAG room tour"><span data-i18n="viewVideo">View full video</span></a>
        <a class="hero-rate-pill" href="#kasag" data-scroll-to="kasag"><span data-no-translate data-rate="nightlyPhp">${formatPhp(DEFAULT_PRICING.nightlyPhp)}</span> <span data-i18n="perNight">/ night</span><span aria-hidden="true">↓</span></a>
      </div>
    </figcaption>
  </figure>
  <figure class="hero-art hero-art-video hero-art-island">
    <div class="hero-video-frame hero-card-frame">
      <img class="hero-video-poster" src="${kasagHeroPoster}" width="720" height="1280" fetchpriority="high"
        alt="Red 2023 Mitsubishi Strada GLS self-drive pickup truck for rent along the Siargao coast">
      <video class="hero-video" data-video-hdr="${kasagHeroHdr}" data-video-sdr="${kasagHeroSdr}" poster="${kasagHeroPoster}" autoplay muted loop playsinline preload="metadata" width="720" height="1280"
        aria-label="${kasagVideoDescription}"></video>
    </div>
    <figcaption>
      <div class="hero-media-credit"><span>ISLAND</span><span>SIARGAO IN MOTION.</span></div>
      <div class="hero-media-actions">
        <a href="${kasagHeroSdr}" data-expand-video data-viewer-title="Siargao in motion"><span data-i18n="viewVideo">View full video</span></a>
        <a class="hero-rate-pill" href="#pickup-rental" data-scroll-to="pickup-rental"><span data-i18n="from">From</span> <span data-no-translate>${formatPhp(PICKUP_RATES.guestDailyPhp)}</span> <span data-i18n="perDay">/ day</span><span aria-hidden="true">↓</span></a>
      </div>
    </figcaption>
  </figure>
</div>`;
export const arrow = '<svg class="arrow-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg>';
const paths: Record<string, string> = {
  bath: '<path d="M4 12h16v4a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Zm2 8-1 2m13-2 1 2M5 12V5a3 3 0 0 1 6 0v1m-2 2h4"/>',
  shower: '<path d="M5 22V5a3 3 0 0 1 6 0v2m-3 2h6M9 12v1m4-1v1m-4 3v1m4-1v1m4-4v1m0 3v1"/>',
  kitchen: '<path d="M4 3v7m3-7v7m3-7v7M4 7h6m-3 3v12m11-19v19m0-19c-4 3-4 8 0 9"/>',
  people: '<circle cx="9" cy="7" r="3"/><path d="M2 22v-5a7 7 0 0 1 14 0v5m1-18a3 3 0 0 1 0 6m3 12v-5a6 6 0 0 0-3-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  plane: '<path d="m3 13 7-2V4a2 2 0 0 1 4 0v7l7 2v3l-7-1v5l3 2H7l3-2v-5l-7 1Z"/>',
  palm: '<path d="M10 23q4-8 2-16m0 0Q7 2 2 7q6-1 10 0Zm0 0q3-6 9-4-3 1-9 4Zm0 0q6-1 10 5-6-3-10-5Zm0 0Q6 6 3 13q5-4 9-6Z"/>',
  bike: '<circle cx="5" cy="18" r="4"/><circle cx="19" cy="18" r="4"/><path d="m5 18 5-9 6 9h3l-4-12h4M7 9h6"/>',
  pin: '<path d="M19 10c0 6-7 13-7 13S5 16 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
};
export function icon(name: string) {
  return `<svg class="line-icon" viewBox="0 0 24 26" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.clock}</svg>`;
}
const sunIcon = '<svg class="theme-svg" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
const moonIcon = '<svg class="theme-svg" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/></svg>';
const globeIcon = '<svg class="globe-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5a14.5 14.5 0 0 1 0 19M12 2.5a14.5 14.5 0 0 0 0 19"/></svg>';
const chevronDownIcon = '<svg class="chevron-icon" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>';

export function header() {
  const isPickupPage = (typeof location !== 'undefined' && location.pathname.replace(/\/$/, '') === '/pickup');
  const isDark = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark';
  const navLinks = `<a href="${home}#kasag"><span data-i18n="room">The room</span></a><a href="${home}#perks"><span data-i18n="perks">Guest perks</span></a><a href="${home}explore-siargao"><span data-i18n="explore">Explore Siargao</span></a><a href="${home}#location"><span data-i18n="location">Location</span></a><a href="${home}#details"><span data-i18n="details">Good to know</span></a>`;
  const menuIcon = `<svg class="menu-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;
  return `<header class="header"><div class="header-inner">
    <a class="brand" href="${home}" aria-label="Moon Crab Siargao home"><span class="brand-art"><img class="brand-logo" src="/images/mooncrab-logo.webp?v=20261202" alt="Moon Crab Hostel · Siargao" width="1200" height="960"><span class="moon-glow" aria-hidden="true"></span><img class="brand-logo crab-detail" src="/images/mooncrab-logo.webp?v=20261202" alt="" aria-hidden="true" width="1200" height="960"></span></a>
    <nav aria-label="Main navigation">${navLinks}</nav>
    <div class="appearance-controls"><button type="button" class="theme-toggle" data-theme-toggle aria-pressed="${isDark}" aria-label="${isDark ? 'Switch to light mode' : 'Switch to dark mode'}"><span class="theme-toggle-track" aria-hidden="true"><span class="theme-toggle-icon theme-toggle-sun">${sunIcon}</span><span class="theme-toggle-icon theme-toggle-moon">${moonIcon}</span><span class="theme-toggle-thumb"></span></span><span class="theme-toggle-label" data-theme-label>${isDark ? 'Dark' : 'Light'}</span></button><details class="language-picker"><summary class="language-trigger" aria-label="Language">${globeIcon}<span class="language-trigger-label" data-language-trigger-label>English</span><span class="language-trigger-code" data-language-trigger-code aria-hidden="true">EN</span>${chevronDownIcon}</summary><div class="appearance-menu"><label>Find a language<input type="search" data-language-search placeholder="Search language…"></label><label><span data-language-caption>English</span><select data-language-select></select></label></div></details><a class="button button-small header-car${isPickupPage ? ' is-active' : ''}" href="${pickup}"${isPickupPage ? ' aria-current="page"' : ''}><span data-i18n="car">Plan your getaway car</span></a><a class="button button-small" href="${book}"><span data-i18n="book">Plan your stay</span> ${arrow}</a><details class="nav-drawer"><summary class="nav-drawer-trigger" aria-label="Menu">${menuIcon}<span class="nav-drawer-label" data-i18n="menu">Menu</span></summary><div class="nav-drawer-panel" role="navigation" aria-label="Compact navigation">${navLinks}</div></details></div>
  </div></header>`;
}
export function footer() {
  return `<footer class="footer"><div class="footer-top"><div><a href="${home}" aria-label="Moon Crab Siargao home"><img class="footer-logo" src="/images/mooncrab-logo.webp?v=20261202" alt="Moon Crab Hostel · Siargao" width="1200" height="960" loading="lazy"></a><a class="footer-name" href="${home}">Moon Crab Siargao</a><p>General Luna, Siargao, Philippines</p></div><div class="footer-contact"><span>Let’s make your island days easy.</span><a data-contact="phone" href="tel:${CONTACTS.phone}">+63 962 528 4264</a><a data-contact="email" href="mailto:${CONTACTS.email}">${CONTACTS.email}</a><div class="footer-socials"><a data-contact="whatsappUrl" href="${CONTACTS.whatsappUrl}" target="_blank" rel="noopener noreferrer">WhatsApp ${arrow}</a><a data-contact="instagramUrl" href="${CONTACTS.instagramUrl}" target="_blank" rel="noopener noreferrer">Instagram ${arrow}</a><a data-contact="facebookUrl" href="${CONTACTS.facebookUrl}" target="_blank" rel="noopener noreferrer">Facebook ${arrow}</a></div><a href="https://mooncrabsiargao.com/">mooncrabsiargao.com</a></div><div class="footer-links"><a href="${home}#location">Find us in General Luna</a><a href="${home}explore-siargao">Explore Siargao</a><a href="${home}#details">House rules & stay details</a><a href="${book}">Check available dates ${arrow}</a><a href="${pickup}">Siargao pickup &amp; car rental ${arrow}</a><a href="mailto:bookings@mooncrabsiargao.com">Booking enquiries</a><a class="footer-admin" href="${home}admin">Admin login</a></div></div><div class="footer-bottom"><span>© ${new Date().getFullYear()} Moon Crab Siargao</span><span>A small stay. A little more island.</span></div></footer>`;
}

const mapEmbed = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3931.687168491301!2d126.15271109999999!3d9.7925151!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3303f700036addbd%3A0x51c744aae965327f!2sMoonCrab%20Siargao!5e0!3m2!1sen!2sus!4v1794938191409!5m2!1sen!2sus';

export function renderLanding(app: HTMLElement) {
  applyRouteSeo('/');
  app.innerHTML = `${header()}<main id="main">
    <section class="hero wrap"><div class="hero-copy"><p class="eyebrow">MOON CRAB SIARGAO · GENERAL LUNA HOSTEL</p><h1>Find your<br>island <em>rhythm.</em></h1><p class="hero-description">A quiet private room in General Luna, Siargao—thoughtful comfort for an affordable stay on the island, with self-drive pickup rental and Sayak Airport transfers close at hand.</p><div class="hero-actions"><a class="button" href="${book}">Find your dates ${arrow}</a><a class="under-link" href="#kasag"><span data-i18n="meetKasag">Meet KASAG</span> <span aria-hidden="true">↓</span></a></div><div class="hero-note"><span></span>For two, with room for one more.</div></div>${kasagHero}</section>
    <div class="stay-facts wrap" aria-label="Stay at a glance"><div>${icon('people')}<span><strong>2 guests included</strong><small>3rd guest +₱500 / night</small></span></div><div>${icon('clock')}<span><strong>Check-in · 2:00 PM</strong><small>Check-out · 11:00 AM</small></span></div><div>${icon('bath')}<span><strong>Private en suite</strong><small>With a hot shower</small></span></div><div>${icon('kitchen')}<span><strong>Shared kitchen</strong><small>Right beside your room</small></span></div></div>

    <section class="section room-section" id="kasag"><div class="wrap"><div class="section-top"><div><p class="eyebrow">PRIVATE ROOM · GENERAL LUNA, SIARGAO</p><h2>Meet <em>KASAG.</em></h2></div><p>A peaceful Siargao accommodation to settle in.<br>A warm base for everything outside.</p></div><div class="room-grid">${renderRoomCarousel()}<div class="room-copy"><p class="room-lead">Made for two.<br>Welcoming one more.</p><p>KASAG is our cozy private room in General Luna, Siargao for two guests, with an en suite bathroom, hot shower, and shared kitchen right next door. Simple, comfortable, and thoughtfully priced for an affordable stay in Siargao.</p><div class="occupancy-note"><strong>Bringing a third guest?</strong><span>We can accommodate one additional guest for <b>₱500 per night</b>. Maximum occupancy: 3 guests.</span></div><ul class="room-amenities"><li>${icon('bath')}<span>En suite bathroom & hot shower</span></li><li>${icon('kitchen')}<span>Shared kitchen beside KASAG</span></li><li>${icon('clock')}<span>2:00 PM check-in · 11:00 AM check-out</span></li></ul><div class="published-rates"><div><strong data-rate="nightlyPhp">₱1,300</strong><small>per night</small></div><div><strong data-rate="weeklyPhp">₱8,000</strong><small>7-night package</small></div><div><strong data-rate="monthlyPhp">₱30,000</strong><small>30-night package</small></div></div><div class="monthly-inclusions"><strong>Monthly &amp; long-term stays</strong>Electricity, water, Wi-Fi, private en-suite bathroom with hot shower, and private kitchen. Complimentary weekly housekeeping is available for long-term stays only (minimum 2 weeks stay).</div><div class="room-booking-note"><span>Stay a little longer.</span><p>Minimum 2 nights. See an estimate for your dates, then agree the total with your host.</p></div><a class="text-link" href="${book}">See KASAG’s available dates ${arrow}</a></div></div></div></section>

    <section class="section perks-section" id="perks"><div class="wrap"><div class="section-top"><div><p class="eyebrow">SIARGAO CAR RENTAL &amp; AIRPORT PICKUP</p><h2>Good stays come<br>with <em>good connections.</em></h2></div><p>From your Sayak Airport arrival to a self-drive day out exploring,<br>we’re happy to help you get it sorted.</p></div><article class="airport-perk"><div class="airport-icon">${icon('plane')}</div><div class="airport-copy"><p class="eyebrow">SIARGAO AIRPORT PICKUP &amp; DROP-OFF</p><h3>Land. Settle in. We’ll help with the ride.</h3><p>Arriving at Sayak Airport (IAO)? We can arrange smooth Siargao airport pickup and drop-off straight to General Luna. Share your flight details when you plan your stay.</p></div><div class="airport-price"><strong>₱350</strong><span>per person · each way</span><a data-airport-transfer href="${airportTransferUrl()}" target="_blank" rel="noopener noreferrer">Arrange a transfer ${arrow}</a></div></article><div class="pickup-perk" id="pickup-rental"><div class="pickup-photo pickup-photo-pair"><a class="photo-link" href="/images/full/pickup-ocean.webp" data-photo-viewer data-caption="Red 2023 Mitsubishi Strada GLS along the Siargao coast"><picture><source srcset="/images/pickup-ocean.webp" type="image/webp"><img class="pickup-img-ocean" src="/images/pickup-ocean.jpg" alt="Red 2023 Mitsubishi Strada GLS self-drive pickup truck for rent along the Siargao coastal road" width="576" height="1024" loading="lazy"></picture><span class="photo-link-hint" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/></svg><span>View full photo</span></span></a><a class="photo-link" href="/images/full/pickup-tropical.webp" data-photo-viewer data-caption="Red 2023 Mitsubishi Strada GLS surrounded by Siargao palms"><picture><source srcset="/images/pickup-tropical.webp" type="image/webp"><img class="pickup-img-tropical" src="/images/pickup-tropical.jpg" alt="Red 2023 Mitsubishi Strada GLS pickup truck rental in General Luna, Siargao surrounded by palms" width="1080" height="1440" loading="lazy"></picture><span class="photo-link-hint" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/></svg><span>View full photo</span></span></a><span class="pickup-badge">SELF-DRIVE ISLAND PICKUP</span></div><div class="pickup-copy"><p class="eyebrow">CAR RENTAL GENERAL LUNA · SIARGAO</p><h3>A red pickup.<br>A whole day <em>to explore.</em></h3><p>Looking to rent a car in Siargao? Explore the island at your own pace with our red <strong>2023 Mitsubishi Strada GLS</strong> self-drive pickup truck rental in General Luna—open to all travelers, with a discounted guest rate at Moon Crab Siargao.</p><div class="pickup-rates-strip"><div><strong>₱3,000</strong><small>per day · standard</small></div><div><strong>₱2,700</strong><small>per day · Moon Crab guests</small></div><div><strong>Negotiable</strong><small>more than 1 week</small></div></div><p class="small-copy">Planning a long-term car rental in Siargao for more than 1 week? Rates are negotiable—message us for a custom long-term deal.</p><a class="button pickup-cta" href="${pickup}">Check dates &amp; book ${arrow}</a></div></div><div class="service-grid"><article>${icon('palm')}<div><p class="eyebrow">TOURS & ISLAND DAYS</p><h3>You bring the curiosity.</h3><p>We can help coordinate local island tours and activities with the operators, so you can spend more time enjoying Siargao.</p><a class="under-link" data-tours-inquiry href="${whatsappInquiryUrl(toursInquiryMessage)}" target="_blank" rel="noopener noreferrer">Let’s plan a day out ${arrow}</a></div></article><article>${icon('bike')}<div><p class="eyebrow">MOTORBIKE RENTALS</p><h3>Your own pace. A friendlier rate.</h3><p>We can help book a motorbike through local rental partners and find a better guest rate for your stay.</p><a class="under-link" data-motorbike-inquiry href="${whatsappInquiryUrl(motorbikeInquiryMessage)}" target="_blank" rel="noopener noreferrer">Ask us about a motorbike ${arrow}</a></div></article></div></div></section>
    ${renderExplorePreview()}

    <section class="section location-section" id="location"><div class="wrap location-grid"><div class="location-copy"><p class="eyebrow">WHERE ARE WE LOCATED?</p><h2>Close to the buzz.<br><em>Quiet when it counts.</em></h2><p>Find Moon Crab Siargao in a peaceful corner of General Luna, just off the main road and within walking distance of the island’s lively daytime cafés and evenings out.</p><p>Close enough to join in. Tucked away enough to come home to peace and quiet.</p><address>${icon('pin')}<span>Pangitlogan Street, Purok 5<br>General Luna, Siargao 8419<br><small>Q5V3+234 · Moon Crab Siargao</small></span></address><a class="text-link" href="https://maps.app.goo.gl/RwCRdtYfqmGDei1e8" target="_blank" rel="noopener noreferrer">Open in Google Maps ${arrow}</a></div><div class="location-map"><iframe title="Moon Crab Siargao location in General Luna on Google Maps" src="${mapEmbed}" width="600" height="450" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div></div></section>

    <section class="section details-section" id="details"><div class="wrap details-grid"><div class="details-heading"><p class="eyebrow">GOOD TO KNOW BEFORE YOU GO</p><h2>A few little details.<br><em>An easier stay.</em></h2><p>Make yourself at home, and help us keep Moon Crab comfortable for everyone.</p><div class="check-times"><div><span>CHECK-IN</span><strong>2:00 PM</strong></div><div><span>CHECK-OUT</span><strong>11:00 AM</strong></div></div><a class="text-link" href="tel:+639625284264">A question? Call or text us ${arrow}</a></div><div class="faq"><details open><summary>How do I reserve KASAG?<span aria-hidden="true">+</span></summary><div><p>Choose your dates and send a stay request. We’ll confirm availability, your total, and our bank transfer or receiving QR details.</p><p>${DIRECT_POLICY.deposit} A request alone does not hold the room. Moon Crab sends an official confirmation after approving your stay.</p></div></details><details><summary>What is the cancellation policy?<span aria-hidden="true">+</span></summary><div><p>${DIRECT_POLICY.cancellation}</p></div></details><details><summary>How many guests can stay?<span aria-hidden="true">+</span></summary><div><p>KASAG’s standard occupancy is <strong>2 guests</strong>. We can welcome a third guest for <strong>₱500 extra per night</strong>. A maximum of 3 guests can stay. Our minimum stay is 2 nights.</p></div></details><details><summary>What are the house rules?<span aria-hidden="true">+</span></summary><div><ul><li>Respect Siargao and treat the island with care.</li><li>No smoking indoors. Keep your room and shared spaces clean and tidy.</li><li>Use water mindfully and switch off the air conditioning when you leave.</li><li>Enjoy the shared kitchen, and clean up after yourself.</li></ul></div></details><details><summary>Are there any house-rule fees?<span aria-hidden="true">+</span></summary><div><p><strong>Air conditioning:</strong> leaving it on while the room is unoccupied carries a ₱500 penalty. Housekeeping will check, and proof will be presented.</p><p><strong>Keys & items:</strong> a lost key costs ₱500 to replace. Lost hostel items are charged at their replacement cost.</p><p><strong>Late check-out:</strong> ₱200 per hour for up to 5 hours after 11:00 AM. Beyond 5 hours, a full additional day is charged.</p></div></details><details><summary>Can you help with airport rides and island plans?<span aria-hidden="true">+</span></summary><div><p>Yes. Sayak Airport (IAO) pickup and drop-off can be arranged for <strong>₱350 per person each way</strong>. We can also coordinate tours and activities with local operators, help arrange a motorbike at a friendlier rate, and offer our red 2023 Mitsubishi Strada GLS self-drive pickup rental (<a class="under-link" href="${pickup}">check pickup dates</a>).</p><p>Add a note to your stay request and we’ll help you plan the details.</p></div></details></div></div></section>
    ${renderReviews()}${renderSocial()}
    <section class="cta-section"><div class="wrap cta-inner"><div><p class="eyebrow">A SMALL STAY. A BEAUTIFUL ISLAND.</p><h2>Make a little room<br><em>for Siargao.</em></h2></div><div><p>Start with your dates.<br>We’ll help with the rest.</p><a class="button button-light" href="${book}">Let’s find your dates ${arrow}</a>${renderChannelLinks()}</div></div></section>
  </main>${footer()}`;
}

export function startHeroVideo(): void {
  const videos = [...document.querySelectorAll<HTMLVideoElement>('.hero-video')];
  if (!videos.length) return;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  for (const video of videos) {
    const artwork = video.closest<HTMLElement>('.hero-art');
    if (!artwork) continue;
    const expand = artwork.querySelector<HTMLAnchorElement>('[data-expand-video]');
    const hdrSrc = video.dataset.videoHdr || '';
    const sdrSrc = video.dataset.videoSdr || kasagHeroSdr;
    const posterSrc = video.getAttribute('poster') || kasagHeroPoster;
    const label = video.getAttribute('aria-label') || kasagVideoDescription;
    const viewerTitle = expand?.dataset.viewerTitle || 'Siargao in motion';

    let nearViewport = !('IntersectionObserver' in window);
    let viewer: HTMLDialogElement | undefined;
    let useHdr = Boolean(hdrSrc) && supportsHeroHdr(video);
    const activeSrc = () => (useHdr && hdrSrc ? hdrSrc : sdrSrc);

    const showVideo = () => {
      if (!reducedMotion.matches) artwork.classList.add('is-video-ready');
    };
    const fallbackToSdr = () => {
      if (useHdr) {
        useHdr = false;
        video.src = sdrSrc;
        video.load();
        if (!reducedMotion.matches && nearViewport && !viewer?.open) {
          void video.play().catch(() => artwork.classList.remove('is-video-ready'));
        }
        return;
      }
      artwork.classList.remove('is-video-ready');
    };

    video.addEventListener('playing', showVideo);
    video.addEventListener('error', fallbackToSdr);

    const applyMotionPreference = () => {
      if (viewer?.open || !nearViewport) return;
      if (reducedMotion.matches) {
        video.pause();
        artwork.classList.remove('is-video-ready');
        return;
      }
      if (!video.hasAttribute('src')) {
        video.src = activeSrc();
        video.preload = 'metadata';
      }
      void video.play().catch(() => fallbackToSdr());
    };

    if (!nearViewport) {
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        nearViewport = true;
        applyMotionPreference();
      }, { rootMargin: '160px' });
      observer.observe(video);
    }
    reducedMotion.addEventListener('change', applyMotionPreference);
    applyMotionPreference();

    if (!expand || typeof HTMLDialogElement === 'undefined') continue;
    expand.setAttribute('aria-haspopup', 'dialog');
    expand.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const dialog = document.createElement('dialog');
      viewer = dialog;
      dialog.className = 'hero-video-viewer';
      const titleId = `hero-viewer-title-${Math.random().toString(36).slice(2, 8)}`;
      dialog.setAttribute('aria-labelledby', titleId);
      dialog.innerHTML = `<div class="hero-viewer-heading"><h2 id="${titleId}">${viewerTitle}</h2>
        <button type="button" autofocus>Close</button></div>
        <video src="${activeSrc()}" poster="${posterSrc}" aria-label="${label}" preload="metadata" controls muted playsinline loop></video>`;
      const expanded = dialog.querySelector('video')!;
      expanded.addEventListener('error', () => {
        if (expanded.getAttribute('src') !== sdrSrc) {
          expanded.src = sdrSrc;
          expanded.load();
          if (!reducedMotion.matches) void expanded.play().catch(() => {});
        }
      });
      const wasPlaying = !video.paused;
      video.pause();
      if (Number.isFinite(video.currentTime)) expanded.currentTime = video.currentTime;
      document.body.append(dialog);
      dialog.querySelector('button')!.addEventListener('click', () => dialog.close());
      dialog.addEventListener('close', () => {
        expanded.pause();
        if (video.readyState && expanded.readyState) video.currentTime = expanded.currentTime;
        dialog.remove();
        viewer = undefined;
        applyMotionPreference();
        expand.focus({ preventScroll: true });
      }, { once: true });
      dialog.showModal();
      if ((wasPlaying || !reducedMotion.matches) && !reducedMotion.matches) void expanded.play().catch(() => {});
    });
  }
}

export function startMotion() {
  const headerElement = document.querySelector('.header');
  let queued = false;
  const updateHeader = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { headerElement?.classList.toggle('is-scrolled', window.scrollY > 12); queued = false; });
  };
  window.addEventListener('scroll', updateHeader, { passive: true });
  updateHeader();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.remove('is-pending'); observer.unobserve(entry.target); }
  }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
  document.querySelectorAll('.section-top, .room-grid, .airport-perk, .pickup-perk, .service-grid, .location-grid, .details-grid, .cta-inner').forEach(element => {
    element.classList.add('reveal');
    if (element.getBoundingClientRect().top > innerHeight - 40) { element.classList.add('is-pending'); observer.observe(element); }
  });
}
