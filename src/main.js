import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createFurSubject, sanitizeSubjectId } from './subjects.js';
import { createGPUFurPhysics } from './gpuPhysics.js';
import { createGPUFurSystem } from './furSystem.js';
import { createMinimalUI, FUR_PRESETS } from './ui.js';
import { createEnvironmentManager, sanitizeEnvId } from './environments.js';

const container = document.getElementById('canvas-container');
const uiContainer = document.getElementById('ui-root');
const hudHint = document.getElementById('hud-hint');

if (hudHint) {
  hudHint.textContent = 'Drag across subject to brush & groom fur · Click subject to bounce · Orbit with mouse';
}

const urlSearchParams = new URLSearchParams(window.location.search);
const forceWebGL = urlSearchParams.get('gpuFur') === '0' || urlSearchParams.get('mode') === 'webgl';
const initialGpuFur = !forceWebGL;
const initialSubjectId = sanitizeSubjectId(urlSearchParams.get('subject'), 'torus');

// Initial state from preset + Studio environment + selected geometric subject
const simState = {
  ...FUR_PRESETS[0],
  subject: initialSubjectId,
  keyColor: '#fff7ed',
  lightAngle: -74,
  lightIntensity: 1.35,
  rimIntensity: 1.35,
  windStrength: 0.95,
  environment: 'studio',
  gpuFurEnabled: initialGpuFur,
  arTapToJump: true,
  arTurntable: false,
  arHoloGrid: true
};

// 1. Initialize WebGL2 Renderer with alpha: true so the soft dark studio backdrop shines through
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  alpha: true
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// 2. Scene & Camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  80
);
camera.position.set(0.0, 0.45, 6.4);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 2.6;
controls.maxDistance = 15.0;
controls.maxPolarAngle = Math.PI * 0.62;
controls.target.set(0, 0.05, 0);

// 3. Synchronized 3-Point Studio Lighting Rig
const keyLight = new THREE.DirectionalLight('#fff7ed', simState.lightIntensity * 1.4);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.bias = -0.0005;
keyLight.shadow.radius = 2.5;
keyLight.shadow.camera.left = -2.2;
keyLight.shadow.camera.right = 2.2;
keyLight.shadow.camera.top = 2.2;
keyLight.shadow.camera.bottom = -2.2;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 10.0;
keyLight.shadow.camera.updateProjectionMatrix();
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#c4b5fd', simState.rimIntensity * 1.2);
rimLight.position.set(-2.4, 1.8, -3.2);
scene.add(rimLight);

const hemiLight = new THREE.HemisphereLight('#f5d0fe', '#1e1b4b', 0.85);
scene.add(hemiLight);

// 4. Create Active Geometric Subject + Hybrid GPU Fur + GPGPU Physics
let creature = createFurSubject(simState.subject);
scene.add(creature.root);

const gpuPhysics = createGPUFurPhysics(renderer);
if (simState.gpuFurEnabled && !gpuPhysics.isGPGPUActive) {
  simState.gpuFurEnabled = false;
}
gpuPhysics.setSubjectMapping(creature.spec.createRestTextures(128));

const furSystem = createGPUFurSystem(creature.bodyGeometry, simState, creature.spec);

// Attach both the 64-layer GPU shells and 60,000 instanced hair strands to subject root
creature.root.add(furSystem.shellMesh);
creature.root.add(furSystem.strandMesh);

// Initialize multi-environment manager (Studio, Neon Lab, Aurora Studio, Holographic AR View)
const envManager = createEnvironmentManager({
  scene,
  renderer,
  keyLight,
  rimLight,
  hemiLight,
  furSystem,
  camera
});

// Helper to synchronize Key Light angle, color & intensity between scene lights and GLSL uniforms
function updateLightingFromState() {
  const rad = (simState.lightAngle * Math.PI) / 180.0;
  const lx = Math.sin(rad) * 2.8;
  const ly = 2.1;
  const lz = Math.cos(rad) * 2.8;

  keyLight.position.set(lx, ly, lz);
  keyLight.intensity = simState.lightIntensity * 1.35;
  rimLight.intensity = simState.rimIntensity * 1.15;
  if (simState.keyColor) {
    keyLight.color.set(simState.keyColor);
    furSystem.sharedUniforms.uKeyLightColor.value.set(simState.keyColor);
  }

  furSystem.sharedUniforms.uKeyLightDir.value.set(lx, ly, lz).normalize();
  furSystem.sharedUniforms.uKeyLightIntensity.value = simState.lightIntensity;
  furSystem.sharedUniforms.uRimIntensity.value = simState.rimIntensity;

  // Match under-skin color to darkened base root color so skin blends seamlessly
  creature.skinMaterial.color.set(simState.baseColor).multiplyScalar(0.55);
}

// Center camera & OrbitControls focus on the subject across all environments
function applyCameraFramingForEnvironment(_envId) {
  const s = 1.0;
  creature.setEnvironmentScale(s, 0.0, 0.0);

  const isMobile = window.matchMedia('(max-width: 768px)').matches;
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const mobileZoomOut = isMobile
    ? Math.max(1.45, Math.min(1.95, 0.82 / Math.max(0.42, aspect)))
    : 1.0;

  const targetY = 0.05;
  controls.target.set(0.0, targetY, 0.0);
  camera.position.set(0.0, targetY + 0.40, 6.4 * mobileZoomOut);
  controls.minDistance = 2.6;
  controls.maxDistance = 15.0 * mobileZoomOut;
  controls.update();
}

function applyEnvironmentPreset(envId) {
  const prevEnv = simState.environment;
  const safeEnvId = sanitizeEnvId(envId, 'studio');
  simState.environment = safeEnvId;

  if (typeof creature !== 'undefined' && creature.resetPlacement) {
    if ((prevEnv === 'ar' && safeEnvId !== 'ar') || (safeEnvId !== 'ar' && creature.isPlaced && creature.isPlaced())) {
      creature.resetPlacement(false);
    }
  }

  const envPreset = envManager.setEnvironment(safeEnvId);
  const u = furSystem.sharedUniforms;
  if (envPreset) {
    if (envPreset.keyColor !== undefined) {
      simState.keyColor = envPreset.keyColor;
    }
    simState.lightAngle = envPreset.lightAngle;
    simState.lightIntensity = envPreset.lightIntensity;
    simState.rimIntensity = envPreset.rimIntensity;
    simState.windStrength = envPreset.windStrength;
    u.uWindStrength.value = envPreset.windStrength;
  }
  applyCameraFramingForEnvironment(safeEnvId);
  updateLightingFromState();
  if (hudHint) {
    if (safeEnvId === 'ar') {
      hudHint.textContent = 'AR Holographic Stage · Click floor to jump · Click subject to bounce · Drag subject to groom';
    } else if (safeEnvId === 'neon-lab') {
      hudHint.textContent = 'Neon Lab · Cyan & violet dual-rim illumination · Drag across subject to groom fur';
    } else if (safeEnvId === 'aurora') {
      hudHint.textContent = 'Aurora Studio · Teal & purple atmospheric reflections · Drag across subject to groom fur';
    } else {
      hudHint.textContent = 'Drag across subject to brush & groom fur · Click subject to bounce · Orbit with mouse';
    }
  }
}

// Smooth, leak-free subject switching without reloading the app or duplicating loops
const subjectTransition = {
  phase: 'idle', // 'idle' | 'out' | 'in'
  progress: 0.0,
  targetId: simState.subject
};

function requestSubjectSwitch(nextId) {
  const safeId = sanitizeSubjectId(nextId, 'torus');
  simState.subject = safeId;
  subjectTransition.targetId = safeId;

  if (safeId === creature.id && subjectTransition.phase === 'idle') {
    return;
  }

  if (subjectTransition.phase === 'idle') {
    subjectTransition.phase = 'out';
    subjectTransition.progress = 0.0;
  } else if (subjectTransition.phase === 'in') {
    subjectTransition.phase = 'out';
    subjectTransition.progress = Math.max(0.0, 1.0 - creature.animState.transitionScale);
  }
}

function performSubjectSwap(targetId) {
  const prevCreature = creature;
  const wasPlaced = prevCreature.isPlaced();
  const savedAnchor = prevCreature.getAnchorPosition().clone();
  const savedBaseScale = prevCreature.animState.baseScale;
  const savedBaseX = prevCreature.animState.baseX;
  const savedBaseZ = prevCreature.animState.baseZ;

  // Detach reusable fur meshes before disposing old subject
  prevCreature.root.remove(furSystem.shellMesh);
  prevCreature.root.remove(furSystem.strandMesh);
  scene.remove(prevCreature.root);

  const nextCreature = createFurSubject(targetId, prevCreature.skinMaterial);
  prevCreature.dispose();

  nextCreature.setEnvironmentScale(savedBaseScale, savedBaseX, savedBaseZ);
  if (wasPlaced) {
    const surfaceWorldPos = new THREE.Vector3(
      savedAnchor.x,
      savedAnchor.y - nextCreature.spec.restBottomOffset * savedBaseScale,
      savedAnchor.z
    );
    nextCreature.placeAt(surfaceWorldPos, null, false, camera.position);
  }
  nextCreature.setTransitionScale(0.001);

  // Rebuild fur geometry on the SAME reusable fur system & re-attach GPGPU physics
  furSystem.setSubject(nextCreature.bodyGeometry, nextCreature.spec);
  gpuPhysics.setSubjectMapping(nextCreature.spec.createRestTextures(128));

  nextCreature.root.add(furSystem.shellMesh);
  nextCreature.root.add(furSystem.strandMesh);
  scene.add(nextCreature.root);

  creature = nextCreature;
  isPointerOverCreature = false;
  pointerVelocity.set(0, 0, 0);
  webglInertiaDisp.set(0, 0, 0);
  webglInertiaVel.set(0, 0, 0);
  boopShockwave = 0.42;

  if (hudHint) {
    hudHint.textContent = `Switched to ${nextCreature.spec.label} · Drag across surface to brush & groom fur · Orbit with mouse`;
  }
}

const urlEnvParam = new URLSearchParams(window.location.search).get('env');
const initialEnvId = sanitizeEnvId(urlEnvParam, simState.environment);
applyEnvironmentPreset(initialEnvId);

// 5. Build Redesigned UI Controls
const ui = createMinimalUI(uiContainer, simState, (key, value) => {
  const u = furSystem.sharedUniforms;
  switch (key) {
    case 'subject': {
      requestSubjectSwitch(value);
      break;
    }
    case 'environment': {
      applyEnvironmentPreset(value);
      ui.syncUI();
      break;
    }
    case 'toggleGPUFur': {
      const enabled = Boolean(value);
      simState.gpuFurEnabled = enabled;
      furSystem.setGPUFurEnabled(enabled);
      ui.setGPUFurEnabled(enabled);
      if (hudHint) {
        hudHint.textContent = enabled
          ? 'GPU Fur ON (Default) · 64 Volumetric Shells + 60,000 3D Strands + GPGPU Verlet Physics'
          : 'WebGL Mode ON · Lightweight Analytical WebGL Fur · Toggle GPU Fur anytime';
      }
      break;
    }
    case 'furLength':
      u.uFurLength.value = value;
      break;
    case 'furDensity':
      furSystem.updateDensity(value);
      break;
    case 'clumping':
      u.uClumping.value = value;
      break;
    case 'curliness':
      u.uCurliness.value = value;
      break;
    case 'baseColor':
      u.uBaseColor.value.set(value);
      creature.skinMaterial.color.set(value).multiplyScalar(0.55);
      break;
    case 'tipColor':
      u.uTipColor.value.set(value);
      break;
    case 'roughness':
      u.uRoughness.value = value;
      break;
    case 'specular':
      u.uSpecular.value = value;
      break;
    case 'keyColor':
    case 'lightAngle':
    case 'lightIntensity':
    case 'rimIntensity':
      updateLightingFromState();
      break;
    case 'windStrength':
      u.uWindStrength.value = value;
      break;
    case 'arToggleTapJump':
      simState.arTapToJump = Boolean(value);
      if (!simState.arTapToJump) {
        envManager.updateARCursor(0, 0, false);
      }
      break;
    case 'arToggleTurntable':
      simState.arTurntable = Boolean(value);
      break;
    case 'arToggleHoloGrid':
      simState.arHoloGrid = Boolean(value);
      envManager.setARHoloGridVisible(simState.arHoloGrid);
      break;
    case 'arResetPosition':
      creature.resetPlacement(true);
      envManager.triggerPlacementPulse(new THREE.Vector3(0, -0.94, 0));
      applyCameraFramingForEnvironment(simState.environment);
      if (hudHint) {
        hudHint.textContent = 'Subject hopped back to stage center · Click floor to jump · Orbit 360°';
      }
      break;
    default:
      break;
  }
});

// 6. Interactive 3D Pointer Raycasting for Brushing, Grooming & Bouncing
// Note: raycaster intersects ONLY creature.bodyMesh (recursive=false) so Rounded Cube / Furry Sphere eyes never interfere with fur brushing.
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2(0, 0);
const pointerLocalPos = new THREE.Vector3(0, 0, 2);
const prevPointerLocalPos = new THREE.Vector3(0, 0, 2);
const pointerVelocity = new THREE.Vector3(0, 0, 0);
let isPointerOverCreature = false;
let pointerDownPos = { x: 0, y: 0 };
let boopShockwave = 0.0;

function isEventOnUIOverlay(e) {
  return Boolean(
    e.target &&
    typeof e.target.closest === 'function' &&
    (e.target.closest('#ui-root') ||
      e.target.closest('#page-nav') ||
      e.target.closest('#scene-nav') ||
      e.target.closest('#mobile-controls-btn') ||
      e.target.closest('#mobile-sheet-backdrop'))
  );
}

window.addEventListener('pointermove', (e) => {
  if (isEventOnUIOverlay(e)) {
    isPointerOverCreature = false;
    return;
  }
  pointerNDC.x = (e.clientX / window.innerWidth) * 2.0 - 1.0;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2.0 + 1.0;

  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObject(creature.bodyMesh, false);
  if (hits.length > 0) {
    prevPointerLocalPos.copy(pointerLocalPos);
    pointerLocalPos.copy(hits[0].point);
    creature.root.worldToLocal(pointerLocalPos);

    if (isPointerOverCreature) {
      pointerVelocity.subVectors(pointerLocalPos, prevPointerLocalPos).multiplyScalar(32.0);
    }
    isPointerOverCreature = true;
    container.style.cursor = 'pointer';
    if (simState.environment === 'ar') {
      envManager.updateARCursor(pointerNDC.x, pointerNDC.y, false);
    }
  } else {
    isPointerOverCreature = false;
    pointerVelocity.multiplyScalar(0.5);
    container.style.cursor = 'grab';
    if (simState.environment === 'ar' && simState.arTapToJump) {
      envManager.updateARCursor(pointerNDC.x, pointerNDC.y, true);
    }
  }
});

window.addEventListener('pointerdown', (e) => {
  pointerDownPos.x = e.clientX;
  pointerDownPos.y = e.clientY;
  if (isEventOnUIOverlay(e)) {
    return;
  }
  if (isPointerOverCreature) {
    controls.enabled = false;
  }
});

window.addEventListener('pointerup', (e) => {
  controls.enabled = true;
  const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (moveDist < 6) {
    if (isEventOnUIOverlay(e)) {
      return;
    }
    if (isPointerOverCreature) {
      creature.triggerBoop();
      boopShockwave = 1.0;
    } else if (simState.environment === 'ar' && simState.arTapToJump) {
      const stageHit = envManager.raycastARStage(pointerNDC.x, pointerNDC.y);
      if (stageHit && stageHit.point) {
        pointerNDC.set(0, 0);
        creature.placeAt(stageHit.point, stageHit.normal, true, camera.position);
        envManager.triggerPlacementPulse(stageHit.point);
        boopShockwave = 0.65;
        if (hudHint) {
          hudHint.textContent = `Jumped to (${stageHit.point.x.toFixed(1)}, ${stageHit.point.z.toFixed(1)}) · Click floor to jump again · Drag subject to groom`;
        }
      }
    }
  }
});

let wasMobileViewport = window.matchMedia('(max-width: 768px)').matches;

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const isMobileNow = window.matchMedia('(max-width: 768px)').matches;
  if (isMobileNow || isMobileNow !== wasMobileViewport) {
    wasMobileViewport = isMobileNow;
    applyCameraFramingForEnvironment(simState.environment);
  }
});

// 7. Zero-GC Real-Time Render Loop
const clock = new THREE.Clock();
let elapsedTime = 0.0;
let animationFrameCount = 0;
const webglInertiaDisp = new THREE.Vector3(0, 0, 0);
const webglInertiaVel = new THREE.Vector3(0, 0, 0);
const webglForceTmp = new THREE.Vector3(0, 0, 0);

function updateSubjectTransition(dt) {
  if (subjectTransition.phase === 'out') {
    subjectTransition.progress += dt * 6.0;
    const t = Math.min(1.0, subjectTransition.progress);
    const eased = 1.0 - t * t * t;
    creature.setTransitionScale(Math.max(0.001, eased));
    if (t >= 1.0) {
      performSubjectSwap(subjectTransition.targetId);
      subjectTransition.phase = 'in';
      subjectTransition.progress = 0.0;
    }
  } else if (subjectTransition.phase === 'in') {
    subjectTransition.progress += dt * 4.8;
    const t = Math.min(1.0, subjectTransition.progress);
    const inv = 1.0 - t;
    const eased = 1.0 - inv * inv * inv;
    creature.setTransitionScale(Math.max(0.001, eased));
    if (t >= 1.0) {
      creature.setTransitionScale(1.0);
      if (subjectTransition.targetId !== creature.id) {
        subjectTransition.phase = 'out';
        subjectTransition.progress = 0.0;
      } else {
        subjectTransition.phase = 'idle';
      }
    }
  }
}

function animate() {
  requestAnimationFrame(animate);
  animationFrameCount++;

  const dt = Math.min(clock.getDelta(), 0.033);
  elapsedTime += dt;

  controls.update();

  updateSubjectTransition(dt);

  // Decay boop shockwave
  if (boopShockwave > 0.001) {
    boopShockwave *= Math.exp(-dt * 2.8);
  } else {
    boopShockwave = 0.0;
  }

  // Decay pointer velocity smoothly
  pointerVelocity.multiplyScalar(Math.exp(-dt * 12.0));

  // Update subject breathing, eye tracking (if Rounded Cube / Furry Sphere), AR turntable, and bounce inertia
  const turntableOn = simState.environment === 'ar' && simState.arTurntable;
  creature.update(dt, pointerNDC, camera.position, turntableOn);

  // Update active 3D environment (Studio, Neon Lab, Aurora Studio, Holographic AR View)
  envManager.update(elapsedTime, simState.windStrength, creature.root);

  let physicsTexture = gpuPhysics.fallbackTexture;
  if (simState.gpuFurEnabled) {
    physicsTexture = gpuPhysics.step({
      time: elapsedTime,
      dt,
      windStrength: simState.windStrength,
      creatureVelocity: creature.animState.velocity,
      creatureAngularVel: creature.animState.angularVelocity,
      pointerLocalPos,
      pointerVelocity,
      pointerActive: isPointerOverCreature,
      boopShockwave
    });
  } else {
    webglForceTmp.set(0, -0.32, 0);
    webglForceTmp.addScaledVector(creature.animState.velocity, -1.65);
    if (isPointerOverCreature) {
      webglForceTmp.addScaledVector(pointerVelocity, 0.85);
    }
    webglForceTmp.addScaledVector(webglInertiaDisp, -24.0);
    webglInertiaVel.addScaledVector(webglForceTmp, dt);
    webglInertiaVel.multiplyScalar(Math.exp(-5.5 * dt));
    webglInertiaDisp.addScaledVector(webglInertiaVel, dt);
    if (webglInertiaDisp.lengthSq() > 0.64) {
      webglInertiaDisp.normalize().multiplyScalar(0.8);
    }
  }

  // Update shared fur uniforms
  const u = furSystem.sharedUniforms;
  u.uPhysicsTex.value = physicsTexture;
  u.uTime.value = elapsedTime;
  u.uPointerLocalPos.value.copy(pointerLocalPos);
  u.uPointerActive.value = isPointerOverCreature ? 1.0 : 0.0;
  u.uWebGLInertia.value.copy(webglInertiaDisp);
  u.uBoopShockwave.value = boopShockwave;

  renderer.render(scene, camera);
}

// Read-only runtime inspection handle for automated validation
window.__ORVEX__ = {
  getSubjectId: () => creature.id,
  getTransitionPhase: () => subjectTransition.phase,
  getEyeCount: () => creature.eyeCount,
  getFrameCount: () => animationFrameCount,
  getSimState: () => ({ ...simState }),
  getSubjectPosition: () => creature.root.position.toArray(),
  getAnchorPosition: () => creature.getAnchorPosition().toArray(),
  getIsPlaced: () => creature.isPlaced(),
  getGPGPUActive: () => gpuPhysics.isGPGPUActive,
  getSceneChildCount: () => scene.children.length,
  getMemoryInfo: () => ({
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures
  }),
  getPointerState: () => ({
    over: isPointerOverCreature,
    localPos: pointerLocalPos.toArray(),
    vel: pointerVelocity.toArray()
  })
};

animate();
