import * as THREE from "three";

export function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function smoothNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm(x, y, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

/**
 * Converts a scalar heightfield (Float32Array in [0, 1]) into a tangent-space
 * normal map CanvasTexture using a Sobel filter.
 */
export function heightToNormalTexture(heights, width, height, strength = 2.0) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(width, height);
  const data = img.data;

  const sample = (x, y) => {
    const wx = ((x % width) + width) % width;
    const wy = ((y % height) + height) % height;
    return heights[wy * width + wx];
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;

      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const idx = (y * width + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createWorkbenchPBR() {
  const size = 512;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d");
  const cImg = cCtx.createImageData(size, size);

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d");
  const rImg = rCtx.createImageData(size, size);

  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;

      const grainWarp = fbm(u * 3.5, v * 12.0, 3) * 0.12;
      const rings = Math.sin((v * 26.0 + grainWarp * 14.0) * Math.PI * 2) * 0.5 + 0.5;
      const micro = fbm(u * 48.0, v * 48.0, 3);
      const seam = y % 128 < 2 ? 1.0 : 0.0;

      const h = THREE.MathUtils.clamp(rings * 0.42 + micro * 0.58 - seam * 0.65, 0, 1);
      heights[y * size + x] = h;

      // Warm oak laminate tone
      const shade = 0.84 + rings * 0.11 + (micro - 0.5) * 0.08 - seam * 0.22;
      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.min(255, Math.round(202 * shade));
      cImg.data[idx + 1] = Math.min(255, Math.round(181 * shade));
      cImg.data[idx + 2] = Math.min(255, Math.round(150 * shade));
      cImg.data[idx + 3] = 255;

      // Cook-Torrance matte laminate roughness (~0.70 - 0.88)
      const rv = Math.round(182 + (1 - rings) * 28 + micro * 18 + seam * 24);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = Math.min(255, rv);
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.4, 1.8);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2.4, 1.8);

  const normalMap = heightToNormalTexture(heights, size, size, 1.4);
  normalMap.repeat.set(2.4, 1.8);

  return { map, normalMap, roughnessMap };
}

export function createFoilPBR() {
  const size = 256;
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d");
  const rImg = rCtx.createImageData(size, size);

  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;

      // Layered ridge noise mimics subtle crinkled aluminium facets
      const n1 = Math.abs(fbm(u * 8.0, v * 14.0, 3) - 0.5) * 2.0;
      const n2 = fbm(u * 28.0, v * 28.0, 2);
      const streak = smoothNoise(u * 40.0, v * 3.0) * 0.14;
      const h = THREE.MathUtils.clamp((1 - n1) * 0.65 + n2 * 0.25 + streak, 0, 1);
      heights[y * size + x] = h;

      // Glossy metallic conductor roughness (~0.18 - 0.34)
      const rv = Math.round(46 + n2 * 38 + n1 * 18);
      const idx = (y * size + x) * 4;
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = Math.min(255, rv);
      rImg.data[idx + 3] = 255;
    }
  }

  rCtx.putImageData(rImg, 0, 0);

  const normalMap = heightToNormalTexture(heights, size, size, 2.2);
  normalMap.repeat.set(1, 7);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 7);

  return { normalMap, roughnessMap };
}

export function createHammertoneNormalMap() {
  const size = 256;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      heights[y * size + x] = fbm(u * 26.0, v * 26.0, 3);
    }
  }
  const normalMap = heightToNormalTexture(heights, size, size, 0.9);
  normalMap.repeat.set(3, 3);
  return normalMap;
}

export function createBraidedWirePBR(baseHex, stripeHex) {
  const size = 128;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d");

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

  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d1 = Math.sin(((x + y) / 16) * Math.PI * 2);
      const d2 = Math.sin(((x - y) / 16) * Math.PI * 2);
      heights[y * size + x] = 0.5 + 0.25 * (d1 + d2);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(18, 2);

  const normalMap = heightToNormalTexture(heights, size, size, 1.8);
  normalMap.repeat.set(18, 2);

  return { map, normalMap };
}

/**
 * Soft rounded-rectangle contact ambient occlusion decal for grounding apparatus
 * bases flush on the workbench.
 */
export function createContactAOTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.12, size * 0.5, size * 0.5, size * 0.49);
  grad.addColorStop(0.0, "rgba(18, 20, 22, 0.52)");
  grad.addColorStop(0.55, "rgba(18, 20, 22, 0.28)");
  grad.addColorStop(0.85, "rgba(18, 20, 22, 0.08)");
  grad.addColorStop(1.0, "rgba(18, 20, 22, 0.0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}
