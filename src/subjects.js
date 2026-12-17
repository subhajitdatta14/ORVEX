import * as THREE from 'three';

export const SUBJECT_PRESETS = [
  { id: 'torus', label: 'TORUS' },
  { id: 'rounded-cube', label: 'ROUNDED CUBE' },
  { id: 'furry-sphere', label: 'FURRY SPHERE' }
];

const ALLOWED_SUBJECT_IDS = new Set(SUBJECT_PRESETS.map((s) => s.id));

export function sanitizeSubjectId(val, fallback = 'torus') {
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === 'cube' || normalized === 'rounded_cube' || normalized === 'roundedcube') {
      return 'rounded-cube';
    }
    if (normalized === 'sphere' || normalized === 'furry_sphere' || normalized === 'furrysphere') {
      return 'furry-sphere';
    }
    if (ALLOWED_SUBJECT_IDS.has(normalized)) {
      return normalized;
    }
  }
  return fallback;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0.0, Math.min(1.0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3.0 - 2.0 * t);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dirToSphericalUV(x, y, z) {
  const len = Math.hypot(x, y, z) || 1.0;
  const dx = x / len;
  const dy = clamp(y / len, -1.0, 1.0);
  const dz = z / len;
  let u = Math.atan2(dx, dz) / (2.0 * Math.PI) + 0.5;
  if (u >= 1.0) u -= 1.0;
  if (u < 0.0) u += 1.0;
  const v = 1.0 - Math.acos(dy) / Math.PI;
  return [u, v];
}

// ============================================================================
// SUBJECT 1: TORUS (Donut-Shaped Geometry, Pure Furry Object)
// ============================================================================
const TORUS_MAJOR_R = 0.66;
const TORUS_TUBE_R = 0.28;

function evaluateTorusFollicleMask() {
  return 1.0;
}

function evaluateTorusGroomFlow(x, y, z, nx, ny, nz) {
  const theta = Math.atan2(y, x);
  const fx = -Math.sin(theta) * 0.24;
  const fy = -0.85;
  const fz = Math.cos(theta) * 0.10;

  const dotFN = fx * nx + fy * ny + fz * nz;
  let tx = fx - dotFN * nx;
  let ty = fy - dotFN * ny;
  let tz = fz - dotFN * nz;
  let len = Math.hypot(tx, ty, tz);

  if (len < 1e-4) {
    // Major-ring tangent is always orthogonal to the torus normal
    tx = -Math.sin(theta);
    ty = Math.cos(theta);
    tz = 0.0;
    const dotFallback = tx * nx + ty * ny + tz * nz;
    tx -= dotFallback * nx;
    ty -= dotFallback * ny;
    tz -= dotFallback * nz;
    len = Math.hypot(tx, ty, tz) || 1.0;
  }

  return [tx / len, ty / len, tz / len];
}

function evaluateTorusSimUV(px, py, pz) {
  let u = Math.atan2(py, px) / (2.0 * Math.PI);
  if (u < 0.0) u += 1.0;
  const radialDist = Math.hypot(px, py) - TORUS_MAJOR_R;
  let v = Math.atan2(pz, radialDist) / (2.0 * Math.PI);
  if (v < 0.0) v += 1.0;
  return [u, v];
}

function createTorusGeometry(radialSegments = 72, tubularSegments = 144) {
  const geom = new THREE.TorusGeometry(
    TORUS_MAJOR_R,
    TORUS_TUBE_R,
    radialSegments,
    tubularSegments
  );

  const posAttr = geom.attributes.position;
  const normAttr = geom.attributes.normal;
  const uvAttr = geom.attributes.uv;
  const count = posAttr.count;

  const follicleMaskArray = new Float32Array(count);
  const groomTangentArray = new Float32Array(count * 3);
  const simUVArray = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);

    follicleMaskArray[i] = 1.0;

    const [tx, ty, tz] = evaluateTorusGroomFlow(x, y, z, nx, ny, nz);
    groomTangentArray[i * 3] = tx;
    groomTangentArray[i * 3 + 1] = ty;
    groomTangentArray[i * 3 + 2] = tz;

    simUVArray[i * 2] = uvAttr.getX(i);
    simUVArray[i * 2 + 1] = uvAttr.getY(i);
  }

  geom.setAttribute('aFollicleMask', new THREE.BufferAttribute(follicleMaskArray, 1));
  geom.setAttribute('aGroomTangent', new THREE.BufferAttribute(groomTangentArray, 3));
  geom.setAttribute('aSimUV', new THREE.BufferAttribute(simUVArray, 2));

  return geom;
}

function createTorusRestTextures(simSize = 128) {
  const posData = new Uint16Array(simSize * simSize * 4);
  const normData = new Uint16Array(simSize * simSize * 4);
  const toHalf = THREE.DataUtils.toHalfFloat;
  const zeroH = toHalf(0.0);
  const oneH = toHalf(1.0);

  for (let row = 0; row < simSize; row++) {
    const v = ((row + 0.5) / simSize) * Math.PI * 2.0;
    const cosV = Math.cos(v);
    const sinV = Math.sin(v);
    const ringR = TORUS_MAJOR_R + TORUS_TUBE_R * cosV;

    for (let col = 0; col < simSize; col++) {
      const u = ((col + 0.5) / simSize) * Math.PI * 2.0;
      const cosU = Math.cos(u);
      const sinU = Math.sin(u);

      const px = ringR * cosU;
      const py = ringR * sinU;
      const pz = TORUS_TUBE_R * sinV;

      const nx = cosV * cosU;
      const ny = cosV * sinU;
      const nz = sinV;

      const idx = (row * simSize + col) * 4;
      posData[idx] = toHalf(px);
      posData[idx + 1] = toHalf(py);
      posData[idx + 2] = toHalf(pz);
      posData[idx + 3] = oneH;

      normData[idx] = toHalf(nx);
      normData[idx + 1] = toHalf(ny);
      normData[idx + 2] = toHalf(nz);
      normData[idx + 3] = zeroH;
    }
  }

  const restPosTex = new THREE.DataTexture(
    posData,
    simSize,
    simSize,
    THREE.RGBAFormat,
    THREE.HalfFloatType
  );
  restPosTex.wrapS = THREE.RepeatWrapping;
  restPosTex.wrapT = THREE.RepeatWrapping;
  restPosTex.minFilter = THREE.LinearFilter;
  restPosTex.magFilter = THREE.LinearFilter;
  restPosTex.needsUpdate = true;

  const restNormTex = new THREE.DataTexture(
    normData,
    simSize,
    simSize,
    THREE.RGBAFormat,
    THREE.HalfFloatType
  );
  restNormTex.wrapS = THREE.RepeatWrapping;
  restNormTex.wrapT = THREE.RepeatWrapping;
  restNormTex.minFilter = THREE.LinearFilter;
  restNormTex.magFilter = THREE.LinearFilter;
  restNormTex.needsUpdate = true;

  return {
    restPosTex,
    restNormTex,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping
  };
}

// ============================================================================
// SUBJECT 2: ROUNDED CUBE (Soft Rounded Cube + Exactly Two Cute Eyes)
// ============================================================================
const CUBE_HALF_EXTENT = 0.94;
const CUBE_CORNER_RADIUS = 0.25;
const CUBE_INNER_BOX = CUBE_HALF_EXTENT - CUBE_CORNER_RADIUS; // 0.69

const CUBE_EYE_X = 0.27;
const CUBE_EYE_Y = 0.10;
const CUBE_EYE_Z = CUBE_HALF_EXTENT;

function evaluateFrontEyesFollicleMask(x, y, z, eyeX, eyeY, eyeZ, minZCutoff) {
  if (z < minZCutoff) {
    return 1.0;
  }
  const lx = x + eyeX;
  const rx = x - eyeX;
  const ey = y - eyeY;
  const ez = z - eyeZ;

  const distLeftEye = Math.hypot(lx, ey * 1.08, ez);
  const distRightEye = Math.hypot(rx, ey * 1.08, ez);
  const minEyeDist = Math.min(distLeftEye, distRightEye);

  if (minEyeDist < 0.125) {
    return 0.0;
  }
  return 0.24 + 0.76 * smoothstep(0.125, 0.23, minEyeDist);
}

function evaluateFrontEyesGroomFlow(x, y, z, nx, ny, nz, eyeX, eyeY, eyeZ, fxBias, fzBias) {
  let fx = x * 0.22 + fxBias;
  let fy = -0.85;
  let fz = z * 0.22 + fzBias;

  if (z > 0.35) {
    const eyeCenters = [
      [-eyeX, eyeY, eyeZ],
      [eyeX, eyeY, eyeZ]
    ];
    for (let i = 0; i < 2; i++) {
      const [ex, ey, ez] = eyeCenters[i];
      const dx = x - ex;
      const dy = y - ey;
      const dz = z - ez;
      const d = Math.hypot(dx, dy, dz) + 1e-5;
      if (d < 0.38) {
        const influence = (1.0 - d / 0.38) * 1.15;
        fx += (dx / d) * influence;
        fy += (dy / d) * influence;
        fz += (dz / d) * influence * 0.25;
      }
    }
  }

  const dotFN = fx * nx + fy * ny + fz * nz;
  let tx = fx - dotFN * nx;
  let ty = fy - dotFN * ny;
  let tz = fz - dotFN * nz;
  let len = Math.hypot(tx, ty, tz);

  if (len < 1e-4) {
    tx = 1.0 - nx * nx;
    ty = -nx * ny;
    tz = -nx * nz;
    len = Math.hypot(tx, ty, tz);
    if (len < 1e-4) {
      tx = 0.0;
      ty = 0.0;
      tz = 1.0;
      len = 1.0;
    }
  }

  return [tx / len, ty / len, tz / len];
}

function evaluateRoundedCubeFollicleMask(x, y, z) {
  return evaluateFrontEyesFollicleMask(
    x,
    y,
    z,
    CUBE_EYE_X,
    CUBE_EYE_Y,
    CUBE_EYE_Z,
    CUBE_INNER_BOX * 0.5
  );
}

function evaluateRoundedCubeGroomFlow(x, y, z, nx, ny, nz) {
  return evaluateFrontEyesGroomFlow(
    x,
    y,
    z,
    nx,
    ny,
    nz,
    CUBE_EYE_X,
    CUBE_EYE_Y,
    CUBE_EYE_Z,
    0.08,
    0.06
  );
}

function evaluateRoundedCubeSimUV(px, py, pz) {
  return dirToSphericalUV(px, py, pz);
}

function createRoundedCubeGeometry(segments = 40) {
  const geom = new THREE.BoxGeometry(2.0, 2.0, 2.0, segments, segments, segments);
  const posAttr = geom.attributes.position;
  const normAttr = geom.attributes.normal;
  const count = posAttr.count;

  const follicleMaskArray = new Float32Array(count);
  const groomTangentArray = new Float32Array(count * 3);
  const simUVArray = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);

    const px = vx * CUBE_HALF_EXTENT;
    const py = vy * CUBE_HALF_EXTENT;
    const pz = vz * CUBE_HALF_EXTENT;

    const cx = clamp(px, -CUBE_INNER_BOX, CUBE_INNER_BOX);
    const cy = clamp(py, -CUBE_INNER_BOX, CUBE_INNER_BOX);
    const cz = clamp(pz, -CUBE_INNER_BOX, CUBE_INNER_BOX);

    const dx = px - cx;
    const dy = py - cy;
    const dz = pz - cz;
    const dLen = Math.hypot(dx, dy, dz) || 1.0;

    const nx = dx / dLen;
    const ny = dy / dLen;
    const nz = dz / dLen;

    const sx = cx + nx * CUBE_CORNER_RADIUS;
    const sy = cy + ny * CUBE_CORNER_RADIUS;
    const sz = cz + nz * CUBE_CORNER_RADIUS;

    posAttr.setXYZ(i, sx, sy, sz);
    normAttr.setXYZ(i, nx, ny, nz);

    follicleMaskArray[i] = evaluateRoundedCubeFollicleMask(sx, sy, sz);

    const [tx, ty, tz] = evaluateRoundedCubeGroomFlow(sx, sy, sz, nx, ny, nz);
    groomTangentArray[i * 3] = tx;
    groomTangentArray[i * 3 + 1] = ty;
    groomTangentArray[i * 3 + 2] = tz;

    const [su, sv] = evaluateRoundedCubeSimUV(sx, sy, sz);
    simUVArray[i * 2] = su;
    simUVArray[i * 2 + 1] = sv;
  }

  geom.setAttribute('aFollicleMask', new THREE.BufferAttribute(follicleMaskArray, 1));
  geom.setAttribute('aGroomTangent', new THREE.BufferAttribute(groomTangentArray, 3));
  geom.setAttribute('aSimUV', new THREE.BufferAttribute(simUVArray, 2));

  return geom;
}

function sdRoundBox(px, py, pz, b, r) {
  const qx = Math.abs(px) - b;
  const qy = Math.abs(py) - b;
  const qz = Math.abs(pz) - b;
  const ox = Math.max(qx, 0.0);
  const oy = Math.max(qy, 0.0);
  const oz = Math.max(qz, 0.0);
  return Math.hypot(ox, oy, oz) + Math.min(Math.max(qx, qy, qz), 0.0) - r;
}

function createRoundedCubeRestTextures(simSize = 128) {
  const posData = new Uint16Array(simSize * simSize * 4);
  const normData = new Uint16Array(simSize * simSize * 4);
  const toHalf = THREE.DataUtils.toHalfFloat;
  const zeroH = toHalf(0.0);
  const oneH = toHalf(1.0);

  for (let row = 0; row < simSize; row++) {
    const v = (row + 0.5) / simSize;
    const phi = (1.0 - v) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let col = 0; col < simSize; col++) {
      const u = (col + 0.5) / simSize;
      const theta = (u * 2.0 - 1.0) * Math.PI;

      const dx = sinPhi * Math.sin(theta);
      const dy = cosPhi;
      const dz = sinPhi * Math.cos(theta);

      // Sphere-trace from inside/surface outward to exact rounded cube surface
      let t = CUBE_HALF_EXTENT;
      for (let step = 0; step < 12; step++) {
        const d = sdRoundBox(dx * t, dy * t, dz * t, CUBE_INNER_BOX, CUBE_CORNER_RADIUS);
        t -= d;
        if (Math.abs(d) < 1e-5) break;
      }

      const px = dx * t;
      const py = dy * t;
      const pz = dz * t;

      const cx = clamp(px, -CUBE_INNER_BOX, CUBE_INNER_BOX);
      const cy = clamp(py, -CUBE_INNER_BOX, CUBE_INNER_BOX);
      const cz = clamp(pz, -CUBE_INNER_BOX, CUBE_INNER_BOX);
      let nx = px - cx;
      let ny = py - cy;
      let nz = pz - cz;
      const nLen = Math.hypot(nx, ny, nz) || 1.0;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;

      const idx = (row * simSize + col) * 4;
      posData[idx] = toHalf(px);
      posData[idx + 1] = toHalf(py);
      posData[idx + 2] = toHalf(pz);
      posData[idx + 3] = oneH;

      normData[idx] = toHalf(nx);
      normData[idx + 1] = toHalf(ny);
      normData[idx + 2] = toHalf(nz);
      normData[idx + 3] = zeroH;
    }
  }

  const restPosTex = new THREE.DataTexture(
    posData,
    simSize,
    simSize,
    THREE.RGBAFormat,
    THREE.HalfFloatType
  );
  restPosTex.wrapS = THREE.RepeatWrapping;
  restPosTex.wrapT = THREE.ClampToEdgeWrapping;
  restPosTex.minFilter = THREE.LinearFilter;
  restPosTex.magFilter = THREE.LinearFilter;
  restPosTex.needsUpdate = true;

  const restNormTex = new THREE.DataTexture(
    normData,
    simSize,
    simSize,
    THREE.RGBAFormat,
    THREE.HalfFloatType
  );
  restNormTex.wrapS = THREE.RepeatWrapping;
  restNormTex.wrapT = THREE.ClampToEdgeWrapping;
  restNormTex.minFilter = THREE.LinearFilter;
  restNormTex.magFilter = THREE.LinearFilter;
  restNormTex.needsUpdate = true;

  return {
    restPosTex,
    restNormTex,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping
  };
}

// ============================================================================
// SUBJECT 3: FURRY SPHERE (Smooth Round Sphere + Exactly Two Cute Eyes)
// ============================================================================
const SPHERE_RADIUS = 0.94;
const SPHERE_EYE_X = 0.27;
const SPHERE_EYE_Y = 0.10;
const SPHERE_EYE_Z = Math.sqrt(
  SPHERE_RADIUS * SPHERE_RADIUS - SPHERE_EYE_X * SPHERE_EYE_X - SPHERE_EYE_Y * SPHERE_EYE_Y
);

function evaluateFurrySphereFollicleMask(x, y, z) {
  return evaluateFrontEyesFollicleMask(
    x,
    y,
    z,
    SPHERE_EYE_X,
    SPHERE_EYE_Y,
    SPHERE_EYE_Z,
    0.35
  );
}

function evaluateFurrySphereGroomFlow(x, y, z, nx, ny, nz) {
  return evaluateFrontEyesGroomFlow(
    x,
    y,
    z,
    nx,
    ny,
    nz,
    SPHERE_EYE_X,
    SPHERE_EYE_Y,
    SPHERE_EYE_Z,
    0.06,
    0.04
  );
}

function evaluateFurrySphereSimUV(px, py, pz) {
  return dirToSphericalUV(px, py, pz);
}

function createFurrySphereGeometry(widthSegments = 96, heightSegments = 72) {
  const geom = new THREE.SphereGeometry(SPHERE_RADIUS, widthSegments, heightSegments);
  const posAttr = geom.attributes.position;
  const normAttr = geom.attributes.normal;
  const count = posAttr.count;

  const follicleMaskArray = new Float32Array(count);
  const groomTangentArray = new Float32Array(count * 3);
  const simUVArray = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const sx = posAttr.getX(i);
    const sy = posAttr.getY(i);
    const sz = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);

    follicleMaskArray[i] = evaluateFurrySphereFollicleMask(sx, sy, sz);

    const [tx, ty, tz] = evaluateFurrySphereGroomFlow(sx, sy, sz, nx, ny, nz);
    groomTangentArray[i * 3] = tx;
    groomTangentArray[i * 3 + 1] = ty;
    groomTangentArray[i * 3 + 2] = tz;

    const [su, sv] = evaluateFurrySphereSimUV(sx, sy, sz);
    simUVArray[i * 2] = su;
    simUVArray[i * 2 + 1] = sv;
  }

  geom.setAttribute('aFollicleMask', new THREE.BufferAttribute(follicleMaskArray, 1));
  geom.setAttribute('aGroomTangent', new THREE.BufferAttribute(groomTangentArray, 3));
  geom.setAttribute('aSimUV', new THREE.BufferAttribute(simUVArray, 2));

  return geom;
}

function createFurrySphereRestTextures(simSize = 128) {
  const posData = new Uint16Array(simSize * simSize * 4);
  const normData = new Uint16Array(simSize * simSize * 4);
  const toHalf = THREE.DataUtils.toHalfFloat;
  const zeroH = toHalf(0.0);
  const oneH = toHalf(1.0);

  for (let row = 0; row < simSize; row++) {
    const v = (row + 0.5) / simSize;
    const phi = (1.0 - v) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let col = 0; col < simSize; col++) {
      const u = (col + 0.5) / simSize;
      const theta = (u * 2.0 - 1.0) * Math.PI;

      const nx = sinPhi * Math.sin(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.cos(theta);

      const idx = (row * simSize + col) * 4;
      posData[idx] = toHalf(nx * SPHERE_RADIUS);
      posData[idx + 1] = toHalf(ny * SPHERE_RADIUS);
      posData[idx + 2] = toHalf(nz * SPHERE_RADIUS);
      posData[idx + 3] = oneH;

      normData[idx] = toHalf(nx);
      normData[idx + 1] = toHalf(ny);
      normData[idx + 2] = toHalf(nz);
      normData[idx + 3] = zeroH;
    }
  }

  const restPosTex = new THREE.DataTexture(
    posData,
    simSize,
    simSize,
    THREE.RGBAFormat,
    THREE.HalfFloatType
  );
  restPosTex.wrapS = THREE.RepeatWrapping;
  restPosTex.wrapT = THREE.ClampToEdgeWrapping;
  restPosTex.minFilter = THREE.LinearFilter;
  restPosTex.magFilter = THREE.LinearFilter;
  restPosTex.needsUpdate = true;

  const restNormTex = new THREE.DataTexture(
    normData,
    simSize,
    simSize,
    THREE.RGBAFormat,
    THREE.HalfFloatType
  );
  restNormTex.wrapS = THREE.RepeatWrapping;
  restNormTex.wrapT = THREE.ClampToEdgeWrapping;
  restNormTex.minFilter = THREE.LinearFilter;
  restNormTex.magFilter = THREE.LinearFilter;
  restNormTex.needsUpdate = true;

  return {
    restPosTex,
    restNormTex,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping
  };
}

// ============================================================================
// SUBJECT FACTORY
// ============================================================================
export function getSubjectSpec(subjectId) {
  const safeId = sanitizeSubjectId(subjectId, 'torus');
  if (safeId === 'rounded-cube') {
    return {
      id: 'rounded-cube',
      label: 'ROUNDED CUBE',
      shaderTypeValue: 1.0,
      hasEyes: true,
      restBottomOffset: 0.94,
      evaluateFollicleMask: evaluateRoundedCubeFollicleMask,
      evaluateGroomFlow: evaluateRoundedCubeGroomFlow,
      evaluateSimUV: evaluateRoundedCubeSimUV,
      createGeometry: createRoundedCubeGeometry,
      createRestTextures: createRoundedCubeRestTextures
    };
  }

  if (safeId === 'furry-sphere') {
    return {
      id: 'furry-sphere',
      label: 'FURRY SPHERE',
      shaderTypeValue: 2.0,
      hasEyes: true,
      restBottomOffset: SPHERE_RADIUS,
      evaluateFollicleMask: evaluateFurrySphereFollicleMask,
      evaluateGroomFlow: evaluateFurrySphereGroomFlow,
      evaluateSimUV: evaluateFurrySphereSimUV,
      createGeometry: createFurrySphereGeometry,
      createRestTextures: createFurrySphereRestTextures
    };
  }

  return {
    id: 'torus',
    label: 'TORUS',
    shaderTypeValue: 0.0,
    hasEyes: false,
    restBottomOffset: 0.94,
    evaluateFollicleMask: evaluateTorusFollicleMask,
    evaluateGroomFlow: evaluateTorusGroomFlow,
    evaluateSimUV: evaluateTorusSimUV,
    createGeometry: createTorusGeometry,
    createRestTextures: createTorusRestTextures
  };
}

/**
 * Builds exactly two symmetrical cute 3D eyes on the front (+Z) surface.
 * No mouth, nose, eyebrows, blush, or limbs are created.
 */
function createFrontEyes(subjectId) {
  const faceGroup = new THREE.Group();
  faceGroup.name = subjectId === 'furry-sphere' ? 'FurrySphereEyes' : 'RoundedCubeEyes';

  const eyeMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0f0c16'),
    roughness: 0.04,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 1.0
  });

  const highlightMainMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffffff')
  });

  const highlightSubMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#e8f2ff')
  });

  const eyeballGeo = new THREE.SphereGeometry(0.118, 32, 24);
  eyeballGeo.scale(0.96, 1.08, 0.74);

  const catchlightMainGeo = new THREE.SphereGeometry(0.032, 16, 12);
  catchlightMainGeo.scale(1.0, 1.15, 0.32);

  const catchlightSubGeo = new THREE.SphereGeometry(0.015, 14, 10);
  catchlightSubGeo.scale(1.0, 1.0, 0.32);

  const isSphere = subjectId === 'furry-sphere';
  const sphereEyeScale = (SPHERE_RADIUS + 0.032) / SPHERE_RADIUS;
  const sphereYaw = Math.atan2(SPHERE_EYE_X, SPHERE_EYE_Z);
  const spherePitch = -Math.atan2(SPHERE_EYE_Y, Math.hypot(SPHERE_EYE_X, SPHERE_EYE_Z));

  const eyes = [];
  for (const side of [-1, 1]) {
    const eyePivot = new THREE.Group();
    eyePivot.name = side < 0 ? 'LeftEye' : 'RightEye';
    if (isSphere) {
      eyePivot.position.set(
        side * SPHERE_EYE_X * sphereEyeScale,
        SPHERE_EYE_Y * sphereEyeScale,
        SPHERE_EYE_Z * sphereEyeScale
      );
      eyePivot.rotation.y = side * sphereYaw;
      eyePivot.rotation.x = spherePitch;
    } else {
      // Placed proudly on the front surface so eyes stay clearly visible above the surrounding fur
      eyePivot.position.set(side * CUBE_EYE_X, CUBE_EYE_Y, CUBE_EYE_Z + 0.025);
      eyePivot.rotation.y = side * 0.08;
      eyePivot.rotation.x = -0.02;
    }

    const eyeball = new THREE.Mesh(eyeballGeo, eyeMaterial);
    eyeball.name = side < 0 ? 'LeftEyePupil' : 'RightEyePupil';
    eyePivot.add(eyeball);

    const catchlightMain = new THREE.Mesh(catchlightMainGeo, highlightMainMat);
    catchlightMain.position.set(-side * 0.030, 0.036, 0.080);
    eyePivot.add(catchlightMain);

    const catchlightSub = new THREE.Mesh(catchlightSubGeo, highlightSubMat);
    catchlightSub.position.set(side * 0.032, -0.034, 0.078);
    eyePivot.add(catchlightSub);

    faceGroup.add(eyePivot);
    eyes.push({
      pivot: eyePivot,
      catchlightMain,
      catchlightSub,
      side
    });
  }

  return {
    faceGroup,
    eyes,
    dispose() {
      eyeballGeo.dispose();
      catchlightMainGeo.dispose();
      catchlightSubGeo.dispose();
      eyeMaterial.dispose();
      highlightMainMat.dispose();
      highlightSubMat.dispose();
    }
  };
}

/**
 * Creates a reusable subject container (TORUS, ROUNDED CUBE, or FURRY SPHERE) with the exact
 * animation, AR placement, scale, and inertia API expected by main.js & furSystem.js.
 */
export function createFurSubject(subjectId = 'torus', sharedSkinMaterial = null) {
  const spec = getSubjectSpec(subjectId);
  const root = new THREE.Group();
  const rootNameMap = {
    torus: 'OrvexTorus',
    'rounded-cube': 'OrvexRoundedCube',
    'furry-sphere': 'OrvexFurrySphere'
  };
  const bodyNameMap = {
    torus: 'TorusBodyMesh',
    'rounded-cube': 'RoundedCubeBodyMesh',
    'furry-sphere': 'FurrySphereBodyMesh'
  };
  root.name = rootNameMap[spec.id] || 'OrvexSubject';

  const bodyGeometry = spec.createGeometry();
  const ownsSkinMaterial = !sharedSkinMaterial;
  const skinMaterial =
    sharedSkinMaterial ||
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#4a3248'),
      roughness: 0.78,
      metalness: 0.02
    });

  const bodyMesh = new THREE.Mesh(bodyGeometry, skinMaterial);
  bodyMesh.name = bodyNameMap[spec.id] || 'SubjectBodyMesh';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  let eyeRig = null;
  if (spec.hasEyes) {
    eyeRig = createFrontEyes(spec.id);
    root.add(eyeRig.faceGroup);
  }

  const animState = {
    time: 0,
    baseScale: 1.0,
    transitionScale: 1.0,
    baseX: 0.0,
    baseY: 0.0,
    baseZ: 0.0,
    blinkTimer: 0,
    nextBlink: 2.8,
    boopImpulse: 0,
    boopPhase: 0,
    prevPosition: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    angularVelocity: new THREE.Vector3(),
    targetLook: new THREE.Vector2(0, 0),
    currentLook: new THREE.Vector2(0, 0)
  };

  const anchorPos = new THREE.Vector3(0, 0, 0);
  const targetAnchorPos = new THREE.Vector3(0, 0, 0);
  const startAnchorPos = new THREE.Vector3(0, 0, 0);
  let isPlaced = false;
  let isPlacing = false;
  let placeProgress = 1.0;
  let placeHopHeight = 0.0;
  let facingYaw = 0.0;
  let facingPitch = 0.0;
  let targetFacingYaw = 0.0;
  let targetFacingPitch = 0.0;
  let faceViewerHoldTimer = 0.0;
  let turntableYaw = 0.0;

  function placeAt(targetWorldPos, normal, animate = true, cameraPos = null) {
    if (!targetWorldPos) return;
    isPlaced = true;
    const s = animState.baseScale;
    const targetCenterY = targetWorldPos.y + spec.restBottomOffset * s;

    animState.targetLook.set(0, 0);
    animState.currentLook.set(0, 0);
    faceViewerHoldTimer = 1.4;

    if (cameraPos) {
      const dx = cameraPos.x - targetWorldPos.x;
      const dy = cameraPos.y - targetCenterY;
      const dz = cameraPos.z - targetWorldPos.z;
      const horizDist = Math.max(0.001, Math.hypot(dx, dz));
      targetFacingYaw = Math.atan2(dx, dz);
      targetFacingPitch = -Math.atan2(dy, horizDist) * 0.72;
      if (!animate) {
        facingYaw = targetFacingYaw;
        facingPitch = targetFacingPitch;
      }
    }

    if (animate) {
      startAnchorPos.copy(anchorPos);
      targetAnchorPos.set(targetWorldPos.x, targetCenterY, targetWorldPos.z);
      placeProgress = 0.0;
      isPlacing = true;
      placeHopHeight = Math.min(
        0.65,
        Math.max(0.18, startAnchorPos.distanceTo(targetAnchorPos) * 0.22)
      );
      animState.boopImpulse = 0.85;
      animState.boopPhase = 0.0;
    } else {
      anchorPos.set(targetWorldPos.x, targetCenterY, targetWorldPos.z);
      targetAnchorPos.copy(anchorPos);
      isPlacing = false;
      placeProgress = 1.0;
    }
  }

  function resetPlacement(animate = true) {
    isPlaced = false;
    targetFacingYaw = 0.0;
    targetFacingPitch = 0.0;
    faceViewerHoldTimer = 0.0;
    animState.targetLook.set(0, 0);
    animState.currentLook.set(0, 0);
    const s = animState.baseScale;
    const ox = animState.baseX || 0.0;
    const oz = animState.baseZ || 0.0;
    const targetY = -spec.restBottomOffset + spec.restBottomOffset * s;
    if (animate) {
      startAnchorPos.copy(anchorPos);
      targetAnchorPos.set(ox, targetY, oz);
      placeProgress = 0.0;
      isPlacing = true;
      placeHopHeight = Math.min(
        0.55,
        Math.max(0.18, startAnchorPos.distanceTo(targetAnchorPos) * 0.22)
      );
      animState.boopImpulse = 0.85;
      animState.boopPhase = 0.0;
    } else {
      anchorPos.set(ox, targetY, oz);
      targetAnchorPos.set(ox, targetY, oz);
      startAnchorPos.set(ox, targetY, oz);
      facingYaw = 0.0;
      facingPitch = 0.0;
      isPlacing = false;
      placeProgress = 1.0;
      animState.boopImpulse = 0.0;
      animState.boopPhase = 0.0;
    }
  }

  function setEnvironmentScale(scale, offsetX = 0.0, offsetZ = 0.0) {
    const s = Number.isFinite(scale) && scale > 0 ? scale : 1.0;
    const ox = Number.isFinite(offsetX) ? offsetX : 0.0;
    const oz = Number.isFinite(offsetZ) ? offsetZ : 0.0;
    animState.baseScale = s;
    animState.baseX = ox;
    animState.baseY = -spec.restBottomOffset * (1.0 - s);
    animState.baseZ = oz;
    if (!isPlaced) {
      anchorPos.set(ox, -spec.restBottomOffset + spec.restBottomOffset * s, oz);
      targetAnchorPos.copy(anchorPos);
      startAnchorPos.copy(anchorPos);
      facingYaw = 0.0;
      facingPitch = 0.0;
      targetFacingYaw = 0.0;
      targetFacingPitch = 0.0;
    }
  }

  function setTransitionScale(scaleMult) {
    animState.transitionScale = Math.max(0.001, scaleMult);
  }

  function triggerBoop() {
    animState.boopImpulse = 1.0;
    animState.boopPhase = 0.0;
  }

  function update(dt, pointerNDC, _cameraPos = null, isTurntableActive = false) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    animState.time += safeDt;

    if (faceViewerHoldTimer > 0) {
      faceViewerHoldTimer = Math.max(0, faceViewerHoldTimer - safeDt);
    }

    if (spec.hasEyes) {
      if (pointerNDC && faceViewerHoldTimer <= 0) {
        animState.targetLook.set(pointerNDC.x * 0.35, pointerNDC.y * 0.25);
      } else if (faceViewerHoldTimer > 0) {
        animState.targetLook.set(0, 0);
      }
      animState.currentLook.lerp(animState.targetLook, Math.min(1.0, safeDt * 7.5));
    } else {
      animState.currentLook.set(0, 0);
    }

    if (animState.boopImpulse > 0.001) {
      animState.boopPhase += safeDt * 14.0;
      animState.boopImpulse *= Math.exp(-safeDt * 3.6);
    } else {
      animState.boopImpulse = 0.0;
    }

    let hop = 0.0;
    if (isPlacing) {
      placeProgress += safeDt * 3.4;
      if (placeProgress >= 1.0) {
        placeProgress = 1.0;
        isPlacing = false;
        anchorPos.copy(targetAnchorPos);
        triggerBoop();
      } else {
        const p = placeProgress;
        anchorPos.lerpVectors(startAnchorPos, targetAnchorPos, p);
        hop = Math.sin(p * Math.PI) * placeHopHeight;
      }
    }

    if (isTurntableActive) {
      turntableYaw += safeDt * 0.48;
      targetFacingYaw = turntableYaw;
      targetFacingPitch = 0.0;
    } else if (!isPlaced) {
      turntableYaw = 0.0;
      targetFacingYaw = 0.0;
      targetFacingPitch = 0.0;
    }

    const yawDiff = Math.atan2(
      Math.sin(targetFacingYaw - facingYaw),
      Math.cos(targetFacingYaw - facingYaw)
    );
    facingYaw += yawDiff * Math.min(1.0, safeDt * 10.0);
    facingPitch += (targetFacingPitch - facingPitch) * Math.min(1.0, safeDt * 10.0);

    const s = animState.baseScale;
    const tScale = animState.transitionScale;
    const effScale = s * tScale;

    const breathAmp = spec.hasEyes ? 0.024 : 0.012;
    const breath = Math.sin(animState.time * 2.1) * breathAmp;
    const bodyLookScale = isTurntableActive ? 0.15 : 1.0;
    const swayX =
      (Math.sin(animState.time * 1.25) * 0.045 +
        animState.currentLook.x * 0.10 * bodyLookScale) *
      s;
    const jumpY =
      (Math.sin(animState.time * 2.1) * 0.035 +
        Math.abs(Math.sin(animState.boopPhase)) * animState.boopImpulse * 0.30) *
      s;

    const squash =
      1.0 +
      breath +
      Math.cos(animState.boopPhase * 2.0) * animState.boopImpulse * 0.12;

    const prevX = root.position.x;
    const prevY = root.position.y;
    const prevZ = root.position.z;
    const prevRotZ = root.rotation.z;
    const prevRotY = root.rotation.y;

    root.position.set(
      anchorPos.x + swayX,
      anchorPos.y + jumpY + hop,
      anchorPos.z
    );
    root.scale.set(
      (1.0 / Math.sqrt(squash)) * effScale,
      squash * effScale,
      (1.0 / Math.sqrt(squash)) * effScale
    );
    root.rotation.y =
      facingYaw +
      animState.currentLook.x * 0.28 * bodyLookScale +
      Math.sin(animState.time * 0.85) * (isPlaced ? 0.03 : 0.07);
    root.rotation.x =
      facingPitch -
      animState.currentLook.y * 0.18 * bodyLookScale +
      Math.cos(animState.time * 1.6) * (isPlaced ? 0.02 : 0.035);
    root.rotation.z =
      -(swayX / s) * 0.32 + Math.sin(animState.boopPhase) * animState.boopImpulse * 0.16;

    animState.velocity.set(
      (root.position.x - prevX) / (safeDt * s),
      (root.position.y - prevY) / (safeDt * s),
      (root.position.z - prevZ) / (safeDt * s)
    );
    animState.angularVelocity.set(
      0,
      (root.rotation.y - prevRotY) / safeDt,
      (root.rotation.z - prevRotZ) / safeDt
    );

    if (eyeRig) {
      animState.blinkTimer += safeDt;
      let blinkScaleY = 1.0;
      if (animState.blinkTimer > animState.nextBlink) {
        const blinkProgress = (animState.blinkTimer - animState.nextBlink) / 0.16;
        if (blinkProgress < 1.0) {
          blinkScaleY = Math.max(0.08, Math.abs(Math.cos(blinkProgress * Math.PI)));
        } else {
          animState.blinkTimer = 0;
          animState.nextBlink = 2.4 + Math.random() * 2.5;
        }
      }
      if (animState.boopImpulse > 0.25) {
        blinkScaleY = Math.min(blinkScaleY, 0.18);
      }

      for (const eye of eyeRig.eyes) {
        eye.pivot.scale.y = blinkScaleY;
        eye.catchlightMain.position.x = -eye.side * 0.030 + animState.currentLook.x * 0.020;
        eye.catchlightMain.position.y = 0.036 + animState.currentLook.y * 0.018;
      }
    }
  }

  function dispose() {
    bodyGeometry.dispose();
    if (ownsSkinMaterial) {
      skinMaterial.dispose();
    }
    if (eyeRig) {
      eyeRig.dispose();
    }
  }

  return {
    id: spec.id,
    spec,
    root,
    bodyMesh,
    bodyGeometry,
    skinMaterial,
    animState,
    eyeCount: eyeRig ? eyeRig.eyes.length : 0,
    setEnvironmentScale,
    setTransitionScale,
    triggerBoop,
    placeAt,
    resetPlacement,
    isPlaced: () => isPlaced,
    getAnchorPosition: () => anchorPos,
    update,
    dispose
  };
}
