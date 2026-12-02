import './contact-card.css';
import { CONTACTS, externalArrow } from './business.ts';
import { whatsappInquiryUrl } from './site.ts';

export type ContactPage = 'pickup' | 'booking';

export const CONTACT_MESSAGES: Record<ContactPage, string> = {
  pickup: 'Hi Moon Crab Siargao! I have a quick question about renting the 2023 Mitsubishi Strada GLS...',
  booking: 'Hi Moon Crab Siargao! I have a quick question about booking the KASAG room...',
};

const whatsappIcon = '<svg class="contact-wa-icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.38A9.9 9.9 0 1 0 12.04 2Zm0 18.1c-1.5 0-2.97-.4-4.25-1.16l-.3-.18-3.1.82.83-3.03-.2-.31a8.1 8.1 0 1 1 7.02 3.86Zm4.45-6.06c-.24-.12-1.44-.71-1.66-.79-.22-.08-.39-.12-.55.12-.16.24-.63.79-.77.95-.14.16-.28.18-.52.06a6.6 6.6 0 0 1-1.95-1.2 7.3 7.3 0 0 1-1.35-1.68c-.14-.24-.01-.37.1-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.55-1.32-.75-1.8-.2-.47-.4-.41-.55-.42h-.47c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.69 2.58 4.1 3.62.57.25 1.02.4 1.37.5.58.18 1.1.16 1.51.1.46-.07 1.44-.59 1.64-1.16.2-.57.2-1.06.14-1.16-.06-.1-.22-.16-.46-.28Z"/></svg>';
const phoneIcon = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/></svg>';
const mailIcon = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
const instagramIcon = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" fill="currentColor"/></svg>';
const facebookIcon = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.5H16l.5-3h-3V8.6c0-.9.3-1.5 1.6-1.5H16.7V4.4A21 21 0 0 0 14.4 4.3c-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21h3Z"/></svg>';

function formatPhone(phone: string): string {
  return phone.replace(/^(\+63)(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3 $4');
}

/** Shared "Have questions? Reach us directly" card used on /pickup and /booking. */
export function renderContactCard(page: ContactPage): string {
  const wa = whatsappInquiryUrl(CONTACT_MESSAGES[page]);
  const pill = (href: string, icon: string, label: string, contact: string, external = false) =>
    `<a class="contact-pill" data-contact="${contact}" href="${href}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${icon}<span data-no-translate>${label}</span></a>`;
  return `<section class="contact-card" id="contact" aria-labelledby="contact-title" data-contact-card="${page}">
    <div class="contact-card-copy">
      <p class="eyebrow">MOON CRAB SIARGAO</p>
      <h2 id="contact-title" data-i18n="contactTitle">Have questions? Reach us directly</h2>
    </div>
    <div class="contact-card-actions">
      <a class="contact-whatsapp" data-contact-whatsapp href="${wa}" target="_blank" rel="noopener noreferrer">${whatsappIcon}<span data-i18n="contactWhatsapp">Message us on WhatsApp</span>${externalArrow}</a>
      <div class="contact-pills">
        ${pill(`tel:${CONTACTS.phone}`, phoneIcon, formatPhone(CONTACTS.phone), 'phone')}
        ${pill(`mailto:${CONTACTS.email}`, mailIcon, CONTACTS.email, 'email')}
        ${CONTACTS.bookingEmail !== CONTACTS.email ? pill(`mailto:${CONTACTS.bookingEmail}`, mailIcon, CONTACTS.bookingEmail, 'bookingEmail') : ''}
        ${pill(CONTACTS.instagramUrl, instagramIcon, 'Instagram', 'instagramUrl', true)}
        ${pill(CONTACTS.facebookUrl, facebookIcon, 'Facebook', 'facebookUrl', true)}
      </div>
    </div>
  </section>`;
}
