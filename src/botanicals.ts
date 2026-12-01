import './botanicals.css';

type MotifSymbol = 'mc-banana-leaf' | 'mc-banana-frond' | 'mc-strelitzia-bloom' | 'mc-strelitzia-cluster';

interface MotifSpec {
  symbol: MotifSymbol;
  w: number;
  h: number;
  left?: string;
  right?: string;
  top?: string;
  bottom?: string;
  tilt: number;
  flip?: 1 | -1;
  opacity: number;
  duration: number;
  delay: number;
}

const BOTANICAL_SPRITE = `<svg class="botanical-sprite" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><defs>
  <!-- 1. Classic Tropical Banana Leaf with organic wind-splits & lateral veins -->
  <symbol id="mc-banana-leaf" viewBox="0 0 220 340">
    <path d="M112 328 C110 278 108 228 112 170 C116 112 126 60 144 18" fill="none" stroke="var(--botanical-vein)" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M144 18 C112 32 76 62 56 102 L82 114 L46 122 C34 150 32 180 38 206 L74 202 L44 222 C54 252 76 274 108 282 C108 230 112 140 144 18 Z"
      fill="var(--botanical-leaf)" fill-opacity="0.24" stroke="var(--botanical-vein)" stroke-width="1.65" stroke-linejoin="round"/>
    <path d="M144 18 C170 46 186 86 184 128 L152 132 L182 148 C180 178 172 206 158 232 L134 224 L150 248 C138 268 124 278 110 284 C112 228 120 132 144 18 Z"
      fill="var(--botanical-leaf)" fill-opacity="0.20" stroke="var(--botanical-vein)" stroke-width="1.65" stroke-linejoin="round"/>
    <g fill="none" stroke="var(--botanical-vein)" stroke-width="1.1" stroke-linecap="round" opacity="0.82">
      <path d="M132 54 C112 58 92 68 74 84"/><path d="M126 84 C102 88 80 96 60 108"/>
      <path d="M121 118 C96 122 72 132 48 144"/><path d="M117 154 C90 158 64 166 40 178"/>
      <path d="M114 190 C88 194 64 202 44 214"/><path d="M112 226 C92 232 74 242 58 254"/>
      <path d="M111 258 C96 264 84 270 76 274"/>
      <path d="M136 52 C154 60 168 74 178 92"/><path d="M130 88 C152 94 168 104 182 118"/>
      <path d="M124 126 C146 132 164 142 180 156"/><path d="M120 164 C142 170 158 180 174 194"/>
      <path d="M116 202 C136 208 150 218 162 230"/><path d="M113 240 C128 246 140 254 148 262"/>
    </g>
  </symbol>

  <!-- 2. Slender Sweeping Banana Frond -->
  <symbol id="mc-banana-frond" viewBox="0 0 200 320">
    <path d="M84 312 C88 256 96 196 112 132 C126 80 144 40 164 12" fill="none" stroke="var(--botanical-vein)" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M164 12 C124 28 84 68 62 122 C44 168 42 220 62 260 C72 266 80 264 88 254 C94 196 114 114 164 12 Z"
      fill="var(--botanical-leaf)" fill-opacity="0.22" stroke="var(--botanical-vein)" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M164 12 C176 58 172 116 154 168 L130 164 L148 184 C136 218 118 244 92 258 C98 196 118 112 164 12 Z"
      fill="var(--botanical-leaf)" fill-opacity="0.18" stroke="var(--botanical-vein)" stroke-width="1.55" stroke-linejoin="round"/>
    <g fill="none" stroke="var(--botanical-vein)" stroke-width="1.05" stroke-linecap="round" opacity="0.78">
      <path d="M144 54 C122 60 100 72 82 90"/><path d="M132 92 C108 98 86 110 66 128"/>
      <path d="M120 132 C96 140 74 154 56 172"/><path d="M110 174 C86 182 68 196 54 214"/>
      <path d="M100 216 C82 224 68 236 60 248"/>
      <path d="M148 56 C160 68 168 84 170 104"/><path d="M136 100 C150 110 160 124 164 142"/>
      <path d="M122 146 C138 156 148 168 152 182"/><path d="M110 192 C124 202 132 214 134 226"/>
    </g>
  </symbol>

  <!-- 3. Bird-of-Paradise (Strelitzia reginae) with paddle leaves & iconic bloom -->
  <symbol id="mc-strelitzia-bloom" viewBox="0 0 240 340">
    <!-- Left elongated paddle leaf -->
    <path d="M110 330 C96 270 76 218 52 166" fill="none" stroke="var(--botanical-vein)" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M52 166 C22 184 14 232 34 268 C52 296 82 294 96 270 C90 232 76 196 52 166 Z"
      fill="var(--botanical-leaf)" fill-opacity="0.22" stroke="var(--botanical-vein)" stroke-width="1.5"/>
    <path d="M52 166 C66 200 78 234 90 270" fill="none" stroke="var(--botanical-vein)" stroke-width="1.1" opacity="0.75"/>
    <!-- Right elongated paddle leaf -->
    <path d="M118 330 C138 274 164 224 196 184" fill="none" stroke="var(--botanical-vein)" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M196 184 C168 192 142 224 132 264 C124 294 144 304 168 286 C194 266 210 222 196 184 Z"
      fill="var(--botanical-leaf)" fill-opacity="0.20" stroke="var(--botanical-vein)" stroke-width="1.5"/>
    <path d="M196 184 C174 218 154 252 138 286" fill="none" stroke="var(--botanical-vein)" stroke-width="1.1" opacity="0.75"/>
    <!-- Tall flower stalk -->
    <path d="M114 334 C112 252 114 174 118 106" fill="none" stroke="var(--botanical-vein)" stroke-width="3" stroke-linecap="round"/>
    <!-- Iconic boat-shaped spathe (bract) -->
    <path d="M98 112 C126 106 164 102 214 82 C180 116 146 130 112 128 C102 127 96 120 98 112 Z"
      fill="var(--botanical-leaf)" fill-opacity="0.34" stroke="var(--botanical-vein)" stroke-width="1.7" stroke-linejoin="round"/>
    <!-- Dramatic flaring Strelitzia petals (sunlit ochre / gold) -->
    <path d="M116 108 C108 72 114 38 134 14 C132 48 134 78 134 104 Z"
      fill="var(--botanical-bloom)" fill-opacity="0.52" stroke="var(--botanical-bloom)" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M128 105 C132 68 148 38 172 22 C160 54 152 80 144 103 Z"
      fill="var(--botanical-bloom)" fill-opacity="0.46" stroke="var(--botanical-bloom)" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M140 102 C154 74 176 54 202 44 C182 70 168 88 154 100 Z"
      fill="var(--botanical-bloom)" fill-opacity="0.38" stroke="var(--botanical-bloom)" stroke-width="1.4" stroke-linejoin="round"/>
    <!-- Inner dart-shaped tongue -->
    <path d="M134 104 C156 88 178 76 206 72 C182 90 160 100 138 106 Z"
      fill="var(--botanical-accent)" fill-opacity="0.42" stroke="var(--botanical-accent)" stroke-width="1.35" stroke-linejoin="round"/>
  </symbol>

  <!-- 4. Lush Bird-of-Paradise Leaf & Bloom Spray -->
  <symbol id="mc-strelitzia-cluster" viewBox="0 0 260 340">
    <!-- Left large Strelitzia leaf -->
    <path d="M126 332 C98 250 70 170 48 86" fill="none" stroke="var(--botanical-vein)" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M48 86 C16 118 14 186 38 232 C58 268 88 274 106 250 C92 198 72 142 48 86 Z"
      fill="var(--botanical-leaf)" fill-opacity="0.22" stroke="var(--botanical-vein)" stroke-width="1.55"/>
    <path d="M48 86 C70 112 96 154 108 206 C112 224 110 240 106 250" fill="none" stroke="var(--botanical-vein)" stroke-width="1.3" opacity="0.72"/>
    <!-- Right large Strelitzia leaf -->
    <path d="M134 332 C164 256 196 184 226 112" fill="none" stroke="var(--botanical-vein)" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M226 112 C188 124 156 168 146 218 C138 254 154 274 182 260 C216 242 242 174 226 112 Z"
      fill="var(--botanical-leaf)" fill-opacity="0.20" stroke="var(--botanical-vein)" stroke-width="1.55"/>
    <!-- Center upright stalk & Strelitzia flower -->
    <path d="M130 334 C128 242 132 162 138 90" fill="none" stroke="var(--botanical-vein)" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M118 96 C148 90 186 86 232 64 C198 98 164 112 132 110 C122 109 116 104 118 96 Z"
      fill="var(--botanical-leaf)" fill-opacity="0.34" stroke="var(--botanical-vein)" stroke-width="1.65" stroke-linejoin="round"/>
    <path d="M136 92 C126 58 134 26 156 8 C152 40 152 68 152 89 Z"
      fill="var(--botanical-bloom)" fill-opacity="0.50" stroke="var(--botanical-bloom)" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M148 89 C154 56 172 30 198 18 C182 48 172 70 162 87 Z"
      fill="var(--botanical-bloom)" fill-opacity="0.44" stroke="var(--botanical-bloom)" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M156 88 C176 72 198 62 222 58 C200 76 178 86 158 91 Z"
      fill="var(--botanical-accent)" fill-opacity="0.38" stroke="var(--botanical-accent)" stroke-width="1.3" stroke-linejoin="round"/>
    <!-- Subtle veins on leaves -->
    <g fill="none" stroke="var(--botanical-vein)" stroke-width="1" stroke-linecap="round" opacity="0.65">
      <path d="M64 134 C46 146 34 162 28 180"/><path d="M78 174 C58 186 44 202 38 220"/>
      <path d="M204 156 C188 168 172 182 162 200"/><path d="M188 198 C172 210 160 224 152 240"/>
    </g>
  </symbol>
</defs></svg>`;

const SCENE_PRESETS: Record<string, MotifSpec[]> = {
  hero: [
    { symbol: 'mc-banana-leaf', w: 290, h: 420, left: '-76px', top: '4%', tilt: -22, flip: 1, opacity: 0.145, duration: 28, delay: -4 },
    { symbol: 'mc-strelitzia-bloom', w: 230, h: 325, right: '-46px', top: '8%', tilt: 18, flip: -1, opacity: 0.15, duration: 25, delay: -11 },
    { symbol: 'mc-banana-frond', w: 180, h: 280, left: '34%', top: '4%', tilt: 28, flip: 1, opacity: 0.115, duration: 31, delay: -17 },
    { symbol: 'mc-strelitzia-cluster', w: 245, h: 320, left: '42%', bottom: '-64px', tilt: -16, flip: 1, opacity: 0.135, duration: 29, delay: -8 },
    { symbol: 'mc-banana-frond', w: 170, h: 260, right: '26%', top: '44%', tilt: -34, flip: -1, opacity: 0.11, duration: 24, delay: -19 },
  ],
  bandA: [
    { symbol: 'mc-strelitzia-cluster', w: 280, h: 365, left: '-72px', top: '6%', tilt: -18, flip: 1, opacity: 0.14, duration: 29, delay: -6 },
    { symbol: 'mc-banana-leaf', w: 265, h: 390, right: '-64px', top: '14%', tilt: 24, flip: -1, opacity: 0.145, duration: 27, delay: -14 },
    { symbol: 'mc-banana-frond', w: 185, h: 285, left: '24%', top: '56%', tilt: 32, flip: 1, opacity: 0.115, duration: 32, delay: -21 },
    { symbol: 'mc-strelitzia-bloom', w: 215, h: 300, right: '22%', bottom: '-48px', tilt: -22, flip: 1, opacity: 0.135, duration: 25, delay: -9 },
    { symbol: 'mc-banana-leaf', w: 210, h: 310, left: '52%', top: '4%', tilt: -40, flip: -1, opacity: 0.11, duration: 30, delay: -16 },
    { symbol: 'mc-banana-frond', w: 165, h: 250, left: '-28px', bottom: '-36px', tilt: 22, flip: 1, opacity: 0.125, duration: 23, delay: -3 },
  ],
  bandB: [
    { symbol: 'mc-banana-leaf', w: 280, h: 400, right: '-70px', top: '5%', tilt: 26, flip: -1, opacity: 0.145, duration: 30, delay: -7 },
    { symbol: 'mc-strelitzia-bloom', w: 245, h: 340, left: '-58px', top: '28%', tilt: -14, flip: 1, opacity: 0.15, duration: 26, delay: -15 },
    { symbol: 'mc-banana-frond', w: 195, h: 295, right: '28%', top: '12%', tilt: -28, flip: -1, opacity: 0.115, duration: 28, delay: -20 },
    { symbol: 'mc-strelitzia-cluster', w: 250, h: 325, left: '34%', bottom: '-55px', tilt: 16, flip: -1, opacity: 0.135, duration: 33, delay: -10 },
    { symbol: 'mc-banana-leaf', w: 220, h: 320, right: '-36px', bottom: '-44px', tilt: -24, flip: 1, opacity: 0.13, duration: 24, delay: -13 },
  ],
  tallPage: [
    { symbol: 'mc-banana-leaf', w: 290, h: 420, left: '-76px', top: '2%', tilt: -20, flip: 1, opacity: 0.145, duration: 28, delay: -5 },
    { symbol: 'mc-strelitzia-bloom', w: 245, h: 345, right: '-52px', top: '6%', tilt: 18, flip: -1, opacity: 0.15, duration: 26, delay: -12 },
    { symbol: 'mc-banana-frond', w: 190, h: 290, left: '32%', top: '18%', tilt: 30, flip: 1, opacity: 0.115, duration: 31, delay: -18 },
    { symbol: 'mc-strelitzia-cluster', w: 265, h: 345, left: '-62px', top: '34%', tilt: -16, flip: 1, opacity: 0.14, duration: 29, delay: -8 },
    { symbol: 'mc-banana-leaf', w: 270, h: 390, right: '-64px', top: '42%', tilt: 24, flip: -1, opacity: 0.14, duration: 27, delay: -15 },
    { symbol: 'mc-strelitzia-bloom', w: 210, h: 295, right: '26%', top: '56%', tilt: -26, flip: 1, opacity: 0.125, duration: 24, delay: -22 },
    { symbol: 'mc-banana-frond', w: 215, h: 325, left: '-48px', top: '68%', tilt: 22, flip: 1, opacity: 0.135, duration: 30, delay: -9 },
    { symbol: 'mc-strelitzia-cluster', w: 260, h: 340, right: '-56px', top: '76%', tilt: -20, flip: -1, opacity: 0.145, duration: 28, delay: -14 },
    { symbol: 'mc-banana-leaf', w: 230, h: 335, left: '28%', bottom: '-50px', tilt: -32, flip: -1, opacity: 0.12, duration: 32, delay: -3 },
  ],
  footer: [
    { symbol: 'mc-banana-frond', w: 195, h: 285, left: '-46px', top: '8%', tilt: -24, flip: 1, opacity: 0.12, duration: 27, delay: -6 },
    { symbol: 'mc-strelitzia-bloom', w: 185, h: 260, right: '-34px', top: '4%', tilt: 20, flip: -1, opacity: 0.13, duration: 25, delay: -13 },
    { symbol: 'mc-banana-leaf', w: 200, h: 285, left: '38%', bottom: '-72px', tilt: 16, flip: 1, opacity: 0.105, duration: 31, delay: -19 },
    { symbol: 'mc-strelitzia-cluster', w: 175, h: 230, right: '22%', bottom: '-58px', tilt: -18, flip: -1, opacity: 0.11, duration: 29, delay: -9 },
  ],
};

function createScene(preset: keyof typeof SCENE_PRESETS, tone: 'sage' | 'warm' | 'dark'): HTMLElement {
  const scene = document.createElement('div');
  scene.className = `botanical-scene${tone === 'warm' ? ' botanical-tone-warm' : tone === 'dark' ? ' botanical-tone-dark' : ''}`;
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = SCENE_PRESETS[preset].map(m => {
    const pos = [
      m.left ? `left:${m.left}` : '',
      m.right ? `right:${m.right}` : '',
      m.top ? `top:${m.top}` : '',
      m.bottom ? `bottom:${m.bottom}` : '',
    ].filter(Boolean).join(';');
    const style = `${pos};width:${m.w}px;height:${m.h}px;--motif-w:${m.w}px;--motif-h:${m.h}px`;
    const svgStyle = `--leaf-tilt:${m.tilt}deg;--leaf-flip:${m.flip ?? 1};--motif-opacity:${m.opacity};--motif-duration:${m.duration}s;--motif-delay:${m.delay}s`;
    return `<span class="tropical-motif" style="${style}"><svg viewBox="${m.symbol === 'mc-banana-leaf' ? '0 0 220 340' : m.symbol === 'mc-banana-frond' ? '0 0 200 320' : m.symbol === 'mc-strelitzia-bloom' ? '0 0 240 340' : '0 0 260 340'}" style="${svgStyle}"><use href="#${m.symbol}"/></svg></span>`;
  }).join('');
  return scene;
}

export function mountTropicalBotanicals(): void {
  // Keep admin workspace distraction-free; decorate all public guest-facing pages.
  if (document.querySelector('.manage-root')) return;
  if (!document.querySelector('.botanical-sprite')) {
    document.body.insertAdjacentHTML('afterbegin', BOTANICAL_SPRITE);
  }

  const targets: Array<{ selector: string; preset: keyof typeof SCENE_PRESETS; tone: 'sage' | 'warm' | 'dark' }> = [
    { selector: '.hero', preset: 'hero', tone: 'sage' },
    { selector: '.room-section', preset: 'bandA', tone: 'dark' },
    { selector: '.explore-preview', preset: 'bandB', tone: 'sage' },
    { selector: '.perks-section', preset: 'bandA', tone: 'warm' },
    { selector: '.location-section', preset: 'bandB', tone: 'sage' },
    { selector: '.details-section', preset: 'bandA', tone: 'warm' },
    { selector: '.reviews-section', preset: 'bandB', tone: 'sage' },
    { selector: '.social-section', preset: 'bandA', tone: 'warm' },
    { selector: '.cta-section', preset: 'bandB', tone: 'dark' },
    { selector: '.booking-main', preset: 'tallPage', tone: 'sage' },
    { selector: '.houserules-main', preset: 'tallPage', tone: 'sage' },
    { selector: '.explore-index', preset: 'tallPage', tone: 'sage' },
    { selector: '.explore-article', preset: 'tallPage', tone: 'warm' },
    { selector: '.guide-booking', preset: 'bandB', tone: 'dark' },
    { selector: '.footer', preset: 'footer', tone: 'warm' },
  ];

  const scenes: HTMLElement[] = [];
  for (const target of targets) {
    document.querySelectorAll<HTMLElement>(target.selector).forEach(section => {
      if (section.querySelector(':scope > .botanical-scene')) return;
      section.classList.add('has-botanicals');
      const scene = createScene(target.preset, target.tone);
      section.prepend(scene);
      scenes.push(scene);
    });
  }

  if (!scenes.length) return;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let framePending = false;

  const scheduleParallax = () => {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(() => {
      framePending = false;
      if (reducedMotion.matches) {
        scenes.forEach(scene => scene.style.removeProperty('--leaf-scroll'));
        return;
      }
      const vh = window.innerHeight;
      for (const scene of scenes) {
        if (!scene.classList.contains('motion-active')) continue;
        const rect = scene.getBoundingClientRect();
        const shift = Math.max(-24, Math.min(24, (vh / 2 - rect.top - rect.height / 2) * 0.036));
        scene.style.setProperty('--leaf-scroll', `${shift.toFixed(1)}px`);
      }
    });
  };

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.classList.toggle('motion-active', entry.isIntersecting);
      }
      scheduleParallax();
    }, { rootMargin: '100px' });
    scenes.forEach(scene => observer.observe(scene));
  } else {
    scenes.forEach(scene => scene.classList.add('motion-active'));
  }

  window.addEventListener('scroll', scheduleParallax, { passive: true });
  window.addEventListener('resize', scheduleParallax, { passive: true });
  reducedMotion.addEventListener('change', scheduleParallax);
  scheduleParallax();
}
