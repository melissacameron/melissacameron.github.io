// Subtle animated smoke behind the page, using Paper's gem-smoke shader
// (https://shaders.paper.design/gem-smoke, Apache-2.0).
import {
  ShaderMount,
  gemSmokeFragmentShader,
  getShaderColorFromString,
  GemSmokeShapes,
  ShaderFitOptions,
} from 'https://cdn.jsdelivr.net/npm/@paper-design/shaders@0.0.84/+esm';

const TRANSPARENT_PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

// Shared shape and motion settings.
const SETTINGS = {
  shape: 'circle',
  speed: 0.4,
  scale: 0.35,
  size: 1,
  outerDistortion: 0.63,
  innerDistortion: 0.8,
  outerGlow: 0.55,
  innerGlow: 1,
  offset: -1,
  angle: 10,
  // The circle sits above the name, left-aligned with it, at this size (px).
  // circleGap is the space between the circle and the name.
  circleDiameter: 24,
  circleGap: 32,
};

// Smoke colors sit just off the page background so the motion is barely there.
const PALETTES = {
  light: { colorBack: '#f4f6f6', colorInner: '#f4f6f6', colors: ['#e7eded', '#edf2f2'] },
  dark: { colorBack: '#0f191c', colorInner: '#0f191c', colors: ['#162429', '#162429'] },
};

const el = document.querySelector('.smoke');
// <div class="smoke" data-circle="hidden"> keeps the smoke but parks the circle
// just above the top of the screen (used on project pages).
const hideCircle = el && el.dataset.circle === 'hidden';
// <div class="smoke" data-speed="0.12"> overrides SETTINGS.speed for that page
// (project pages run slower than the homepage).
const pageSpeed = el && el.dataset.speed ? Number(el.dataset.speed) : SETTINGS.speed;
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function theme() {
  return darkQuery.matches ? 'dark' : 'light';
}

// Where the circle goes: above the name, left-aligned with its first letter.
// The shader places shapes relative to the larger viewport side (B), so
// offsets and scale are in units of B. A circle at scale k is ~0.99 * B * k wide.
function circleLayout() {
  const s = SETTINGS;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const B = Math.max(vw, vh);
  let cx = vw / 2;
  let cy = vh / 2;
  const h1 = document.querySelector('h1');
  if (h1 && h1.firstChild) {
    const range = document.createRange();
    range.selectNodeContents(h1);
    const rects = range.getClientRects();
    if (rects.length) {
      const first = rects[0];
      cx = first.left + s.circleDiameter / 2;
      cy = first.top - s.circleGap - s.circleDiameter / 2;
    }
  }
  if (hideCircle) {
    cy = -s.circleDiameter;
  }
  const scale = s.circleDiameter / (0.99 * B);
  // Keep the smoke looking the same as at the tuned scale/size: the shader
  // multiplies smoke coordinates by m(size), so match m * (scale / tunedScale).
  const m0 = s.size <= 1 ? 4 - 3 * s.size : 1 / s.size;
  const m = (m0 * scale) / s.scale;
  const size = m <= 1 ? 1 / m : Math.max(0, (4 - Math.min(m, 4)) / 3);
  return { offsetX: (cx - vw / 2) / B, offsetY: (cy - vh / 2) / B, scale, size };
}

function uniforms() {
  const p = PALETTES[theme()];
  const s = SETTINGS;
  const c = circleLayout();
  return {
    u_colors: p.colors.map(getShaderColorFromString),
    u_colorsCount: p.colors.length,
    u_colorBack: getShaderColorFromString(p.colorBack),
    u_colorInner: getShaderColorFromString(p.colorInner),
    u_image: TRANSPARENT_PIXEL,
    u_isImage: false,
    u_shape: GemSmokeShapes[s.shape],
    u_innerDistortion: s.innerDistortion,
    u_outerDistortion: s.outerDistortion,
    u_outerGlow: s.outerGlow,
    u_innerGlow: s.innerGlow,
    u_offset: s.offset,
    u_angle: s.angle,
    u_size: c.size,
    u_fit: ShaderFitOptions.cover,
    u_scale: c.scale,
    u_rotation: 0,
    u_offsetX: c.offsetX,
    u_offsetY: c.offsetY,
    u_originX: 0.5,
    u_originY: 0.5,
    u_worldWidth: 0,
    u_worldHeight: 0,
  };
}

function speed() {
  return reducedMotion.matches ? 0 : pageSpeed;
}

if (el) {
  try {
    const mount = new ShaderMount(el, gemSmokeFragmentShader, uniforms(), undefined, speed(), 0, 1);
    const update = () => {
      mount.setUniforms(uniforms());
      mount.setSpeed(speed());
    };
    darkQuery.addEventListener('change', update);
    reducedMotion.addEventListener('change', update);
    // Keep the circle beside the name as the page scrolls, resizes, or fonts load.
    let queued = false;
    const reposition = () => {
      if (queued) {
        return;
      }
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        mount.setUniforms(uniforms());
      });
    };
    window.addEventListener('scroll', reposition, { passive: true });
    window.addEventListener('resize', reposition);
    document.fonts.ready.then(reposition);
  } catch (e) {
    // No WebGL: the plain background still shows.
  }
}
