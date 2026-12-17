import * as THREE from 'three';
import {
  SHELL_VERTEX_SHADER,
  SHELL_FRAGMENT_SHADER,
  STRAND_VERTEX_SHADER,
  STRAND_FRAGMENT_SHADER
} from './furShaders.js';

export const SHELL_COUNT = 64;
export const WEBGL_SHELL_COUNT = 32;
export const WEBGL_STRAND_COUNT = 26000;
export const MAX_STRAND_COUNT = 60000;

/**
 * Builds a 20-segment high-resolution hair strand ribbon along Y in [0..1].
 * position.x in [-1, +1] stores the cross-strand ribbon coordinate for
 * smooth camera-aligned cylindrical billboarding in the vertex shader.
 */
function createHairBladeTemplateGeometry(segments = 20) {
  const positions = [];
  const indices = [];

  for (let s = 0; s <= segments; s++) {
    const h = s / segments;
    positions.push(-1.0, h, 0.0);
    positions.push(1.0, h, 0.0);
  }

  for (let s = 0; s < segments; s++) {
    const row0 = s * 2;
    const row1 = row0 + 2;
    indices.push(row0, row0 + 1, row1);
    indices.push(row0 + 1, row1 + 1, row1);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  return geom;
}

/**
 * Builds a uniform 3D spatial hash grid over [-1.15, +1.15]^3 so any strand
 * finds its true nearest macro-clump centroid in O(1) across any topology.
 */
function buildClumpSpatialGrid(clumpCenters, clumpCount) {
  const gridDim = 8;
  const minBound = -1.15;
  const span = 2.3;
  const invCell = gridDim / span;
  const buckets = new Array(gridDim * gridDim * gridDim);

  const clampCell = (v) => Math.max(0, Math.min(gridDim - 1, Math.floor((v - minBound) * invCell)));

  for (let c = 0; c < clumpCount; c++) {
    const cx = clumpCenters[c * 3];
    const cy = clumpCenters[c * 3 + 1];
    const cz = clumpCenters[c * 3 + 2];
    const ix = clampCell(cx);
    const iy = clampCell(cy);
    const iz = clampCell(cz);
    const bIdx = (iz * gridDim + iy) * gridDim + ix;
    if (!buckets[bIdx]) buckets[bIdx] = [];
    buckets[bIdx].push(c);
  }

  return function findNearestClump(px, py, pz) {
    const ix = clampCell(px);
    const iy = clampCell(py);
    const iz = clampCell(pz);
    let nearestIdx = -1;
    let minDistSq = Infinity;

    for (let dz = -1; dz <= 1; dz++) {
      const nz = iz + dz;
      if (nz < 0 || nz >= gridDim) continue;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = iy + dy;
        if (ny < 0 || ny >= gridDim) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = ix + dx;
          if (nx < 0 || nx >= gridDim) continue;
          const bucket = buckets[(nz * gridDim + ny) * gridDim + nx];
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const c = bucket[k];
            const ddx = clumpCenters[c * 3] - px;
            const ddy = clumpCenters[c * 3 + 1] - py;
            const ddz = clumpCenters[c * 3 + 2] - pz;
            const dSq = ddx * ddx + ddy * ddy + ddz * ddz;
            if (dSq < minDistSq) {
              minDistSq = dSq;
              nearestIdx = c;
            }
          }
        }
      }
    }

    if (nearestIdx === -1) {
      for (let c = 0; c < clumpCount; c++) {
        const ddx = clumpCenters[c * 3] - px;
        const ddy = clumpCenters[c * 3 + 1] - py;
        const ddz = clumpCenters[c * 3 + 2] - pz;
        const dSq = ddx * ddx + ddy * ddy + ddz * ddz;
        if (dSq < minDistSq) {
          minDistSq = dSq;
          nearestIdx = c;
        }
      }
    }

    return nearestIdx;
  };
}

/**
 * Creates the Hybrid Dual-Pipeline GPU Fur System attached to the active subject:
 * - Default WebGPU / GPU Fur Mode: 64-Layer Volumetric GPU Shell Mesh + 60,000 GPU-Instanced 3D Tapered Hair Strands + GPGPU Verlet
 * - Fallback / Toggleable WebGL Mode: Lightweight analytical WebGL fur (32 shells + 26k plush strands, zero GPGPU RTT)
 * Supports live subject geometry swapping via setSubject(baseGeometry, subjectSpec) with zero shader recompilation or leaks.
 */
export function createGPUFurSystem(baseGeometry, initialParams, subjectSpec) {
  let gpuFurEnabled = initialParams.gpuFurEnabled !== undefined ? Boolean(initialParams.gpuFurEnabled) : true;

  const sharedUniforms = {
    uPhysicsTex: { value: null },
    uFurLength: { value: initialParams.furLength },
    uFurDensity: { value: initialParams.furDensity },
    uClumping: { value: initialParams.clumping },
    uCurliness: { value: initialParams.curliness ?? 0.32 },
    uBaseColor: { value: new THREE.Color(initialParams.baseColor) },
    uTipColor: { value: new THREE.Color(initialParams.tipColor) },
    uRoughness: { value: initialParams.roughness },
    uSpecular: { value: initialParams.specular },
    uKeyLightDir: { value: new THREE.Vector3(0.6, 0.8, 0.7).normalize() },
    uKeyLightColor: { value: new THREE.Color('#fff7ed') },
    uKeyLightIntensity: { value: initialParams.lightIntensity },
    uRimLightDir: { value: new THREE.Vector3(-0.6, 0.4, -0.85).normalize() },
    uRimLightColor: { value: new THREE.Color('#c4b5fd') },
    uRimIntensity: { value: initialParams.rimIntensity },
    uAmbientIntensity: { value: 0.62 },
    uEnvSkyColor: { value: new THREE.Color('#f5d0fe') },
    uEnvGroundColor: { value: new THREE.Color('#1e1b4b') },
    uEnvTintStrength: { value: 0.0 },
    uTime: { value: 0.0 },
    uWindStrength: { value: initialParams.windStrength },
    uPointerLocalPos: { value: new THREE.Vector3(0, 0, 2) },
    uPointerActive: { value: 0.0 },
    uGpuFurMode: { value: gpuFurEnabled ? 1.0 : 0.0 },
    uShellCountScale: { value: gpuFurEnabled ? 1.0 : SHELL_COUNT / WEBGL_SHELL_COUNT },
    uWebGLInertia: { value: new THREE.Vector3(0, 0, 0) },
    uBoopShockwave: { value: 0.0 },
    uSubjectType: { value: subjectSpec ? subjectSpec.shaderTypeValue : 0.0 }
  };

  const shellIndices = new Float32Array(SHELL_COUNT);
  for (let i = 0; i < SHELL_COUNT; i++) {
    shellIndices[i] = (i + 1) / SHELL_COUNT;
  }
  const sharedShellIndexAttr = new THREE.InstancedBufferAttribute(shellIndices, 1);

  const templateGeo = createHairBladeTemplateGeometry(20);

  function buildShellGeometry(geom) {
    const shellGeo = new THREE.InstancedBufferGeometry();
    shellGeo.index = geom.index;
    shellGeo.attributes.position = geom.attributes.position;
    shellGeo.attributes.normal = geom.attributes.normal;
    shellGeo.attributes.uv = geom.attributes.uv;
    shellGeo.attributes.aFollicleMask = geom.attributes.aFollicleMask;
    shellGeo.attributes.aGroomTangent = geom.attributes.aGroomTangent;
    shellGeo.attributes.aSimUV = geom.attributes.aSimUV;
    shellGeo.setAttribute('aShellIndex', sharedShellIndexAttr);
    shellGeo.instanceCount = gpuFurEnabled ? SHELL_COUNT : WEBGL_SHELL_COUNT;
    return shellGeo;
  }

  function buildStrandGeometry(geom, spec) {
    const strandGeo = new THREE.InstancedBufferGeometry();
    strandGeo.index = templateGeo.index;
    strandGeo.attributes.position = templateGeo.attributes.position;

    const posAttr = geom.attributes.position;
    const normAttr = geom.attributes.normal;
    const idxAttr = geom.index;
    const triCount = idxAttr.count / 3;

    const cumulativeAreas = new Float32Array(triCount);
    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();
    const edge1 = new THREE.Vector3();
    const edge2 = new THREE.Vector3();
    const crossVec = new THREE.Vector3();

    let totalArea = 0;
    for (let t = 0; t < triCount; t++) {
      const i0 = idxAttr.getX(t * 3);
      const i1 = idxAttr.getX(t * 3 + 1);
      const i2 = idxAttr.getX(t * 3 + 2);
      vA.fromBufferAttribute(posAttr, i0);
      vB.fromBufferAttribute(posAttr, i1);
      vC.fromBufferAttribute(posAttr, i2);
      edge1.subVectors(vB, vA);
      edge2.subVectors(vC, vA);
      const area = crossVec.crossVectors(edge1, edge2).length() * 0.5;
      totalArea += area;
      cumulativeAreas[t] = totalArea;
    }

    // Generate 420 macro-clump tuft centroids on the surface for realistic fur clumping
    const CLUMP_COUNT = 420;
    const clumpCenters = new Float32Array(CLUMP_COUNT * 3);
    for (let c = 0; c < CLUMP_COUNT; c++) {
      const rArea = ((c + 0.5) / CLUMP_COUNT) * totalArea;
      let lo = 0;
      let hi = triCount - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cumulativeAreas[mid] < rArea) lo = mid + 1;
        else hi = mid;
      }
      const i0 = idxAttr.getX(lo * 3);
      clumpCenters[c * 3] = posAttr.getX(i0);
      clumpCenters[c * 3 + 1] = posAttr.getY(i0);
      clumpCenters[c * 3 + 2] = posAttr.getZ(i0);
    }

    const findNearestClump = buildClumpSpatialGrid(clumpCenters, CLUMP_COUNT);

    const rootPosArray = new Float32Array(MAX_STRAND_COUNT * 3);
    const rootNormalArray = new Float32Array(MAX_STRAND_COUNT * 3);
    const groomDirArray = new Float32Array(MAX_STRAND_COUNT * 3);
    const clumpOffsetArray = new Float32Array(MAX_STRAND_COUNT * 3);
    const strandSeedArray = new Float32Array(MAX_STRAND_COUNT);
    const maskValueArray = new Float32Array(MAX_STRAND_COUNT);
    const simUVArray = new Float32Array(MAX_STRAND_COUNT * 2);

    let validCount = 0;
    let prngState = 133742;
    const nextRand = () => {
      prngState = (prngState * 1664525 + 1013904223) >>> 0;
      return prngState / 4294967296;
    };

    while (validCount < MAX_STRAND_COUNT) {
      const targetArea = nextRand() * totalArea;
      let lo = 0;
      let hi = triCount - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cumulativeAreas[mid] < targetArea) lo = mid + 1;
        else hi = mid;
      }

      const i0 = idxAttr.getX(lo * 3);
      const i1 = idxAttr.getX(lo * 3 + 1);
      const i2 = idxAttr.getX(lo * 3 + 2);

      const r1 = Math.sqrt(nextRand());
      const r2 = nextRand();
      const w0 = 1.0 - r1;
      const w1 = r1 * (1.0 - r2);
      const w2 = r1 * r2;

      const px = posAttr.getX(i0) * w0 + posAttr.getX(i1) * w1 + posAttr.getX(i2) * w2;
      const py = posAttr.getY(i0) * w0 + posAttr.getY(i1) * w1 + posAttr.getY(i2) * w2;
      const pz = posAttr.getZ(i0) * w0 + posAttr.getZ(i1) * w1 + posAttr.getZ(i2) * w2;

      const mask = spec.evaluateFollicleMask(px, py, pz);
      if (mask < 0.04) {
        continue;
      }

      let nx = normAttr.getX(i0) * w0 + normAttr.getX(i1) * w1 + normAttr.getX(i2) * w2;
      let ny = normAttr.getY(i0) * w0 + normAttr.getY(i1) * w1 + normAttr.getY(i2) * w2;
      let nz = normAttr.getZ(i0) * w0 + normAttr.getZ(i1) * w1 + normAttr.getZ(i2) * w2;
      const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1.0;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;

      const [gx, gy, gz] = spec.evaluateGroomFlow(px, py, pz, nx, ny, nz);
      const [su, sv] = spec.evaluateSimUV(px, py, pz);

      const nearestIdx = findNearestClump(px, py, pz);
      let cx = clumpCenters[nearestIdx * 3] - px;
      let cy = clumpCenters[nearestIdx * 3 + 1] - py;
      let cz = clumpCenters[nearestIdx * 3 + 2] - pz;
      const dotCN = cx * nx + cy * ny + cz * nz;
      cx -= dotCN * nx;
      cy -= dotCN * ny;
      cz -= dotCN * nz;

      const idx3 = validCount * 3;
      rootPosArray[idx3] = px;
      rootPosArray[idx3 + 1] = py;
      rootPosArray[idx3 + 2] = pz;

      rootNormalArray[idx3] = nx;
      rootNormalArray[idx3 + 1] = ny;
      rootNormalArray[idx3 + 2] = nz;

      groomDirArray[idx3] = gx;
      groomDirArray[idx3 + 1] = gy;
      groomDirArray[idx3 + 2] = gz;

      clumpOffsetArray[idx3] = cx;
      clumpOffsetArray[idx3 + 1] = cy;
      clumpOffsetArray[idx3 + 2] = cz;

      strandSeedArray[validCount] = validCount / MAX_STRAND_COUNT;
      maskValueArray[validCount] = mask;

      simUVArray[validCount * 2] = su;
      simUVArray[validCount * 2 + 1] = sv;

      validCount++;
    }

    strandGeo.setAttribute('aRootPos', new THREE.InstancedBufferAttribute(rootPosArray, 3));
    strandGeo.setAttribute('aRootNormal', new THREE.InstancedBufferAttribute(rootNormalArray, 3));
    strandGeo.setAttribute('aGroomDir', new THREE.InstancedBufferAttribute(groomDirArray, 3));
    strandGeo.setAttribute('aClumpOffset', new THREE.InstancedBufferAttribute(clumpOffsetArray, 3));
    strandGeo.setAttribute('aStrandSeed', new THREE.InstancedBufferAttribute(strandSeedArray, 1));
    strandGeo.setAttribute('aMaskValue', new THREE.InstancedBufferAttribute(maskValueArray, 1));
    strandGeo.setAttribute('aSimUV', new THREE.InstancedBufferAttribute(simUVArray, 2));

    const activeMaxStrands = gpuFurEnabled ? MAX_STRAND_COUNT : WEBGL_STRAND_COUNT;
    strandGeo.instanceCount = Math.floor(activeMaxStrands * sharedUniforms.uFurDensity.value);
    return strandGeo;
  }

  function disposeShellGeo(geom) {
    if (!geom) return;
    // Detach shared baseGeometry/shellIndex attributes before disposing wrapper
    geom.index = null;
    geom.deleteAttribute('position');
    geom.deleteAttribute('normal');
    geom.deleteAttribute('uv');
    geom.deleteAttribute('aFollicleMask');
    geom.deleteAttribute('aGroomTangent');
    geom.deleteAttribute('aSimUV');
    geom.deleteAttribute('aShellIndex');
    geom.dispose();
  }

  function disposeStrandGeo(geom) {
    if (!geom) return;
    // Detach shared templateGeo attributes before disposing instanced attributes
    geom.index = null;
    geom.deleteAttribute('position');
    geom.dispose();
  }

  let shellGeometry = buildShellGeometry(baseGeometry);
  const shellMaterial = new THREE.ShaderMaterial({
    vertexShader: SHELL_VERTEX_SHADER,
    fragmentShader: SHELL_FRAGMENT_SHADER,
    uniforms: sharedUniforms,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide
  });

  const shellMesh = new THREE.Mesh(shellGeometry, shellMaterial);
  shellMesh.name = 'GPUFurShells64';
  shellMesh.frustumCulled = false;
  shellMesh.renderOrder = 1;

  let strandGeometry = buildStrandGeometry(baseGeometry, subjectSpec);
  const strandMaterial = new THREE.ShaderMaterial({
    vertexShader: STRAND_VERTEX_SHADER,
    fragmentShader: STRAND_FRAGMENT_SHADER,
    uniforms: sharedUniforms,
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide
  });

  const strandMesh = new THREE.Mesh(strandGeometry, strandMaterial);
  strandMesh.name = 'GPUFurStrands60k';
  strandMesh.frustumCulled = false;
  strandMesh.renderOrder = 2;

  function setSubject(nextBaseGeometry, nextSubjectSpec) {
    const oldShellGeo = shellGeometry;
    const oldStrandGeo = strandGeometry;

    sharedUniforms.uSubjectType.value = nextSubjectSpec.shaderTypeValue;
    shellGeometry = buildShellGeometry(nextBaseGeometry);
    strandGeometry = buildStrandGeometry(nextBaseGeometry, nextSubjectSpec);

    shellMesh.geometry = shellGeometry;
    strandMesh.geometry = strandGeometry;

    disposeShellGeo(oldShellGeo);
    disposeStrandGeo(oldStrandGeo);
  }

  function updateDensity(density) {
    const clamped = Math.max(0.1, Math.min(1.0, density));
    sharedUniforms.uFurDensity.value = clamped;
    const cap = gpuFurEnabled ? MAX_STRAND_COUNT : WEBGL_STRAND_COUNT;
    strandGeometry.instanceCount = Math.floor(cap * clamped);
  }

  function setGPUFurEnabled(enabled) {
    gpuFurEnabled = Boolean(enabled);
    sharedUniforms.uGpuFurMode.value = gpuFurEnabled ? 1.0 : 0.0;
    sharedUniforms.uShellCountScale.value = gpuFurEnabled ? 1.0 : SHELL_COUNT / WEBGL_SHELL_COUNT;
    shellGeometry.instanceCount = gpuFurEnabled ? SHELL_COUNT : WEBGL_SHELL_COUNT;
    const cap = gpuFurEnabled ? MAX_STRAND_COUNT : WEBGL_STRAND_COUNT;
    strandGeometry.instanceCount = Math.floor(cap * sharedUniforms.uFurDensity.value);
  }

  return {
    shellMesh,
    strandMesh,
    sharedUniforms,
    setSubject,
    updateDensity,
    setGPUFurEnabled,
    isGPUFurEnabled: () => gpuFurEnabled
  };
}
