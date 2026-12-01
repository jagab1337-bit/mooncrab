import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';

const outPaths = [
  '/home/antigravity/Moon_Crab_House_Rules_A4_Updated.pdf',
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/d4e9244b-86bd-4764-88ab-39be53ad8525/Moon_Crab_House_Rules_A4_Updated.pdf',
];

function makeQrDataUri(text, size = 8) {
  const png = execFileSync('qrencode', ['-t', 'PNG', '-s', String(size), '-m', '2', '-l', 'M', '--foreground=472F29', '--background=FCF8F2', '-o', '-', text]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

async function fileDataUri(filePath, mime = 'image/png') {
  const buf = await fs.readFile(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

const logoUri = await fileDataUri('public/images/mooncrab-logo.png', 'image/png');
const qrHouseRules = makeQrDataUri('https://mooncrabsiargao.com/houserules', 9);
const qrWhatsApp = makeQrDataUri('https://wa.me/639625284264', 7);
const qrFacebook = makeQrDataUri('https://www.facebook.com/share/1CsWCrqdR8/?mibextid=wwXIfr', 7);
const qrInstagram = makeQrDataUri('https://www.instagram.com/mooncrabsiargao/', 7);

// Optional real Wi-Fi QR extracted from original PDF when supplied via WIFI_QR_PATH.
const wifiQrPath = process.env.WIFI_QR_PATH;
const qrWifi = wifiQrPath ? await fileDataUri(wifiQrPath, 'image/png') : null;

// Read self-hosted Cormorant Garamond & Lekton fonts for crisp offline print typography.
const fontDir = 'node_modules/@fontsource';
const serif400 = await fileDataUri(path.join(fontDir, 'cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2'), 'font/woff2');
const serif500 = await fileDataUri(path.join(fontDir, 'cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2'), 'font/woff2');
const serifItalic = await fileDataUri(path.join(fontDir, 'cormorant-garamond/files/cormorant-garamond-latin-400-italic.woff2'), 'font/woff2');
const mono400 = await fileDataUri(path.join(fontDir, 'lekton/files/lekton-latin-400-normal.woff2'), 'font/woff2');

const rules = [
  ['01', 'Respect the island', 'Enjoy Siargao and treat the island with care.'],
  ['02', 'Footwear outside', 'Please leave your slippers, shoes, and other footwear outside and place them neatly on the shoe rack.'],
  ['03', 'No smoking inside', 'Please do not smoke indoors.'],
  ['04', 'Keep it tidy', 'Please keep the place clean and tidy.'],
  ['05', 'Bathroom cleanliness', 'Please maintain cleanliness throughout your stay, especially in the bathroom.'],
  ['06', 'Save water', 'Every drop counts. Please use water mindfully.'],
  ['07', 'Switch off the AC', 'Please turn off the AC when you leave or when the room will be unoccupied for a while.', 'Housekeepers will check each room. If the AC is left on while you are away, a <strong>₱500 penalty</strong> will be charged. Proof will be presented.'],
  ['08', 'Kitchen courtesy', 'Feel free to use the kitchen. Please clean up after yourself.'],
  ['09', 'Keys & hostel items', 'Lost keys carry a <strong>₱500 replacement fee</strong>. Lost hostel items will be charged at their replacement cost.'],
];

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
    position: relative;
    width: 210mm;
    height: 297mm;
    padding: 10mm 13mm 9mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow: hidden;
    isolation: isolate;
  }

  .frame-border {
    position: absolute;
    inset: 5.5mm;
    border: 0.75pt solid #D4C7B6;
    border-radius: 4mm;
    pointer-events: none;
    z-index: 0;
  }

  .leaf-bg {
    position: absolute;
    pointer-events: none;
    z-index: -1;
  }
  .leaf-tl { top: -8mm; left: -12mm; width: 62mm; height: 92mm; opacity: 0.13; transform: rotate(-16deg); }
  .leaf-tr { top: -6mm; right: -10mm; width: 58mm; height: 86mm; opacity: 0.14; transform: scaleX(-1) rotate(-14deg); }
  .leaf-bl { bottom: 18mm; left: -14mm; width: 56mm; height: 82mm; opacity: 0.11; transform: rotate(22deg); }
  .leaf-br { bottom: 20mm; right: -12mm; width: 60mm; height: 88mm; opacity: 0.12; transform: scaleX(-1) rotate(18deg); }

  /* Header */
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8mm;
    padding-bottom: 4.5mm;
    border-bottom: 0.8pt solid #D8CBB9;
  }
  .top-brand {
    display: flex;
    align-items: center;
    gap: 5mm;
  }
  .top-logo {
    width: 26mm;
    height: auto;
    display: block;
  }
  .top-title h1 {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 27pt;
    font-weight: 500;
    line-height: 1;
    letter-spacing: -0.02em;
    color: #472F29;
  }
  .top-title .sub {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-style: italic;
    font-size: 13pt;
    color: #556B5D;
    margin-top: 1.5mm;
  }
  .top-eyebrow {
    font-family: 'Lekton', monospace;
    font-size: 7.5pt;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #839689;
    margin-bottom: 1mm;
  }

  /* Rules Grid */
  .rules-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 3mm 4mm;
    margin-top: 4mm;
  }
  .rule-card {
    background: rgba(252, 248, 242, 0.9);
    border: 0.7pt solid #DFD3C3;
    border-radius: 2.6mm;
    padding: 3mm 3.6mm;
  }
  .rule-card.rule-wide {
    grid-column: 1 / -1;
    border-color: rgba(222, 181, 45, 0.65);
    background: rgba(252, 248, 242, 0.96);
  }
  .rule-head {
    display: flex;
    align-items: baseline;
    gap: 2.2mm;
    margin-bottom: 1mm;
  }
  .rule-num {
    font-family: 'Lekton', monospace;
    font-size: 8.5pt;
    letter-spacing: 0.1em;
    color: #556B5D;
    font-weight: 700;
  }
  .rule-title {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 12.5pt;
    font-weight: 500;
    color: #472F29;
    line-height: 1.1;
  }
  .rule-body {
    font-size: 8.5pt;
    line-height: 1.4;
    color: #5C4640;
  }
  .ac-note {
    margin-top: 2mm;
    padding: 2mm 2.8mm;
    border-left: 2.4pt solid #DEB52D;
    border-radius: 1.5mm;
    background: #F6E9CC;
    font-size: 8.2pt;
    line-height: 1.38;
    color: #472F29;
  }

  /* Check-out Box */
  .checkout-bar {
    margin-top: 3.5mm;
    padding: 3.2mm 4.8mm;
    border-radius: 2.8mm;
    background: #472F29;
    color: #F7EEE3;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6mm;
  }
  .checkout-left {
    flex-shrink: 0;
    padding-right: 5mm;
    border-right: 0.7pt solid rgba(247, 238, 227, 0.22);
  }
  .checkout-left small {
    display: block;
    font-family: 'Lekton', monospace;
    font-size: 7pt;
    letter-spacing: 0.14em;
    color: #DEB52D;
    text-transform: uppercase;
  }
  .checkout-left strong {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 18pt;
    font-weight: 500;
    color: #F7EEE3;
    line-height: 1.05;
  }
  .checkout-right {
    font-size: 8.5pt;
    line-height: 1.4;
    color: #E8DCCE;
  }
  .checkout-right strong { color: #DEB52D; }

  /* Online Care Guide + Prominent /houserules QR */
  .guide-callout {
    margin-top: 3.5mm;
    padding: 3.2mm 4.2mm;
    border-radius: 2.8mm;
    border: 0.8pt solid #839689;
    background: rgba(228, 236, 230, 0.72);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 5mm;
  }
  .guide-copy h2 {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 13pt;
    font-weight: 500;
    color: #472F29;
    margin-bottom: 1mm;
  }
  .guide-copy p {
    font-size: 8.2pt;
    line-height: 1.42;
    color: #472F29;
  }
  .guide-url {
    display: inline-block;
    margin-top: 1.5mm;
    font-family: 'Lekton', monospace;
    font-size: 8.2pt;
    font-weight: 700;
    letter-spacing: 0.03em;
    color: #472F29;
    text-decoration: none;
    background: #FCF8F2;
    padding: 0.9mm 2.6mm;
    border-radius: 1.4mm;
    border: 0.7pt solid #839689;
  }
  .guide-qr-box {
    flex-shrink: 0;
    text-align: center;
    background: #FCF8F2;
    padding: 2mm;
    border-radius: 2.2mm;
    border: 0.7pt solid #C9BCAA;
  }
  .guide-qr-box img {
    width: 24mm;
    height: 24mm;
    display: block;
    image-rendering: pixelated;
  }

  /* Bottom QR Strip & Stay Connected Footer */
  .connect-strip {
    margin-top: 3.5mm;
    padding-top: 3mm;
    border-top: 0.8pt solid #D8CBB9;
  }
  .qr-row {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 3mm;
    margin-bottom: 3mm;
  }
  .qr-item {
    background: rgba(252, 248, 242, 0.92);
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
  .qr-item img {
    width: 19.5mm;
    height: 19.5mm;
    display: block;
    image-rendering: pixelated;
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
    font-size: 6.8pt;
    color: #6E5A52;
  }

  .footer-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4mm;
    padding-top: 2mm;
  }
  .footer-phone {
    font-size: 8.5pt;
    color: #472F29;
  }
  .footer-phone strong {
    font-family: 'Lekton', monospace;
    font-size: 9pt;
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
    <div class="frame-border"></div>

    <!-- Subtle Banana Leaf & Bird-of-Paradise botanical corners -->
    <svg class="leaf-bg leaf-tl" viewBox="0 0 220 340" xmlns="http://www.w3.org/2000/svg">
      <path d="M112 328 C110 278 108 228 112 170 C116 112 126 60 144 18" fill="none" stroke="#556B5D" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M144 18 C112 32 76 62 56 102 L82 114 L46 122 C34 150 32 180 38 206 L74 202 L44 222 C54 252 76 274 108 282 C108 230 112 140 144 18 Z" fill="#839689" fill-opacity="0.3" stroke="#556B5D" stroke-width="1.6"/>
      <path d="M144 18 C170 46 186 86 184 128 L152 132 L182 148 C180 178 172 206 158 232 L134 224 L150 248 C138 268 124 278 110 284 C112 228 120 132 144 18 Z" fill="#839689" fill-opacity="0.24" stroke="#556B5D" stroke-width="1.6"/>
    </svg>
    <svg class="leaf-bg leaf-tr" viewBox="0 0 240 340" xmlns="http://www.w3.org/2000/svg">
      <path d="M114 334 C112 252 114 174 118 106" fill="none" stroke="#556B5D" stroke-width="3" stroke-linecap="round"/>
      <path d="M52 166 C22 184 14 232 34 268 C52 296 82 294 96 270 C90 232 76 196 52 166 Z" fill="#839689" fill-opacity="0.28" stroke="#556B5D" stroke-width="1.5"/>
      <path d="M196 184 C168 192 142 224 132 264 C124 294 144 304 168 286 C194 266 210 222 196 184 Z" fill="#839689" fill-opacity="0.24" stroke="#556B5D" stroke-width="1.5"/>
      <path d="M98 112 C126 106 164 102 214 82 C180 116 146 130 112 128 Z" fill="#839689" fill-opacity="0.38" stroke="#556B5D" stroke-width="1.7"/>
      <path d="M116 108 C108 72 114 38 134 14 C132 48 134 78 134 104 Z" fill="#DEB52D" fill-opacity="0.65" stroke="#C99A18" stroke-width="1.4"/>
      <path d="M128 105 C132 68 148 38 172 22 C160 54 152 80 144 103 Z" fill="#DEB52D" fill-opacity="0.55" stroke="#C99A18" stroke-width="1.4"/>
      <path d="M134 104 C156 88 178 76 206 72 C182 90 160 100 138 106 Z" fill="#472F29" fill-opacity="0.4" stroke="#472F29" stroke-width="1.2"/>
    </svg>
    <svg class="leaf-bg leaf-bl" viewBox="0 0 240 340" xmlns="http://www.w3.org/2000/svg">
      <path d="M114 334 C112 252 114 174 118 106" fill="none" stroke="#6E5A52" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M98 112 C126 106 164 102 214 82 C180 116 146 130 112 128 Z" fill="#839689" fill-opacity="0.32" stroke="#556B5D" stroke-width="1.6"/>
      <path d="M116 108 C108 72 114 38 134 14 C132 48 134 78 134 104 Z" fill="#DEB52D" fill-opacity="0.58" stroke="#C99A18" stroke-width="1.3"/>
      <path d="M128 105 C132 68 148 38 172 22 C160 54 152 80 144 103 Z" fill="#DEB52D" fill-opacity="0.48" stroke="#C99A18" stroke-width="1.3"/>
    </svg>
    <svg class="leaf-bg leaf-br" viewBox="0 0 220 340" xmlns="http://www.w3.org/2000/svg">
      <path d="M112 328 C110 278 108 228 112 170 C116 112 126 60 144 18" fill="none" stroke="#556B5D" stroke-width="3" stroke-linecap="round"/>
      <path d="M144 18 C112 32 76 62 56 102 L82 114 L46 122 C34 150 32 180 38 206 L74 202 L44 222 C54 252 76 274 108 282 Z" fill="#839689" fill-opacity="0.26" stroke="#556B5D" stroke-width="1.5"/>
      <path d="M144 18 C170 46 186 86 184 128 L152 132 L182 148 C180 178 172 206 158 232 L134 224 L150 248 C138 268 124 278 110 284 Z" fill="#839689" fill-opacity="0.22" stroke="#556B5D" stroke-width="1.5"/>
    </svg>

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

    <section class="rules-grid" aria-label="House Rules">
      ${rules.map(([num, title, body, callout]) => `<article class="rule-card${callout ? ' rule-wide' : ''}">
        <div class="rule-head"><span class="rule-num">${num}</span><h3 class="rule-title">${title}</h3></div>
        <p class="rule-body">${body}</p>
        ${callout ? `<div class="ac-note">${callout}</div>` : ''}
      </article>`).join('')}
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
        <p><strong>Complimentary housekeeping is provided every week</strong>, and normal wear and tear is always on us. Scan the QR code or visit the link below for our complete house rules, care guide &amp; transparent fee schedule (applied only if necessary, with photo proof).</p>
        <a class="guide-url" href="https://mooncrabsiargao.com/houserules">https://mooncrabsiargao.com/houserules</a>
      </div>
      <div class="guide-qr-box">
        <img src="${qrHouseRules}" alt="QR code for https://mooncrabsiargao.com/houserules" />
      </div>
    </section>

    <footer class="connect-strip">
      <div class="qr-row">
        <div class="qr-item">
          ${qrWifi ? `<img src="${qrWifi}" alt="Guest Wi-Fi QR code" />` : `<div class="qr-wifi-slot">Guest Wi-Fi QR<br/>(attach PDF to embed)</div>`}
          <span class="qr-label">Guest Wi-Fi</span>
          <span class="qr-sub">Scan to connect</span>
        </div>
        <div class="qr-item">
          <img src="${qrWhatsApp}" alt="WhatsApp QR code" />
          <span class="qr-label">WhatsApp</span>
          <span class="qr-sub">Chat with your host</span>
        </div>
        <div class="qr-item">
          <img src="${qrFacebook}" alt="Facebook QR code" />
          <span class="qr-label">Facebook</span>
          <span class="qr-sub">Moon Crab Siargao</span>
        </div>
        <div class="qr-item">
          <img src="${qrInstagram}" alt="Instagram QR code" />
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
