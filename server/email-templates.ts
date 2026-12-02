import { readFileSync } from 'node:fs';
import { DIRECT_POLICY, externalSource, hasRecordedDirectPolicy, paymentSummary, readStoredPayment } from '../shared/booking-terms.ts';
import type { BookingAgreement, BookingPayment } from '../shared/booking-terms.ts';
import type { BookingEmailKind } from '../shared/email-workflows.ts';
import type { CouponApplied } from '../shared/coupons.ts';
import { localizedPolicy, translation } from '../shared/locale-data.ts';

/** Real HTML text remains readable when an email client blocks remote images. */
export interface EmailBooking {
  id: string; name: string; email: string; phone?: string; whatsapp?: boolean;
  resource?: 'kasag' | 'pickup';
  room?: string; checkIn: string; checkOut: string; guests?: number; days?: number;
  isMooncrabGuest?: boolean; rateTier?: 'guest' | 'standard'; longTermNegotiable?: boolean;
  message: string;
  status: string; createdAt: string;
  payment?: BookingPayment; agreement?: BookingAgreement; source?: string; manual?: boolean; declineReason?: string; locale?:string;
  pricing?: {
    nights?: number; days?: number; dailyRatePhp?: number;
    isMooncrabGuest?: boolean; rateTier?: 'guest' | 'standard'; longTermNegotiable?: boolean;
    totalPhp: number; depositPhp: number; extraGuestFeePhp?: number; roomSubtotalPhp?: number;
    lineItems?: Array<{ label: string; totalPhp?: number; amountPhp?: number }>;
    coupons?: CouponApplied[]; discountPhp?: number; originalTotalPhp?: number;
  };
}

function isPickupBooking(booking: EmailBooking): boolean {
  return booking.resource === 'pickup' || booking.room === 'STRADA';
}

function rentalDays(booking: EmailBooking): number {
  return booking.days ?? booking.pricing?.days ?? Math.round((Date.parse(booking.checkOut) - Date.parse(booking.checkIn)) / 86_400_000);
}

function pickupRateSummary(booking: EmailBooking): string {
  const isGuest = Boolean(booking.isMooncrabGuest ?? (booking.rateTier ? booking.rateTier === 'guest' : booking.pricing?.isMooncrabGuest));
  const base = isGuest ? 'Moon Crab Guest Rate · ₱2,700/day' : 'Standard Rate · ₱3,000/day';
  const negotiable = Boolean(booking.longTermNegotiable ?? booking.pricing?.longTermNegotiable ?? rentalDays(booking) > 7);
  return negotiable ? `${base} · Negotiable (> 1 week)` : base;
}

export interface TemplateContacts { website: string; bookings: string; greetings: string; phone: string; whatsapp: string; instagram: string; facebook: string; maps: string }
export const EMAIL_CONTACTS: TemplateContacts = {
  website: 'https://mooncrabsiargao.com/',
  bookings: 'bookings@mooncrabsiargao.com',
  greetings: 'greetings@mooncrabsiargao.com',
  phone: '+63 962 528 4264',
  whatsapp: 'https://wa.me/639625284264',
  instagram: 'https://www.instagram.com/mooncrabsiargao/',
  facebook: 'https://www.facebook.com/share/1CsWCrqdR8/?mibextid=wwXIfr',
  maps: 'https://maps.app.goo.gl/RwCRdtYfqmGDei1e8',
};

function facebookContact(url: string): { href: string; label: string } {
  // The configured Facebook share link resolves to the Moon Crab IAO page with this Messenger ID.
  if (url === EMAIL_CONTACTS.facebook) return { href: 'https://m.me/61596234007690', label: 'Facebook Messenger' };
  return { href: url, label: new URL(url).hostname === 'm.me' ? 'Facebook Messenger' : 'Facebook' };
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}

export function firstName(name: string): string { return name.trim().split(/\s+/)[0] || 'there'; }
const peso = (value: number) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: value % 1 ? 2 : 0 }).format(value);
const date = (value: string) => new Intl.DateTimeFormat('en-PH', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' }).format(new Date(`${value}T12:00:00+08:00`));
function nights(booking: EmailBooking): number { return booking.pricing?.nights ?? Math.round((Date.parse(booking.checkOut) - Date.parse(booking.checkIn)) / 86_400_000); }

// Use the same published signature files as the Spacemail copy tool.
const signatureDocument = readFileSync(new URL('../public/email-signature/mooncrab-email-signature.html', import.meta.url), 'utf8');
const signatureHtml = signatureDocument.match(/<table\b[\s\S]*<\/table>/i)?.[0];
if (!signatureHtml) throw new Error('Mooncrab email signature table is missing');
const signatureText = readFileSync(new URL('../public/email-signature/mooncrab-email-signature.txt', import.meta.url), 'utf8').trim();

function button(label: string, href: string, primary = false): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;padding:${primary ? '13px 20px' : '10px 13px'};margin:5px 7px 5px 0;background-color:${primary ? '#472F29' : '#F7EEE3'};color:${primary ? '#F7EEE3' : '#472F29'};border:1px solid ${primary ? '#472F29' : '#937969'};border-radius:5px;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-weight:bold;font-size:${primary ? '15' : '12'}px;line-height:1.4;mso-padding-alt:0;">${escapeHtml(label)}</a>`;
}

function summary(booking: EmailBooking, owner: boolean, paymentRows?: string[][]): string {
  if (isPickupBooking(booking)) {
    const days = rentalDays(booking);
    const negotiable = Boolean(booking.longTermNegotiable ?? booking.pricing?.longTermNegotiable ?? days > 7);
    const estimatedTotal = booking.pricing
      ? (negotiable ? `${peso(booking.pricing.totalPhp)} (Negotiable — > 1 week)` : peso(booking.pricing.totalPhp))
      : 'Host quote required';
    const rows = [
      ['Vehicle', '2023 Mitsubishi Strada GLS (Red Pickup)'],
      ['Pickup date', date(booking.checkIn)],
      ['Return date', date(booking.checkOut)],
      ['Duration', `${days} ${days === 1 ? 'day' : 'days'}`],
      ['Rate tier', pickupRateSummary(booking)],
      ...(paymentRows ?? [
        ['Estimated rental total', estimatedTotal],
        ['50% deposit after agreement', booking.pricing ? peso(booking.pricing.depositPhp) : 'Based on the agreed total'],
        ['Status', 'Pending · not a confirmed reservation'],
      ]),
      ...(owner ? [['Renter', booking.name], ['Email', booking.email], ['Phone', booking.phone || 'Not supplied'], ['WhatsApp available', booking.whatsapp ? 'Yes' : 'Not indicated'], ['Submitted', new Date(booking.createdAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' }) + ' · Philippine time']] : []),
    ];
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EDE9DC" style="border-collapse:collapse;background-color:#ede9dc;color:#472F29;margin:22px 0;"><tr><td colspan="2" style="padding:17px 20px 5px;font-family:Georgia,serif;font-size:23px;color:#472F29;">Your requested Strada pickup rental</td></tr>${rows.map(([label, value]) => `<tr><td style="width:47%;padding:8px 10px 8px 20px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#716157;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:8px 20px 8px 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#472F29;vertical-align:top;word-wrap:break-word;overflow-wrap:anywhere;">${escapeHtml(value)}</td></tr>`).join('')}<tr><td colspan="2" style="padding:8px 20px 17px;font-size:10px;color:#716157;">Reference: ${escapeHtml(booking.id)}</td></tr></table>`;
  }
  const promotion = discountRows(booking);
  const rows = [
    ['Room requested', booking.room || 'KASAG'],
    ['Check-in', `${date(booking.checkIn)} · 2:00 PM`],
    ['Check-out', `${date(booking.checkOut)} · 11:00 AM`],
    ['Duration', `${nights(booking)} nights`],
    ['Guests', String(booking.guests ?? 2)],
    ...promotion,
    ...(paymentRows ?? [
      ['Estimated accommodation total', booking.pricing ? peso(booking.pricing.totalPhp) : 'Host quote required'],
      ['50% deposit after agreement', booking.pricing ? peso(booking.pricing.depositPhp) : 'Based on the agreed total'],
      ['Status', 'Pending · not a confirmed reservation'],
    ]),
    ...(owner ? [['Guest', booking.name], ['Email', booking.email], ['Phone', booking.phone || 'Not supplied on legacy request'], ['WhatsApp available', booking.whatsapp ? 'Yes' : 'Not indicated'], ['Submitted', new Date(booking.createdAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' }) + ' · Philippine time']] : []),
  ];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EDE9DC" style="border-collapse:collapse;background-color:#ede9dc;color:#472F29;margin:22px 0;"><tr><td colspan="2" style="padding:17px 20px 5px;font-family:Georgia,serif;font-size:23px;color:#472F29;">Your requested island stay</td></tr>${rows.map(([label, value]) => `<tr><td style="width:47%;padding:8px 10px 8px 20px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#716157;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:8px 20px 8px 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#472F29;vertical-align:top;word-wrap:break-word;overflow-wrap:anywhere;">${escapeHtml(value)}</td></tr>`).join('')}<tr><td colspan="2" style="padding:8px 20px 17px;font-size:10px;color:#716157;">Reference: ${escapeHtml(booking.id)}</td></tr></table>`;
}

function discountRows(booking: EmailBooking): string[][] {
  const p=booking.pricing;
  return p?.discountPhp && p.originalTotalPhp !== undefined ? [
    ['Original total',peso(p.originalTotalPhp)],
    [p.coupons?.length ? `Discount · ${p.coupons.map(c=>c.code).join(', ')}`:'Agreed discount',peso(p.discountPhp)],
  ] : [];
}

function signedEmail(subject: string, content: string, text: string, contacts: TemplateContacts = EMAIL_CONTACTS) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head><body bgcolor="#EAE4D9" style="margin:0;padding:20px 8px;background-color:#eae4d9;color:#472F29;color-scheme:light;"><table role="presentation" bgcolor="#F7EEE3" width="100%" align="center" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border-collapse:collapse;background-color:#F7EEE3;color:#472F29;"><tr><td bgcolor="#839689" style="height:6px;background-color:#839689;font-size:0;">&nbsp;</td></tr><tr><td bgcolor="#F7EEE3" style="background-color:#F7EEE3;color:#472F29;padding:25px 28px 18px;text-align:center;"><a href="${escapeHtml(contacts.website)}"><img src="${escapeHtml(`${EMAIL_CONTACTS.website}email-signature/mooncrab-logo-solid.png`)}" width="150" height="120" alt="Moon Crab Siargao logo" style="display:block;width:150px;height:120px;margin:0 auto;border:0;background-color:#F7EEE3;color:#472F29;font:14px Arial,Helvetica,sans-serif;"></a><p style="font-family:Arial,Helvetica,sans-serif;font-size:10px;letter-spacing:2px;color:#716157;">MOON CRAB SIARGAO</p></td></tr><tr><td bgcolor="#F7EEE3" style="background-color:#F7EEE3;padding:0 28px 24px;font-family:Arial,Helvetica,sans-serif;color:#472F29;font-size:14px;line-height:1.75;word-wrap:break-word;overflow-wrap:anywhere;">${content}</td></tr><tr><td bgcolor="#F7EEE3" style="background-color:#F7EEE3;color:#472F29;padding:0 6px 20px;">${signatureHtml}</td></tr></table></body></html>`;
  return { subject, html, text: `${text}\n\n${signatureText}` };
}

export function notificationTestEmail() {
  const text = 'This test was sent from your Moon Crab notification settings.';
  return signedEmail('Moon Crab booking notification test', `<p>${text}</p>`, text);
}

function directPolicy(booking: EmailBooking, owner = false) {
  if (!hasRecordedDirectPolicy(booking.agreement?.version)) return { html: '', text: '' };
  const locale=owner?'en':booking.locale??'en';
  const [deposit,cancellation]=localizedPolicy(locale, booking.agreement?.version);
  const label=locale==='en'?'Booking and Cancellation Policy for This Reservation':translation(locale,'policy');
  const text = `${label}\n${deposit}\n${cancellation}\nFor assistance, please contact our team through WhatsApp.`;
  return { text, html: `<p lang="${escapeHtml(locale)}"${locale==='ar'?' dir="rtl"':''}><strong>${escapeHtml(label)}</strong><br>${escapeHtml(deposit)}<br>${escapeHtml(cancellation)}</p><p>For assistance, please contact our team through WhatsApp.</p>` };
}

function confirmedEmail(booking: EmailBooking, contacts: TemplateContacts) {
  const recordedPayment = readStoredPayment(booking.payment);
  if (booking.status !== 'confirmed' || externalSource(booking.source) || !recordedPayment) throw new Error('A confirmed direct reservation and agreed total are required.');
  const pickup = isPickupBooking(booking);
  const { totalCents, receivedCents } = recordedPayment;
  const money = (cents: number) => peso(cents / 100);
  const payment = paymentSummary(recordedPayment, DIRECT_POLICY.depositPercent);
  const rows = [
    [pickup ? 'Renter name' : 'Guest name', booking.name],
    [pickup ? 'Rental total' : 'Accommodation total', money(totalCents)],
    ['Required deposit (50%)', money(payment.deposit!)],
    ['Payment received', receivedCents === null ? 'No payment recorded' : money(receivedCents)],
    ['Deposit outstanding', money(payment.depositOutstanding!)], ['Remaining balance', money(payment.balance)],
    ['Payment status', payment.status],
  ];
  const subject = pickup
    ? '🚗 Your Moon Crab Siargao Pickup Rental Is Confirmed!'
    : '🌙🦀 Your Moon Crab Siargao Booking Is Confirmed!';
  const policy = directPolicy(booking);
  const facebook = facebookContact(contacts.facebook);
  const intro = pickup
    ? 'We’re excited to confirm your upcoming 2023 Mitsubishi Strada GLS pickup rental with Moon Crab Siargao! We’ll coordinate handover in General Luna and help you hit the road smoothly.'
    : 'We’re excited to confirm your upcoming stay at Moon Crab Siargao! Thank you for choosing us as your island home. We look forward to welcoming you to Siargao.';
  const paymentNote = payment.depositOutstanding ? 'Please contact us on WhatsApp to coordinate your outstanding deposit.' : '';
  const heading = pickup ? 'Your Strada Pickup Rental Is Confirmed! 🚗' : 'Your Island Stay Is Confirmed! 🌙🦀';
  const content = `<h1 style="font-family:Georgia,serif;font-size:31px;font-weight:normal;line-height:1.2;">${heading}</h1><p>Hi ${escapeHtml(firstName(booking.name))},</p><p>${intro}</p>${summary(booking, false, rows)}${paymentNote ? `<p>${paymentNote}</p>` : ''}${policy.html}<p>${button('Chat With Us on WhatsApp', contacts.whatsapp, true)}<br>${button(facebook.label, facebook.href)}${button('Instagram', contacts.instagram)}</p>`;
  const details = pickup
    ? [
      `Booking reference: ${booking.id}`,
      'Vehicle: 2023 Mitsubishi Strada GLS (Red Pickup)',
      `Pickup date: ${date(booking.checkIn)}`,
      `Return date: ${date(booking.checkOut)}`,
      `Duration: ${rentalDays(booking)} ${rentalDays(booking) === 1 ? 'day' : 'days'}`,
      `Rate tier: ${pickupRateSummary(booking)}`,
    ]
    : [
      `Booking reference: ${booking.id}`, `Room: ${booking.room || 'KASAG'}`,
      `Check-in: ${date(booking.checkIn)} · 2:00 PM`, `Check-out: ${date(booking.checkOut)} · 11:00 AM`,
      `Nights: ${nights(booking)}`, `Guests: ${booking.guests ?? 2}`,
    ];
  const text = [
    `Hi ${firstName(booking.name)},`, intro,
    ...details,
    ...[...discountRows(booking), ...rows].map(([label, value]) => `${label}: ${value}`),
    paymentNote, policy.text, `WhatsApp: ${contacts.whatsapp}`, `${facebook.label}: ${facebook.href}`, `Instagram: ${contacts.instagram}`,
  ].filter(Boolean).join('\n\n');
  return signedEmail(subject, content, text, contacts);
}

function declinedEmail(booking: EmailBooking, contacts: TemplateContacts) {
  if (booking.status !== 'declined' || booking.manual || externalSource(booking.source)) throw new Error('A declined website request is required.');
  const pickup = isPickupBooking(booking);
  const subject = pickup
    ? 'Update Regarding Your Moon Crab Siargao Pickup Request'
    : 'Update Regarding Your Moon Crab Siargao Booking Request';
  const greeting = `Hi ${firstName(booking.name)},`;
  const intro = pickup
    ? 'Thank you for your interest in renting our 2023 Mitsubishi Strada GLS pickup at Moon Crab Siargao. We’re unable to confirm your request for the selected dates. We’re sorry for the inconvenience and would be happy to help you check other available dates.'
    : 'Thank you for your interest in staying with us at Moon Crab Siargao. We’re unable to confirm your request for the selected dates. We’re sorry for the inconvenience and would be happy to help you find another stay.';
  const reason = booking.declineReason ? `Note from your host: ${booking.declineReason}` : '';
  const facebook = facebookContact(contacts.facebook);
  const heading = pickup ? 'An update on your pickup request' : 'An update on your stay request';
  const html = `<h1 style="font-family:Georgia,serif;font-size:30px;line-height:1.2;color:#472F29;">${heading}</h1><p>${escapeHtml(greeting)}</p><p>${intro}</p>${summary(booking, false, [['Status', 'Request declined']])}${reason ? `<p>${escapeHtml(reason).replace(/\n/g, '<br>')}</p>` : ''}<p>${button('Chat With Us on WhatsApp', contacts.whatsapp, true)}<br>${button(facebook.label, facebook.href)}${button('Instagram', contacts.instagram)}</p>`;
  const detailsText = pickup
    ? `Reference: ${booking.id}\nVehicle: 2023 Mitsubishi Strada GLS (Red Pickup)\nPickup date: ${date(booking.checkIn)}\nReturn date: ${date(booking.checkOut)}\nDuration: ${rentalDays(booking)} ${rentalDays(booking) === 1 ? 'day' : 'days'}\nRate tier: ${pickupRateSummary(booking)}`
    : `Reference: ${booking.id}\nRoom: ${booking.room || 'KASAG'}\nCheck-in: ${date(booking.checkIn)}\nCheck-out: ${date(booking.checkOut)}\nGuests: ${booking.guests ?? 2}`;
  const text = [greeting, intro, detailsText, reason, `WhatsApp: ${contacts.whatsapp}`, `${facebook.label}: ${facebook.href}`, `Instagram: ${contacts.instagram}`].filter(Boolean).join('\n\n');
  return signedEmail(subject, html, text, contacts);
}

function cancelledEmail(booking: EmailBooking, contacts: TemplateContacts) {
  if (booking.status !== 'cancelled' || externalSource(booking.source)) throw new Error('A cancelled direct reservation is required.');
  const pickup = isPickupBooking(booking);
  const subject = pickup
    ? 'Your Moon Crab Siargao Pickup Rental Has Been Cancelled'
    : 'Your Moon Crab Siargao Stay Has Been Cancelled';
  const greeting = `Hi ${firstName(booking.name)},`;
  const intro = pickup
    ? 'This email confirms that your 2023 Mitsubishi Strada GLS pickup rental at Moon Crab Siargao has been cancelled.'
    : 'This email confirms that your reservation at Moon Crab Siargao has been cancelled.';
  const refund = 'If you made a payment, please contact us on WhatsApp about any refund under the terms for your reservation.';
  const facebook = facebookContact(contacts.facebook);
  const heading = pickup ? 'Your pickup rental has been cancelled' : 'Your stay has been cancelled';
  const html = `<h1 style="font-family:Georgia,serif;font-size:30px;line-height:1.2;">${heading}</h1><p>${escapeHtml(greeting)}</p><p>${intro}</p>${summary(booking, false, [['Status', 'Cancelled']])}<p>${refund}</p><p>${button('Chat With Us on WhatsApp', contacts.whatsapp, true)}<br>${button(facebook.label, facebook.href)}</p>`;
  const detailsText = pickup
    ? `Reference: ${booking.id}\nVehicle: 2023 Mitsubishi Strada GLS (Red Pickup)\nPickup date: ${date(booking.checkIn)}\nReturn date: ${date(booking.checkOut)}\nDuration: ${rentalDays(booking)} ${rentalDays(booking) === 1 ? 'day' : 'days'}`
    : `Reference: ${booking.id}\nRoom: ${booking.room || 'KASAG'}\nCheck-in: ${date(booking.checkIn)}\nCheck-out: ${date(booking.checkOut)}`;
  const text = [greeting, intro, detailsText, refund,
    `WhatsApp: ${contacts.whatsapp}`, `${facebook.label}: ${facebook.href}`].join('\n\n');
  return signedEmail(subject, html, text, contacts);
}

export function bookingEmail(booking: EmailBooking, kind: BookingEmailKind, contacts: TemplateContacts = EMAIL_CONTACTS): { subject: string; html: string; text: string } {
  if (kind === 'confirmation') return confirmedEmail(booking, contacts);
  if (kind === 'decline') return declinedEmail(booking, contacts);
  if (kind === 'cancellation') return cancelledEmail(booking, contacts);
  const owner = kind === 'owner';
  const pickup = isPickupBooking(booking);
  const policy = directPolicy(booking, owner);
  const facebook = facebookContact(contacts.facebook);
  const adminRecordUrl = `https://mooncrabsiargao.com/admin#request-${encodeURIComponent(booking.id)}`;
  const safeName = booking.name.replace(/[\r\n]+/g, ' ');
  const subject = pickup
    ? (owner ? `🚗 New Moon Crab Pickup Rental Request — ${safeName}` : '🚗 Your Moon Crab Siargao Pickup Rental Request — Next Steps')
    : (owner ? `🌙 New Moon Crab Booking Request — ${safeName}` : '🌙 Your Moon Crab Siargao Booking Request — Next Steps');
  const greeting = owner
    ? (pickup ? 'A new Strada pickup rental request.' : 'A new island stay request.')
    : `Hi ${escapeHtml(firstName(booking.name))},`;
  const intro = pickup
    ? (owner
      ? '<p>A direct 2023 Mitsubishi Strada GLS pickup rental request has been saved. Review it in your secure dashboard, verify guest rate eligibility if applicable, agree the final total, and record any payment you’ve verified in your bank account. This request has not reserved the pickup.</p>'
      : '<p>Thank you for requesting our red <strong>2023 Mitsubishi Strada GLS</strong> pickup at Moon Crab Siargao! 🚗 We’ve received your rental request and look forward to helping you explore the island at your own pace.</p><p><strong>To finish your reservation, please click the WhatsApp button below to chat with our team.</strong> We’ll confirm availability and finalize your pickup details.</p>')
    : (owner
      ? '<p>A direct booking request has been saved. Review it in your secure dashboard, agree the final total, and record any payment you’ve verified in your bank account. This request has not reserved the room.</p>'
      : '<p>Thank you for inquiring about your stay at Moon Crab Siargao! 🌙🦀 We’ve received your booking request and look forward to helping you plan your island days.</p><p><strong>To finish your booking, please click the WhatsApp button below to chat with our team.</strong> We’ll confirm availability and finalize the details of your stay.</p>');
  const days = pickup ? rentalDays(booking) : 0;
  const negotiable = pickup && Boolean(booking.longTermNegotiable ?? booking.pricing?.longTermNegotiable ?? days > 7);
  const whatsappText = pickup
    ? `Hi Moon Crab! I’m ${firstName(booking.name)}. I requested the 2023 Mitsubishi Strada GLS pickup for ${booking.checkIn} to ${booking.checkOut} (${days} ${days === 1 ? 'day' : 'days'}, ${pickupRateSummary(booking)}${booking.pricing ? `, estimated ${peso(booking.pricing.totalPhp)}${negotiable ? ' — Negotiable' : ''}` : ''}). Could you help confirm availability?`
    : `Hi Moon Crab, I’m ${firstName(booking.name)}. I requested ${booking.room || 'KASAG'} for ${booking.checkIn} to ${booking.checkOut}${booking.pricing ? `, estimated ${peso(booking.pricing.totalPhp)}` : ''}. Could you help confirm the details?`;
  const controls = owner
    ? button('View booking in dashboard', adminRecordUrl, true)
    : `${button('Chat With Us on WhatsApp', `${contacts.whatsapp}?text=${encodeURIComponent(whatsappText)}`, true)}<p style="font-size:11px;margin:5px 0 20px;color:#716157;">WhatsApp, calls &amp; SMS: ${escapeHtml(contacts.phone)}.</p><p style="margin-bottom:5px;">Prefer another way to reach us?</p>${button(facebook.label, facebook.href)}${button('Instagram', contacts.instagram)}`;
  const note = owner
    ? (pickup
      ? '<p style="font-size:11px;color:#716157;">Use the dashboard (Strada Pickup tab) to confirm or decline. Confirming rechecks availability, blocks the pickup’s dates, and queues the renter’s official confirmation email.</p>'
      : '<p style="font-size:11px;color:#716157;">Use the dashboard to confirm or decline. Confirming rechecks availability, blocks the stay’s nights, and queues the guest’s official email.</p>')
    : '<p style="font-size:12px;">Your reservation is not yet confirmed. A 50% deposit of the agreed total is required, and we verify payments manually.</p><p style="font-size:11px;line-height:1.6;color:#716157;">This is an automated email. Please do not reply to this message. To contact our team, use the WhatsApp, Facebook, or Instagram buttons above.</p>';
  const eyebrow = pickup
    ? (owner ? 'NEW PICKUP RENTAL INQUIRY' : 'YOUR ISLAND RIDE IS ONE STEP CLOSER 🌴')
    : (owner ? 'NEW DIRECT BOOKING INQUIRY' : 'YOUR ISLAND STAY IS ONE STEP CLOSER 🌴');
  const content = `<p style="font-size:11px;letter-spacing:1.5px;color:#52695a;">${eyebrow}</p><h1 style="font-family:Georgia,serif;font-size:31px;font-weight:normal;line-height:1.2;margin:16px 0;">${greeting}</h1>${intro}${summary(booking, owner)}${owner && booking.message ? `<p><strong>${pickup ? 'Renter notes' : 'Guest notes'}</strong><br>${escapeHtml(booking.message).replace(/\n/g, '<br>')}</p>` : ''}${controls}${note}${policy.html}`;
  const text = pickup
    ? [
      owner ? 'NEW MOON CRAB SIARGAO PICKUP RENTAL REQUEST' : `Hi ${firstName(booking.name)},`,
      owner ? 'A pending 2023 Mitsubishi Strada GLS pickup request has been saved. It does not reserve the vehicle.' : 'Thank you for your 2023 Mitsubishi Strada GLS pickup rental request. To finish your reservation, please chat with our team on WhatsApp.',
      `Reference: ${booking.id}`,
      'Vehicle: 2023 Mitsubishi Strada GLS (Red Pickup)',
      `Pickup date: ${booking.checkIn}`,
      `Return date: ${booking.checkOut}`,
      `Duration: ${days} ${days === 1 ? 'day' : 'days'}`,
      `Rate tier: ${pickupRateSummary(booking)}`,
      `Estimated rental total: ${booking.pricing ? `${peso(booking.pricing.totalPhp)}${negotiable ? ' (Negotiable — > 1 week)' : ''}` : 'Host quote required'}`,
      `50% deposit after agreement: ${booking.pricing ? peso(booking.pricing.depositPhp) : 'Based on the agreed total'}`,
      'Status: Pending. Your reservation is not yet confirmed.',
      ...(owner ? [`Renter: ${booking.name}`, `Email: ${booking.email}`, `Phone: ${booking.phone || 'Not supplied'}`, `WhatsApp: ${booking.whatsapp ? 'Yes' : 'Not indicated'}`, `Submitted: ${booking.createdAt}`, `Notes: ${booking.message}`, `Dashboard: ${adminRecordUrl}`] : []),
      `WhatsApp: ${contacts.whatsapp}`, `${facebook.label}: ${facebook.href}`, `Instagram: ${contacts.instagram}`,
      'A 50% deposit of the agreed total is required. We verify payments manually.',
      ...(policy.text ? [policy.text] : []),
      ...(owner ? [] : ['This is an automated email. Please do not reply. Contact us using the links above.']),
    ].join('\n\n')
    : [
      owner ? 'NEW MOON CRAB SIARGAO BOOKING REQUEST' : `Hi ${firstName(booking.name)},`,
      owner ? 'A pending request has been saved. It does not reserve the room.' : 'Thank you for your booking request. To finish your booking, please chat with our team on WhatsApp.',
      `Reference: ${booking.id}`, `Room: ${booking.room || 'KASAG'}`, `Check-in: ${booking.checkIn} · 2:00 PM`, `Check-out: ${booking.checkOut} · 11:00 AM`, `Nights: ${nights(booking)}`, `Guests: ${booking.guests ?? 2}`,
      `Estimated accommodation total: ${booking.pricing ? peso(booking.pricing.totalPhp) : 'Host quote required'}`,
      ...discountRows(booking).map(([label,value])=>`${label}: ${value}`),
      `50% deposit after agreement: ${booking.pricing ? peso(booking.pricing.depositPhp) : 'Based on the agreed total'}`,
      'Status: Pending. Your reservation is not yet confirmed.',
      ...(owner ? [`Guest: ${booking.name}`, `Email: ${booking.email}`, `Phone: ${booking.phone || 'Not supplied'}`, `WhatsApp: ${booking.whatsapp ? 'Yes' : 'Not indicated'}`, `Submitted: ${booking.createdAt}`, `Notes: ${booking.message}`, `Dashboard: ${adminRecordUrl}`] : []),
      `WhatsApp: ${contacts.whatsapp}`, `${facebook.label}: ${facebook.href}`, `Instagram: ${contacts.instagram}`,
      'A 50% deposit of the agreed total is required. We verify payments manually.',
      ...(policy.text ? [policy.text] : []),
      ...(owner ? [] : ['This is an automated email. Please do not reply. Contact us using the links above.']),
    ].join('\n\n');
  return signedEmail(subject, content, text, contacts);
}
