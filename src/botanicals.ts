import './botanicals.css';

type MotifSymbol = 'mc-banana-leaf' | 'mc-banana-frond' | 'mc-strelitzia-bloom' | 'mc-strelitzia-cluster';
type MotionKind = 'sway' | 'flap' | 'curl' | 'breeze';

interface MotifSpec {
  symbol: MotifSymbol;
  motion: MotionKind;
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
  innerSpeed: number;
  innerDelay: number;
}

function renderMotifSvg(symbol: MotifSymbol, svgStyle: string): string {
  if (symbol === 'mc-banana-leaf') {
    return `<svg viewBox="0 0 220 340" style="${svgStyle}" xmlns="http://www.w3.org/2000/svg">
      <g class="bl-half-l">
        <path d="M144 18 C112 32 76 62 56 102 L82 114 L46 122 C34 150 32 180 38 206 L74 202 L44 222 C54 252 76 274 108 282 C108 230 112 140 144 18 Z"
          fill="var(--botanical-leaf)" fill-opacity="0.25" stroke="var(--botanical-vein)" stroke-width="1.65" stroke-linejoin="round"/>
        <g fill="none" stroke="var(--botanical-vein)" stroke-width="1.1" stroke-linecap="round" opacity="0.82">
          <path d="M132 54 C112 58 92 68 74 84"/><path d="M126 84 C102 88 80 96 60 108"/>
          <path d="M121 118 C96 122 72 132 48 144"/><path d="M117 154 C90 158 64 166 40 178"/>
          <path d="M114 190 C88 194 64 202 44 214"/><path d="M112 226 C92 232 74 242 58 254"/>
          <path d="M111 258 C96 264 84 270 76 274"/>
        </g>
      </g>
      <g class="bl-half-r">
        <path d="M144 18 C170 46 186 86 184 128 L152 132 L182 148 C180 178 172 206 158 232 L134 224 L150 248 C138 268 124 278 110 284 C112 228 120 132 144 18 Z"
          fill="var(--botanical-leaf)" fill-opacity="0.21" stroke="var(--botanical-vein)" stroke-width="1.65" stroke-linejoin="round"/>
        <g fill="none" stroke="var(--botanical-vein)" stroke-width="1.1" stroke-linecap="round" opacity="0.82">
          <path d="M136 52 C154 60 168 74 178 92"/><path d="M130 88 C152 94 168 104 182 118"/>
          <path d="M124 126 C146 132 164 142 180 156"/><path d="M120 164 C142 170 158 180 174 194"/>
          <path d="M116 202 C136 208 150 218 162 230"/><path d="M113 240 C128 246 140 254 148 262"/>
        </g>
      </g>
      <path d="M112 328 C110 278 108 228 112 170 C116 112 126 60 144 18" fill="none" stroke="var(--botanical-vein)" stroke-width="3.2" stroke-linecap="round"/>
    </svg>`;
  }

  if (symbol === 'mc-banana-frond') {
    return `<svg viewBox="0 0 200 320" style="${svgStyle}" xmlns="http://www.w3.org/2000/svg">
      <g class="bl-half-l">
        <path d="M164 12 C124 28 84 68 62 122 C44 168 42 220 62 260 C72 266 80 264 88 254 C94 196 114 114 164 12 Z"
          fill="var(--botanical-leaf)" fill-opacity="0.23" stroke="var(--botanical-vein)" stroke-width="1.55" stroke-linejoin="round"/>
        <g fill="none" stroke="var(--botanical-vein)" stroke-width="1.05" stroke-linecap="round" opacity="0.78">
          <path d="M144 54 C122 60 100 72 82 90"/><path d="M132 92 C108 98 86 110 66 128"/>
          <path d="M120 132 C96 140 74 154 56 172"/><path d="M110 174 C86 182 68 196 54 214"/>
          <path d="M100 216 C82 224 68 236 60 248"/>
        </g>
      </g>
      <g class="bl-half-r">
        <path d="M164 12 C176 58 172 116 154 168 L130 164 L148 184 C136 218 118 244 92 258 C98 196 118 112 164 12 Z"
          fill="var(--botanical-leaf)" fill-opacity="0.19" stroke="var(--botanical-vein)" stroke-width="1.55" stroke-linejoin="round"/>
        <g fill="none" stroke="var(--botanical-vein)" stroke-width="1.05" stroke-linecap="round" opacity="0.78">
          <path d="M148 56 C160 68 168 84 170 104"/><path d="M136 100 C150 110 160 124 164 142"/>
          <path d="M122 146 C138 156 148 168 152 182"/><path d="M110 192 C124 202 132 214 134 226"/>
        </g>
      </g>
      <path d="M84 312 C88 256 96 196 112 132 C126 80 144 40 164 12" fill="none" stroke="var(--botanical-vein)" stroke-width="2.8" stroke-linecap="round"/>
    </svg>`;
  }

  if (symbol === 'mc-strelitzia-bloom') {
    return `<svg viewBox="0 0 240 340" style="${svgStyle}" xmlns="http://www.w3.org/2000/svg">
      <g class="bp-leaf-l">
        <path d="M110 330 C96 270 76 218 52 166" fill="none" stroke="var(--botanical-vein)" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M52 166 C22 184 14 232 34 268 C52 296 82 294 96 270 C90 232 76 196 52 166 Z"
          fill="var(--botanical-leaf)" fill-opacity="0.23" stroke="var(--botanical-vein)" stroke-width="1.5"/>
        <path d="M52 166 C66 200 78 234 90 270" fill="none" stroke="var(--botanical-vein)" stroke-width="1.1" opacity="0.75"/>
      </g>
      <g class="bp-leaf-r">
        <path d="M118 330 C138 274 164 224 196 184" fill="none" stroke="var(--botanical-vein)" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M196 184 C168 192 142 224 132 264 C124 294 144 304 168 286 C194 266 210 222 196 184 Z"
          fill="var(--botanical-leaf)" fill-opacity="0.21" stroke="var(--botanical-vein)" stroke-width="1.5"/>
        <path d="M196 184 C174 218 154 252 138 286" fill="none" stroke="var(--botanical-vein)" stroke-width="1.1" opacity="0.75"/>
      </g>
      <path d="M114 334 C112 252 114 174 118 106" fill="none" stroke="var(--botanical-vein)" stroke-width="3" stroke-linecap="round"/>
      <g class="bp-head">
        <g class="bp-petal bp-petal-1">
          <path d="M116 108 C108 72 114 38 134 14 C132 48 134 78 134 104 Z"
            fill="var(--botanical-bloom)" fill-opacity="0.56" stroke="var(--botanical-bloom)" stroke-width="1.5" stroke-linejoin="round"/>
        </g>
        <g class="bp-petal bp-petal-2">
          <path d="M128 105 C132 68 148 38 172 22 C160 54 152 80 144 103 Z"
            fill="var(--botanical-bloom)" fill-opacity="0.50" stroke="var(--botanical-bloom)" stroke-width="1.5" stroke-linejoin="round"/>
        </g>
        <g class="bp-petal bp-petal-3">
          <path d="M140 102 C154 74 176 54 202 44 C182 70 168 88 154 100 Z"
            fill="var(--botanical-bloom)" fill-opacity="0.42" stroke="var(--botanical-bloom)" stroke-width="1.4" stroke-linejoin="round"/>
        </g>
        <g class="bp-tongue">
          <path d="M134 104 C156 88 178 76 206 72 C182 90 160 100 138 106 Z"
            fill="var(--botanical-accent)" fill-opacity="0.44" stroke="var(--botanical-accent)" stroke-width="1.35" stroke-linejoin="round"/>
        </g>
        <path d="M98 112 C126 106 164 102 214 82 C180 116 146 130 112 128 C102 127 96 120 98 112 Z"
          fill="var(--botanical-leaf)" fill-opacity="0.36" stroke="var(--botanical-vein)" stroke-width="1.7" stroke-linejoin="round"/>
      </g>
    </svg>`;
  }

  return `<svg viewBox="0 0 260 340" style="${svgStyle}" xmlns="http://www.w3.org/2000/svg">
    <g class="bp-leaf-l">
      <path d="M126 332 C98 250 70 170 48 86" fill="none" stroke="var(--botanical-vein)" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M48 86 C16 118 14 186 38 232 C58 268 88 274 106 250 C92 198 72 142 48 86 Z"
        fill="var(--botanical-leaf)" fill-opacity="0.23" stroke="var(--botanical-vein)" stroke-width="1.55"/>
      <path d="M48 86 C70 112 96 154 108 206 C112 224 110 240 106 250" fill="none" stroke="var(--botanical-vein)" stroke-width="1.3" opacity="0.72"/>
      <g fill="none" stroke="var(--botanical-vein)" stroke-width="1" stroke-linecap="round" opacity="0.65">
        <path d="M64 134 C46 146 34 162 28 180"/><path d="M78 174 C58 186 44 202 38 220"/>
      </g>
    </g>
    <g class="bp-leaf-r">
      <path d="M134 332 C164 256 196 184 226 112" fill="none" stroke="var(--botanical-vein)" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M226 112 C188 124 156 168 146 218 C138 254 154 274 182 260 C216 242 242 174 226 112 Z"
        fill="var(--botanical-leaf)" fill-opacity="0.21" stroke="var(--botanical-vein)" stroke-width="1.55"/>
      <g fill="none" stroke="var(--botanical-vein)" stroke-width="1" stroke-linecap="round" opacity="0.65">
        <path d="M204 156 C188 168 172 182 162 200"/><path d="M188 198 C172 210 160 224 152 240"/>
      </g>
    </g>
    <path d="M130 334 C128 242 132 162 138 90" fill="none" stroke="var(--botanical-vein)" stroke-width="2.8" stroke-linecap="round"/>
    <g class="bp-head">
      <g class="bp-petal bp-petal-1">
        <path d="M136 92 C126 58 134 26 156 8 C152 40 152 68 152 89 Z"
          fill="var(--botanical-bloom)" fill-opacity="0.54" stroke="var(--botanical-bloom)" stroke-width="1.45" stroke-linejoin="round"/>
      </g>
      <g class="bp-petal bp-petal-2">
        <path d="M148 89 C154 56 172 30 198 18 C182 48 172 70 162 87 Z"
          fill="var(--botanical-bloom)" fill-opacity="0.48" stroke="var(--botanical-bloom)" stroke-width="1.45" stroke-linejoin="round"/>
      </g>
      <g class="bp-petal bp-petal-3">
        <path d="M158 88 C176 62 198 44 222 36 C204 60 188 76 172 88 Z"
          fill="var(--botanical-bloom)" fill-opacity="0.40" stroke="var(--botanical-bloom)" stroke-width="1.35" stroke-linejoin="round"/>
      </g>
      <g class="bp-tongue">
        <path d="M156 88 C176 72 198 62 222 58 C200 76 178 86 158 91 Z"
          fill="var(--botanical-accent)" fill-opacity="0.40" stroke="var(--botanical-accent)" stroke-width="1.3" stroke-linejoin="round"/>
      </g>
      <path d="M118 96 C148 90 186 86 232 64 C198 98 164 112 132 110 C122 109 116 104 118 96 Z"
        fill="var(--botanical-leaf)" fill-opacity="0.36" stroke="var(--botanical-vein)" stroke-width="1.65" stroke-linejoin="round"/>
    </g>
  </svg>`;
}

const SCENE_PRESETS: Record<string, MotifSpec[]> = {
  hero: [
    { symbol: 'mc-banana-leaf', motion: 'flap', w: 300, h: 430, left: '-62px', top: '4%', tilt: -20, flip: 1, opacity: 0.145, duration: 10.5, delay: -3.2, innerSpeed: 4.3, innerDelay: -1.1 },
    { symbol: 'mc-strelitzia-bloom', motion: 'breeze', w: 245, h: 345, right: '-36px', top: '8%', tilt: 16, flip: -1, opacity: 0.155, duration: 11.4, delay: -6.8, innerSpeed: 3.6, innerDelay: -0.7 },
    { symbol: 'mc-banana-frond', motion: 'curl', w: 190, h: 290, left: '34%', top: '3%', tilt: 26, flip: 1, opacity: 0.115, duration: 12.2, delay: -8.5, innerSpeed: 5.1, innerDelay: -2.4 },
    { symbol: 'mc-strelitzia-cluster', motion: 'flap', w: 255, h: 330, left: '42%', bottom: '-60px', tilt: -14, flip: 1, opacity: 0.14, duration: 13.1, delay: -4.9, innerSpeed: 4.0, innerDelay: -1.6 },
    { symbol: 'mc-banana-frond', motion: 'breeze', w: 175, h: 265, right: '24%', top: '44%', tilt: -32, flip: -1, opacity: 0.115, duration: 9.8, delay: -7.1, innerSpeed: 4.5, innerDelay: -0.9 },
  ],
  bandA: [
    { symbol: 'mc-strelitzia-cluster', motion: 'breeze', w: 285, h: 370, left: '-58px', top: '6%', tilt: -18, flip: 1, opacity: 0.145, duration: 12.6, delay: -4.1, innerSpeed: 3.9, innerDelay: -0.8 },
    { symbol: 'mc-banana-leaf', motion: 'curl', w: 270, h: 395, right: '-52px', top: '14%', tilt: 22, flip: -1, opacity: 0.145, duration: 11.2, delay: -7.6, innerSpeed: 4.8, innerDelay: -2.1 },
    { symbol: 'mc-banana-frond', motion: 'flap', w: 190, h: 290, left: '22%', top: '54%', tilt: 30, flip: 1, opacity: 0.115, duration: 9.4, delay: -5.3, innerSpeed: 4.1, innerDelay: -1.5 },
    { symbol: 'mc-strelitzia-bloom', motion: 'sway', w: 225, h: 310, right: '20%', bottom: '-44px', tilt: -20, flip: 1, opacity: 0.14, duration: 10.8, delay: -2.9, innerSpeed: 3.5, innerDelay: -0.4 },
    { symbol: 'mc-banana-leaf', motion: 'breeze', w: 215, h: 315, left: '52%', top: '4%', tilt: -38, flip: -1, opacity: 0.11, duration: 13.7, delay: -9.2, innerSpeed: 5.2, innerDelay: -3.0 },
    { symbol: 'mc-banana-frond', motion: 'curl', w: 170, h: 255, left: '-22px', bottom: '-32px', tilt: 20, flip: 1, opacity: 0.125, duration: 10.1, delay: -1.8, innerSpeed: 4.6, innerDelay: -1.2 },
  ],
  bandB: [
    { symbol: 'mc-banana-leaf', motion: 'flap', w: 285, h: 405, right: '-56px', top: '5%', tilt: 24, flip: -1, opacity: 0.145, duration: 11.8, delay: -3.7, innerSpeed: 4.4, innerDelay: -1.3 },
    { symbol: 'mc-strelitzia-bloom', motion: 'breeze', w: 250, h: 345, left: '-46px', top: '26%', tilt: -14, flip: 1, opacity: 0.155, duration: 10.6, delay: -6.4, innerSpeed: 3.7, innerDelay: -0.6 },
    { symbol: 'mc-banana-frond', motion: 'curl', w: 200, h: 300, right: '26%', top: '12%', tilt: -26, flip: -1, opacity: 0.115, duration: 12.9, delay: -8.8, innerSpeed: 5.0, innerDelay: -2.2 },
    { symbol: 'mc-strelitzia-cluster', motion: 'flap', w: 255, h: 330, left: '34%', bottom: '-52px', tilt: 16, flip: -1, opacity: 0.14, duration: 13.5, delay: -5.5, innerSpeed: 4.1, innerDelay: -1.7 },
    { symbol: 'mc-banana-leaf', motion: 'sway', w: 225, h: 325, right: '-30px', bottom: '-40px', tilt: -22, flip: 1, opacity: 0.13, duration: 9.9, delay: -2.4, innerSpeed: 4.7, innerDelay: -0.9 },
  ],
  tallPage: [
    { symbol: 'mc-banana-leaf', motion: 'flap', w: 305, h: 435, left: '-58px', top: '2%', tilt: -18, flip: 1, opacity: 0.15, duration: 10.7, delay: -2.6, innerSpeed: 4.4, innerDelay: -1.0 },
    { symbol: 'mc-strelitzia-bloom', motion: 'breeze', w: 255, h: 355, right: '-38px', top: '5%', tilt: 16, flip: -1, opacity: 0.155, duration: 11.5, delay: -6.2, innerSpeed: 3.6, innerDelay: -0.5 },
    { symbol: 'mc-banana-frond', motion: 'curl', w: 195, h: 295, left: '28%', top: '16%', tilt: 28, flip: 1, opacity: 0.115, duration: 12.8, delay: -8.1, innerSpeed: 5.1, innerDelay: -2.3 },
    { symbol: 'mc-strelitzia-cluster', motion: 'flap', w: 270, h: 350, left: '-48px', top: '32%', tilt: -15, flip: 1, opacity: 0.145, duration: 11.9, delay: -4.4, innerSpeed: 3.9, innerDelay: -1.4 },
    { symbol: 'mc-banana-leaf', motion: 'curl', w: 275, h: 395, right: '-52px', top: '40%', tilt: 22, flip: -1, opacity: 0.145, duration: 10.4, delay: -7.5, innerSpeed: 4.9, innerDelay: -2.0 },
    { symbol: 'mc-strelitzia-bloom', motion: 'sway', w: 220, h: 305, right: '22%', top: '54%', tilt: -24, flip: 1, opacity: 0.13, duration: 9.6, delay: -3.3, innerSpeed: 3.5, innerDelay: -0.8 },
    { symbol: 'mc-banana-frond', motion: 'breeze', w: 220, h: 330, left: '-38px', top: '66%', tilt: 20, flip: 1, opacity: 0.14, duration: 12.1, delay: -5.9, innerSpeed: 4.5, innerDelay: -1.6 },
    { symbol: 'mc-strelitzia-cluster', motion: 'breeze', w: 265, h: 345, right: '-44px', top: '74%', tilt: -18, flip: -1, opacity: 0.15, duration: 11.1, delay: -7.2, innerSpeed: 3.8, innerDelay: -0.9 },
    { symbol: 'mc-banana-leaf', motion: 'flap', w: 235, h: 340, left: '26%', bottom: '-46px', tilt: -30, flip: -1, opacity: 0.125, duration: 13.2, delay: -1.9, innerSpeed: 4.6, innerDelay: -1.8 },
  ],
  footer: [
    { symbol: 'mc-banana-frond', motion: 'curl', w: 200, h: 290, left: '-38px', top: '8%', tilt: -22, flip: 1, opacity: 0.125, duration: 11.6, delay: -3.4, innerSpeed: 4.9, innerDelay: -1.2 },
    { symbol: 'mc-strelitzia-bloom', motion: 'breeze', w: 195, h: 270, right: '-28px', top: '4%', tilt: 18, flip: -1, opacity: 0.135, duration: 10.2, delay: -6.1, innerSpeed: 3.7, innerDelay: -0.7 },
    { symbol: 'mc-banana-leaf', motion: 'flap', w: 205, h: 290, left: '38%', bottom: '-68px', tilt: 16, flip: 1, opacity: 0.11, duration: 12.4, delay: -8.3, innerSpeed: 4.5, innerDelay: -1.9 },
    { symbol: 'mc-strelitzia-cluster', motion: 'sway', w: 185, h: 240, right: '20%', bottom: '-54px', tilt: -16, flip: -1, opacity: 0.115, duration: 11.9, delay: -4.7, innerSpeed: 4.0, innerDelay: -1.1 },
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
    const svgStyle = `--leaf-tilt:${m.tilt}deg;--leaf-flip:${m.flip ?? 1};--motif-opacity:${m.opacity};--motif-duration:${m.duration}s;--motif-delay:${m.delay}s;--inner-speed:${m.innerSpeed}s;--inner-delay:${m.innerDelay}s`;
    return `<span class="tropical-motif" data-motion="${m.motion}" style="${style}">${renderMotifSvg(m.symbol, svgStyle)}</span>`;
  }).join('');
  return scene;
}

export function mountTropicalBotanicals(): void {
  // Keep admin workspace distraction-free; decorate all public guest-facing pages.
  if (document.querySelector('.manage-root')) return;

  const targets: Array<{ selector: string; preset: keyof typeof SCENE_PRESETS; tone: 'sage' | 'warm' | 'dark'; bleed?: boolean }> = [
    { selector: '.hero', preset: 'hero', tone: 'sage', bleed: true },
    { selector: '.room-section', preset: 'bandA', tone: 'dark' },
    { selector: '.explore-preview', preset: 'bandB', tone: 'sage' },
    { selector: '.perks-section', preset: 'bandA', tone: 'warm' },
    { selector: '.location-section', preset: 'bandB', tone: 'sage' },
    { selector: '.details-section', preset: 'bandA', tone: 'warm' },
    { selector: '.reviews-section', preset: 'bandB', tone: 'sage' },
    { selector: '.social-section', preset: 'bandA', tone: 'warm' },
    { selector: '.cta-section', preset: 'bandB', tone: 'dark' },
    { selector: '.booking-main', preset: 'tallPage', tone: 'sage', bleed: true },
    { selector: '.houserules-main', preset: 'tallPage', tone: 'sage', bleed: true },
    { selector: '.explore-index', preset: 'tallPage', tone: 'sage', bleed: true },
    { selector: '.explore-article', preset: 'tallPage', tone: 'warm' },
    { selector: '.guide-booking', preset: 'bandB', tone: 'dark' },
    { selector: '.footer', preset: 'footer', tone: 'warm', bleed: true },
  ];

  const scenes: HTMLElement[] = [];
  for (const target of targets) {
    document.querySelectorAll<HTMLElement>(target.selector).forEach(section => {
      if (section.querySelector(':scope > .botanical-scene')) return;
      section.classList.add('has-botanicals');
      if (target.bleed || section.classList.contains('wrap') || section.classList.contains('footer')) {
        section.classList.add('botanical-bleed');
      }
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
    }, { rootMargin: '120px' });
    scenes.forEach(scene => observer.observe(scene));
  } else {
    scenes.forEach(scene => scene.classList.add('motion-active'));
  }

  window.addEventListener('scroll', scheduleParallax, { passive: true });
  window.addEventListener('resize', scheduleParallax, { passive: true });
  reducedMotion.addEventListener('change', scheduleParallax);
  scheduleParallax();
}
