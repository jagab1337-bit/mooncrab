import './house-rules.css';
import { CONTACTS, externalArrow } from './business.ts';
import { arrow, footer, header } from './site.ts';
import { applyRouteSeo } from './seo.ts';

interface HouseRule {
  num: string;
  title: string;
  body: string;
  calloutLabel?: string;
  callout?: string;
}

interface FeeRow {
  item: string;
  detail?: string;
  fee: string;
}

export const HOUSE_RULES: HouseRule[] = [
  { num: '01', title: 'Respect the island', body: 'Enjoy Siargao and treat the island with care.' },
  { num: '02', title: 'Footwear outside', body: 'Please leave your slippers, shoes, and other footwear outside and place them neatly on the shoe rack.' },
  { num: '03', title: 'No smoking inside', body: 'Please do not smoke indoors.' },
  { num: '04', title: 'Keep it tidy', body: 'Please keep the place clean and tidy.' },
  {
    num: '05',
    title: 'Bathroom cleanliness',
    body: 'Please maintain cleanliness throughout your stay, especially in the bathroom.',
    calloutLabel: 'PLEASE NOTE',
    callout: 'Do not flush toilet paper, tissues, wipes, or any other items—please use the bin instead. A <strong>₱1,500 fee</strong> will be charged if the toilet gets clogged.',
  },
  { num: '06', title: 'Save water', body: 'Every drop counts. Please use water mindfully.' },
  {
    num: '07',
    title: 'Switch off the AC',
    body: 'Please turn off the AC when you leave or when the room will be unoccupied for a while.',
    calloutLabel: 'PLEASE NOTE',
    callout: 'Housekeepers will check each room. If the AC is left on while you are away, a <strong>₱500 penalty</strong> will be charged. Proof will be presented.',
  },
  { num: '08', title: 'Kitchen courtesy', body: 'Feel free to use the kitchen. Please clean up after yourself.' },
  { num: '09', title: 'Keys & hostel items', body: 'Lost keys carry a <strong>₱500 replacement fee</strong>. Lost hostel items will be charged at their replacement cost.' },
];

const EXTRA_CLEANING_FEES: FeeRow[] = [
  { item: 'Excessive Room / Bathroom Mess', detail: 'Heavy sand/mud buildup, scattered trash, unwashed dish piles, heavily soiled bathroom', fee: '₱500 – ₱1,000' },
  { item: 'Biohazard / Heavy Spill Cleanup', detail: 'Vomit, blood, or severe spills on floors, walls, or furniture', fee: '₱1,000 – ₱1,500' },
  { item: 'Indoor Smoking / Odor Removal', detail: 'Lingering smoke/vape odor or ash indoors', fee: '₱1,500 – ₱2,500' },
  { item: 'Optional On-Demand Extra Housekeeping', detail: 'Extra cleaning or linen change for shorter stays or outside the free weekly schedule (2+ week stays)', fee: '₱350 – ₱500 / session' },
];

const LINEN_FEES: FeeRow[] = [
  { item: 'Hand Towel / Bath Mat', fee: '₱200 – ₱300' },
  { item: 'Pillowcase', fee: '₱250 – ₱350' },
  { item: 'Bath Towel', fee: '₱400 – ₱500' },
  { item: 'Pillow', fee: '₱500 – ₱800' },
  { item: 'Bed Runner', detail: 'Or actual cost if custom/woven', fee: '₱600 – ₱1,000' },
  { item: 'Bed Sheet (Fitted / Flat)', fee: '₱800 – ₱1,200' },
  { item: 'Curtains', detail: 'Per panel (or actual replacement/repair cost for pulled rods/hardware)', fee: '₱1,000 – ₱2,000' },
  { item: 'Duvet Cover / Comforter', fee: '₱1,500 – ₱2,500' },
  { item: 'Mattress Stain / Deep Extraction Cleaning', detail: 'Or actual replacement cost if ruined', fee: '₱1,500 – ₱2,500' },
];

const ITEM_FEES: FeeRow[] = [
  { item: 'Lost Room Key / Key Tag', fee: '₱500' },
  { item: 'AC / TV Remote Control', fee: '₱500 – ₱800' },
  { item: 'Glassware, Mugs, Plates, or Utensils', detail: 'Per piece', fee: '₱150 – ₱300' },
  { item: 'Cookware (Pans, Pots, Knives)', detail: 'Or actual replacement cost', fee: '₱500 – ₱1,500' },
  { item: 'Small Appliances & Bathroom Fixtures', detail: 'Kettle, lamp, fan, hairdryer, mirror, bidet/shower head', fee: 'Actual cost (typically ₱800 – ₱2,500+)' },
  { item: 'Furniture, Doors, Locks, or Walls', detail: 'Including labor/shipping', fee: 'Actual repair or replacement cost' },
];

function feeTable(rows: FeeRow[]): string {
  return `<div class="care-fee-table-wrap"><table class="care-fee-table">
    <thead><tr><th scope="col">Item / Situation</th><th scope="col" class="care-fee-amount">Fee</th></tr></thead>
    <tbody>${rows.map(row => `<tr>
      <td><span class="care-fee-item">${row.item}</span>${row.detail ? `<span class="care-fee-desc">${row.detail}</span>` : ''}</td>
      <td class="care-fee-amount">${row.fee}</td>
    </tr>`).join('')}</tbody>
  </table></div>`;
}

export function renderBookingHouseRulesCallout(): string {
  return `<section class="booking-houserules-callout" aria-labelledby="booking-houserules-title">
    <div>
      <p class="eyebrow" id="booking-houserules-title">BEFORE YOU CHECK IN</p>
      <p>Please make sure to review our house rules before checking in.</p>
    </div>
    <a class="button" href="/houserules">Review House Rules ${arrow}</a>
  </section>`;
}

export function renderHouseRules(app: HTMLElement): void {
  applyRouteSeo('/houserules');
  app.innerHTML = `${header()}<main id="main" class="houserules-main wrap">
    <header class="houserules-hero">
      <p class="eyebrow">MOON CRAB HOSTEL · SIARGAO</p>
      <h1>House <em>Rules</em></h1>
      <p class="houserules-subtitle">Make yourself at home.</p>
      <p class="houserules-lead">A few thoughtful island habits keep KASAG peaceful, fresh, and comfortable for you and every guest who follows.</p>
      <nav class="houserules-jump" aria-label="House rules sections">
        <a href="#rules">01–09 House Rules</a>
        <a href="#checkout">Check-out Policy</a>
        <a href="#care-fees">Housekeeping &amp; Care Fees</a>
        <a href="#stay-connected">Stay Connected</a>
      </nav>
    </header>

    <section class="houserules-section" id="rules" aria-labelledby="rules-heading">
      <div class="houserules-section-head">
        <p class="eyebrow">SECTION A · OUR ISLAND HOME</p>
        <h2 id="rules-heading">Nine simple <em>house rules.</em></h2>
      </div>
      <ol class="houserules-grid">
        ${HOUSE_RULES.map(rule => `<li class="houserule-card${rule.callout ? ' houserule-card-highlight' : ''}">
          <span class="houserule-num">${rule.num}</span>
          <h3>${rule.title}</h3>
          <p>${rule.body}</p>
          ${rule.callout ? `<div class="houserule-callout" role="note">${rule.calloutLabel ? `<span class="houserule-callout-label">${rule.calloutLabel}</span>` : ''}<p>${rule.callout}</p></div>` : ''}
        </li>`).join('')}
      </ol>
    </section>

    <section class="houserules-section" id="checkout" aria-labelledby="checkout-heading">
      <div class="houserules-checkout">
        <div class="houserules-checkout-time">
          <span>CHECK-OUT TIME</span>
          <strong>11:00 AM</strong>
        </div>
        <div class="houserules-checkout-copy">
          <p class="eyebrow" style="color: var(--on-dark-sage); margin-bottom: 6px;">SECTION B · CHECK-OUT POLICY</p>
          <h2 id="checkout-heading">Check-out: <em>11:00 AM</em></h2>
          <p>Late check-out is <strong>₱200 per hour</strong>, for up to 5 hours. Beyond 5 hours, a full additional day is charged.</p>
        </div>
      </div>
    </section>

    <section class="houserules-section" id="care-fees" aria-labelledby="care-fees-heading">
      <div class="houserules-section-head">
        <p class="eyebrow">SECTION C · TRANSPARENT &amp; FAIR</p>
        <h2 id="care-fees-heading">Housekeeping &amp; Additional Care Fees <em>(Only If Necessary)</em></h2>
      </div>
      <div class="houserules-care-intro">
        <p><strong>Complimentary weekly housekeeping is provided for long-term stays only (minimum of 2 weeks stay)</strong>, and normal wear and tear is always on us.</p>
        <p>Additional charges apply <strong>only if necessary</strong> for extraordinary mess, permanent stains, or damaged/missing items. Photo proof will always be presented.</p>
      </div>
      <div class="care-accordions">
        <details class="care-accordion" open>
          <summary><span>Extra Cleaning &amp; Deodorizing</span><span class="care-accordion-toggle" aria-hidden="true">+</span></summary>
          <div class="care-accordion-body">
            ${feeTable(EXTRA_CLEANING_FEES)}
          </div>
        </details>
        <details class="care-accordion" open>
          <summary><span>Linens, Bedding &amp; Soft Furnishings</span><span class="care-accordion-toggle" aria-hidden="true">+</span></summary>
          <div class="care-accordion-body">
            <p class="care-accordion-note">Applies to permanent stains from sunscreen, tanning oil, hair dye, henna, makeup, wine, or burns/tears.</p>
            ${feeTable(LINEN_FEES)}
          </div>
        </details>
        <details class="care-accordion" open>
          <summary><span>Missing or Broken Items</span><span class="care-accordion-toggle" aria-hidden="true">+</span></summary>
          <div class="care-accordion-body">
            ${feeTable(ITEM_FEES)}
          </div>
        </details>
      </div>
    </section>

    <section class="houserules-connect" id="stay-connected" aria-labelledby="stay-connected-heading">
      <p class="eyebrow">SECTION D · STAY CONNECTED</p>
      <h2 id="stay-connected-heading">Need anything during <em>your stay?</em></h2>
      <a class="houserules-phone" href="tel:${CONTACTS.phone}">0962 528 4264 (SMART)</a>
      <p class="houserules-phone-note">For cellular messaging and calls — or reach us anytime on our socials:</p>
      <div class="houserules-connect-actions">
        <a class="button" data-contact="whatsappUrl" href="${CONTACTS.whatsappUrl}" target="_blank" rel="noopener noreferrer">WhatsApp ${externalArrow}</a>
        <a class="button button-light" data-contact="instagramUrl" href="${CONTACTS.instagramUrl}" target="_blank" rel="noopener noreferrer">Instagram ${externalArrow}</a>
        <a class="button button-light" data-contact="facebookUrl" href="${CONTACTS.facebookUrl}" target="_blank" rel="noopener noreferrer">Facebook ${externalArrow}</a>
      </div>
      <p class="houserules-closing">Thank you for making Moon Crab feel like home.</p>
    </section>
  </main>${footer()}`;
}
