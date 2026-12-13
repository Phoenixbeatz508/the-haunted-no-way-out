import * as THREE from '../../vendor/three/three.module.min.js';

// Deterministic pseudo-random helper for consistent procedural textures
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Converts a grayscale height canvas into a tangent-space normal map CanvasTexture.
 */
function heightCanvasToNormalTexture(heightCanvas, strength = 2.5, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const src = hCtx.getImageData(0, 0, w, h).data;

  const outCanvas = makeCanvas(w, h);
  const oCtx = outCanvas.getContext('2d');
  const outImg = oCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t  = sample(x,     y - 1);
      const tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y);
      const r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b  = sample(x,     y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      dst[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  oCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class TextureLibrary {
  constructor() {
    this.cache = new Map();
    this.materials = {};
    this._buildCoreMaterials();
  }

  _buildCoreMaterials() {
    this.materials.woodFloor = this._createWoodFloorMaterial(4, 4);
    this.materials.hallFloor = this._createWoodFloorMaterial(3, 12);
    this.materials.wallpaper = this._createWallpaperMaterial(3, 1.5);
    this.materials.hallWallpaper = this._createWallpaperMaterial(8, 1.8);
    this.materials.wainscot = this._createWainscotMaterial(4, 1);
    this.materials.plaster = this._createPlasterMaterial(3, 3);
    this.materials.darkWood = this._createDarkWoodMaterial(1, 1);
    this.materials.weatheredWood = this._createDarkWoodMaterial(2, 2, '#2d1e15', '#1a110b');
    this.materials.brick = this._createBrickMaterial(2, 2);
    this.materials.marble = this._createMarbleMaterial();
    this.materials.linen = this._createFabricMaterial('#453d36', '#2e2721', 3, 3);
    this.materials.blanket = this._createFabricMaterial('#381d22', '#210f12', 2, 2);
    this.materials.rug = this._createPersianRugMaterial();
    this.materials.runner = this._createRunnerCarpetMaterial();
    this.materials.rustedIron = this._createMetalMaterial('#3a332f', 0.78, 0.72, 101);
    this.materials.tarnishedBrass = this._createMetalMaterial('#9b7b3e', 0.44, 0.85, 202);
    this.materials.darkSteel = this._createMetalMaterial('#2a2d32', 0.52, 0.82, 303);
    this.materials.portrait = this._createPortraitMaterial();
    this.materials.portraitHall1 = this._createHallPortraitMaterial(401, '#261e1a');
    this.materials.portraitHall2 = this._createHallPortraitMaterial(402, '#1d2226');
    this.materials.clockFace = this._createClockFaceMaterial();
    this.materials.doorScratch = this._createScratchDecalMaterial();
    this.materials.wallTally = this._createChalkClueMaterial('VII', 'SEVEN SOULS');
    this.materials.calendarClue = this._createCalendarClueMaterial();
    this.materials.rainGlass = this._createRainGlassMaterial();
    this.materials.paper = this._createPaperMaterial();
    this.materials.flashlightCookie = this._createFlashlightCookieTexture();
    this.materials.stone = this._createStoneMaterial(3, 3);
    this.materials.bookshelf = this._createBookshelfMaterial();
    this.materials.stainedGlass = this._createStainedGlassMaterial();
    this.materials.cellarBrick = this._createCellarBrickMaterial(3, 2);
    this.materials.checkeredFloor = this._createCheckeredFloorMaterial(4, 4);
    this.materials.crateWood = this._createCrateWoodMaterial();
    this.materials.altarStone = this._createAltarStoneMaterial();
  }

  _createWoodFloorMaterial(rx, ry) {
    const size = 512;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const h = makeCanvas(size, size);
    const hCtx = h.getContext('2d');
    const r = makeCanvas(size, size);
    const rCtx = r.getContext('2d');
    const rand = mulberry32(1337);

    ctx.fillStyle = '#251a12';
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b8b8b8';
    rCtx.fillRect(0, 0, size, size);

    const planks = 8;
    const plankH = size / planks;

    for (let i = 0; i < planks; i++) {
      const y = i * plankH;
      const tone = 24 + Math.floor(rand() * 20);
      const red = tone + 16;
      const green = tone + 5;
      const blue = Math.max(8, tone - 4);
      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.fillRect(0, y + 2, size, plankH - 3);

      const roughTone = 140 + Math.floor(rand() * 55);
      rCtx.fillStyle = `rgb(${roughTone},${roughTone},${roughTone})`;
      rCtx.fillRect(0, y + 2, size, plankH - 3);

      // Wood grain lines
      for (let g = 0; g < 26; g++) {
        const gy = y + 3 + rand() * (plankH - 6);
        const alpha = 0.08 + rand() * 0.14;
        ctx.strokeStyle = rand() > 0.5 ? `rgba(10,6,3,${alpha})` : `rgba(85,58,36,${alpha * 0.7})`;
        ctx.lineWidth = 0.7 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        const wave = (rand() - 0.5) * 6;
        ctx.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
        ctx.stroke();

        hCtx.strokeStyle = `rgba(110,110,110,${alpha})`;
        hCtx.lineWidth = 1;
        hCtx.beginPath();
        hCtx.moveTo(0, gy);
        hCtx.lineTo(size, gy);
        hCtx.stroke();
      }

      // Plank seams
      ctx.fillStyle = '#0c0805';
      ctx.fillRect(0, y, size, 2.5);
      hCtx.fillStyle = '#181818';
      hCtx.fillRect(0, y, size, 3);
      rCtx.fillStyle = '#f0f0f0';
      rCtx.fillRect(0, y, size, 3);

      // Vertical plank joint
      const jx = Math.floor(((i * 173 + 60) % size));
      ctx.fillRect(jx, y, 2.5, plankH);
      hCtx.fillRect(jx, y, 3, plankH);

      // Nails near joint
      ctx.fillStyle = '#14100e';
      ctx.fillRect(jx + 7, y + 9, 3, 3);
      ctx.fillRect(jx + 7, y + plankH - 12, 3, 3);
    }

    // Grime & damp water stains
    for (let s = 0; s < 14; s++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const sr = 25 + rand() * 80;
      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
      grad.addColorStop(0, 'rgba(8,6,5,0.34)');
      grad.addColorStop(1, 'rgba(8,6,5,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      const rGrad = rCtx.createRadialGradient(sx, sy, 2, sx, sy, sr);
      rGrad.addColorStop(0, 'rgba(70,70,70,0.45)');
      rGrad.addColorStop(1, 'rgba(70,70,70,0)');
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(0, 0, size, size);
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: rx, repeatY: ry, srgb: true }),
      normalMap: heightCanvasToNormalTexture(h, 2.6, rx, ry),
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: finalizeTexture(r, { repeatX: rx, repeatY: ry, srgb: false }),
      roughness: 0.78,
      metalness: 0.05,
    });
  }

  _createWallpaperMaterial(rx, ry) {
    const size = 512;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const h = makeCanvas(size, size);
    const hCtx = h.getContext('2d');
    const rand = mulberry32(4242);

    // Aged faded green-ochre Victorian damask base
    ctx.fillStyle = '#2a2e27';
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#787878';
    hCtx.fillRect(0, 0, size, size);

    // Vertical stripes
    for (let x = 0; x < size; x += 32) {
      ctx.fillStyle = x % 64 === 0 ? 'rgba(18,22,17,0.45)' : 'rgba(65,70,56,0.16)';
      ctx.fillRect(x, 0, 14, size);
      hCtx.fillStyle = x % 64 === 0 ? 'rgba(155,155,155,0.25)' : 'rgba(110,110,110,0.2)';
      hCtx.fillRect(x, 0, 14, size);
    }

    // Ornate damask medallions
    for (let y = 32; y < size; y += 64) {
      for (let x = 32; x < size; x += 64) {
        const ox = (y / 64) % 2 === 0 ? x : (x + 32) % size;
        ctx.save();
        ctx.translate(ox, y);
        ctx.strokeStyle = 'rgba(78,80,62,0.34)';
        ctx.fillStyle = 'rgba(56,60,48,0.28)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.quadraticCurveTo(14, -8, 12, 0);
        ctx.quadraticCurveTo(14, 10, 0, 18);
        ctx.quadraticCurveTo(-14, 10, -12, 0);
        ctx.quadraticCurveTo(-14, -8, 0, -18);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        hCtx.save();
        hCtx.translate(ox, y);
        hCtx.fillStyle = 'rgba(180,180,180,0.35)';
        hCtx.beginPath();
        hCtx.arc(0, 0, 11, 0, Math.PI * 2);
        hCtx.fill();
        hCtx.restore();
      }
    }

    // Water seepage & mold streaks from top
    for (let i = 0; i < 24; i++) {
      const sx = rand() * size;
      const len = 70 + rand() * 240;
      const w = 12 + rand() * 44;
      const grad = ctx.createLinearGradient(sx, 0, sx, len);
      grad.addColorStop(0, 'rgba(12,11,9,0.58)');
      grad.addColorStop(0.6, 'rgba(20,18,13,0.22)');
      grad.addColorStop(1, 'rgba(20,18,13,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - w / 2, 0, w, len);
    }

    // Peeling plaster patches
    for (let p = 0; p < 5; p++) {
      const px = rand() * size;
      const py = rand() * size;
      const pr = 14 + rand() * 28;
      ctx.fillStyle = '#38342d';
      ctx.beginPath();
      ctx.ellipse(px, py, pr, pr * 1.4, rand(), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(12,10,8,0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();

      hCtx.fillStyle = '#303030';
      hCtx.beginPath();
      hCtx.ellipse(px, py, pr, pr * 1.4, rand(), 0, Math.PI * 2);
      hCtx.fill();
    }

    // Fine surface grime
    for (let i = 0; i < 3000; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(95,90,75,0.06)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: rx, repeatY: ry, srgb: true }),
      normalMap: heightCanvasToNormalTexture(h, 2.2, rx, ry),
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.9,
      metalness: 0.02,
    });
  }

  _createWainscotMaterial(rx, ry) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const h = makeCanvas(size, size);
    const hCtx = h.getContext('2d');

    ctx.fillStyle = '#231710';
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    // 2 recessed Victorian panels
    for (let p = 0; p < 2; p++) {
      const px = p * 128 + 14;
      ctx.fillStyle = '#1b110c';
      ctx.fillRect(px, 22, 100, 212);
      ctx.strokeStyle = '#362419';
      ctx.lineWidth = 4;
      ctx.strokeRect(px, 22, 100, 212);
      ctx.strokeStyle = '#0e0805';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 6, 28, 88, 200);

      hCtx.fillStyle = '#505050';
      hCtx.fillRect(px + 6, 28, 88, 200);
      hCtx.strokeStyle = '#c8c8c8';
      hCtx.lineWidth = 5;
      hCtx.strokeRect(px, 22, 100, 212);
    }

    // Top rail & bottom plinth
    ctx.fillStyle = '#2d1e15';
    ctx.fillRect(0, 0, size, 16);
    ctx.fillRect(0, size - 18, size, 18);
    hCtx.fillStyle = '#d0d0d0';
    hCtx.fillRect(0, 0, size, 16);
    hCtx.fillRect(0, size - 18, size, 18);

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: rx, repeatY: ry, srgb: true }),
      normalMap: heightCanvasToNormalTexture(h, 2.8, rx, ry),
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.72,
      metalness: 0.05,
    });
  }

  _createPlasterMaterial(rx, ry) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const h = makeCanvas(size, size);
    const hCtx = h.getContext('2d');
    const rand = mulberry32(9901);

    ctx.fillStyle = '#2d2b27';
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 40; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 18 + rand() * 55;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, rand() > 0.4 ? 'rgba(18,16,13,0.28)' : 'rgba(65,60,52,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }

    // Cracks
    ctx.strokeStyle = 'rgba(10,9,8,0.65)';
    hCtx.strokeStyle = '#202020';
    for (let k = 0; k < 6; k++) {
      let x = rand() * size;
      let y = rand() * size;
      ctx.lineWidth = 1.2;
      hCtx.lineWidth = 2;
      ctx.beginPath();
      hCtx.beginPath();
      ctx.moveTo(x, y);
      hCtx.moveTo(x, y);
      for (let s = 0; s < 8; s++) {
        x += (rand() - 0.5) * 42;
        y += (rand() - 0.5) * 42;
        ctx.lineTo(x, y);
        hCtx.lineTo(x, y);
      }
      ctx.stroke();
      hCtx.stroke();
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: rx, repeatY: ry, srgb: true }),
      normalMap: heightCanvasToNormalTexture(h, 2.0, rx, ry),
      roughness: 0.94,
      metalness: 0.0,
    });
  }

  _createDarkWoodMaterial(rx, ry, base = '#332015', grain = '#1c110a') {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const h = makeCanvas(size, size);
    const hCtx = h.getContext('2d');
    const rand = mulberry32(5512);

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 95; i++) {
      const y = rand() * size;
      ctx.strokeStyle = grain;
      ctx.globalAlpha = 0.2 + rand() * 0.3;
      ctx.lineWidth = 0.8 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + (rand() - 0.5) * 8, 170, y + (rand() - 0.5) * 8, size, y);
      ctx.stroke();

      hCtx.strokeStyle = '#606060';
      hCtx.beginPath();
      hCtx.moveTo(0, y);
      hCtx.lineTo(size, y);
      hCtx.stroke();
    }
    ctx.globalAlpha = 1;

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: rx, repeatY: ry, srgb: true }),
      normalMap: heightCanvasToNormalTexture(h, 1.8, rx, ry),
      roughness: 0.64,
      metalness: 0.06,
    });
  }

  _createBrickMaterial(rx, ry) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const h = makeCanvas(size, size);
    const hCtx = h.getContext('2d');
    const rand = mulberry32(7117);

    ctx.fillStyle = '#171514';
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#242424';
    hCtx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 4;
    const bh = size / rows;
    const bw = size / cols;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw / 2);
      for (let col = -1; col <= cols; col++) {
        const bx = col * bw + offset;
        const by = r * bh;
        const shade = 34 + Math.floor(rand() * 24);
        ctx.fillStyle = `rgb(${shade + 14},${shade + 2},${shade - 2})`;
        ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);

        hCtx.fillStyle = `rgb(${155 + Math.floor(rand() * 45)},${155},${155})`;
        hCtx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      }
    }

    // Soot gradient
    const g = ctx.createLinearGradient(0, size, 0, 0);
    g.addColorStop(0, 'rgba(6,5,5,0.75)');
    g.addColorStop(0.6, 'rgba(10,8,7,0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: rx, repeatY: ry, srgb: true }),
      normalMap: heightCanvasToNormalTexture(h, 3.0, rx, ry),
      roughness: 0.92,
      metalness: 0.02,
    });
  }

  _createStoneMaterial(rx, ry) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const h = makeCanvas(size, size);
    const hCtx = h.getContext('2d');
    const rand = mulberry32(8204);

    ctx.fillStyle = '#1b1d20';
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#252525';
    hCtx.fillRect(0, 0, size, size);

    for (let r = 0; r < 6; r++) {
      const by = r * (size / 6);
      const offset = (r % 2) * 32;
      for (let col = -1; col < 5; col++) {
        const bx = col * 64 + offset;
        const s = 38 + Math.floor(rand() * 22);
        ctx.fillStyle = `rgb(${s},${s + 2},${s + 5})`;
        ctx.fillRect(bx + 2, by + 2, 60, size / 6 - 4);
        hCtx.fillStyle = '#b4b4b4';
        hCtx.fillRect(bx + 2, by + 2, 60, size / 6 - 4);
      }
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: rx, repeatY: ry, srgb: true }),
      normalMap: heightCanvasToNormalTexture(h, 2.8, rx, ry),
      roughness: 0.88,
      metalness: 0.04,
    });
  }

  _createMarbleMaterial() {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const rand = mulberry32(3141);

    ctx.fillStyle = '#3a3937';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 18; i++) {
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(20,19,18,0.45)' : 'rgba(130,126,118,0.22)';
      ctx.lineWidth = 0.8 + rand() * 2.5;
      ctx.beginPath();
      let x = rand() * size;
      let y = 0;
      ctx.moveTo(x, y);
      while (y < size) {
        x += (rand() - 0.5) * 34;
        y += 18 + rand() * 24;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true }),
      roughness: 0.38,
      metalness: 0.08,
    });
  }

  _createFabricMaterial(color1, color2, rx, ry) {
    const size = 128;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const h = makeCanvas(size, size);
    const hCtx = h.getContext('2d');

    ctx.fillStyle = color1;
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    ctx.strokeStyle = color2;
    ctx.lineWidth = 1;
    for (let i = 0; i < size; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();

      hCtx.strokeStyle = i % 8 === 0 ? '#9c9c9c' : '#656565';
      hCtx.beginPath();
      hCtx.moveTo(i, 0);
      hCtx.lineTo(i, size);
      hCtx.stroke();
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: rx, repeatY: ry, srgb: true }),
      normalMap: heightCanvasToNormalTexture(h, 1.4, rx, ry),
      roughness: 0.94,
      metalness: 0.0,
    });
  }

  _createPersianRugMaterial() {
    const w = 512, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(6060);

    ctx.fillStyle = '#3a1618';
    ctx.fillRect(0, 0, w, h);

    // Ornate faded borders
    ctx.strokeStyle = '#6c5231';
    ctx.lineWidth = 14;
    ctx.strokeRect(20, 20, w - 40, h - 40);
    ctx.strokeStyle = '#1f1211';
    ctx.lineWidth = 8;
    ctx.strokeRect(42, 42, w - 84, h - 84);
    ctx.strokeStyle = '#5a3a26';
    ctx.lineWidth = 4;
    ctx.strokeRect(56, 56, w - 112, h - 112);

    // Center diamond medallion
    ctx.fillStyle = '#241417';
    ctx.beginPath();
    ctx.moveTo(w / 2, 110);
    ctx.lineTo(w - 110, h / 2);
    ctx.lineTo(w / 2, h - 110);
    ctx.lineTo(110, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7c5d37';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Dust & wear
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(15,12,10,0.22)' : 'rgba(110,95,75,0.08)';
      ctx.fillRect(rand() * w, rand() * h, 3, 2);
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      roughness: 0.95,
      metalness: 0.0,
    });
  }

  _createRunnerCarpetMaterial() {
    const w = 256, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(6161);

    ctx.fillStyle = '#3c1316';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6d502d';
    ctx.fillRect(14, 0, 12, h);
    ctx.fillRect(w - 26, 0, 12, h);
    ctx.fillStyle = '#1e0b0d';
    ctx.fillRect(32, 0, 6, h);
    ctx.fillRect(w - 38, 0, 6, h);

    for (let y = 32; y < h; y += 64) {
      ctx.strokeStyle = 'rgba(122,92,48,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w / 2, y - 20);
      ctx.lineTo(w / 2 + 28, y);
      ctx.lineTo(w / 2, y + 20);
      ctx.lineTo(w / 2 - 28, y);
      ctx.closePath();
      ctx.stroke();
    }

    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = 'rgba(10,8,7,0.2)';
      ctx.fillRect(rand() * w, rand() * h, 3, 2);
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: 1, repeatY: 6, srgb: true }),
      roughness: 0.95,
      metalness: 0.0,
    });
  }

  _createMetalMaterial(hex, roughness, metalness, seed) {
    const size = 128;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const rand = mulberry32(seed);
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(160,120,75,0.12)';
      ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 8, 2 + rand() * 8);
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      roughness,
      metalness,
    });
  }

  _createPortraitMaterial() {
    const w = 256, h = 340;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(1894);

    // Dark oil portrait background
    const bg = ctx.createRadialGradient(w / 2, h * 0.36, 15, w / 2, h * 0.45, 190);
    bg.addColorStop(0, '#3d332a');
    bg.addColorStop(0.6, '#1a1512');
    bg.addColorStop(1, '#090706');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Victorian dress / shoulders silhouette
    ctx.fillStyle = '#0e0b0c';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.88, 92, 115, 0, Math.PI, 0, false);
    ctx.fill();

    // High lace collar
    ctx.fillStyle = '#6c6458';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.58, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Neck & gaunt pale aristocratic face
    ctx.fillStyle = '#8b7e70';
    ctx.fillRect(w / 2 - 12, h * 0.46, 24, 34);

    ctx.fillStyle = '#9c8f80';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.37, 34, 46, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark Victorian coiffure hair
    ctx.fillStyle = '#110d0b';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.28, 42, 30, 0, Math.PI, 0, false);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w / 2 - 33, h * 0.36, 12, 26, 0.2, 0, Math.PI * 2);
    ctx.ellipse(w / 2 + 33, h * 0.36, 12, 26, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Hollow shadowed eyes with eerie pale pinprick pupils
    ctx.fillStyle = '#140f0e';
    ctx.beginPath();
    ctx.ellipse(w / 2 - 13, h * 0.36, 9, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(w / 2 + 13, h * 0.36, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dad4c8';
    ctx.beginPath();
    ctx.arc(w / 2 - 13, h * 0.36, 2.2, 0, Math.PI * 2);
    ctx.arc(w / 2 + 13, h * 0.36, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Somber mouth & cheekbone shading
    ctx.strokeStyle = '#332422';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 10, h * 0.46);
    ctx.quadraticCurveTo(w / 2, h * 0.44, w / 2 + 10, h * 0.46);
    ctx.stroke();

    // Aged varnish cracks
    ctx.strokeStyle = 'rgba(12,10,8,0.4)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 32; i++) {
      ctx.beginPath();
      const x = rand() * w;
      const y = rand() * h;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 45, y + (rand() - 0.5) * 45);
      ctx.stroke();
    }

    // Subtle brass plaque text at bottom
    ctx.fillStyle = 'rgba(165,136,80,0.7)';
    ctx.font = 'italic 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('LADY ELEANOR BLACKWOOD, 1894', w / 2, h - 14);

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      roughness: 0.62,
      metalness: 0.04,
    });
  }

  _createHallPortraitMaterial(seed, bgHex) {
    const w = 192, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(seed);
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);

    // Shadowed Victorian nobleman figure
    ctx.fillStyle = '#0d0b0c';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.85, 65, 85, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#7a7065';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.36, 26, 35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141010';
    ctx.beginPath();
    ctx.arc(w / 2 - 9, h * 0.35, 4, 0, Math.PI * 2);
    ctx.arc(w / 2 + 9, h * 0.35, 4, 0, Math.PI * 2);
    ctx.fill();

    // Scratched-out eyes eerie effect
    ctx.strokeStyle = 'rgba(110,20,20,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 - 22, h * 0.3 + i * 5);
      ctx.lineTo(w / 2 + 24, h * 0.34 + i * 5 + (rand() - 0.5) * 6);
      ctx.stroke();
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      roughness: 0.7,
      metalness: 0.05,
    });
  }

  _createClockFaceMaterial() {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    ctx.fillStyle = '#c8bca2';
    ctx.beginPath();
    ctx.arc(cx, cy, 122, 0, Math.PI * 2);
    ctx.fill();

    // Aging vignette
    const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 122);
    grad.addColorStop(0, 'rgba(200,185,155,0)');
    grad.addColorStop(1, 'rgba(42,32,20,0.68)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#2b2016';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.stroke();

    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#1b140d';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(ang) * 90;
      const y = cy + Math.sin(ang) * 90;
      if (i === 3) {
        // Subtle blood-rust highlight around III (3:00 clue!)
        ctx.fillStyle = '#6c1b18';
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dfd0b4';
      } else {
        ctx.fillStyle = '#1b140d';
      }
      ctx.fillText(numerals[i], x, y);
    }

    // Frozen hands pointing squarely to 3:00 (Witching Hour clue: digit 3)
    ctx.strokeStyle = '#110d0a';
    ctx.lineCap = 'round';
    // Minute hand -> 12
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - 72);
    ctx.stroke();
    // Hour hand -> 3
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 56, cy);
    ctx.stroke();

    ctx.fillStyle = '#8e6b32';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      roughness: 0.55,
      metalness: 0.1,
    });
  }

  _createScratchDecalMaterial() {
    const w = 512, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // Desperate scratched warning on the bedroom door
    ctx.strokeStyle = 'rgba(185,165,140,0.68)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      const x = 60 + i * 16;
      ctx.moveTo(x, 22);
      ctx.lineTo(x + (i % 2 ? 12 : -8), 115 + (i % 3) * 18);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(130,28,26,0.82)';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText("DON'T OPEN IT", 190, 88);
    ctx.fillStyle = 'rgba(195,180,158,0.72)';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('IT LISTENS IN THE HALL', 175, 134);

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      transparent: true,
      roughness: 0.9,
      depthWrite: false,
    });
  }

  _createChalkClueMaterial(bigSymbol, subtext) {
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // Seven carved tally marks inside wardrobe back wall
    ctx.strokeStyle = 'rgba(215,205,190,0.88)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      if (i < 4) {
        ctx.beginPath();
        ctx.moveTo(42 + i * 20, 48);
        ctx.lineTo(38 + i * 20, 118);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(30, 108);
        ctx.lineTo(116, 56);
        ctx.stroke();
      }
    }
    // 2 more tallies -> 7 total
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(152 + i * 22, 48);
      ctx.lineTo(148 + i * 22, 118);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(175,45,42,0.92)';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(bigSymbol, 128, 186);

    ctx.fillStyle = 'rgba(205,195,178,0.78)';
    ctx.font = '18px Georgia, serif';
    ctx.fillText(subtext, 128, 224);

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      transparent: true,
      roughness: 0.9,
      depthWrite: false,
    });
  }

  _createCalendarClueMaterial() {
    const w = 256, h = 300;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#c5b79c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#291c15';
    ctx.fillRect(0, 0, w, 58);

    ctx.fillStyle = '#dfd2b8';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('OCTOBER 1894', w / 2, 38);

    ctx.fillStyle = '#2c231b';
    ctx.font = '20px Georgia, serif';
    let day = 1;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 7; col++) {
        const x = 22 + col * 34;
        const y = 96 + row * 48;
        ctx.fillText(String(day), x, y);
        if (day === 4) {
          // Blood-red hand-drawn circle around "4"
          ctx.strokeStyle = '#8b1414';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(x, y - 6, 16, 0, Math.PI * 2);
          ctx.stroke();
        }
        day++;
      }
    }

    ctx.fillStyle = '#7c1717';
    ctx.font = 'italic bold 16px Georgia, serif';
    ctx.fillText('SHE NEVER LEFT', w / 2, 286);

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      roughness: 0.9,
    });
  }

  _createRainGlassMaterial() {
    const w = 256, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(8888);

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#101829');
    grad.addColorStop(0.55, '#19263b');
    grad.addColorStop(1, '#0b101b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Dead tree branch silhouettes outside
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(20, h);
    ctx.lineTo(75, h * 0.58);
    ctx.lineTo(145, h * 0.34);
    ctx.moveTo(75, h * 0.58);
    ctx.lineTo(42, h * 0.25);
    ctx.moveTo(110, h * 0.45);
    ctx.lineTo(195, h * 0.42);
    ctx.stroke();

    // Rain streaks
    ctx.strokeStyle = 'rgba(175,205,235,0.22)';
    for (let i = 0; i < 95; i++) {
      const rx = rand() * w;
      const ry = rand() * h;
      const rl = 18 + rand() * 55;
      ctx.lineWidth = 1 + rand();
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + rl);
      ctx.stroke();
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      emissive: new THREE.Color('#192842'),
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.1,
    });
  }

  _createPaperMaterial() {
    const w = 128, h = 160;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c8b896';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#382a1e';
    for (let y = 20; y < h - 20; y += 12) {
      ctx.fillRect(14, y, 75 + ((y * 17) % 30), 2);
    }
    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      roughness: 0.92,
      side: THREE.DoubleSide,
    });
  }

  _createFlashlightCookieTexture() {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);

    // Realistic vintage Maglite hotspot + subtle halo ring
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
    g.addColorStop(0.0, 'rgba(255,248,232,1.0)');
    g.addColorStop(0.24, 'rgba(255,242,216,0.92)');
    g.addColorStop(0.45, 'rgba(220,208,185,0.44)');
    g.addColorStop(0.68, 'rgba(180,175,160,0.22)');
    g.addColorStop(0.82, 'rgba(215,205,185,0.28)'); // faint vintage lens ring!
    g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createBookshelfMaterial() {
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(9494);

    ctx.fillStyle = '#18100b';
    ctx.fillRect(0, 0, w, h);

    const colors = ['#4b1c1c', '#1c3323', '#1d243b', '#4d371e', '#2f202e', '#3a2b1f', '#211c18'];
    const shelves = 4;
    const sh = h / shelves;
    for (let s = 0; s < shelves; s++) {
      const y = s * sh;
      ctx.fillStyle = '#2c1b11';
      ctx.fillRect(0, y + sh - 7, w, 7);
      let x = 4;
      while (x < w - 8) {
        const bw = 9 + Math.floor(rand() * 11);
        const bh = sh - 13 - Math.floor(rand() * 10);
        const col = colors[Math.floor(rand() * colors.length)];
        ctx.fillStyle = col;
        ctx.fillRect(x, y + sh - 7 - bh, bw - 1, bh);
        // Tarnished gold spine bands
        ctx.fillStyle = 'rgba(180,145,78,0.45)';
        ctx.fillRect(x + 1, y + sh - 7 - bh + 6, bw - 3, 2);
        ctx.fillRect(x + 1, y + sh - 16, bw - 3, 2);
        x += bw;
      }
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: 2, repeatY: 1, srgb: true }),
      roughness: 0.82,
      metalness: 0.05,
    });
  }

  _createStainedGlassMaterial() {
    const w = 256, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#0a0d16';
    ctx.fillRect(0, 0, w, h);

    const grad = ctx.createRadialGradient(w / 2, h * 0.35, 16, w / 2, h * 0.45, 220);
    grad.addColorStop(0, '#5a8fd6');
    grad.addColorStop(0.42, '#2d4673');
    grad.addColorStop(0.75, '#4c1e2e');
    grad.addColorStop(1, '#0e1320');
    ctx.fillStyle = grad;
    ctx.fillRect(10, 10, w - 20, h - 20);

    // Rose window medallion & gothic lead muntins
    ctx.strokeStyle = '#090a0d';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(w / 2, 130, 88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, 130, 42, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w / 2, 130);
      ctx.lineTo(w / 2 + Math.cos(a) * 88, 130 + Math.sin(a) * 88);
      ctx.stroke();
    }

    // Vertical gothic lancets
    for (let x = 64; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 220);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 240; y < h; y += 56) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      emissive: new THREE.Color('#355a96'),
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.1,
    });
  }

  _createCellarBrickMaterial(rx, ry) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const h = makeCanvas(size, size);
    const hCtx = h.getContext('2d');
    const rand = mulberry32(4747);

    ctx.fillStyle = '#111412';
    ctx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#202020';
    hCtx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 4;
    const bh = size / rows;
    const bw = size / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw / 2);
      for (let col = -1; col <= cols; col++) {
        const bx = col * bw + off;
        const by = r * bh;
        const base = 28 + Math.floor(rand() * 20);
        const moss = rand() < 0.26 ? 12 : 0;
        ctx.fillStyle = `rgb(${base + 4},${base + 6 + moss},${base + 2})`;
        ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
        hCtx.fillStyle = `rgb(${150 + Math.floor(rand() * 50)},150,150)`;
        hCtx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      }
    }

    // Damp condensation streaks
    for (let i = 0; i < 16; i++) {
      const sx = rand() * size;
      const g = ctx.createLinearGradient(sx, 0, sx, size);
      g.addColorStop(0, 'rgba(10,16,12,0.52)');
      g.addColorStop(1, 'rgba(10,16,12,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - 8, 0, 16, size);
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: rx, repeatY: ry, srgb: true }),
      normalMap: heightCanvasToNormalTexture(h, 3.2, rx, ry),
      roughness: 0.78,
      metalness: 0.06,
    });
  }

  _createCheckeredFloorMaterial(rx, ry) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const rand = mulberry32(2323);
    const tile = size / 4;

    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const dark = (x + y) % 2 === 0;
        ctx.fillStyle = dark ? '#191a1d' : '#58534a';
        ctx.fillRect(x * tile, y * tile, tile, tile);
        ctx.strokeStyle = '#0d0d0f';
        ctx.lineWidth = 2;
        ctx.strokeRect(x * tile, y * tile, tile, tile);
      }
    }
    // Dust & age mottling
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(12,11,10,0.2)' : 'rgba(120,112,96,0.08)';
      ctx.fillRect(rand() * size, rand() * size, 3, 3);
    }

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { repeatX: rx, repeatY: ry, srgb: true }),
      roughness: 0.52,
      metalness: 0.08,
    });
  }

  _createCrateWoodMaterial() {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#47321f';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 42) {
      ctx.fillStyle = '#23160c';
      ctx.fillRect(0, y, size, 4);
    }
    ctx.strokeStyle = '#2d1d10';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, size - 18, size - 18);
    ctx.beginPath();
    ctx.moveTo(16, 16);
    ctx.lineTo(size - 16, size - 16);
    ctx.stroke();

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      roughness: 0.88,
      metalness: 0.04,
    });
  }

  _createAltarStoneMaterial() {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2b2c30';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#8b6d3c';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, size - 36, size - 36);
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 34, 0, Math.PI * 2);
    ctx.stroke();

    return new THREE.MeshStandardMaterial({
      map: finalizeTexture(c, { srgb: true }),
      roughness: 0.65,
      metalness: 0.14,
    });
  }
}
