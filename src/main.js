import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { FoilPhysicsState } from "./physics.js";
import { LabRig } from "./labRig.js";
import { LabAudioEngine } from "./audio.js";
import { LabUI } from "./ui.js";
import { ExplainMode } from "./explainMode.js";
import { ShowcaseTutorial } from "./tutorial.js";

const CAMERA_PRESETS = {
  overview: {
    pos: new THREE.Vector3(0.06, 0.40, 1.04),
    target: new THREE.Vector3(0.04, 0.23, 0.0),
  },
  gap: {
    pos: new THREE.Vector3(-0.11, 0.25, 0.28),
    target: new THREE.Vector3(-0.11, 0.25, 0.0),
  },
  top: {
    pos: new THREE.Vector3(-0.11, 0.72, 0.22),
    target: new THREE.Vector3(-0.11, 0.24, 0.0),
  },
};

const container = document.getElementById("canvas-container");
const loadingOverlay = document.getElementById("loading-overlay");

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd8dce0);
scene.fog = new THREE.FogExp2(0xd8dce0, 0.22);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.02, 20);
camera.position.copy(CAMERA_PRESETS.overview.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enablePan = true;
controls.screenSpacePanning = true;
controls.target.copy(CAMERA_PRESETS.overview.target);
controls.minDistance = 0.08;
controls.maxDistance = 3.0;
controls.maxPolarAngle = Math.PI * 0.92;
controls.update();

// Soft overhead physics-lab lighting (bright warm key + cool daylight fill + subtle rim)
const hemiLight = new THREE.HemisphereLight(0xfefcf6, 0x9b8e78, 1.15);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.85);
keyLight.position.set(0.75, 1.45, 0.95);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 0.2;
keyLight.shadow.camera.far = 4.0;
keyLight.shadow.camera.left = -0.75;
keyLight.shadow.camera.right = 0.75;
keyLight.shadow.camera.top = 0.75;
keyLight.shadow.camera.bottom = -0.45;
keyLight.shadow.bias = -0.0005;
keyLight.shadow.normalBias = 0.012;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xdce8f8, 0.65);
fillLight.position.set(-0.9, 0.7, 0.4);
scene.add(fillLight);

// Grazing rim light behind apparatus for metallic edges & foil silhouette
const rimLight = new THREE.DirectionalLight(0xffe6bd, 0.55);
rimLight.position.set(-0.35, 0.9, -1.1);
scene.add(rimLight);

// Smooth subtle metallic reflections on foil, brass & chrome using a simple procedural room environment
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.background = new THREE.Color(0xdfd8cb);
const ceilingPanel = new THREE.Mesh(
  new THREE.PlaneGeometry(4, 2),
  new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
);
ceilingPanel.position.set(0, 2.2, 0);
ceilingPanel.rotation.x = Math.PI * 0.5;
envScene.add(ceilingPanel);
const windowPanel = new THREE.Mesh(
  new THREE.PlaneGeometry(2.4, 2.0),
  new THREE.MeshBasicMaterial({ color: 0xeef4ff, side: THREE.DoubleSide }),
);
windowPanel.position.set(-2.5, 1.0, 1.0);
windowPanel.lookAt(0, 0, 0);
envScene.add(windowPanel);
scene.environment = pmrem.fromScene(envScene, 0.04).texture;
scene.environmentIntensity = 0.65;
pmrem.dispose();

const physics = new FoilPhysicsState();
const audio = new LabAudioEngine();
const rig = new LabRig(scene);

// HDR Post-processing: subtle Emissive Bloom + optical Vignette + ACES Filmic OutputPass
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.05, // subtle 5% bloom strength
  0.30, // tight soft radius
  0.92, // high threshold so only LED & bright highlights bloom
);
composer.addPass(bloomPass);

const VignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uDarkness: { value: 0.22 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uDarkness;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec2 center = vUv - 0.5;
      float vig = smoothstep(0.92, 0.28, length(center) * 1.15);
      texel.rgb *= mix(1.0 - uDarkness, 1.0, vig);
      gl_FragColor = texel;
    }
  `,
};
const vignettePass = new ShaderPass(VignetteShader);
composer.addPass(vignettePass);
composer.addPass(new OutputPass());

let darkMode = true;
try {
  const savedTheme = localStorage.getItem("lab_theme");
  darkMode = savedTheme !== "light";
} catch {
  darkMode = true;
}

function applyTheme(isDark) {
  darkMode = Boolean(isDark);
  document.documentElement.dataset.theme = darkMode ? "dark" : "light";
  try {
    localStorage.setItem("lab_theme", darkMode ? "dark" : "light");
  } catch {
    // ignore storage restriction
  }

  scene.background.setHex(darkMode ? 0x10141a : 0xd8dce0);
  scene.fog.color.setHex(darkMode ? 0x10141a : 0xd8dce0);
  scene.fog.density = darkMode ? 0.36 : 0.20;

  hemiLight.intensity = darkMode ? 0.34 : 1.15;
  hemiLight.color.setHex(darkMode ? 0x8ea4c4 : 0xfefcf6);
  hemiLight.groundColor.setHex(darkMode ? 0x1a1e24 : 0x9b8e78);

  keyLight.intensity = darkMode ? 1.55 : 1.85;
  keyLight.color.setHex(darkMode ? 0xffe4c2 : 0xfffaf0);

  fillLight.intensity = darkMode ? 0.28 : 0.65;
  rimLight.intensity = darkMode ? 1.45 : 0.55;
  rimLight.color.setHex(darkMode ? 0xffcf88 : 0xffe6bd);

  scene.environmentIntensity = darkMode ? 0.28 : 0.65;
  renderer.toneMappingExposure = darkMode ? 1.12 : 1.02;

  bloomPass.strength = 0.05;
  bloomPass.threshold = darkMode ? 0.82 : 0.94;
  vignettePass.uniforms.uDarkness.value = darkMode ? 0.42 : 0.18;

  rig.setDarkMode(darkMode);
  if (ui) ui.setDarkCheckbox(darkMode);
}

let cameraGoal = null;
let ui = null;

function setEnergized(next) {
  const val = Boolean(next);
  if (physics.energized === val) return;
  audio.unlock().then(() => {
    if (val) audio.playSwitchPress();
    else audio.playSwitchRelease();
  });
  physics.energized = val;
  if (ui) ui.sync();
}

function setMode(nextMode) {
  if (physics.mode === nextMode) return;
  audio.unlock().then(() => audio.playToggleFlip());
  physics.mode = nextMode;
  if (ui) ui.sync();
}

let freeCamActive = false;
const pressedKeys = new Set();
const flyForward = new THREE.Vector3();
const flyRight = new THREE.Vector3();
const flyMove = new THREE.Vector3();

function setCameraPreset(name) {
  if (name === "free") {
    freeCamActive = true;
    cameraGoal = null;
    return;
  }
  freeCamActive = false;
  const preset = CAMERA_PRESETS[name];
  if (!preset) return;
  cameraGoal = {
    pos: preset.pos.clone(),
    target: preset.target.clone(),
  };
}

ui = new LabUI(physics, audio, {
  setEnergized,
  setMode,
  setCameraPreset,
  setDarkMode: applyTheme,
});

const explain = new ExplainMode({
  unlockAudio: () => audio.unlock(),
  setCameraGoal: (posArr, targetArr) => {
    cameraGoal = {
      pos: new THREE.Vector3(posArr[0], posArr[1], posArr[2]),
      target: new THREE.Vector3(targetArr[0], targetArr[1], targetArr[2]),
    };
  },
  applyRigState: (state) => {
    if (typeof state.i1 === "number") {
      physics.i1 = state.i1;
      ui.sliderI1.value = String(state.i1);
    }
    if (typeof state.i2 === "number") {
      physics.i2 = state.i2;
      ui.sliderI2.value = String(state.i2);
    }
    if (typeof state.separation === "number") {
      physics.separation = state.separation;
      ui.sliderR.value = String((state.separation * 100).toFixed(1));
    }
    if (typeof state.showVectors === "boolean") {
      physics.showVectors = state.showVectors;
      ui.chkVectors.checked = state.showVectors;
    }
    if (state.mode) setMode(state.mode);
    if (typeof state.energized === "boolean") setEnergized(state.energized);
    ui.sync();
  },
});

const tutorial = new ShowcaseTutorial({
  setCameraGoal: (posArr, targetArr) => {
    cameraGoal = {
      pos: new THREE.Vector3(posArr[0], posArr[1], posArr[2]),
      target: new THREE.Vector3(targetArr[0], targetArr[1], targetArr[2]),
    };
  },
  setHoveredControl: (name) => rig.setHoveredControl(name),
});

// Raycasting for clicking/holding the physical 3D push button, DPDT toggle switch,
// dragging the Battery Eliminator voltage dial, and sliding the foil strips along X.
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let holding3DButton = false;
let draggingDial = false;
let draggingFoil = null; // "foil_left" | "foil_right"
let dialStartX = 0;
let dialStartY = 0;
let dialStartCurrent = 6.0;
const dragPlaneZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const planeIntersect = new THREE.Vector3();

function getInteractiveHit(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const targets = [];
  if (rig.pushButtonMesh) targets.push(rig.pushButtonMesh);
  if (rig.toggleLeverPivot) targets.push(rig.toggleLeverPivot);
  if (rig.voltageKnobPivot) targets.push(rig.voltageKnobPivot);
  if (rig.foilLeft) targets.push(rig.foilLeft);
  if (rig.foilRight) targets.push(rig.foilRight);
  if (rig.bindingPosts.botL) targets.push(rig.bindingPosts.botL, rig.bindingPosts.botR, rig.bindingPosts.topL, rig.bindingPosts.topR);
  const hits = raycaster.intersectObjects(targets, true);
  if (hits.length === 0) return null;
  return hits[0].object.userData.interactive || null;
}

renderer.domElement.addEventListener("pointermove", (e) => {
  if (draggingFoil) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(dragPlaneZ, planeIntersect)) {
      const standLocalX = planeIntersect.x - rig.standGroup.position.x;
      const sepM = THREE.MathUtils.clamp(Math.abs(standLocalX) * 2, 0.015, 0.100);
      physics.separation = Math.round(sepM * 1000) / 1000;
      ui.sliderR.value = String((physics.separation * 100).toFixed(1));
      ui.sync();
    }
    rig.setHoveredControl(draggingFoil);
    container.classList.add("drag-x-hover");
    return;
  }
  if (draggingDial) {
    const delta = (e.clientX - dialStartX) - (e.clientY - dialStartY);
    const nextI = THREE.MathUtils.clamp(Math.round((dialStartCurrent + delta * 0.06) * 2) / 2, 1.0, 12.0);
    physics.i1 = nextI;
    physics.i2 = nextI;
    ui.sliderI1.value = String(nextI);
    ui.sliderI2.value = String(nextI);
    ui.sync();
    rig.setHoveredControl("voltage_dial");
    container.classList.add("interactive-hover");
    return;
  }
  if (tutorial.active) return;
  const hit = getInteractiveHit(e);
  rig.setHoveredControl(hit);
  const isFoil = hit === "foil_left" || hit === "foil_right";
  container.classList.toggle("drag-x-hover", isFoil);
  container.classList.toggle("interactive-hover", Boolean(hit) && !isFoil);
});

renderer.domElement.addEventListener("pointerdown", (e) => {
  const hit = getInteractiveHit(e);
  if (hit === "foil_left" || hit === "foil_right") {
    draggingFoil = hit;
    controls.enabled = false;
    cameraGoal = null;
  } else if (hit === "push_button") {
    holding3DButton = true;
    controls.enabled = false;
    setEnergized(true);
  } else if (hit === "dpdt_toggle") {
    controls.enabled = false;
    setMode(physics.mode === "parallel" ? "antiparallel" : "parallel");
    requestAnimationFrame(() => {
      controls.enabled = true;
    });
  } else if (hit === "voltage_dial") {
    draggingDial = true;
    dialStartX = e.clientX;
    dialStartY = e.clientY;
    dialStartCurrent = 0.5 * (physics.i1 + physics.i2);
    controls.enabled = false;
    cameraGoal = null;
  } else {
    cameraGoal = null;
  }
});

window.addEventListener("pointerup", () => {
  if (draggingFoil) {
    draggingFoil = null;
    controls.enabled = true;
    container.classList.remove("drag-x-hover");
  }
  if (holding3DButton) {
    holding3DButton = false;
    controls.enabled = true;
    setEnergized(false);
  }
  if (draggingDial) {
    draggingDial = false;
    controls.enabled = true;
  }
});

// Spacebar hold-to-energize + WASD / Q / E free-camera flying
window.addEventListener("keydown", (e) => {
  if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "SELECT") return;
  if (e.code === "Space" && !e.repeat) {
    e.preventDefault();
    setEnergized(true);
    return;
  }
  const key = e.code;
  if (["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE"].includes(key)) {
    pressedKeys.add(key);
    if (!freeCamActive) {
      freeCamActive = true;
      cameraGoal = null;
      document.querySelectorAll(".cam-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.preset === "free");
      });
    }
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "Space") {
    setEnergized(false);
  }
  pressedKeys.delete(e.code);
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.resolution.set(window.innerWidth, window.innerHeight);
});

// Fixed-timestep physics + smooth rAF loop using THREE.Timer (r188)
const timer = new THREE.Timer();
timer.connect(document);

let physicsAccum = 0;
const FIXED_DT = 1 / 120;

function animate() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);

  physicsAccum += dt;
  let maxCrinkle = 0;
  while (physicsAccum >= FIXED_DT) {
    const stepResult = physics.step(FIXED_DT);
    if (stepResult.crinkleImpulse > maxCrinkle) maxCrinkle = stepResult.crinkleImpulse;
    physicsAccum -= FIXED_DT;
  }

  if (maxCrinkle > 0.012) {
    audio.playFoilCrinkle(maxCrinkle * 12);
  }
  const avgNorm = THREE.MathUtils.clamp(((physics.i1 + physics.i2) * 0.5 - 1) / 11, 0, 1);
  audio.updateTransformerHum(physics.energized, avgNorm);

  rig.update(physics, dt);

  if (cameraGoal) {
    const lerpAmt = Math.min(1, dt * (explain.active ? 2.8 : 6.5));
    camera.position.lerp(cameraGoal.pos, lerpAmt);
    controls.target.lerp(cameraGoal.target, lerpAmt);
    if (
      camera.position.distanceTo(cameraGoal.pos) < 0.002 &&
      controls.target.distanceTo(cameraGoal.target) < 0.002
    ) {
      cameraGoal = null;
    }
  }

  if (freeCamActive && pressedKeys.size > 0 && !explain.active) {
    const speed = 0.55 * dt;
    camera.getWorldDirection(flyForward).normalize();
    flyRight.crossVectors(flyForward, camera.up).normalize();
    flyMove.set(0, 0, 0);
    if (pressedKeys.has("KeyW")) flyMove.add(flyForward);
    if (pressedKeys.has("KeyS")) flyMove.sub(flyForward);
    if (pressedKeys.has("KeyD")) flyMove.add(flyRight);
    if (pressedKeys.has("KeyA")) flyMove.sub(flyRight);
    if (pressedKeys.has("KeyE")) flyMove.y += 1;
    if (pressedKeys.has("KeyQ")) flyMove.y -= 1;
    if (flyMove.lengthSq() > 0) {
      flyMove.normalize().multiplyScalar(speed);
      camera.position.add(flyMove);
      controls.target.add(flyMove);
    }
  }

  controls.update();
  composer.render();
}

rig
  .loadModels()
  .then(() => {
    applyTheme(darkMode);
    loadingOverlay.classList.add("hidden");
    renderer.setAnimationLoop(animate);
    tutorial.maybeStartFirstVisit();
  })
  .catch((err) => {
    loadingOverlay.textContent = "Failed to load 3D apparatus models. Serve this folder via HTTP.";
    console.error(err);
  });
