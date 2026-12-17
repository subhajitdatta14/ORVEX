// ORVEX — Immersive 3D Experience (Obsidian Glassmorphic Studio UI)
// Safe DOM + SVG construction (no innerHTML), responsive desktop sidebar & mobile bottom sheet.

import { ENVIRONMENT_PRESETS, sanitizeEnvId } from './environments.js';
import { SUBJECT_PRESETS, sanitizeSubjectId } from './subjects.js';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const SVG_NS = 'http://www.w3.org/2000/svg';

export function clampNumber(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function sanitizeHexColor(val, fallback) {
  if (typeof val === 'string' && HEX_COLOR_REGEX.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

export const FUR_PRESETS = [
  {
    name: 'Sakura Mochi',
    baseColor: '#5e2bff',
    tipColor: '#ff9ec7',
    furLength: 0.31,
    furDensity: 0.75,
    roughness: 0.77,
    specular: 0.24,
    clumping: 0.35,
    curliness: 0.23
  },
  {
    name: 'Golden Fluff',
    baseColor: '#7c3f14',
    tipColor: '#fde68a',
    furLength: 0.38,
    furDensity: 0.92,
    roughness: 0.77,
    specular: 0.24,
    clumping: 0.64,
    curliness: 0.58
  },
  {
    name: 'Midnight Velvet',
    baseColor: '#131638',
    tipColor: '#67e8f9',
    furLength: 0.29,
    furDensity: 0.95,
    roughness: 0.77,
    specular: 0.24,
    clumping: 0.44,
    curliness: 0.15
  },
  {
    name: 'Matcha Puff',
    baseColor: '#1e4631',
    tipColor: '#bbf7d0',
    furLength: 0.36,
    furDensity: 0.86,
    roughness: 0.77,
    specular: 0.24,
    clumping: 0.62,
    curliness: 0.72
  }
];

function createSvgIcon(paths, viewBox = '0 0 24 24', className = 'ui-icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.85');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', className);

  for (const spec of paths) {
    const el = document.createElementNS(SVG_NS, spec.tag || 'path');
    Object.keys(spec).forEach((attr) => {
      if (attr !== 'tag') {
        el.setAttribute(attr, String(spec[attr]));
      }
    });
    svg.appendChild(el);
  }
  return svg;
}

function getEnvironmentIcon(envId) {
  switch (envId) {
    case 'studio':
      return createSvgIcon([
        { tag: 'circle', cx: 12, cy: 12, r: 4 },
        { d: 'M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3' }
      ]);
    case 'neon-lab':
      return createSvgIcon([
        { d: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z' },
        { d: 'M12 12l8-4.5M12 12v9M12 12L4 7.5' }
      ]);
    case 'aurora':
      return createSvgIcon([
        { d: 'M3 16c3-6 6-6 9 0s6 6 9 0' },
        { d: 'M3 10c3-5 6-5 9 0s6 5 9 0' }
      ]);
    case 'ar':
      return createSvgIcon([
        { d: 'M4 8V6a2 2 0 0 1 2-2h2M20 8V6a2 2 0 0 0-2-2h-2M4 16v2a2 2 0 0 0 2 2h2M20 16v2a2 2 0 0 1-2 2h-2' },
        { tag: 'circle', cx: 12, cy: 12, r: 3.5 }
      ]);
    default:
      return createSvgIcon([{ tag: 'circle', cx: 12, cy: 12, r: 6 }]);
  }
}

function getSubjectIcon(subjectId) {
  switch (subjectId) {
    case 'torus':
      return createSvgIcon([
        { tag: 'circle', cx: 12, cy: 12, r: 8.5 },
        { tag: 'circle', cx: 12, cy: 12, r: 3.2 }
      ], '0 0 24 24', 'subject-btn-icon');
    case 'rounded-cube':
      return createSvgIcon([
        { tag: 'rect', x: 4, y: 4, width: 16, height: 16, rx: 4.5 },
        { tag: 'circle', cx: 9.2, cy: 11.5, r: 1.1, fill: 'currentColor' },
        { tag: 'circle', cx: 14.8, cy: 11.5, r: 1.1, fill: 'currentColor' }
      ], '0 0 24 24', 'subject-btn-icon');
    case 'furry-sphere':
      return createSvgIcon([
        { tag: 'circle', cx: 12, cy: 12, r: 8.5 },
        { tag: 'circle', cx: 9.2, cy: 11.5, r: 1.1, fill: 'currentColor' },
        { tag: 'circle', cx: 14.8, cy: 11.5, r: 1.1, fill: 'currentColor' }
      ], '0 0 24 24', 'subject-btn-icon');
    default:
      return createSvgIcon([{ tag: 'circle', cx: 12, cy: 12, r: 7 }], '0 0 24 24', 'subject-btn-icon');
  }
}

export function createMinimalUI(container, state, onChange) {
  // =========================================================================
  // 1. TOP-LEFT BRAND BADGE (#page-nav)
  // =========================================================================
  let pageNav = document.getElementById('page-nav');
  if (!pageNav) {
    pageNav = document.createElement('nav');
    pageNav.id = 'page-nav';
    pageNav.setAttribute('aria-label', 'ORVEX Brand');
    document.body.appendChild(pageNav);
  }
  pageNav.replaceChildren();

  const brandPill = document.createElement('a');
  brandPill.href = './index.html';
  brandPill.className = 'brand-pill';
  brandPill.setAttribute('aria-label', 'ORVEX — Immersive 3D Experience');

  const brandEmblem = createSvgIcon([
    { tag: 'circle', cx: 12, cy: 12, r: 8 },
    { tag: 'circle', cx: 12, cy: 12, r: 3 }
  ], '0 0 24 24', 'brand-emblem');

  const brandCopy = document.createElement('div');
  brandCopy.className = 'brand-copy';

  const brandTopRow = document.createElement('div');
  brandTopRow.className = 'brand-top-row';

  const brandText = document.createElement('span');
  brandText.className = 'brand-wordmark';
  brandText.textContent = 'ORVEX';

  const brandBadge = document.createElement('span');
  brandBadge.className = 'brand-badge';
  brandBadge.textContent = 'GPU';

  brandTopRow.appendChild(brandText);
  brandTopRow.appendChild(brandBadge);

  const brandTagline = document.createElement('span');
  brandTagline.className = 'brand-tagline';
  brandTagline.textContent = 'Immersive 3D Experience';

  brandCopy.appendChild(brandTopRow);
  brandCopy.appendChild(brandTagline);

  brandPill.appendChild(brandEmblem);
  brandPill.appendChild(brandCopy);
  pageNav.appendChild(brandPill);

  // =========================================================================
  // 2. TOP FLOATING ENVIRONMENT & ENGINE DOCK (#scene-nav)
  // =========================================================================
  let sceneNav = document.getElementById('scene-nav');
  if (!sceneNav) {
    sceneNav = document.createElement('nav');
    sceneNav.id = 'scene-nav';
    sceneNav.className = 'scene-nav-bar';
    sceneNav.setAttribute('aria-label', 'Environment Selection');
    document.body.appendChild(sceneNav);
  }
  sceneNav.replaceChildren();

  const sceneButtons = {};

  for (const env of ENVIRONMENT_PRESETS) {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'scene-pill';
    pill.setAttribute('data-env', env.id);
    pill.setAttribute('aria-label', `${env.name} · ${env.subtitle}`);
    const isCurrent = sanitizeEnvId(state.environment, 'studio') === env.id;
    pill.classList.toggle('active', isCurrent);
    pill.setAttribute('aria-selected', String(isCurrent));

    const icon = getEnvironmentIcon(env.id);

    const label = document.createElement('span');
    label.className = 'scene-pill-label';
    label.textContent = env.name;

    pill.appendChild(icon);
    pill.appendChild(label);

    pill.addEventListener('click', () => {
      const safeEnv = sanitizeEnvId(env.id, 'studio');
      state.environment = safeEnv;
      updateEnvSelectionUI(safeEnv);
      onChange('environment', safeEnv);
    });

    sceneButtons[env.id] = pill;
    sceneNav.appendChild(pill);
  }

  const navDivider = document.createElement('span');
  navDivider.className = 'scene-nav-divider';
  navDivider.setAttribute('aria-hidden', 'true');
  sceneNav.appendChild(navDivider);

  const topGpuFurPill = document.createElement('button');
  topGpuFurPill.type = 'button';
  topGpuFurPill.className = 'scene-pill gpu-fur-pill';
  topGpuFurPill.setAttribute('aria-label', 'Toggle between GPU Fur simulation and lightweight WebGL mode');

  const topGpuDot = document.createElement('span');
  topGpuDot.className = 'scene-pill-dot';

  const topGpuLabel = document.createElement('span');
  topGpuLabel.className = 'scene-pill-label';

  topGpuFurPill.appendChild(topGpuDot);
  topGpuFurPill.appendChild(topGpuLabel);
  sceneNav.appendChild(topGpuFurPill);

  // =========================================================================
  // 3. REDESIGNED CONTROL SIDEBAR (#ui-root) & MOBILE BOTTOM SHEET
  // =========================================================================
  container.replaceChildren();

  let mobileBackdrop = document.getElementById('mobile-sheet-backdrop');
  if (!mobileBackdrop) {
    mobileBackdrop = document.createElement('div');
    mobileBackdrop.id = 'mobile-sheet-backdrop';
    mobileBackdrop.className = 'mobile-sheet-backdrop';
    mobileBackdrop.setAttribute('aria-hidden', 'true');
    document.body.appendChild(mobileBackdrop);
  }

  let mobileControlsBtn = document.getElementById('mobile-controls-btn');
  if (!mobileControlsBtn) {
    mobileControlsBtn = document.createElement('button');
    mobileControlsBtn.id = 'mobile-controls-btn';
    mobileControlsBtn.type = 'button';
    mobileControlsBtn.className = 'mobile-controls-btn';
    mobileControlsBtn.setAttribute('aria-label', 'Open simulation controls');
    mobileControlsBtn.setAttribute('aria-expanded', 'false');
    document.body.appendChild(mobileControlsBtn);
  }
  mobileControlsBtn.replaceChildren();

  const mobileBtnDot = document.createElement('span');
  mobileBtnDot.className = 'mobile-controls-btn-dot';

  const mobileBtnLabel = document.createElement('span');
  mobileBtnLabel.className = 'mobile-controls-btn-label';
  mobileBtnLabel.textContent = 'Studio Controls';

  const mobileBtnSep = document.createElement('span');
  mobileBtnSep.className = 'mobile-controls-btn-sep';
  mobileBtnSep.setAttribute('aria-hidden', 'true');
  mobileBtnSep.textContent = '·';

  const mobileBtnScene = document.createElement('span');
  mobileBtnScene.className = 'mobile-controls-btn-scene';
  const currentPresetInit =
    ENVIRONMENT_PRESETS.find((e) => e.id === sanitizeEnvId(state.environment, 'studio')) ||
    ENVIRONMENT_PRESETS[0];
  mobileBtnScene.textContent = currentPresetInit.name;

  mobileControlsBtn.appendChild(mobileBtnDot);
  mobileControlsBtn.appendChild(mobileBtnLabel);
  mobileControlsBtn.appendChild(mobileBtnSep);
  mobileControlsBtn.appendChild(mobileBtnScene);

  const handleWrap = document.createElement('div');
  handleWrap.className = 'mobile-sheet-handle-wrap';
  handleWrap.setAttribute('aria-hidden', 'true');
  const handleBar = document.createElement('div');
  handleBar.className = 'mobile-sheet-handle';
  handleWrap.appendChild(handleBar);
  container.appendChild(handleWrap);

  // Sidebar Header
  const header = document.createElement('div');
  header.className = 'ui-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'ui-title-wrap';

  const dot = document.createElement('span');
  dot.className = 'ui-dot';

  const titleStack = document.createElement('div');
  titleStack.className = 'ui-title-stack';

  const title = document.createElement('span');
  title.className = 'ui-title';
  title.textContent = 'Simulation Studio';

  const subtitle = document.createElement('span');
  subtitle.className = 'ui-subtitle';
  subtitle.textContent = '64 Shells · 60k Strands';

  titleStack.appendChild(title);
  titleStack.appendChild(subtitle);
  titleWrap.appendChild(dot);
  titleWrap.appendChild(titleStack);

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'ui-toggle-btn';

  function isMobileViewport() {
    return window.matchMedia('(max-width: 768px)').matches;
  }

  function syncSidebarLayoutClass() {
    const collapsed = container.classList.contains('collapsed');
    document.body.classList.toggle('sidebar-collapsed', collapsed);
  }

  function syncToggleBtnLabel() {
    if (isMobileViewport()) {
      const isOpen = container.classList.contains('mobile-sheet-open');
      toggleBtn.textContent = isOpen ? 'Done' : 'Controls';
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
      mobileControlsBtn.setAttribute('aria-expanded', String(isOpen));
    } else {
      const isCollapsed = container.classList.contains('collapsed');
      toggleBtn.textContent = isCollapsed ? 'Expand' : 'Hide';
      toggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
    }
    syncSidebarLayoutClass();
  }

  function setMobileSheetOpen(open) {
    const isOpen = Boolean(open);
    container.classList.toggle('mobile-sheet-open', isOpen);
    mobileBackdrop.classList.toggle('active', isOpen);
    document.body.classList.toggle('mobile-sheet-active', isOpen);
    syncToggleBtnLabel();
  }

  toggleBtn.setAttribute('aria-label', 'Toggle settings panel');
  syncToggleBtnLabel();

  mobileControlsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setMobileSheetOpen(true);
  });

  mobileBackdrop.addEventListener('click', (e) => {
    e.stopPropagation();
    setMobileSheetOpen(false);
  });

  handleWrap.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isMobileViewport()) {
      setMobileSheetOpen(false);
    }
  });

  let touchStartY = null;
  function onSheetTouchStart(e) {
    if (!isMobileViewport()) return;
    if (e.touches && e.touches.length === 1) {
      touchStartY = e.touches[0].clientY;
    }
  }
  function onSheetTouchEnd(e) {
    if (touchStartY === null || !isMobileViewport()) return;
    if (e.changedTouches && e.changedTouches.length === 1) {
      const deltaY = e.changedTouches[0].clientY - touchStartY;
      if (deltaY > 36) {
        setMobileSheetOpen(false);
      }
    }
    touchStartY = null;
  }
  handleWrap.addEventListener('touchstart', onSheetTouchStart, { passive: true });
  handleWrap.addEventListener('touchend', onSheetTouchEnd, { passive: true });
  header.addEventListener('touchstart', onSheetTouchStart, { passive: true });
  header.addEventListener('touchend', onSheetTouchEnd, { passive: true });

  window.addEventListener('resize', () => {
    if (!isMobileViewport() && container.classList.contains('mobile-sheet-open')) {
      setMobileSheetOpen(false);
    } else {
      syncToggleBtnLabel();
    }
  });

  toggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isMobileViewport()) {
      const nextOpen = !container.classList.contains('mobile-sheet-open');
      setMobileSheetOpen(nextOpen);
      return;
    }
    container.classList.toggle('collapsed');
    syncToggleBtnLabel();
  });

  header.addEventListener('click', () => {
    if (isMobileViewport()) return;
    if (container.classList.contains('collapsed')) {
      container.classList.remove('collapsed');
      syncToggleBtnLabel();
    }
  });

  header.appendChild(titleWrap);
  header.appendChild(toggleBtn);
  container.appendChild(header);

  const body = document.createElement('div');
  body.className = 'ui-body';
  container.appendChild(body);

  const sliderRefs = {};
  const colorRefs = {};
  const mobileSceneButtons = {};
  const subjectButtons = {};
  const presetButtons = [];

  function addSection(titleText, iconSpec = null) {
    const sec = document.createElement('section');
    sec.className = 'ui-section';
    const h = document.createElement('div');
    h.className = 'ui-section-header';

    if (iconSpec) {
      h.appendChild(createSvgIcon(iconSpec, '0 0 24 24', 'ui-section-icon'));
    }

    const titleEl = document.createElement('span');
    titleEl.className = 'ui-section-title';
    titleEl.textContent = titleText;
    h.appendChild(titleEl);

    sec.appendChild(h);
    body.appendChild(sec);
    return sec;
  }

  // --- Mobile-Only Section: Environment Selection ---
  const mobileSceneSection = addSection('Environment', [
    { tag: 'circle', cx: 12, cy: 12, r: 9 },
    { d: 'M3.6 9h16.8M3.6 15h16.8' }
  ]);
  mobileSceneSection.classList.add('mobile-scene-section');

  const mobileSceneGrid = document.createElement('div');
  mobileSceneGrid.className = 'preset-grid mobile-scene-grid';

  for (const env of ENVIRONMENT_PRESETS) {
    const mBtn = document.createElement('button');
    mBtn.type = 'button';
    mBtn.className = 'preset-btn mobile-scene-btn';
    mBtn.setAttribute('data-env', env.id);
    mBtn.setAttribute('aria-label', `${env.name} · ${env.subtitle}`);
    const isCur = sanitizeEnvId(state.environment, 'studio') === env.id;
    mBtn.classList.toggle('active', isCur);
    mBtn.setAttribute('aria-selected', String(isCur));

    const mIcon = getEnvironmentIcon(env.id);

    const mLabel = document.createElement('span');
    mLabel.className = 'preset-label';
    mLabel.textContent = env.name;

    mBtn.appendChild(mIcon);
    mBtn.appendChild(mLabel);

    mBtn.addEventListener('click', () => {
      const safeEnv = sanitizeEnvId(env.id, 'studio');
      state.environment = safeEnv;
      updateEnvSelectionUI(safeEnv);
      onChange('environment', safeEnv);
    });

    mobileSceneButtons[env.id] = mBtn;
    mobileSceneGrid.appendChild(mBtn);
  }
  mobileSceneSection.appendChild(mobileSceneGrid);

  function setRangeFillPercent(input, val, min, max) {
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--pct', `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`);
  }

  function addSlider(parent, key, labelText, min, max, step, formatFn) {
    const row = document.createElement('div');
    row.className = 'control-row';

    const labelRow = document.createElement('div');
    labelRow.className = 'control-label-row';

    const lbl = document.createElement('span');
    lbl.className = 'control-label';
    lbl.textContent = labelText;

    const valSpan = document.createElement('span');
    valSpan.className = 'control-val';
    valSpan.textContent = formatFn(state[key]);

    labelRow.appendChild(lbl);
    labelRow.appendChild(valSpan);

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(state[key]);
    input.setAttribute('aria-label', labelText);
    setRangeFillPercent(input, state[key], min, max);

    input.addEventListener('input', () => {
      const sanitized = clampNumber(input.value, min, max, state[key]);
      state[key] = sanitized;
      valSpan.textContent = formatFn(sanitized);
      setRangeFillPercent(input, sanitized, min, max);
      onChange(key, sanitized);
    });

    row.appendChild(labelRow);
    row.appendChild(input);
    parent.appendChild(row);

    sliderRefs[key] = { input, valSpan, formatFn, min, max };
  }

  // --- Section 0: Shape Selector ([ TORUS ] [ ROUNDED CUBE ] [ FURRY SPHERE ]) ---
  const subjectSection = addSection('Subject', [
    { d: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z' }
  ]);
  const subjectRow = document.createElement('div');
  subjectRow.className = 'subject-grid subject-selector-row';
  subjectRow.setAttribute('role', 'group');
  subjectRow.setAttribute('aria-label', 'Fur Subject Selector');

  for (const subj of SUBJECT_PRESETS) {
    const sBtn = document.createElement('button');
    sBtn.type = 'button';
    sBtn.className = 'subject-card-btn engine-mode-btn';
    sBtn.setAttribute('data-subject', subj.id);
    sBtn.setAttribute('aria-label', `Select ${subj.label} fur subject`);

    const sIcon = getSubjectIcon(subj.id);
    const sLabel = document.createElement('span');
    sLabel.className = 'subject-card-label';
    sLabel.textContent = subj.label;

    sBtn.appendChild(sIcon);
    sBtn.appendChild(sLabel);

    const isCurrentSubj = sanitizeSubjectId(state.subject, 'torus') === subj.id;
    sBtn.classList.toggle('active', isCurrentSubj);
    sBtn.setAttribute('aria-pressed', String(isCurrentSubj));

    sBtn.addEventListener('click', () => {
      const safeSubj = sanitizeSubjectId(subj.id, 'torus');
      if (state.subject === safeSubj) return;
      state.subject = safeSubj;
      updateSubjectSelectionUI(safeSubj);
      onChange('subject', safeSubj);
    });

    subjectButtons[subj.id] = sBtn;
    subjectRow.appendChild(sBtn);
  }
  subjectSection.appendChild(subjectRow);

  // --- Section 1: Quick Presets ---
  const presetSection = addSection('Quick Presets', [
    { d: 'M12 3a9 9 0 1 0 9 9c0-.46-.4-.8-.85-.8h-1.65a2.5 2.5 0 0 1-2.5-2.5c0-.46-.34-.85-.8-.85H12' },
    { tag: 'circle', cx: 8.5, cy: 10.5, r: 1, fill: 'currentColor' },
    { tag: 'circle', cx: 12, cy: 7.5, r: 1, fill: 'currentColor' }
  ]);
  const presetGrid = document.createElement('div');
  presetGrid.className = 'preset-grid';

  for (const preset of FUR_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn';
    if (state.baseColor === preset.baseColor && state.tipColor === preset.tipColor) {
      btn.classList.add('active');
    }

    const pDot = document.createElement('span');
    pDot.className = 'preset-dot';
    pDot.style.background = `linear-gradient(135deg, ${preset.tipColor} 0%, ${preset.baseColor} 100%)`;

    const pLabel = document.createElement('span');
    pLabel.className = 'preset-label';
    pLabel.textContent = preset.name;

    btn.appendChild(pDot);
    btn.appendChild(pLabel);

    btn.addEventListener('click', () => {
      presetButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      Object.keys(preset).forEach((k) => {
        if (k === 'name') return;
        state[k] = preset[k];
        if (sliderRefs[k]) {
          sliderRefs[k].input.value = String(preset[k]);
          sliderRefs[k].valSpan.textContent = sliderRefs[k].formatFn(preset[k]);
          setRangeFillPercent(sliderRefs[k].input, preset[k], sliderRefs[k].min, sliderRefs[k].max);
        }
        if (colorRefs[k]) {
          colorRefs[k].value = preset[k];
        }
        onChange(k, preset[k]);
      });
    });
    presetButtons.push(btn);
    presetGrid.appendChild(btn);
  }
  presetSection.appendChild(presetGrid);

  // --- Section 2: Coat Materials & Engine ---
  const geoSection = addSection('Coat & Engine', [
    { d: 'M4 17l6-6 4 4 6-6' },
    { d: 'M4 11l6-6 4 4 6-6' }
  ]);

  const engineModeRow = document.createElement('div');
  engineModeRow.className = 'dpr-selector-row engine-mode-row';

  const gpuFurModeBtn = document.createElement('button');
  gpuFurModeBtn.type = 'button';
  gpuFurModeBtn.className = 'dpr-pill-btn engine-mode-btn';
  gpuFurModeBtn.textContent = 'WebGPU (Default)';
  gpuFurModeBtn.setAttribute('aria-label', 'Switch to default 60k WebGPU Fur and GPGPU physics');

  const webglModeBtn = document.createElement('button');
  webglModeBtn.type = 'button';
  webglModeBtn.className = 'dpr-pill-btn engine-mode-btn';
  webglModeBtn.textContent = 'WebGL';
  webglModeBtn.setAttribute('aria-label', 'Switch to lightweight WebGL Fur mode');

  engineModeRow.appendChild(gpuFurModeBtn);
  engineModeRow.appendChild(webglModeBtn);
  geoSection.appendChild(engineModeRow);

  addSlider(
    geoSection,
    'furLength',
    'Fur Length',
    0.06,
    0.62,
    0.01,
    (v) => `${(v * 2.0).toFixed(2)}" (${Math.round(v * 50.8)} mm)`
  );
  addSlider(
    geoSection,
    'furDensity',
    'Fur Density',
    0.12,
    1.0,
    0.01,
    (v) =>
      state.gpuFurEnabled
        ? `${Math.round(v * 100)}% (${Math.round(v * 60)}k)`
        : `${Math.round(v * 100)}% (WebGL)`
  );
  addSlider(
    geoSection,
    'curliness',
    'Curl / Waviness',
    0.0,
    1.0,
    0.01,
    (v) => `${Math.round(v * 100)}%`
  );
  addSlider(
    geoSection,
    'clumping',
    'Tuft Clumping',
    0.0,
    1.0,
    0.01,
    (v) => `${Math.round(v * 100)}%`
  );

  // --- Section 3: Physical Hair Shading ---
  const shadingSection = addSection('Physical Hair Shading', [
    { d: 'M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z' }
  ]);

  const colorGrid = document.createElement('div');
  colorGrid.className = 'color-grid';

  function addColorPicker(key, labelText) {
    const cell = document.createElement('label');
    cell.className = 'color-cell';

    const span = document.createElement('span');
    span.textContent = labelText;

    const picker = document.createElement('input');
    picker.type = 'color';
    picker.value = sanitizeHexColor(state[key], '#ff9ec7');
    picker.setAttribute('aria-label', labelText);

    picker.addEventListener('input', () => {
      const safeColor = sanitizeHexColor(picker.value, state[key]);
      state[key] = safeColor;
      presetButtons.forEach((b) => b.classList.remove('active'));
      onChange(key, safeColor);
    });

    cell.appendChild(span);
    cell.appendChild(picker);
    colorGrid.appendChild(cell);
    colorRefs[key] = picker;
  }

  addColorPicker('baseColor', 'Root Color');
  addColorPicker('tipColor', 'Tip Color');
  shadingSection.appendChild(colorGrid);

  addSlider(
    shadingSection,
    'roughness',
    'Roughness',
    0.06,
    0.95,
    0.01,
    (v) => v.toFixed(2)
  );
  addSlider(
    shadingSection,
    'specular',
    'Specular',
    0.0,
    2.0,
    0.02,
    (v) => v.toFixed(2)
  );

  // --- Section 4: Lighting & Wind ---
  const lightSection = addSection('Lighting & Wind', [
    { d: 'M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2' }
  ]);

  const keyColorCell = document.createElement('label');
  keyColorCell.className = 'color-cell color-cell-full';

  const keyColorSpan = document.createElement('span');
  keyColorSpan.textContent = 'Key Light Color';

  const keyColorPicker = document.createElement('input');
  keyColorPicker.type = 'color';
  keyColorPicker.value = sanitizeHexColor(state.keyColor, '#fff7ed');
  keyColorPicker.setAttribute('aria-label', 'Key Light Color');

  keyColorPicker.addEventListener('input', () => {
    const safeColor = sanitizeHexColor(keyColorPicker.value, state.keyColor || '#fff7ed');
    state.keyColor = safeColor;
    onChange('keyColor', safeColor);
  });

  keyColorCell.appendChild(keyColorSpan);
  keyColorCell.appendChild(keyColorPicker);
  lightSection.appendChild(keyColorCell);
  colorRefs.keyColor = keyColorPicker;

  addSlider(
    lightSection,
    'lightAngle',
    'Key Light Angle',
    -180,
    180,
    1,
    (v) => `${Math.round(v)}°`
  );
  addSlider(
    lightSection,
    'lightIntensity',
    'Key Intensity',
    0.2,
    2.5,
    0.05,
    (v) => v.toFixed(2)
  );
  addSlider(
    lightSection,
    'rimIntensity',
    'Rim Scatter',
    0.0,
    2.5,
    0.05,
    (v) => v.toFixed(2)
  );
  addSlider(
    lightSection,
    'windStrength',
    'Wind Breeze',
    0.0,
    2.5,
    0.05,
    (v) => v.toFixed(2)
  );

  // --- Section 5: Camera-Free Holographic AR Stage Controls (Active only in AR View) ---
  const arSection = addSection('AR Holographic Stage', [
    { d: 'M4 8V6a2 2 0 0 1 2-2h2M20 8V6a2 2 0 0 0-2-2h-2M4 16v2a2 2 0 0 0 2 2h2M20 16v2a2 2 0 0 1-2 2h-2' }
  ]);
  arSection.className = 'ui-section ar-section';
  arSection.style.display = state.environment === 'ar' ? 'block' : 'none';

  const arControlsWrap = document.createElement('div');
  arControlsWrap.className = 'ar-controls-wrap';

  const arStatusRow = document.createElement('div');
  arStatusRow.className = 'ar-status-row';

  const arStatusDot = document.createElement('span');
  arStatusDot.className = 'ar-status-dot live';

  const arStatusText = document.createElement('span');
  arStatusText.className = 'ar-status-text';
  arStatusText.textContent = 'Holographic 3D Stage · Camera-Free';

  arStatusRow.appendChild(arStatusDot);
  arStatusRow.appendChild(arStatusText);
  arControlsWrap.appendChild(arStatusRow);

  const arActionRow = document.createElement('div');
  arActionRow.className = 'action-row';

  let tapJumpActive = state.arTapToJump !== undefined ? Boolean(state.arTapToJump) : true;
  const tapJumpBtn = document.createElement('button');
  tapJumpBtn.type = 'button';
  tapJumpBtn.className = `action-btn${tapJumpActive ? ' active' : ''}`;
  tapJumpBtn.textContent = tapJumpActive ? 'Tap to Jump: ON' : 'Tap to Jump: OFF';
  tapJumpBtn.addEventListener('click', () => {
    tapJumpActive = !tapJumpActive;
    state.arTapToJump = tapJumpActive;
    tapJumpBtn.textContent = tapJumpActive ? 'Tap to Jump: ON' : 'Tap to Jump: OFF';
    tapJumpBtn.classList.toggle('active', tapJumpActive);
    onChange('arToggleTapJump', tapJumpActive);
  });

  let turntableActive = Boolean(state.arTurntable);
  const turntableBtn = document.createElement('button');
  turntableBtn.type = 'button';
  turntableBtn.className = `action-btn${turntableActive ? ' active' : ''}`;
  turntableBtn.textContent = turntableActive ? 'Turntable: ON' : 'Turntable: OFF';
  turntableBtn.addEventListener('click', () => {
    turntableActive = !turntableActive;
    state.arTurntable = turntableActive;
    turntableBtn.textContent = turntableActive ? 'Turntable: ON' : 'Turntable: OFF';
    turntableBtn.classList.toggle('active', turntableActive);
    onChange('arToggleTurntable', turntableActive);
  });

  const arActionRow2 = document.createElement('div');
  arActionRow2.className = 'action-row';

  let holoGridActive = state.arHoloGrid !== undefined ? Boolean(state.arHoloGrid) : true;
  const holoGridBtn = document.createElement('button');
  holoGridBtn.type = 'button';
  holoGridBtn.className = `action-btn${holoGridActive ? ' active' : ''}`;
  holoGridBtn.textContent = holoGridActive ? 'Holo Grid: ON' : 'Holo Grid: OFF';
  holoGridBtn.addEventListener('click', () => {
    holoGridActive = !holoGridActive;
    state.arHoloGrid = holoGridActive;
    holoGridBtn.textContent = holoGridActive ? 'Holo Grid: ON' : 'Holo Grid: OFF';
    holoGridBtn.classList.toggle('active', holoGridActive);
    onChange('arToggleHoloGrid', holoGridActive);
  });

  const resetViewBtn = document.createElement('button');
  resetViewBtn.type = 'button';
  resetViewBtn.className = 'action-btn';
  resetViewBtn.textContent = 'Center Stage';
  resetViewBtn.addEventListener('click', () => {
    onChange('arResetPosition', true);
  });

  arActionRow.appendChild(tapJumpBtn);
  arActionRow.appendChild(turntableBtn);
  arActionRow2.appendChild(holoGridBtn);
  arActionRow2.appendChild(resetViewBtn);
  arControlsWrap.appendChild(arActionRow);
  arControlsWrap.appendChild(arActionRow2);
  arSection.appendChild(arControlsWrap);

  function updateGPUFurModeUI(isGpuFur) {
    const enabled = Boolean(isGpuFur);
    state.gpuFurEnabled = enabled;

    topGpuFurPill.classList.toggle('active', enabled);
    topGpuFurPill.setAttribute('aria-pressed', String(enabled));
    topGpuLabel.textContent = enabled ? 'GPU Fur: ON' : 'WebGL Mode';
    subtitle.textContent = enabled ? '64 Shells · 60k Strands' : '32 Shells · 26k Strands';

    webglModeBtn.classList.toggle('active', !enabled);
    webglModeBtn.setAttribute('aria-pressed', String(!enabled));
    gpuFurModeBtn.classList.toggle('active', enabled);
    gpuFurModeBtn.setAttribute('aria-pressed', String(enabled));

    if (sliderRefs.furDensity) {
      sliderRefs.furDensity.valSpan.textContent = sliderRefs.furDensity.formatFn(state.furDensity);
    }
  }

  topGpuFurPill.addEventListener('click', () => {
    const next = !state.gpuFurEnabled;
    updateGPUFurModeUI(next);
    onChange('toggleGPUFur', next);
  });

  webglModeBtn.addEventListener('click', () => {
    if (state.gpuFurEnabled) {
      updateGPUFurModeUI(false);
      onChange('toggleGPUFur', false);
    }
  });

  gpuFurModeBtn.addEventListener('click', () => {
    if (!state.gpuFurEnabled) {
      updateGPUFurModeUI(true);
      onChange('toggleGPUFur', true);
    }
  });

  updateGPUFurModeUI(Boolean(state.gpuFurEnabled));

  function updateEnvSelectionUI(activeId) {
    const safeId = sanitizeEnvId(activeId, 'studio');
    Object.keys(sceneButtons).forEach((id) => {
      const isSel = id === safeId;
      sceneButtons[id].classList.toggle('active', isSel);
      sceneButtons[id].setAttribute('aria-selected', String(isSel));
    });
    Object.keys(mobileSceneButtons).forEach((id) => {
      const isSel = id === safeId;
      mobileSceneButtons[id].classList.toggle('active', isSel);
      mobileSceneButtons[id].setAttribute('aria-selected', String(isSel));
    });
    const matchedPreset = ENVIRONMENT_PRESETS.find((e) => e.id === safeId);
    if (matchedPreset && mobileBtnScene) {
      mobileBtnScene.textContent = matchedPreset.name;
    }
    if (arSection) {
      arSection.style.display = safeId === 'ar' ? 'block' : 'none';
    }
  }

  function updateSubjectSelectionUI(activeSubjectId) {
    const safeSubj = sanitizeSubjectId(activeSubjectId, 'torus');
    Object.keys(subjectButtons).forEach((id) => {
      const isSel = id === safeSubj;
      subjectButtons[id].classList.toggle('active', isSel);
      subjectButtons[id].setAttribute('aria-pressed', String(isSel));
    });
  }

  return {
    syncUI() {
      Object.keys(sliderRefs).forEach((k) => {
        const ref = sliderRefs[k];
        ref.input.value = String(state[k]);
        ref.valSpan.textContent = ref.formatFn(state[k]);
        setRangeFillPercent(ref.input, state[k], ref.min, ref.max);
      });
      Object.keys(colorRefs).forEach((k) => {
        colorRefs[k].value = state[k];
      });
      updateEnvSelectionUI(state.environment || 'studio');
      updateSubjectSelectionUI(state.subject || 'torus');
      updateGPUFurModeUI(Boolean(state.gpuFurEnabled));
    },
    setGPUFurEnabled(enabled) {
      updateGPUFurModeUI(Boolean(enabled));
    },
    setActiveEnvironment(envId) {
      const safeEnv = sanitizeEnvId(envId, 'studio');
      state.environment = safeEnv;
      updateEnvSelectionUI(safeEnv);
    },
    setActiveSubject(subjectId) {
      const safeSubj = sanitizeSubjectId(subjectId, 'torus');
      state.subject = safeSubj;
      updateSubjectSelectionUI(safeSubj);
    }
  };
}
