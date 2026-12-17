import * as THREE from 'three';

export const ENVIRONMENT_PRESETS = [
  {
    id: 'studio',
    name: 'Studio',
    subtitle: 'Black Cyclorama',
    lightAngle: -74,
    lightIntensity: 1.35,
    rimIntensity: 1.35,
    windStrength: 0.95,
    keyColor: '#fff7ed',
    rimColor: '#c4b5fd',
    hemiSkyColor: '#f5d0fe',
    hemiGroundColor: '#1e1b4b',
    hemiIntensity: 0.85,
    envSkyColor: '#f5d0fe',
    envGroundColor: '#1e1b4b',
    envTintStrength: 0.0,
    ambientIntensity: 0.62,
    exposure: 1.08,
    rimLightPos: [-2.4, 1.8, -3.2]
  },
  {
    id: 'neon-lab',
    name: 'Neon Lab',
    subtitle: 'Cyan & Violet Lab',
    lightAngle: 48,
    lightIntensity: 1.48,
    rimIntensity: 1.75,
    windStrength: 0.72,
    keyColor: '#e0f7ff',
    rimColor: '#22d3ee',
    hemiSkyColor: '#38bdf8',
    hemiGroundColor: '#4c1d95',
    hemiIntensity: 0.96,
    envSkyColor: '#67e8f9',
    envGroundColor: '#6d28d9',
    envTintStrength: 0.48,
    ambientIntensity: 0.66,
    exposure: 1.10,
    rimLightPos: [-2.6, 1.9, -2.8]
  },
  {
    id: 'aurora',
    name: 'Aurora Studio',
    subtitle: 'Teal & Purple Glow',
    lightAngle: -42,
    lightIntensity: 1.38,
    rimIntensity: 1.55,
    windStrength: 0.58,
    keyColor: '#ecfeff',
    rimColor: '#2dd4bf',
    hemiSkyColor: '#5eead4',
    hemiGroundColor: '#3b0764',
    hemiIntensity: 0.92,
    envSkyColor: '#5eead4',
    envGroundColor: '#581c87',
    envTintStrength: 0.44,
    ambientIntensity: 0.64,
    exposure: 1.08,
    rimLightPos: [-2.2, 2.1, -3.0]
  },
  {
    id: 'ar',
    name: 'AR View',
    subtitle: 'Holographic 3D Stage',
    lightAngle: -32,
    lightIntensity: 1.45,
    rimIntensity: 1.65,
    windStrength: 0.68,
    keyColor: '#f0f9ff',
    rimColor: '#38bdf8',
    hemiSkyColor: '#7dd3fc',
    hemiGroundColor: '#312e81',
    hemiIntensity: 0.94,
    envSkyColor: '#38bdf8',
    envGroundColor: '#4c1d95',
    envTintStrength: 0.36,
    ambientIntensity: 0.65,
    exposure: 1.10,
    rimLightPos: [-2.3, 1.85, -3.0]
  }
];

const ALLOWED_ENV_IDS = new Set(ENVIRONMENT_PRESETS.map((e) => e.id));

export function sanitizeEnvId(val, fallback = 'studio') {
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (ALLOWED_ENV_IDS.has(normalized)) {
      return normalized;
    }
  }
  return fallback;
}

// ============================================================================
// 1. NEON LAB SHADERS (Futuristic Dark Lab Dome + Cybernetic Floor Grid)
// ============================================================================
const NEON_LAB_DOME_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }
`;

const NEON_LAB_DOME_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldDir;

  void main() {
    vec3 d = normalize(vWorldDir);
    float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);

    // Deep obsidian laboratory backdrop with subtle cyan/violet horizon glow
    vec3 baseBlack = vec3(0.008, 0.010, 0.020);
    vec3 violetGlow = vec3(0.11, 0.03, 0.22);
    vec3 cyanGlow = vec3(0.02, 0.14, 0.22);

    float horizonBand = exp(-pow(d.y * 3.4, 2.0));
    float azWave = 0.5 + 0.5 * sin(atan(d.x, -d.z) * 2.0 + uTime * 0.22);
    vec3 accent = mix(violetGlow, cyanGlow, azWave);

    // Subtle vertical light columns in the distant lab chamber
    float az = atan(d.x, -d.z);
    float beams = pow(max(0.0, cos(az * 6.0 + 0.4)), 14.0) * smoothstep(-0.15, 0.55, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y));
    vec3 beamCol = mix(vec3(0.12, 0.72, 0.96), vec3(0.60, 0.30, 0.96), 0.5 + 0.5 * sin(az * 3.0 - uTime * 0.4));

    vec3 col = mix(baseBlack, accent * 0.55, horizonBand * 0.72);
    col += beamCol * beams * 0.12;
    col *= smoothstep(-0.5, 0.3, h) * 0.9 + 0.1;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const NEON_LAB_FLOOR_VERT = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vXZ = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const NEON_LAB_FLOOR_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uShadowScale;
  uniform vec2 uCreatureXZ;
  varying vec2 vXZ;

  void main() {
    vec2 p = vXZ;
    float r = length(p);
    float fade = 1.0 - smoothstep(2.4, 10.5, r);
    if (fade < 0.01) discard;

    // Fine + major cybernetic laboratory grid
    vec2 gMinor = abs(fract(p * 2.0 - 0.5) - 0.5) / max(fwidth(p * 2.0), vec2(0.001));
    float lineMinor = 1.0 - min(min(gMinor.x, gMinor.y), 1.0);

    vec2 gMajor = abs(fract(p * 0.5 - 0.5) - 0.5) / max(fwidth(p * 0.5), vec2(0.001));
    float lineMajor = 1.0 - min(min(gMajor.x, gMajor.y), 1.0);

    // Expanding radial energy pulse from stage center
    float wave = sin(r * 2.6 - uTime * 1.8) * 0.5 + 0.5;
    float ring1 = exp(-pow((r - 1.38) * 18.0, 2.0));
    float ring2 = exp(-pow((r - 2.25) * 14.0, 2.0));

    vec3 cyan = vec3(0.13, 0.83, 0.93);
    vec3 violet = vec3(0.65, 0.35, 0.98);
    vec3 gridCol = mix(violet, cyan, 0.5 + 0.5 * sin(p.x * 0.45 - p.y * 0.35 + uTime * 0.5));

    // Grounded contact shadow right under subject
    float cDist = length((p - uCreatureXZ) / max(0.35, uShadowScale));
    float shadow = exp(-cDist * cDist * 2.1) * 0.72;

    float alpha = (lineMinor * 0.14 + lineMajor * 0.32 + (ring1 * 0.55 + ring2 * 0.25) * (0.7 + 0.3 * wave)) * fade;
    vec3 col = gridCol * (0.65 + 0.45 * wave);
    col = mix(col, vec3(0.0), shadow);
    alpha = max(alpha, shadow * 0.85 * fade);

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
  }
`;

// ============================================================================
// 2. AURORA STUDIO SHADERS (Teal & Purple Atmospheric Curtains)
// ============================================================================
const AURORA_DOME_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }
`;

const AURORA_DOME_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm4(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * valueNoise(p);
      p = m * p * 2.04 + vec2(7.3, 13.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vWorldDir);
    float y = d.y;

    // Deep midnight black-obsidian studio base
    vec3 bg = vec3(0.008, 0.012, 0.022);
    bg = mix(bg, vec3(0.025, 0.020, 0.055), exp(-pow(y * 2.8, 2.0)));

    // Soft undulating aurora ribbons across upper & mid studio dome
    float az = atan(d.x, -d.z);
    vec2 uv1 = vec2(az * 1.6 + uTime * 0.045, y * 2.6 - uTime * 0.025);
    vec2 uv2 = vec2(az * 2.4 - uTime * 0.035, y * 3.2 + uTime * 0.02);

    float n1 = fbm4(uv1 + fbm4(uv1 * 0.8) * 0.6);
    float n2 = fbm4(uv2 + 3.2);

    float curtain1 = smoothstep(0.42, 0.78, n1) * smoothstep(-0.18, 0.35, y) * (1.0 - smoothstep(0.45, 0.92, y));
    float curtain2 = smoothstep(0.46, 0.82, n2) * smoothstep(-0.08, 0.42, y) * (1.0 - smoothstep(0.50, 0.95, y));

    vec3 teal = vec3(0.14, 0.84, 0.74);
    vec3 purple = vec3(0.58, 0.24, 0.92);
    vec3 softCyan = vec3(0.22, 0.74, 0.94);

    vec3 auroraCol = teal * curtain1 * 0.38 + mix(purple, softCyan, n1) * curtain2 * 0.34;

    // Subtle atmospheric horizon mist
    float mist = exp(-abs(y) * 5.2);
    auroraCol += mix(teal, purple, 0.5 + 0.5 * sin(az + uTime * 0.25)) * mist * 0.09;

    gl_FragColor = vec4(bg + auroraCol, 1.0);
  }
`;

const AURORA_FLOOR_VERT = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vXZ = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const AURORA_FLOOR_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uShadowScale;
  uniform vec2 uCreatureXZ;
  varying vec2 vXZ;

  void main() {
    vec2 p = vXZ;
    float r = length(p);
    float fade = 1.0 - smoothstep(1.8, 7.5, r);
    if (fade < 0.01) discard;

    float wave = 0.5 + 0.5 * sin(p.x * 0.9 + p.y * 0.7 + uTime * 0.55);
    vec3 teal = vec3(0.14, 0.82, 0.72);
    vec3 purple = vec3(0.55, 0.26, 0.90);
    vec3 reflection = mix(teal, purple, wave) * exp(-r * 0.48) * 0.22;

    float cDist = length((p - uCreatureXZ) / max(0.35, uShadowScale));
    float shadow = exp(-cDist * cDist * 2.1) * 0.76;

    vec3 col = mix(reflection, vec3(0.0), shadow);
    float alpha = max(exp(-r * 0.55) * 0.42, shadow * 0.88) * fade;

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.90));
  }
`;

// ============================================================================
// 3. REDESIGNED CAMERA-FREE AR VIEW SHADERS (Futuristic Holographic 3D Studio)
// ============================================================================
const AR_HOLO_STAGE_VERT = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vXZ = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const AR_HOLO_STAGE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uShadowScale;
  uniform vec2 uCreatureXZ;
  uniform float uShowGrid;
  uniform vec2 uCursorXZ;
  uniform float uCursorActive;
  uniform vec2 uPulseXZ;
  uniform float uPulseProgress;
  varying vec2 vXZ;

  void main() {
    vec2 p = vXZ;
    vec2 rel = p - uCreatureXZ;
    float r = length(rel);
    float worldR = length(p);
    float fade = 1.0 - smoothstep(3.4, 10.5, worldR);
    if (fade < 0.01) discard;

    float angle = atan(rel.y, rel.x);

    // Primary holographic calibration rings under the subject
    float ringInner = exp(-pow((r - 1.18) * 28.0, 2.0));
    float ringOuter = exp(-pow((r - 1.62) * 22.0, 2.0));
    float ringSweep = exp(-pow((r - 1.40) * 16.0, 2.0)) * smoothstep(-0.2, 0.9, sin(angle * 3.0 - uTime * 1.45));

    // Precision radial degree ticks
    float tickAngle = abs(fract((angle / 6.2831853) * 36.0) - 0.5);
    float ticks = (1.0 - smoothstep(0.06, 0.14, tickAngle)) * smoothstep(1.25, 1.32, r) * (1.0 - smoothstep(1.48, 1.55, r));

    // Optional clean holographic spatial floor grid
    float gridAlpha = 0.0;
    if (uShowGrid > 0.5) {
      vec2 g = abs(fract(p * 1.25 - 0.5) - 0.5) / max(fwidth(p * 1.25), vec2(0.001));
      float gridLine = 1.0 - min(min(g.x, g.y), 1.0);
      gridAlpha = gridLine * 0.16 * (1.0 - smoothstep(1.5, 8.5, worldR));
    }

    // Hover landing target reticle on the holographic stage
    float cursorAlpha = 0.0;
    if (uCursorActive > 0.5) {
      float cr = length(p - uCursorXZ);
      float cRing = exp(-pow((cr - 0.42) * 26.0, 2.0));
      float cDot = exp(-cr * cr * 95.0);
      cursorAlpha = cRing * 0.72 + cDot * 0.45;
    }

    // Expanding landing shockwave ring on jump
    float pulseAlpha = 0.0;
    if (uPulseProgress > 0.001 && uPulseProgress < 1.0) {
      float pr = length(p - uPulseXZ);
      float pRadius = 0.22 + uPulseProgress * 1.35;
      pulseAlpha = exp(-pow((pr - pRadius) * 18.0, 2.0)) * (1.0 - uPulseProgress) * 0.9;
    }

    vec3 cyan = vec3(0.16, 0.85, 0.98);
    vec3 violet = vec3(0.64, 0.42, 0.98);
    vec3 holoCol = mix(cyan, violet, 0.5 + 0.5 * sin(angle * 2.0 + uTime * 1.1));

    // Soft grounded shadow right under the object
    float cDist = r / max(0.35, uShadowScale);
    float shadow = exp(-cDist * cDist * 2.0) * 0.78;

    float ringAlpha = ringInner * 0.72 + ringOuter * 0.48 + ringSweep * 0.55 + ticks * 0.65;
    float totalHolo = clamp(ringAlpha + gridAlpha + cursorAlpha + pulseAlpha, 0.0, 0.95);

    vec3 finalCol = mix(holoCol, vec3(0.0), shadow * 0.85);
    float finalAlpha = max(totalHolo, shadow * 0.85) * fade;

    gl_FragColor = vec4(finalCol, clamp(finalAlpha, 0.0, 0.95));
  }
`;

// ============================================================================
// ENVIRONMENT MANAGER FACTORY
// ============================================================================
export function createEnvironmentManager({ scene, renderer, keyLight, rimLight, hemiLight, furSystem, camera }) {
  let currentEnvId = 'studio';
  let holoGridVisible = true;
  let pulseProgress = 0.0;
  let pulseActive = false;

  const arStageRaycaster = new THREE.Raycaster();
  const arFloorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.94);
  const arHitPoint = new THREE.Vector3();
  const arNdcVec = new THREE.Vector2();
  const arUpNormal = new THREE.Vector3(0, 1, 0);

  // Shared radial contact shadow texture + round mote texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d');
  const grad = sCtx.createRadialGradient(128, 128, 10, 128, 128, 120);
  grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.45, 'rgba(2, 2, 6, 0.38)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 256, 256);
  const contactShadowTex = new THREE.CanvasTexture(shadowCanvas);

  const moteCanvas = document.createElement('canvas');
  moteCanvas.width = 64;
  moteCanvas.height = 64;
  const moteCtx = moteCanvas.getContext('2d');
  const moteGrad = moteCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  moteGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  moteGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.85)');
  moteGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0.25)');
  moteGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  moteCtx.fillStyle = moteGrad;
  moteCtx.fillRect(0, 0, 64, 64);
  const moteCircleTex = new THREE.CanvasTexture(moteCanvas);

  function createParticleMotes(count, colorHex, size, opacity, spreadXZ = 6.0, spreadY = 3.8) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spreadXZ;
      pos[i * 3 + 1] = (Math.random() - 0.3) * spreadY;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spreadXZ - 0.4;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: colorHex,
        map: moteCircleTex,
        size,
        transparent: true,
        opacity,
        alphaTest: 0.01,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
  }

  // --------------------------------------------------------------------------
  // A. STUDIO GROUP (Black Cyclorama + Soft Contact Shadow + Bokeh Motes)
  // --------------------------------------------------------------------------
  const studioGroup = new THREE.Group();
  studioGroup.name = 'EnvStudio';
  scene.add(studioGroup);

  const studioShadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 2.7),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false
    })
  );
  studioShadowMesh.rotation.x = -Math.PI / 2;
  studioShadowMesh.position.y = -0.94;
  studioGroup.add(studioShadowMesh);

  const studioMotes = createParticleMotes(90, '#fbcfe8', 0.036, 0.42);
  studioGroup.add(studioMotes);

  // --------------------------------------------------------------------------
  // B. NEON LAB GROUP (Futuristic Cybernetic Lab + Cyan & Violet Accents)
  // --------------------------------------------------------------------------
  const neonLabGroup = new THREE.Group();
  neonLabGroup.name = 'EnvNeonLab';
  neonLabGroup.visible = false;
  scene.add(neonLabGroup);

  const neonLabUniforms = {
    uTime: { value: 0.0 },
    uShadowScale: { value: 1.0 },
    uCreatureXZ: { value: new THREE.Vector2(0, 0) }
  };

  const neonDome = new THREE.Mesh(
    new THREE.SphereGeometry(42, 48, 32),
    new THREE.ShaderMaterial({
      vertexShader: NEON_LAB_DOME_VERT,
      fragmentShader: NEON_LAB_DOME_FRAG,
      uniforms: neonLabUniforms,
      side: THREE.BackSide,
      depthWrite: false
    })
  );
  neonDome.renderOrder = -2;
  neonLabGroup.add(neonDome);

  const neonFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.ShaderMaterial({
      vertexShader: NEON_LAB_FLOOR_VERT,
      fragmentShader: NEON_LAB_FLOOR_FRAG,
      uniforms: neonLabUniforms,
      transparent: true,
      depthWrite: false
    })
  );
  neonFloor.rotation.x = -Math.PI / 2;
  neonFloor.position.y = -0.942;
  neonLabGroup.add(neonFloor);

  // Subtle floating cybernetic accent rings around the lab perimeter
  const labRingMatCyan = new THREE.MeshBasicMaterial({
    color: '#22d3ee',
    transparent: true,
    opacity: 0.18,
    depthWrite: false
  });
  const labRingMatViolet = new THREE.MeshBasicMaterial({
    color: '#a855f7',
    transparent: true,
    opacity: 0.16,
    depthWrite: false
  });
  const labHaloRing1 = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.008, 8, 96), labRingMatCyan);
  labHaloRing1.rotation.x = Math.PI * 0.48;
  labHaloRing1.position.y = -0.91;
  neonLabGroup.add(labHaloRing1);

  const labHaloRing2 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.007, 8, 96), labRingMatViolet);
  labHaloRing2.rotation.x = Math.PI * 0.52;
  labHaloRing2.position.y = -0.92;
  neonLabGroup.add(labHaloRing2);

  const neonMotesCyan = createParticleMotes(55, '#22d3ee', 0.042, 0.45, 7.0, 4.2);
  const neonMotesViolet = createParticleMotes(45, '#c084fc', 0.040, 0.38, 7.0, 4.2);
  neonLabGroup.add(neonMotesCyan);
  neonLabGroup.add(neonMotesViolet);

  // --------------------------------------------------------------------------
  // C. AURORA STUDIO GROUP (Teal & Purple Atmospheric Curtains + Soft Floor)
  // --------------------------------------------------------------------------
  const auroraGroup = new THREE.Group();
  auroraGroup.name = 'EnvAuroraStudio';
  auroraGroup.visible = false;
  scene.add(auroraGroup);

  const auroraUniforms = {
    uTime: { value: 0.0 },
    uShadowScale: { value: 1.0 },
    uCreatureXZ: { value: new THREE.Vector2(0, 0) }
  };

  const auroraDome = new THREE.Mesh(
    new THREE.SphereGeometry(42, 48, 32),
    new THREE.ShaderMaterial({
      vertexShader: AURORA_DOME_VERT,
      fragmentShader: AURORA_DOME_FRAG,
      uniforms: auroraUniforms,
      side: THREE.BackSide,
      depthWrite: false
    })
  );
  auroraDome.renderOrder = -2;
  auroraGroup.add(auroraDome);

  const auroraFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.ShaderMaterial({
      vertexShader: AURORA_FLOOR_VERT,
      fragmentShader: AURORA_FLOOR_FRAG,
      uniforms: auroraUniforms,
      transparent: true,
      depthWrite: false
    })
  );
  auroraFloor.rotation.x = -Math.PI / 2;
  auroraFloor.position.y = -0.942;
  auroraGroup.add(auroraFloor);

  const auroraMotesTeal = createParticleMotes(55, '#5eead4', 0.044, 0.42, 6.8, 4.0);
  const auroraMotesPurple = createParticleMotes(45, '#c084fc', 0.038, 0.36, 6.8, 4.0);
  auroraGroup.add(auroraMotesTeal);
  auroraGroup.add(auroraMotesPurple);

  // --------------------------------------------------------------------------
  // D. REDESIGNED AR VIEW GROUP (Camera-Free Holographic 3D Studio)
  // --------------------------------------------------------------------------
  const arGroup = new THREE.Group();
  arGroup.name = 'EnvARHoloStudio';
  arGroup.visible = false;
  scene.add(arGroup);

  const arUniforms = {
    uTime: { value: 0.0 },
    uShadowScale: { value: 1.0 },
    uCreatureXZ: { value: new THREE.Vector2(0, 0) },
    uShowGrid: { value: 1.0 },
    uCursorXZ: { value: new THREE.Vector2(0, 0) },
    uCursorActive: { value: 0.0 },
    uPulseXZ: { value: new THREE.Vector2(0, 0) },
    uPulseProgress: { value: 0.0 }
  };

  const arStageMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 22),
    new THREE.ShaderMaterial({
      vertexShader: AR_HOLO_STAGE_VERT,
      fragmentShader: AR_HOLO_STAGE_FRAG,
      uniforms: arUniforms,
      transparent: true,
      depthWrite: false
    })
  );
  arStageMesh.rotation.x = -Math.PI / 2;
  arStageMesh.position.y = -0.942;
  arGroup.add(arStageMesh);

  // Subtle orbital holographic telemetry ring framing the subject
  const arOrbitalRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.78, 0.006, 8, 128),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.30,
      depthWrite: false
    })
  );
  arOrbitalRing.rotation.x = Math.PI * 0.5;
  arOrbitalRing.position.y = -0.93;
  arGroup.add(arOrbitalRing);

  const arHoloMotes = createParticleMotes(70, '#67e8f9', 0.034, 0.36, 6.4, 3.6);
  arGroup.add(arHoloMotes);

  // --------------------------------------------------------------------------
  // APPLY ENVIRONMENT PRESET & SYNCHRONIZE 3D LIGHTING
  // --------------------------------------------------------------------------
  function setEnvironment(envId) {
    const safeId = sanitizeEnvId(envId, 'studio');
    currentEnvId = safeId;

    document.body.setAttribute('data-env', safeId);

    studioGroup.visible = safeId === 'studio';
    neonLabGroup.visible = safeId === 'neon-lab';
    auroraGroup.visible = safeId === 'aurora';
    arGroup.visible = safeId === 'ar';

    const preset = ENVIRONMENT_PRESETS.find((p) => p.id === safeId) || ENVIRONMENT_PRESETS[0];

    keyLight.color.set(preset.keyColor);
    rimLight.color.set(preset.rimColor);
    if (preset.rimLightPos) {
      rimLight.position.set(preset.rimLightPos[0], preset.rimLightPos[1], preset.rimLightPos[2]);
    }
    hemiLight.color.set(preset.hemiSkyColor);
    hemiLight.groundColor.set(preset.hemiGroundColor);
    hemiLight.intensity = preset.hemiIntensity;
    renderer.toneMappingExposure = preset.exposure;

    const u = furSystem.sharedUniforms;
    u.uKeyLightColor.value.set(preset.keyColor);
    u.uRimLightColor.value.set(preset.rimColor);
    if (preset.rimLightPos) {
      u.uRimLightDir.value.set(preset.rimLightPos[0], preset.rimLightPos[1], preset.rimLightPos[2]).normalize();
    }
    u.uAmbientIntensity.value = preset.ambientIntensity;
    u.uEnvSkyColor.value.set(preset.envSkyColor);
    u.uEnvGroundColor.value.set(preset.envGroundColor);
    u.uEnvTintStrength.value = preset.envTintStrength;

    return preset;
  }

  function setARHoloGridVisible(visible) {
    holoGridVisible = Boolean(visible);
    arUniforms.uShowGrid.value = holoGridVisible ? 1.0 : 0.0;
  }

  function raycastARStage(ndcX, ndcY) {
    if (!camera || currentEnvId !== 'ar') return null;
    arNdcVec.set(ndcX, ndcY);
    arStageRaycaster.setFromCamera(arNdcVec, camera);
    const hit = arStageRaycaster.ray.intersectPlane(arFloorPlane, arHitPoint);
    if (!hit) return null;

    // Clamp landing spot within the visible holographic stage radius
    const maxStageRadius = 3.2;
    const distXZ = Math.hypot(arHitPoint.x, arHitPoint.z);
    if (distXZ > maxStageRadius) {
      const scale = maxStageRadius / distXZ;
      arHitPoint.x *= scale;
      arHitPoint.z *= scale;
    }

    return {
      point: arHitPoint.clone(),
      normal: arUpNormal
    };
  }

  function updateARCursor(ndcX, ndcY, isVisible) {
    if (!isVisible || currentEnvId !== 'ar') {
      arUniforms.uCursorActive.value = 0.0;
      return;
    }
    const hit = raycastARStage(ndcX, ndcY);
    if (hit) {
      arUniforms.uCursorXZ.value.set(hit.point.x, hit.point.z);
      arUniforms.uCursorActive.value = 1.0;
    } else {
      arUniforms.uCursorActive.value = 0.0;
    }
  }

  function triggerPlacementPulse(point) {
    if (!point) return;
    arUniforms.uPulseXZ.value.set(point.x, point.z);
    pulseProgress = 0.001;
    pulseActive = true;
    arUniforms.uPulseProgress.value = pulseProgress;
  }

  function update(elapsedTime, _windStrength, creatureRoot) {
    const shadowScale = 1.0 - creatureRoot.position.y * 0.45;
    const cx = creatureRoot.position.x * 0.7;

    if (currentEnvId === 'studio') {
      studioShadowMesh.scale.set(shadowScale, shadowScale, 1.0);
      studioShadowMesh.position.x = cx;
      studioMotes.rotation.y = elapsedTime * 0.04;
    } else if (currentEnvId === 'neon-lab') {
      neonLabUniforms.uTime.value = elapsedTime;
      neonLabUniforms.uShadowScale.value = Math.max(0.45, shadowScale);
      neonLabUniforms.uCreatureXZ.value.set(creatureRoot.position.x, creatureRoot.position.z);
      labHaloRing1.rotation.z = elapsedTime * 0.14;
      labHaloRing2.rotation.z = -elapsedTime * 0.09;
      neonMotesCyan.rotation.y = elapsedTime * 0.045;
      neonMotesViolet.rotation.y = -elapsedTime * 0.032;
    } else if (currentEnvId === 'aurora') {
      auroraUniforms.uTime.value = elapsedTime;
      auroraUniforms.uShadowScale.value = Math.max(0.45, shadowScale);
      auroraUniforms.uCreatureXZ.value.set(creatureRoot.position.x, creatureRoot.position.z);
      auroraMotesTeal.rotation.y = elapsedTime * 0.03;
      auroraMotesPurple.rotation.y = -elapsedTime * 0.024;
      auroraMotesTeal.position.y = Math.sin(elapsedTime * 0.7) * 0.06;
    } else if (currentEnvId === 'ar') {
      arUniforms.uTime.value = elapsedTime;
      arUniforms.uShadowScale.value = Math.max(0.45, shadowScale);
      arUniforms.uCreatureXZ.value.set(creatureRoot.position.x, creatureRoot.position.z);
      arOrbitalRing.position.x = creatureRoot.position.x;
      arOrbitalRing.position.z = creatureRoot.position.z;
      arOrbitalRing.rotation.z = elapsedTime * 0.22;
      arHoloMotes.rotation.y = elapsedTime * 0.04;
      if (pulseActive) {
        pulseProgress += 0.028;
        if (pulseProgress >= 1.0) {
          pulseProgress = 0.0;
          pulseActive = false;
        }
        arUniforms.uPulseProgress.value = pulseProgress;
      }
    }
  }

  return {
    setEnvironment,
    getEnvironment: () => currentEnvId,
    setARHoloGridVisible,
    isARHoloGridVisible: () => holoGridVisible,
    raycastARStage,
    updateARCursor,
    triggerPlacementPulse,
    update
  };
}
