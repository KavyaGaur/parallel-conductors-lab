import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  createWorkbenchPBR,
  createFoilPBR,
  createHammertoneNormalMap,
  createBraidedWirePBR,
  createContactAOTexture,
} from "./proceduralMaps.js";

// Stand-local geometry constants matching models/wooden_stand.pipe
const STAND_WORLD_POS = new THREE.Vector3(-0.11, 0.005, 0.0);
const PSU_WORLD_POS = new THREE.Vector3(0.28, 0.0, -0.01);
const PSU_ROT_Y = -0.24; // Slight natural angle toward viewer

const FOIL_Y_BOTTOM = 0.066; // Clamped to bottom brass binding post stem
const FOIL_Y_TOP = 0.442;    // Clamped to top brass binding post stem
const FOIL_HEIGHT = FOIL_Y_TOP - FOIL_Y_BOTTOM;
const FOIL_WIDTH = 0.013;    // 13 mm wide aluminium foil strip
const FOIL_SEGS_Y = 48;
const FOIL_SEGS_X = 6;

const BOTTOM_POST_Y = 0.046; // Top of bakelite bottom rail
const TOP_POST_Y = 0.462;    // Bottom of top wooden crossbar

const PUSH_BTN_LOCAL = new THREE.Vector3(-0.105, 0.043, 0.064);
const DPDT_LOCAL = new THREE.Vector3(0.105, 0.035, 0.064);

function seededNoise(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function createWorkbenchTextures() {
  const w = 1024;
  const h = 1024;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext("2d");

  // Warm light-oak / laminated physics lab bench surface
  ctx.fillStyle = "#c9b597";
  ctx.fillRect(0, 0, w, h);

  rctx.fillStyle = "#c8c8c8"; // ~0.78 roughness matte laminate
  rctx.fillRect(0, 0, w, h);

  // Subtle horizontal wood grain streaks
  for (let y = 0; y < h; y += 2) {
    const wave = Math.sin(y * 0.025) * 6 + Math.sin(y * 0.09) * 3;
    const tone = seededNoise(y, 1.3);
    const alpha = 0.04 + tone * 0.065;
    ctx.strokeStyle = tone > 0.5 ? `rgba(110, 82, 52, ${alpha})` : `rgba(222, 206, 178, ${alpha})`;
    ctx.lineWidth = 1 + tone * 2.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 64) {
      ctx.lineTo(x, y + Math.sin((x + wave * 12) * 0.012) * 2.5);
    }
    ctx.stroke();

    const rv = Math.floor(185 + tone * 45);
    rctx.strokeStyle = `rgb(${rv},${rv},${rv})`;
    rctx.lineWidth = 2;
    rctx.beginPath();
    rctx.moveTo(0, y);
    rctx.lineTo(w, y);
    rctx.stroke();
  }

  // Plank join seams
  ctx.strokeStyle = "rgba(86, 66, 46, 0.16)";
  ctx.lineWidth = 2;
  for (let y = 256; y < h; y += 256) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.2, 1.6);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2.2, 1.6);

  return { map, roughnessMap };
}

function createFoilBumpTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);

  // Subtle foil crinkle facets
  for (let i = 0; i < 420; i++) {
    const x = seededNoise(i, 2.1) * size;
    const y = seededNoise(i, 7.3) * size;
    const rad = 4 + seededNoise(i, 11.7) * 18;
    const v = Math.floor(92 + seededNoise(i, 4.9) * 86);
    const grad = ctx.createLinearGradient(x - rad, y - rad, x + rad, y + rad);
    grad.addColorStop(0, `rgba(${v},${v},${v},0.45)`);
    grad.addColorStop(1, `rgba(${255 - v},${255 - v},${255 - v},0.0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - rad, y);
    ctx.lineTo(x + rad * 0.4, y - rad * 0.8);
    ctx.lineTo(x + rad, y + rad * 0.5);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 8);
  return tex;
}

function createBraidedWireTexture(baseHex, stripeHex) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = stripeHex;
  ctx.lineWidth = 6;
  ctx.globalAlpha = 0.28;
  for (let i = -size; i < size * 2; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 2);
  return tex;
}

function createFaceplateLabelTexture() {
  const w = 1024;
  const h = 656;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // Brushed anodized cream-aluminium panel
  ctx.fillStyle = "#ddd9d0";
  ctx.fillRect(0, 0, w, h);

  // Fine horizontal brush grain
  for (let y = 0; y < h; y += 2) {
    const a = 0.02 + seededNoise(y, 9.1) * 0.03;
    ctx.fillStyle = `rgba(90,86,78,${a})`;
    ctx.fillRect(0, y, w, 1);
  }

  // Printed border rule
  ctx.strokeStyle = "#3a4046";
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  // Header band
  ctx.fillStyle = "#2b3540";
  ctx.fillRect(28, 28, w - 56, 92);

  ctx.fillStyle = "#f2eee6";
  ctx.font = "700 40px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("BATTERY ELIMINATOR", w * 0.5, 86);

  ctx.fillStyle = "#2f353b";
  ctx.font = "600 22px ui-monospace, monospace";
  ctx.fillText("DC 2–12 V  •  STEP-DOWN LAB SUPPLY", w * 0.5, 158);

  // Rotary knob tick marks centered at (512, 336)
  const cx = w * 0.5;
  const cy = 336;
  const labels = ["2V", "4V", "6V", "8V", "10V", "12V"];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  labels.forEach((lbl, idx) => {
    const deg = -135 + idx * (270 / (labels.length - 1));
    const rad = ((deg - 90) * Math.PI) / 180;
    const x1 = cx + Math.cos(rad) * 102;
    const y1 = cy + Math.sin(rad) * 102;
    const x2 = cx + Math.cos(rad) * 124;
    const y2 = cy + Math.sin(rad) * 124;
    ctx.strokeStyle = "#2b3036";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const lx = cx + Math.cos(rad) * 156;
    const ly = cy + Math.sin(rad) * 156;
    ctx.fillStyle = idx >= 4 ? "#a32822" : "#24292e";
    ctx.font = "700 26px ui-monospace, monospace";
    ctx.fillText(lbl, lx, ly);
  });

  // LED label
  ctx.fillStyle = "#2b3036";
  ctx.font = "700 20px system-ui, sans-serif";
  ctx.fillText("PWR", 175, 250);

  // Terminal polarity labels matching red (-0.045) & black (+0.045) banana plugs
  ctx.fillStyle = "#a32822";
  ctx.font = "800 34px system-ui, sans-serif";
  ctx.fillText("+ DC", 242, 578);

  ctx.fillStyle = "#1f2226";
  ctx.font = "800 34px system-ui, sans-serif";
  ctx.fillText("− DC", 782, 578);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBrassScaleTexture() {
  const w = 1024;
  const h = 110;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // Satin brass ruler background
  ctx.fillStyle = "#c9a85a";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "#261f12";
  ctx.fillStyle = "#261f12";
  ctx.textAlign = "center";
  ctx.font = "700 24px ui-monospace, monospace";

  // -6 cm to +6 cm scale (120 mm total, matching bottom rail front face)
  const totalMm = 120;
  for (let mm = 0; mm <= totalMm; mm++) {
    const x = (mm / totalMm) * (w - 40) + 20;
    const isCm = mm % 10 === 0;
    const isHalf = mm % 5 === 0 && !isCm;
    const tickH = isCm ? 38 : isHalf ? 24 : 13;
    ctx.lineWidth = isCm ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, tickH);
    ctx.stroke();

    if (isCm) {
      const val = Math.abs(mm - 60) / 10;
      ctx.fillText(`${val}`, x, 68);
    }
  }
  ctx.font = "600 18px ui-monospace, monospace";
  ctx.fillText("cm (0 = center)", w * 0.5, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSwitchLabelTexture(line1, line2) {
  const w = 256;
  const h = 96;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#241d17";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#b59652";
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  ctx.fillStyle = "#efe4c8";
  ctx.textAlign = "center";
  ctx.font = "700 24px system-ui, sans-serif";
  ctx.fillText(line1, w * 0.5, 42);
  ctx.font = "600 19px ui-monospace, monospace";
  ctx.fillStyle = "#d9c79b";
  ctx.fillText(line2, w * 0.5, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFoilStripGeometry() {
  const geo = new THREE.PlaneGeometry(FOIL_WIDTH, FOIL_HEIGHT, FOIL_SEGS_X, FOIL_SEGS_Y);
  // Shift so bottom edge sits at y = 0, top edge at y = FOIL_HEIGHT
  geo.translate(0, FOIL_HEIGHT * 0.5, 0);

  // Bake subtle deterministic rest crinkles in Z so highlights sparkle like real foil
  const pos = geo.attributes.position;
  const baseZ = new Float32Array(pos.count);
  const baseX = new Float32Array(pos.count);
  const baseY = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / FOIL_HEIGHT; // 0 bottom .. 1 top
    const clampEnv = Math.sin(Math.PI * t);
    const crinkle = (seededNoise(x * 320, y * 95) - 0.5) * 0.0011 * clampEnv;
    const slightCurl = Math.sin(y * 38.0 + x * 120.0) * 0.00045 * clampEnv;
    const z = crinkle + slightCurl;

    pos.setZ(i, z);
    baseX[i] = x;
    baseY[i] = y;
    baseZ[i] = z;
  }
  geo.userData = { baseX, baseY, baseZ };
  geo.computeVertexNormals();
  return geo;
}

function createArrowMesh(color, shaftLen = 0.032, shaftR = 0.0020, headLen = 0.011, headR = 0.0052) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.32,
    metalness: 0.1,
    emissive: color,
    emissiveIntensity: 0.25,
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(shaftR, shaftR, shaftLen, 12), mat);
  shaft.position.y = shaftLen * 0.5;
  group.add(shaft);

  const head = new THREE.Mesh(new THREE.ConeGeometry(headR, headLen, 14), mat);
  head.position.y = shaftLen + headLen * 0.5;
  group.add(head);

  return group;
}

function createFieldRing(radius, color) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.35,
    metalness: 0.05,
    transparent: true,
    opacity: 0.82,
    emissive: color,
    emissiveIntensity: 0.18,
  });

  const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0012, 10, 48), mat);
  torus.rotation.x = Math.PI * 0.5; // Horizontal plane around vertical strip
  group.add(torus);

  // Two small directional cones tangent to the ring (default CCW viewed from +Y)
  for (let i = 0; i < 2; i++) {
    const angle = i * Math.PI;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.0034, 0.0085, 10), mat);
    cone.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    // For CCW viewed from +Y, tangent at angle=0 (+X) points toward -Z
    cone.rotation.x = -Math.PI * 0.5;
    cone.rotation.z = angle;
    group.add(cone);
  }

  return group;
}

export class LabRig {
  constructor(scene) {
    this.scene = scene;
    this.loader = new GLTFLoader();

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.standGroup = new THREE.Group();
    this.standGroup.position.copy(STAND_WORLD_POS);
    this.root.add(this.standGroup);

    this.psuGroup = new THREE.Group();
    this.psuGroup.position.copy(PSU_WORLD_POS);
    this.psuGroup.rotation.y = PSU_ROT_Y;
    this.root.add(this.psuGroup);

    // Interactive references for raycasting & animation
    this.pushButtonMesh = null;
    this.toggleLeverPivot = null;
    this.voltageKnobPivot = null;
    this.ledMesh = null;

    this.bindingPosts = { topL: null, topR: null, botL: null, botR: null };
    this.foilLeft = null;
    this.foilRight = null;
    this.wiresGroup = new THREE.Group();
    this.root.add(this.wiresGroup);

    this.vectorGroup = new THREE.Group();
    this.standGroup.add(this.vectorGroup);
    this.currentArrowsL = [];
    this.currentArrowsR = [];
    this.fieldRingsL = [];
    this.fieldRingsR = [];
    this.forceArrowL = null;
    this.forceArrowR = null;

    this.currentWireSeparation = -1;
    this.buttonPressOffset = 0;
    this.toggleAngle = -0.34;
    this.arrowPhase = 0;

    this._buildWorkbench();
    this._buildFoilStrips();
    this._buildVectorOverlays();
  }

  async loadModels() {
    const loadGLB = (url) =>
      new Promise((resolve, reject) => {
        this.loader.load(url, resolve, undefined, reject);
      });

    const [standGltf, postGltf, psuGltf, knobGltf, btnGltf, leverGltf] = await Promise.all([
      loadGLB("public/models/wooden_stand.glb"),
      loadGLB("public/models/binding_post.glb"),
      loadGLB("public/models/battery_eliminator.glb"),
      loadGLB("public/models/voltage_knob.glb"),
      loadGLB("public/models/push_button.glb"),
      loadGLB("public/models/toggle_lever.glb"),
    ]);

    const prepShadows = (obj) => {
      obj.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
    };

    // 1. Wooden stand
    prepShadows(standGltf.scene);
    this.standGroup.add(standGltf.scene);

    // Brass centimeter scale plate on the front face of bottom bakelite rail
    const rulerGeo = new THREE.PlaneGeometry(0.125, 0.014);
    const rulerMat = new THREE.MeshStandardMaterial({
      map: createBrassScaleTexture(),
      roughness: 0.38,
      metalness: 0.45,
    });
    const ruler = new THREE.Mesh(rulerGeo, rulerMat);
    ruler.position.set(0, 0.034, 0.0206);
    this.standGroup.add(ruler);

    // Small engraved brass switch plaques mounted on the FRONT face of the wooden baseboard
    const plaqueGeo = new THREE.PlaneGeometry(0.064, 0.019);
    const pLeft = new THREE.Mesh(
      plaqueGeo,
      new THREE.MeshStandardMaterial({ map: createSwitchLabelTexture("ENERGIZE", "HOLD / SPACE"), roughness: 0.42 }),
    );
    pLeft.position.set(-0.105, 0.012, 0.1008);
    this.standGroup.add(pLeft);

    const pRight = new THREE.Mesh(
      plaqueGeo,
      new THREE.MeshStandardMaterial({ map: createSwitchLabelTexture("DPDT MODE", "PAR / ANTI"), roughness: 0.42 }),
    );
    pRight.position.set(0.105, 0.012, 0.1008);
    this.standGroup.add(pRight);

    // 2. Four reusable brass binding posts (slide with separation r, draggable along X)
    const makePost = (flipped, tag) => {
      const p = postGltf.scene.clone(true);
      prepShadows(p);
      p.traverse((c) => {
        if (c.isMesh) c.userData.interactive = tag;
      });
      if (flipped) p.rotation.x = Math.PI;
      this.standGroup.add(p);
      return p;
    };
    this.bindingPosts.botL = makePost(false, "foil_left");
    this.bindingPosts.botR = makePost(false, "foil_right");
    this.bindingPosts.topL = makePost(true, "foil_left");
    this.bindingPosts.topR = makePost(true, "foil_right");

    const addOutlineHalo = (targetGroup, colorHex, inflate = 1.12) => {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const meshes = [];
      targetGroup.traverse((c) => {
        if (c.isMesh && !c.userData.isHalo) meshes.push(c);
      });
      meshes.forEach((c) => {
        const halo = new THREE.Mesh(c.geometry, mat);
        halo.userData.isHalo = true;
        halo.position.copy(c.position);
        halo.rotation.copy(c.rotation);
        halo.scale.copy(c.scale).multiplyScalar(inflate);
        c.parent.add(halo);
      });
      return mat;
    };

    // 3. Push-button plunger (interactive) with soft red bloom outline glow
    prepShadows(btnGltf.scene);
    btnGltf.scene.position.copy(PUSH_BTN_LOCAL);
    btnGltf.scene.traverse((c) => {
      if (c.isMesh) {
        c.userData.interactive = "push_button";
        c.material = c.material.clone();
        c.material.emissive = new THREE.Color(0xc92a22);
        c.material.emissiveIntensity = 0.0;
        this.pushBtnMat = c.material;
      }
    });
    this.pushBtnHaloMat = addOutlineHalo(btnGltf.scene, 0xff3b2f, 1.05);
    this.pushButtonMesh = btnGltf.scene;
    this.standGroup.add(btnGltf.scene);

    // Soft red bounce light spilling onto the black housing, brass bezel & wooden base
    this.pushBtnLight = new THREE.PointLight(0xff3b2f, 0.0, 0.16, 2.0);
    this.pushBtnLight.position.set(PUSH_BTN_LOCAL.x, PUSH_BTN_LOCAL.y + 0.022, PUSH_BTN_LOCAL.z + 0.014);
    this.standGroup.add(this.pushBtnLight);

    // 4. DPDT toggle lever (interactive with soft white outline glow)
    this.toggleLeverPivot = new THREE.Group();
    this.toggleLeverPivot.position.copy(DPDT_LOCAL);
    this.toggleMats = [];
    prepShadows(leverGltf.scene);
    leverGltf.scene.traverse((c) => {
      if (c.isMesh) {
        c.userData.interactive = "dpdt_toggle";
        c.material = c.material.clone();
        c.material.emissive = new THREE.Color(0xeef4ff);
        c.material.emissiveIntensity = 0.0;
        this.toggleMats.push(c.material);
      }
    });
    this.toggleHaloMat = addOutlineHalo(leverGltf.scene, 0xf2f6ff, 1.05);
    this.toggleLeverPivot.add(leverGltf.scene);
    this.standGroup.add(this.toggleLeverPivot);

    // Soft white bounce light spilling onto the brushed steel plate & wood
    this.toggleLight = new THREE.PointLight(0xeef4ff, 0.0, 0.15, 2.0);
    this.toggleLight.position.set(DPDT_LOCAL.x, DPDT_LOCAL.y + 0.026, DPDT_LOCAL.z + 0.016);
    this.standGroup.add(this.toggleLight);

    // 5. Battery Eliminator box (with procedural hammertone normal map on steel chassis)
    const hammerNormal = createHammertoneNormalMap();
    prepShadows(psuGltf.scene);
    psuGltf.scene.traverse((c) => {
      if (c.isMesh && c.name === "chassis") {
        c.material = c.material.clone();
        c.material.normalMap = hammerNormal;
        c.material.normalScale = new THREE.Vector2(0.28, 0.28);
        c.material.needsUpdate = true;
      }
    });
    this.psuGroup.add(psuGltf.scene);

    // Crisp faceplate overlay on the PSU front (+Z side at z = 0.0778)
    const faceGeo = new THREE.PlaneGeometry(0.165, 0.106);
    const faceMat = new THREE.MeshStandardMaterial({
      map: createFaceplateLabelTexture(),
      roughness: 0.45,
      metalness: 0.18,
    });
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(0, 0.0695, 0.0778);
    this.psuGroup.add(face);

    // Power indicator LED lens (recessed bezel + glass dome)
    const ledBezel = new THREE.Mesh(
      new THREE.TorusGeometry(0.0046, 0.0012, 10, 20),
      new THREE.MeshStandardMaterial({ color: 0x333538, metalness: 0.8, roughness: 0.3 }),
    );
    ledBezel.position.set(-0.054, 0.095, 0.0785);
    this.psuGroup.add(ledBezel);

    this.ledMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.0042, 18, 12),
      new THREE.MeshStandardMaterial({
        color: 0x5c1814,
        emissive: 0xff3b26,
        emissiveIntensity: 0.0,
        roughness: 0.22,
        metalness: 0.05,
        toneMapped: false,
      }),
    );
    this.ledMesh.position.set(-0.054, 0.095, 0.0785);
    this.psuGroup.add(this.ledMesh);

    this.ledLight = new THREE.PointLight(0xff3b26, 0.0, 0.14, 2.0);
    this.ledLight.position.set(-0.054, 0.095, 0.092);
    this.psuGroup.add(this.ledLight);

    // 6. Rotary voltage selector knob mounted on PSU faceplate (draggable + soft white outline glow)
    this.voltageKnobPivot = new THREE.Group();
    this.voltageKnobPivot.position.set(0, 0.068, 0.0775);
    this.knobMats = [];
    prepShadows(knobGltf.scene);
    knobGltf.scene.traverse((c) => {
      if (c.isMesh) {
        c.userData.interactive = "voltage_dial";
        c.material = c.material.clone();
        c.material.emissive = new THREE.Color(0xeef4ff);
        c.material.emissiveIntensity = 0.0;
        this.knobMats.push(c.material);
      }
    });
    // Bob knob axis is +Y; rotate so knob extends along +Z facing viewer
    knobGltf.scene.rotation.x = Math.PI * 0.5;
    knobGltf.scene.scale.setScalar(0.78);
    this.knobHaloMat = addOutlineHalo(knobGltf.scene, 0xf2f6ff, 1.04);
    this.voltageKnobPivot.add(knobGltf.scene);
    this.psuGroup.add(this.voltageKnobPivot);

    // Soft white bounce light spilling onto the anodized faceplate & voltage markings
    this.knobLight = new THREE.PointLight(0xeef4ff, 0.0, 0.14, 2.0);
    this.knobLight.position.set(0, 0.068, 0.106);
    this.psuGroup.add(this.knobLight);

    this.hoveredControl = null;

    // Initialize positions & wires
    this.updateSeparation(0.045);
  }

  _buildWorkbench() {
    const { map, normalMap, roughnessMap } = createWorkbenchPBR();
    const benchGeo = new THREE.BoxGeometry(1.75, 0.06, 0.95);
    this.benchMat = new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap,
      roughness: 0.95,
      metalness: 0.02,
    });
    const bench = new THREE.Mesh(benchGeo, this.benchMat);
    bench.position.set(0.06, -0.03, 0.02);
    bench.receiveShadow = true;
    this.root.add(bench);

    // Ambient occlusion contact shadow decals beneath the wooden stand and PSU
    const aoTex = createContactAOTexture();
    const aoMatStand = new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const standAO = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.28), aoMatStand);
    standAO.rotation.x = -Math.PI * 0.5;
    standAO.position.set(STAND_WORLD_POS.x, 0.0012, STAND_WORLD_POS.z);
    this.root.add(standAO);

    const aoMatPsu = new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const psuAO = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.22), aoMatPsu);
    psuAO.rotation.x = -Math.PI * 0.5;
    psuAO.rotation.z = PSU_ROT_Y;
    psuAO.position.set(PSU_WORLD_POS.x, 0.0012, PSU_WORLD_POS.z);
    this.root.add(psuAO);

    // Soft matte school lab wall backdrop
    this.wallMat = new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.96, metalness: 0.0 });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.2), this.wallMat);
    wall.position.set(0.05, 0.82, -0.455);
    wall.receiveShadow = true;
    this.root.add(wall);

    // Subtle volumetric atmospheric dust motes drifting in the overhead lamp cone
    this._buildAtmosphericDust();
  }

  _buildAtmosphericDust() {
    const count = 90;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (seededNoise(i, 1.7) - 0.5) * 1.1 + 0.02;
      positions[i * 3 + 1] = 0.06 + seededNoise(i, 3.1) * 0.62;
      positions[i * 3 + 2] = (seededNoise(i, 5.9) - 0.5) * 0.55;
      phases[i] = seededNoise(i, 8.3) * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.userData = { base: positions.slice(), phases };

    this.dustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0xfff4de) },
        uOpacity: { value: 0.08 },
      },
      vertexShader: `
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(24.0 / -mv.z, 1.5, 5.5);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.05, d) * uOpacity;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });

    this.dustPoints = new THREE.Points(geo, this.dustMat);
    this.root.add(this.dustPoints);
  }

  _buildFoilStrips() {
    const { normalMap, roughnessMap } = createFoilPBR();
    const makeFoilMat = () => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xd9dde2,
        metalness: 0.94,
        roughness: 1.0,
        roughnessMap,
        normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        side: THREE.DoubleSide,
      });
      // Subtle Fresnel grazing rim light around foil strip edges
      const rimUniform = { value: 0.22 };
      const rimColorUniform = { value: new THREE.Color(0xffe6ba) };
      mat.userData.rimIntensity = rimUniform;
      mat.userData.rimColor = rimColorUniform;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uRimIntensity = rimUniform;
        shader.uniforms.uRimColor = rimColorUniform;
        shader.fragmentShader =
          `uniform float uRimIntensity;\nuniform vec3 uRimColor;\n` +
          shader.fragmentShader.replace(
            "#include <dithering_fragment>",
            `float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.6);
             gl_FragColor.rgb += uRimColor * fres * uRimIntensity;
             #include <dithering_fragment>`,
          );
      };
      return mat;
    };

    this.foilLeft = new THREE.Mesh(buildFoilStripGeometry(), makeFoilMat());
    this.foilLeft.position.set(-0.0225, FOIL_Y_BOTTOM, 0);
    this.foilLeft.castShadow = true;
    this.foilLeft.receiveShadow = true;
    this.foilLeft.userData.interactive = "foil_left";
    this.standGroup.add(this.foilLeft);

    this.foilRight = new THREE.Mesh(buildFoilStripGeometry(), makeFoilMat());
    this.foilRight.position.set(0.0225, FOIL_Y_BOTTOM, 0);
    this.foilRight.castShadow = true;
    this.foilRight.receiveShadow = true;
    this.foilRight.userData.interactive = "foil_right";
    this.standGroup.add(this.foilRight);
  }

  setHoveredControl(name) {
    this.hoveredControl = name || null;
  }

  setDarkMode(isDark) {
    if (this.wallMat) {
      this.wallMat.color.setHex(isDark ? 0x161b22 : 0xd8dce0);
    }
    if (this.benchMat) {
      this.benchMat.color.setHex(isDark ? 0x8b7e6b : 0xffffff);
    }
    if (this.dustMat) {
      this.dustMat.uniforms.uOpacity.value = isDark ? 0.24 : 0.06;
    }
    [this.foilLeft, this.foilRight].forEach((mesh) => {
      if (mesh?.material?.userData?.rimIntensity) {
        mesh.material.userData.rimIntensity.value = isDark ? 0.62 : 0.22;
        mesh.material.userData.rimColor.value.setHex(isDark ? 0xffd28c : 0xfff5e4);
      }
    });
  }

  _buildVectorOverlays() {
    // Red current arrows (I1, I2) animated along both strips
    for (let i = 0; i < 3; i++) {
      const aL = createArrowMesh(0xc62828, 0.038, 0.0018, 0.011, 0.005);
      const aR = createArrowMesh(0xc62828, 0.038, 0.0018, 0.011, 0.005);
      this.vectorGroup.add(aL, aR);
      this.currentArrowsL.push(aL);
      this.currentArrowsR.push(aR);
    }

    // Emerald green concentric magnetic field rings (B) around each strip
    const ringHeights = [FOIL_Y_BOTTOM + FOIL_HEIGHT * 0.28, FOIL_Y_BOTTOM + FOIL_HEIGHT * 0.72];
    ringHeights.forEach((h) => {
      const rL = createFieldRing(0.021, 0x15803d);
      rL.position.y = h;
      const rR = createFieldRing(0.021, 0x15803d);
      rR.position.y = h;
      this.vectorGroup.add(rL, rR);
      this.fieldRingsL.push(rL);
      this.fieldRingsR.push(rR);
    });

    // Cobalt blue force arrows (F/l) at midpoint of each strip
    this.forceArrowL = createArrowMesh(0x1d4ed8, 0.044, 0.0024, 0.013, 0.0062);
    this.forceArrowR = createArrowMesh(0x1d4ed8, 0.044, 0.0024, 0.013, 0.0062);
    this.vectorGroup.add(this.forceArrowL, this.forceArrowR);
  }

  _rebuildWires(separationM) {
    while (this.wiresGroup.children.length > 0) {
      const m = this.wiresGroup.children.pop();
      m.geometry?.dispose();
      m.material?.map?.dispose();
      m.material?.dispose();
    }

    const halfR = separationM * 0.5;
    const redPBR = createBraidedWirePBR("#a82c26", "#f29d94");
    const blkPBR = createBraidedWirePBR("#232529", "#7b8089");
    const redMat = new THREE.MeshStandardMaterial({
      map: redPBR.map,
      normalMap: redPBR.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.78,
      metalness: 0.04,
    });
    const blkMat = new THREE.MeshStandardMaterial({
      map: blkPBR.map,
      normalMap: blkPBR.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.80,
      metalness: 0.04,
    });

    const toWorld = (group, v) => v.clone().applyMatrix4(group.matrixWorld);
    this.psuGroup.updateMatrixWorld(true);
    this.standGroup.updateMatrixWorld(true);

    const psuRed = toWorld(this.psuGroup, new THREE.Vector3(-0.045, 0.040, 0.095));
    const psuBlk = toWorld(this.psuGroup, new THREE.Vector3(0.045, 0.040, 0.095));

    const standBotL = toWorld(this.standGroup, new THREE.Vector3(-halfR, BOTTOM_POST_Y + 0.010, 0.0));
    const standBotR = toWorld(this.standGroup, new THREE.Vector3(halfR, BOTTOM_POST_Y + 0.010, 0.0));
    const standTopL = toWorld(this.standGroup, new THREE.Vector3(-halfR, TOP_POST_Y - 0.010, 0.0));
    const standTopR = toWorld(this.standGroup, new THREE.Vector3(halfR, TOP_POST_Y - 0.010, 0.0));

    const swBtnSide = toWorld(this.standGroup, new THREE.Vector3(-0.105, 0.028, 0.042));
    const dpdtSide = toWorld(this.standGroup, new THREE.Vector3(0.105, 0.028, 0.042));

    const addWire = (pts, mat) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 36, 0.0024, 10, false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.wiresGroup.add(mesh);
    };

    // Red (+) lead: PSU red -> gentle bench droop -> DPDT mode switch -> left bottom post
    addWire(
      [
        psuRed,
        psuRed.clone().add(new THREE.Vector3(-0.025, -0.028, 0.075)),
        new THREE.Vector3(0.12, 0.004, 0.135),
        new THREE.Vector3(0.04, 0.006, 0.11),
        dpdtSide,
      ],
      redMat,
    );
    addWire(
      [
        dpdtSide,
        new THREE.Vector3(STAND_WORLD_POS.x + 0.085, 0.032, 0.018),
        standBotR,
      ],
      redMat,
    );

    // Black (−) lead: PSU black -> front loop -> momentary push button -> left bottom post
    addWire(
      [
        psuBlk,
        psuBlk.clone().add(new THREE.Vector3(0.015, -0.028, 0.095)),
        new THREE.Vector3(0.19, 0.004, 0.175),
        new THREE.Vector3(-0.10, 0.004, 0.165),
        new THREE.Vector3(-0.22, 0.008, 0.125),
        swBtnSide,
      ],
      blkMat,
    );
    addWire(
      [
        swBtnSide,
        new THREE.Vector3(STAND_WORLD_POS.x - 0.09, 0.034, 0.016),
        standBotL,
      ],
      blkMat,
    );

    // Overhead return jumper along top wooden crossbar connecting top binding posts
    addWire(
      [
        standTopL,
        standTopL.clone().add(new THREE.Vector3(0, -0.016, -0.022)),
        new THREE.Vector3(STAND_WORLD_POS.x, STAND_WORLD_POS.y + TOP_POST_Y - 0.018, -0.026),
        standTopR.clone().add(new THREE.Vector3(0, -0.016, -0.022)),
        standTopR,
      ],
      redMat,
    );
  }

  updateSeparation(separationM) {
    const halfR = separationM * 0.5;
    if (this.bindingPosts.botL) {
      this.bindingPosts.botL.position.set(-halfR, BOTTOM_POST_Y, 0);
      this.bindingPosts.botR.position.set(halfR, BOTTOM_POST_Y, 0);
      this.bindingPosts.topL.position.set(-halfR, TOP_POST_Y, 0);
      this.bindingPosts.topR.position.set(halfR, TOP_POST_Y, 0);
    }
    this.foilLeft.position.x = -halfR;
    this.foilRight.position.x = halfR;

    if (Math.abs(separationM - this.currentWireSeparation) > 0.0005) {
      this.currentWireSeparation = separationM;
      this._rebuildWires(separationM);
    }
  }

  _deformFoil(mesh, signDir, deflectionM, flutterPhase) {
    const pos = mesh.geometry.attributes.position;
    const { baseX, baseY, baseZ } = mesh.geometry.userData;
    const microAmp = 0.00018;

    for (let i = 0; i < pos.count; i++) {
      const y = baseY[i];
      const t = y / FOIL_HEIGHT; // 0 bottom .. 1 top
      const bowCurve = Math.sin(Math.PI * t);
      const dx = signDir * deflectionM * bowCurve;
      const flutter = Math.sin(flutterPhase + t * 5.0) * microAmp * bowCurve;

      pos.setX(i, baseX[i] + dx);
      pos.setZ(i, baseZ[i] + flutter);
    }
    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }

  update(physics, dt) {
    this.updateSeparation(physics.separation);

    // Smooth vertex deformation:
    // Left strip bows +X for attraction (deflection > 0), -X for repulsion (deflection < 0)
    this._deformFoil(this.foilLeft, +1, physics.deflection, physics.flutterPhase);
    this._deformFoil(this.foilRight, -1, physics.deflection, physics.flutterPhase + 1.1);

    // Animate physical push-button plunger down when energized
    if (this.pushButtonMesh) {
      const targetPress = physics.energized ? -0.0065 : 0;
      this.buttonPressOffset += (targetPress - this.buttonPressOffset) * Math.min(1, dt * 22);
      this.pushButtonMesh.position.y = PUSH_BTN_LOCAL.y + this.buttonPressOffset;
    }

    // Animate physical DPDT toggle lever
    if (this.toggleLeverPivot) {
      const targetAngle = physics.mode === "parallel" ? -0.34 : 0.34;
      this.toggleAngle += (targetAngle - this.toggleAngle) * Math.min(1, dt * 16);
      this.toggleLeverPivot.rotation.z = this.toggleAngle;
    }

    // Rotate Battery Eliminator voltage knob based on average current (1..12A -> 2..12V)
    if (this.voltageKnobPivot) {
      const avgI = 0.5 * (physics.i1 + physics.i2);
      const norm = THREE.MathUtils.clamp((avgI - 1) / 11, 0, 1);
      // Map 0..1 to -135 deg .. +135 deg clockwise viewed from front
      const targetRot = THREE.MathUtils.degToRad(135 - norm * 270);
      this.voltageKnobPivot.rotation.z += (targetRot - this.voltageKnobPivot.rotation.z) * Math.min(1, dt * 16);
    }

    // Power LED state + subtle warm red local bounce light (for HDR bloom + dark mode)
    if (this.ledMesh) {
      const targetEmissive = physics.energized ? 3.2 : 0.0;
      this.ledMesh.material.emissiveIntensity +=
        (targetEmissive - this.ledMesh.material.emissiveIntensity) * Math.min(1, dt * 18);
    }
    if (this.ledLight) {
      const targetLight = physics.energized ? 0.035 : 0.0;
      this.ledLight.intensity += (targetLight - this.ledLight.intensity) * Math.min(1, dt * 18);
    }
    // Soft red bloom glow on red push-button + surface bounce light onto wood/housing
    if (this.pushBtnMat) {
      const btnHover = this.hoveredControl === "push_button" ? 0.45 : 0.0;
      const targetBtnGlow = physics.energized ? 0.92 : btnHover;
      this.pushBtnMat.emissiveIntensity +=
        (targetBtnGlow - this.pushBtnMat.emissiveIntensity) * Math.min(1, dt * 14);
    }
    if (this.pushBtnHaloMat) {
      const targetHalo = physics.energized ? 0.22 : (this.hoveredControl === "push_button" ? 0.14 : 0.0);
      this.pushBtnHaloMat.opacity += (targetHalo - this.pushBtnHaloMat.opacity) * Math.min(1, dt * 14);
    }
    if (this.pushBtnLight) {
      const targetBtnLight = physics.energized ? 0.014 : (this.hoveredControl === "push_button" ? 0.007 : 0.0);
      this.pushBtnLight.intensity += (targetBtnLight - this.pushBtnLight.intensity) * Math.min(1, dt * 14);
    }
    // Soft white glow on DPDT toggle switch + surface bounce light onto steel plate
    if (this.toggleMats) {
      const targetToggleGlow = this.hoveredControl === "dpdt_toggle" ? 0.22 : 0.0;
      this.toggleMats.forEach((m) => {
        m.emissiveIntensity += (targetToggleGlow - m.emissiveIntensity) * Math.min(1, dt * 14);
      });
    }
    if (this.toggleHaloMat) {
      const targetHalo = this.hoveredControl === "dpdt_toggle" ? 0.16 : 0.0;
      this.toggleHaloMat.opacity += (targetHalo - this.toggleHaloMat.opacity) * Math.min(1, dt * 14);
    }
    if (this.toggleLight) {
      const targetToggleLight = this.hoveredControl === "dpdt_toggle" ? 0.008 : 0.0;
      this.toggleLight.intensity += (targetToggleLight - this.toggleLight.intensity) * Math.min(1, dt * 14);
    }
    // Soft white glow on Battery Eliminator voltage dial + surface bounce light onto faceplate
    if (this.knobMats) {
      const targetKnobGlow = this.hoveredControl === "voltage_dial" ? 0.18 : 0.0;
      this.knobMats.forEach((m) => {
        m.emissiveIntensity += (targetKnobGlow - m.emissiveIntensity) * Math.min(1, dt * 14);
      });
    }
    if (this.knobHaloMat) {
      const targetHalo = this.hoveredControl === "voltage_dial" ? 0.16 : 0.0;
      this.knobHaloMat.opacity += (targetHalo - this.knobHaloMat.opacity) * Math.min(1, dt * 14);
    }
    if (this.knobLight) {
      const targetKnobLight = this.hoveredControl === "voltage_dial" ? 0.007 : 0.0;
      this.knobLight.intensity += (targetKnobLight - this.knobLight.intensity) * Math.min(1, dt * 14);
    }
    // Subtle hover/tutorial rim highlight when hovering or dragging foil strips along X
    const foilHighlighted = this.hoveredControl === "foil_left" || this.hoveredControl === "foil_right";
    [this.foilLeft, this.foilRight].forEach((mesh) => {
      if (mesh?.material?.userData?.rimIntensity) {
        const baseRim = this.wallMat?.color?.r < 0.3 ? 0.62 : 0.22;
        const targetRim = foilHighlighted ? 1.15 : baseRim;
        const cur = mesh.material.userData.rimIntensity.value;
        mesh.material.userData.rimIntensity.value = cur + (targetRim - cur) * Math.min(1, dt * 14);
      }
    });
    // Gentle drift of atmospheric dust motes
    if (this.dustPoints) {
      const pos = this.dustPoints.geometry.attributes.position;
      const { base, phases } = this.dustPoints.geometry.userData;
      const t = performance.now() * 0.00045;
      for (let i = 0; i < phases.length; i++) {
        const p = phases[i];
        pos.setX(i, base[i * 3] + Math.sin(t + p) * 0.018);
        pos.setY(i, base[i * 3 + 1] + Math.sin(t * 0.7 + p * 1.4) * 0.012);
        pos.setZ(i, base[i * 3 + 2] + Math.cos(t * 0.8 + p) * 0.014);
      }
      pos.needsUpdate = true;
    }

    // Toggleable 3D Vector Overlays (I, B, F/l)
    this.vectorGroup.visible = physics.showVectors;
    if (physics.showVectors) {
      const halfR = physics.separation * 0.5;
      const midDefl = physics.deflection;
      const speedScale = physics.energized ? 0.25 + 0.14 * ((physics.i1 + physics.i2) * 0.5) : 0.12;
      this.arrowPhase = (this.arrowPhase + dt * speedScale) % 1;

      const isParallel = physics.mode === "parallel";
      const opacityDim = physics.energized ? 1.0 : 0.45;

      // Current arrows along left strip (always upward +Y) and right strip (+Y parallel, -Y antiparallel)
      for (let i = 0; i < this.currentArrowsL.length; i++) {
        const u = (i / this.currentArrowsL.length + this.arrowPhase) % 1;
        const y = FOIL_Y_BOTTOM + 0.03 + u * (FOIL_HEIGHT - 0.06);
        const bow = Math.sin(Math.PI * ((y - FOIL_Y_BOTTOM) / FOIL_HEIGHT));

        const aL = this.currentArrowsL[i];
        aL.position.set(-halfR + midDefl * bow, y, 0.015);
        aL.rotation.z = 0; // Upward
        aL.scale.setScalar(0.7 + (physics.i1 / 12) * 0.5);

        const aR = this.currentArrowsR[i];
        const uR = isParallel ? u : 1 - u;
        const yR = FOIL_Y_BOTTOM + 0.03 + uR * (FOIL_HEIGHT - 0.06);
        const bowR = Math.sin(Math.PI * ((yR - FOIL_Y_BOTTOM) / FOIL_HEIGHT));
        aR.position.set(halfR - midDefl * bowR, yR, 0.015);
        aR.rotation.z = isParallel ? 0 : Math.PI;
        aR.scale.setScalar(0.7 + (physics.i2 / 12) * 0.5);
      }

      // Concentric B-field rings (Right-Hand Thumb Rule: thumb +Y => CCW from above)
      this.fieldRingsL.forEach((ring) => {
        const t = (ring.position.y - FOIL_Y_BOTTOM) / FOIL_HEIGHT;
        ring.position.x = -halfR + midDefl * Math.sin(Math.PI * t);
        ring.scale.setScalar(0.82 + (physics.i1 / 12) * 0.45);
        ring.rotation.y += dt * (physics.energized ? 1.8 : 0.35);
        ring.rotation.z = 0;
      });
      this.fieldRingsR.forEach((ring) => {
        const t = (ring.position.y - FOIL_Y_BOTTOM) / FOIL_HEIGHT;
        ring.position.x = halfR - midDefl * Math.sin(Math.PI * t);
        ring.scale.setScalar(0.82 + (physics.i2 / 12) * 0.45);
        ring.rotation.y += dt * (isParallel ? 1 : -1) * (physics.energized ? 1.8 : 0.35);
        // Flip ring upside down when current reverses so cones point CW viewed from above
        ring.rotation.z = isParallel ? 0 : Math.PI;
      });

      // Cobalt-blue force arrows F/l at midpoint.
      // For attraction (parallel), place arrows outside each strip pointing INWARD toward
      // the centerline so they never cross through each other when strips bow close together.
      const midY = FOIL_Y_BOTTOM + FOIL_HEIGHT * 0.5;
      const forceScale = THREE.MathUtils.clamp((physics.forcePerLength / 0.00055) * 0.72 + 0.5, 0.5, 1.35) * opacityDim;
      const arrowLen = 0.057 * forceScale;
      const stripXL = -halfR + midDefl;
      const stripXR = halfR - midDefl;

      if (isParallel) {
        this.forceArrowL.position.set(stripXL - arrowLen - 0.006, midY, 0.006);
        this.forceArrowL.rotation.z = -Math.PI * 0.5; // points +X (inward)
        this.forceArrowR.position.set(stripXR + arrowLen + 0.006, midY, 0.006);
        this.forceArrowR.rotation.z = Math.PI * 0.5;  // points -X (inward)
      } else {
        this.forceArrowL.position.set(stripXL - 0.006, midY, 0.006);
        this.forceArrowL.rotation.z = Math.PI * 0.5;  // points -X (outward)
        this.forceArrowR.position.set(stripXR + 0.006, midY, 0.006);
        this.forceArrowR.rotation.z = -Math.PI * 0.5; // points +X (outward)
      }
      this.forceArrowL.scale.setScalar(forceScale);
      this.forceArrowR.scale.setScalar(forceScale);
    }
  }
}
