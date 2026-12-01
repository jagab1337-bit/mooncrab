import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';

const outPaths = [
  '/home/antigravity/Moon_Crab_House_Rules_A4_Updated.pdf',
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/d4e9244b-86bd-4764-88ab-39be53ad8525/Moon_Crab_House_Rules_A4_Updated.pdf',
];

function makeQrDataUri(text, size = 10) {
  // High error correction (-l H, 30%) guarantees crisp scannability with centered icon badges.
  const png = execFileSync('qrencode', [
    '-t', 'PNG',
    '-s', String(size),
    '-m', '2',
    '-l', 'H',
    '--foreground=2B1D19',
    '--background=FFFFFF',
    '-o', '-',
    text,
  ]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

async function fileDataUri(filePath, mime = 'image/png') {
  const buf = await fs.readFile(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

const logoUri = await fileDataUri('public/images/mooncrab-logo.png', 'image/png');
const qrHouseRules = makeQrDataUri('https://mooncrabsiargao.com/houserules', 10);
const qrWhatsApp = makeQrDataUri('https://wa.me/639625284264', 10);
const qrFacebook = makeQrDataUri('https://www.facebook.com/share/1CsWCrqdR8/?mibextid=wwXIfr', 10);
const qrInstagram = makeQrDataUri('https://www.instagram.com/mooncrabsiargao/', 10);

// Real Guest Wi-Fi QR supplied locally via WIFI_QR_PATH (never committed to git or public/).
const wifiQrPath = process.env.WIFI_QR_PATH;
const qrWifi = wifiQrPath ? await fileDataUri(wifiQrPath, 'image/png') : null;

// Self-hosted Cormorant Garamond & Lekton fonts for crisp offline print typography.
const fontDir = 'node_modules/@fontsource';
const serif400 = await fileDataUri(path.join(fontDir, 'cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2'), 'font/woff2');
const serif500 = await fileDataUri(path.join(fontDir, 'cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2'), 'font/woff2');
const serifItalic = await fileDataUri(path.join(fontDir, 'cormorant-garamond/files/cormorant-garamond-latin-400-italic.woff2'), 'font/woff2');
const mono400 = await fileDataUri(path.join(fontDir, 'lekton/files/lekton-latin-400-normal.woff2'), 'font/woff2');

const leftRules = [
  { num: '01', title: 'Respect the island', body: 'Enjoy Siargao and treat the island with care.' },
  { num: '02', title: 'Footwear outside', body: 'Please leave your slippers, shoes, and other footwear outside and place them neatly on the shoe rack.' },
  { num: '03', title: 'No smoking inside', body: 'Please do not smoke indoors.' },
  { num: '04', title: 'Keep it tidy', body: 'Please keep the place clean and tidy.' },
  {
    num: '05',
    title: 'Bathroom cleanliness',
    body: 'Please maintain cleanliness throughout your stay, especially in the bathroom.',
    noteLabel: 'PLEASE NOTE',
    note: 'Do not flush toilet paper, tissues, wipes, or any other items—please use the bin instead. A <strong>₱1,500 fee</strong> will be charged if the toilet gets clogged.',
  },
];

const rightRules = [
  { num: '06', title: 'Save water', body: 'Every drop counts. Please use water mindfully.' },
  {
    num: '07',
    title: 'Switch off the AC',
    body: 'Please turn off the AC when you leave or when the room will be unoccupied for a while.',
    noteLabel: 'PLEASE NOTE',
    note: 'Housekeepers will check each room. If the AC is left on while you are away, a <strong>₱500 penalty</strong> will be charged. Proof will be presented.',
  },
  { num: '08', title: 'Kitchen courtesy', body: 'Feel free to use the kitchen. Please clean up after yourself.' },
  { num: '09', title: 'Keys & hostel items', body: 'Lost keys carry a <strong>₱500 replacement fee</strong>. Lost hostel items will be charged at their replacement cost.' },
];

const icons = {
  web: `<svg viewBox="0 0 24 24" fill="none" stroke="#472F29" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9" fill="#F7EEE3"/><path d="M3.5 12h17"/><path d="M12 3a13.5 13.5 0 0 1 3.6 9 13.5 13.5 0 0 1-3.6 9 13.5 13.5 0 0 1-3.6-9A13.5 13.5 0 0 1 12 3Z"/></svg>`,
  whatsapp: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10.5" fill="#25D366"/><path fill="#FFFFFF" d="M16.9 14.3c-.26-.13-1.56-.77-1.8-.86-.24-.09-.42-.13-.6.13-.17.26-.68.86-.83 1.03-.15.18-.31.2-.57.07-.26-.13-1.12-.41-2.13-1.31-.79-.7-1.32-1.57-1.47-1.83-.15-.26-.02-.4.11-.53.12-.12.26-.31.4-.46.13-.15.17-.26.26-.44.09-.18.04-.33-.02-.46-.07-.13-.6-1.44-.82-1.97-.22-.52-.44-.45-.6-.46h-.51c-.18 0-.46.07-.7.33-.24.26-.92.9-.92 2.2s.94 2.55 1.07 2.73c.13.18 1.86 2.84 4.5 3.98.63.27 1.12.43 1.5.55.63.2 1.21.17 1.66.1.51-.08 1.56-.64 1.78-1.25.22-.62.22-1.14.15-1.25-.07-.11-.24-.18-.51-.31Z"/></svg>`,
  facebook: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10.5" fill="#1877F2"/><path fill="#FFFFFF" d="M13.55 19.5v-6.75h2.27l.34-2.63h-2.61V8.44c0-.76.21-1.28 1.3-1.28h1.39V4.81c-.24-.03-1.07-.1-2.03-.1-2.01 0-3.39 1.23-3.39 3.48v1.93H8.55v2.63h2.27v6.75h2.73Z"/></svg>`,
  instagram: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="igGrad" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#FEDA75"/><stop offset="30%" stop-color="#FA7E1E"/><stop offset="60%" stop-color="#D62976"/><stop offset="100%" stop-color="#4F5BD5"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#igGrad)"/><rect x="6" y="6" width="12" height="12" rx="3.4" fill="none" stroke="#FFFFFF" stroke-width="1.8"/><circle cx="12" cy="12" r="2.9" fill="none" stroke="#FFFFFF" stroke-width="1.8"/><circle cx="15.8" cy="8.2" r="1" fill="#FFFFFF"/></svg>`,
};

function renderRule(rule) {
  return `<article class="rule-row">
    <span class="rule-num">${rule.num}</span>
    <div class="rule-content">
      <h3 class="rule-title">${rule.title}</h3>
      <p class="rule-body">${rule.body}</p>
      ${rule.note ? `<div class="rule-note"><span class="rule-note-label">${rule.noteLabel}</span><p>${rule.note}</p></div>` : ''}
    </div>
  </article>`;
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  @page { size: A4 portrait; margin: 0; }
  @font-face { font-family: 'Cormorant Garamond'; font-weight: 400; font-style: normal; src: url('${serif400}') format('woff2'); }
  @font-face { font-family: 'Cormorant Garamond'; font-weight: 500; font-style: normal; src: url('${serif500}') format('woff2'); }
  @font-face { font-family: 'Cormorant Garamond'; font-weight: 400; font-style: italic; src: url('${serifItalic}') format('woff2'); }
  @font-face { font-family: 'Lekton'; font-weight: 400; font-style: normal; src: url('${mono400}') format('woff2'); }

  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 210mm;
    height: 297mm;
    overflow: hidden;
    background: #F7EEE3;
    color: #472F29;
    font-family: -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .sheet {
    width: 210mm;
    height: 297mm;
    padding: 11mm 14mm 10mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  /* Header */
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8mm;
    padding-bottom: 4.5mm;
    border-bottom: 0.75pt solid #D8CBB9;
  }
  .top-brand {
    display: flex;
    align-items: center;
    gap: 5.5mm;
  }
  .top-logo {
    width: 22mm;
    height: auto;
    display: block;
    object-fit: contain;
  }
  .top-eyebrow {
    font-family: 'Lekton', monospace;
    font-size: 7.5pt;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #556B5D;
    margin-bottom: 0.8mm;
  }
  .top-title h1 {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-weight: 500;
    font-size: 27pt;
    line-height: 0.96;
    color: #472F29;
  }
  .top-title .sub {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-style: italic;
    font-size: 13pt;
    color: #556B5D;
    margin-top: 0.8mm;
  }

  /* Clean 2-Column Editorial House Rules List (Zero Clutter) */
  .rules-columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 0 9mm;
    margin-top: 3.5mm;
    position: relative;
  }
  .rules-col {
    display: flex;
    flex-direction: column;
  }
  .rules-col-left {
    padding-right: 4.5mm;
    border-right: 0.65pt solid #DDD1C0;
  }
  .rules-col-right {
    padding-left: 0.5mm;
  }

  .rule-row {
    display: grid;
    grid-template-columns: 7.5mm minmax(0, 1fr);
    gap: 2.2mm;
    padding: 2.9mm 0;
    border-bottom: 0.55pt solid #E3D8C8;
    align-items: start;
  }
  .rule-row:last-child {
    border-bottom: 0;
  }
  .rule-num {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-style: italic;
    font-weight: 500;
    font-size: 11pt;
    line-height: 1.2;
    color: #8D7530;
    padding-top: 0.6mm;
  }
  .rule-title {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 13.2pt;
    font-weight: 500;
    line-height: 1.12;
    color: #472F29;
    margin-bottom: 0.8mm;
  }
  .rule-body {
    font-size: 8.4pt;
    line-height: 1.42;
    color: #5E4B44;
  }
  .rule-body strong {
    color: #472F29;
    font-weight: 600;
  }

  /* Editorial PLEASE NOTE Callout Box (Matching Reference Screenshot) */
  .rule-note {
    margin-top: 2.1mm;
    padding: 2.1mm 2.8mm;
    border-left: 2.2pt solid #8D7530;
    border-radius: 1.4mm;
    background: #EFE4D4;
  }
  .rule-note-label {
    display: block;
    font-family: 'Lekton', monospace;
    font-size: 6.7pt;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #7A6425;
    margin-bottom: 0.7mm;
  }
  .rule-note p {
    font-size: 7.8pt;
    line-height: 1.38;
    color: #472F29;
  }
  .rule-note strong {
    color: #472F29;
    font-weight: 700;
  }

  /* Check-out Bar */
  .checkout-bar {
    margin-top: 3.5mm;
    background: #472F29;
    color: #F7EEE3;
    border-radius: 2.8mm;
    padding: 3.2mm 5mm;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6mm;
  }
  .checkout-left {
    display: flex;
    flex-direction: column;
    padding-right: 5mm;
    border-right: 0.6pt solid rgba(247, 238, 227, 0.25);
    white-space: nowrap;
  }
  .checkout-left small {
    font-family: 'Lekton', monospace;
    font-size: 6.8pt;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #DEB52D;
    margin-bottom: 0.4mm;
  }
  .checkout-left strong {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-weight: 500;
    font-size: 18pt;
    line-height: 1;
    color: #F7EEE3;
  }
  .checkout-right {
    font-size: 8.3pt;
    line-height: 1.42;
    color: #E7DBD0;
    flex: 1;
  }
  .checkout-right strong {
    color: #DEB52D;
    font-weight: 600;
  }

  /* Full House Rules & Care Guide Callout (QR + Direct Link) */
  .guide-callout {
    margin-top: 3.2mm;
    background: #EAF0EB;
    border: 0.75pt solid #B8C8BE;
    border-radius: 2.8mm;
    padding: 3.2mm 4.5mm;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 5mm;
  }
  .guide-copy h2 {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 12.6pt;
    font-weight: 500;
    color: #472F29;
    margin-bottom: 0.8mm;
  }
  .guide-copy p {
    font-size: 7.9pt;
    line-height: 1.4;
    color: #472F29;
  }
  .guide-url {
    display: inline-block;
    margin-top: 1.4mm;
    font-family: 'Lekton', monospace;
    font-size: 7.9pt;
    font-weight: 700;
    letter-spacing: 0.03em;
    color: #472F29;
    text-decoration: none;
    background: #FFFFFF;
    padding: 0.8mm 2.4mm;
    border-radius: 1.3mm;
    border: 0.65pt solid #839689;
  }

  /* QR Frame with Crisp Centered Icon Badge */
  .qr-frame {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #FFFFFF;
    border: 0.65pt solid #D9CEBE;
    border-radius: 2.2mm;
    padding: 1.6mm;
    flex-shrink: 0;
  }
  .qr-frame img {
    display: block;
    image-rendering: pixelated;
  }
  .qr-frame-lg img {
    width: 22.5mm;
    height: 22.5mm;
  }
  .qr-frame-sm img {
    width: 19.5mm;
    height: 19.5mm;
  }
  .qr-center-badge {
    position: absolute;
    width: 5.4mm;
    height: 5.4mm;
    background: #FFFFFF;
    border-radius: 1.4mm;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0.65mm;
    box-shadow: 0 0 0 0.7pt #FFFFFF;
  }
  .qr-frame-lg .qr-center-badge {
    width: 6mm;
    height: 6mm;
  }
  .qr-center-badge svg {
    width: 100%;
    height: 100%;
    display: block;
  }

  /* Bottom 4-QR Strip & Stay Connected Footer */
  .connect-strip {
    margin-top: 3.2mm;
    padding-top: 3mm;
    border-top: 0.75pt solid #D8CBB9;
  }
  .qr-row {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 3.2mm;
    margin-bottom: 2.8mm;
  }
  .qr-item {
    background: #FCF8F2;
    border: 0.65pt solid #DFD3C3;
    border-radius: 2.4mm;
    padding: 2.4mm 2mm;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1.2mm;
  }
  .qr-wifi-slot {
    width: 19.5mm;
    height: 19.5mm;
    border: 0.8pt dashed #B7B09E;
    border-radius: 1.5mm;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 6.5pt;
    line-height: 1.25;
    color: #6E5A52;
    padding: 1.5mm;
    background: #F7EEE3;
  }
  .qr-label {
    font-family: 'Lekton', monospace;
    font-size: 7.2pt;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #472F29;
    font-weight: 700;
  }
  .qr-sub {
    font-size: 6.7pt;
    color: #6E5A52;
  }

  .footer-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4mm;
    padding-top: 1.5mm;
  }
  .footer-phone {
    font-size: 8.3pt;
    color: #472F29;
  }
  .footer-phone strong {
    font-family: 'Lekton', monospace;
    font-size: 8.8pt;
    letter-spacing: 0.04em;
  }
  .footer-thanks {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-style: italic;
    font-size: 11.5pt;
    color: #556B5D;
  }
</style>
</head>
<body>
  <div class="sheet">
    <header class="top">
      <div class="top-brand">
        <img class="top-logo" src="${logoUri}" alt="Moon Crab Hostel · Siargao" />
        <div class="top-title">
          <p class="top-eyebrow">MOON CRAB HOSTEL · GENERAL LUNA, SIARGAO</p>
          <h1>House Rules</h1>
          <p class="sub">Make yourself at home.</p>
        </div>
      </div>
    </header>

    <section class="rules-columns" aria-label="House Rules">
      <div class="rules-col rules-col-left">
        ${leftRules.map(renderRule).join('')}
      </div>
      <div class="rules-col rules-col-right">
        ${rightRules.map(renderRule).join('')}
      </div>
    </section>

    <section class="checkout-bar" aria-label="Check-out Policy">
      <div class="checkout-left">
        <small>Check-out Time</small>
        <strong>11:00 AM</strong>
      </div>
      <div class="checkout-right">
        Late check-out is <strong>₱200 per hour</strong>, for up to 5 hours. Beyond 5 hours, a full additional day is charged.
      </div>
    </section>

    <section class="guide-callout" aria-label="Complete House Rules and Care Guide">
      <div class="guide-copy">
        <h2>Scan the QR code or visit online for our full House Rules &amp; Care Guide</h2>
        <p><strong>Complimentary weekly housekeeping is provided for long-term stays only (minimum of 2 weeks stay)</strong>, and normal wear and tear is always on us. Scan the QR code or visit the link below for our full house rules, care guide &amp; transparent fee schedule (applied only if necessary, with photo proof).</p>
        <a class="guide-url" href="https://mooncrabsiargao.com/houserules">https://mooncrabsiargao.com/houserules</a>
      </div>
      <div class="qr-frame qr-frame-lg">
        <img src="${qrHouseRules}" alt="QR code for https://mooncrabsiargao.com/houserules" />
        <span class="qr-center-badge" aria-hidden="true">${icons.web}</span>
      </div>
    </section>

    <footer class="connect-strip">
      <div class="qr-row">
        <div class="qr-item">
          <div class="qr-frame qr-frame-sm">
            ${qrWifi ? `<img src="${qrWifi}" alt="Guest Wi-Fi QR code" />` : `<div class="qr-wifi-slot">Guest Wi-Fi QR<br/>(set WIFI_QR_PATH)</div>`}
          </div>
          <span class="qr-label">Guest Wi-Fi</span>
          <span class="qr-sub">Scan to connect</span>
        </div>
        <div class="qr-item">
          <div class="qr-frame qr-frame-sm">
            <img src="${qrWhatsApp}" alt="WhatsApp QR code" />
            <span class="qr-center-badge" aria-hidden="true">${icons.whatsapp}</span>
          </div>
          <span class="qr-label">WhatsApp</span>
          <span class="qr-sub">Chat with your host</span>
        </div>
        <div class="qr-item">
          <div class="qr-frame qr-frame-sm">
            <img src="${qrFacebook}" alt="Facebook QR code" />
            <span class="qr-center-badge" aria-hidden="true">${icons.facebook}</span>
          </div>
          <span class="qr-label">Facebook</span>
          <span class="qr-sub">Moon Crab Siargao</span>
        </div>
        <div class="qr-item">
          <div class="qr-frame qr-frame-sm">
            <img src="${qrInstagram}" alt="Instagram QR code" />
            <span class="qr-center-badge" aria-hidden="true">${icons.instagram}</span>
          </div>
          <span class="qr-label">Instagram</span>
          <span class="qr-sub">@mooncrabsiargao</span>
        </div>
      </div>
      <div class="footer-line">
        <p class="footer-phone">Cellular calls &amp; SMS: <strong>0962 528 4264 (SMART)</strong></p>
        <p class="footer-thanks">Thank you for making Moon Crab feel like home.</p>
      </div>
    </footer>
  </div>
</body>
</html>`;

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
const pdfBuffer = await page.pdf({
  format: 'A4',
  printBackground: true,
  margin: { top: '0', right: '0', bottom: '0', left: '0' },
  preferCSSPageSize: true,
});
await browser.close();

for (const out of outPaths) {
  await fs.mkdir(path.dirname(out), { recursive: true });
  await fs.writeFile(out, pdfBuffer);
}
console.log('Generated A4 House Rules PDF:', outPaths.join(', '), `(${pdfBuffer.length} bytes)`);
