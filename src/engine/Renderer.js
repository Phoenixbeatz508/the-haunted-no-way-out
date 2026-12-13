import * as THREE from '../../vendor/three/three.module.min.js';

export class HorrorRenderer {
  constructor(container) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#040508');
    this.scene.fog = new THREE.FogExp2('#040508', 0.088);

    this.camera = new THREE.PerspectiveCamera(
      68,
      window.innerWidth / window.innerHeight,
      0.06,
      55
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    container.appendChild(this.renderer.domElement);

    // Subtle moonlit ambient fill so pitch-black areas retain eerie silhouette readability
    this.hemiLight = new THREE.HemisphereLight('#23324d', '#120e0b', 0.24);
    this.scene.add(this.hemiLight);

    this.dustSystem = this._createFloatingDust();
    this.scene.add(this.dustSystem);

    // Screen-space visual FX state (vignette, fear pulse, glitch, eyelids, room fog grading)
    this.fearLevel = 0;
    this.glitchIntensity = 0;
    this.chromaticIntensity = 0;
    this.frostIntensity = 0;
    this.eyelidOpen = 0; // 0 = closed, 1 = wide open
    this.shakeAmount = 0;
    this.quality = 'balanced'; // 'high' | 'balanced' | 'performance'
    this._grainInterval = 0.08;
    this.fps = 60;
    this.frameMs = 16.7;
    this._fpsAccum = 0;
    this._fpsFrames = 0;

    // Target atmosphere presets per connected room (smoothly interpolated!)
    this._targetFogColor = new THREE.Color('#040508');
    this._targetFogDensity = 0.084;
    this._targetHemiColor = new THREE.Color('#23324d');
    this._roomAtmospheres = {
      'West Guest Room':            { fog: '#04060b', density: 0.078, hemi: '#263858' },
      'Upper Gallery':              { fog: '#040508', density: 0.088, hemi: '#202b40' },
      'Upper Gallery Alcove':       { fog: '#030406', density: 0.105, hemi: '#181e2c' },
      'The Blackwood Library':      { fog: '#070604', density: 0.076, hemi: '#243a2e' },
      'Secret Stone Passage':       { fog: '#050404', density: 0.125, hemi: '#2b2018' },
      "Dr. Mercer's Study":         { fog: '#050807', density: 0.082, hemi: '#223832' },
      'Grand Staircase':            { fog: '#050508', density: 0.074, hemi: '#2b2938' },
      'Grand Foyer':                { fog: '#060508', density: 0.068, hemi: '#342c28' },
      'Abandoned Dining Hall':      { fog: '#080504', density: 0.080, hemi: '#38261e' },
      'Underground Cellar Tunnels': { fog: '#030806', density: 0.112, hemi: '#192e24' },
      'Moonlit Sanctum Chapel':     { fog: '#050a16', density: 0.064, hemi: '#2d4b82' },
    };

    this._initGrainOverlay();

    window.addEventListener('resize', () => this.resize());
  }

  _createFloatingDust() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 26;
      positions[i * 3 + 1] = 0.2 + Math.random() * 4.5;
      positions[i * 3 + 2] = -24 + Math.random() * 30;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#a8b3c2',
      size: 0.024,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return points;
  }

  _initGrainOverlay() {
    this.grainCanvas = document.getElementById('grain-overlay');
    if (!this.grainCanvas) return;
    this.grainCanvas.width = 200;
    this.grainCanvas.height = 112;
    this.grainCtx = this.grainCanvas.getContext('2d');
    this._grainImg = this.grainCtx.createImageData(200, 112); // pre-allocated buffer (zero GC!)
    this._grainTimer = 0;
  }

  setQualityPreset(preset) {
    this.quality = preset;
    const dpr = window.devicePixelRatio || 1;
    if (preset === 'high') {
      this.renderer.setPixelRatio(Math.min(dpr, 2.0));
      this._grainInterval = 0.065;
      this.dustSystem.visible = true;
      if (this.grainCanvas) this.grainCanvas.style.display = 'block';
    } else if (preset === 'performance') {
      this.renderer.setPixelRatio(1.0);
      this._grainInterval = 999; // skip per-frame grain CPU redraw on low-end GPUs
      this.dustSystem.visible = false;
      if (this.grainCanvas) this.grainCanvas.style.display = 'none';
    } else {
      // balanced
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this._grainInterval = 0.095;
      this.dustSystem.visible = true;
      if (this.grainCanvas) this.grainCanvas.style.display = 'block';
    }
    this.resize();
  }

  triggerScreenShake(amount) {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  triggerGlitch(amount) {
    this.glitchIntensity = Math.max(this.glitchIntensity, amount);
    this.chromaticIntensity = Math.max(this.chromaticIntensity, amount * 0.9);
  }

  setRoomAtmosphere(roomName) {
    const preset = this._roomAtmospheres[roomName];
    if (!preset) return;
    this._targetFogColor.set(preset.fog);
    this._targetFogDensity = preset.density;
    this._targetHemiColor.set(preset.hemi);
  }

  setFrost(level) {
    this.frostIntensity = Math.max(0, Math.min(1, level));
  }

  update(dt, elapsed) {
    // Smoothed FPS & frame-time telemetry
    this._fpsAccum += dt;
    this._fpsFrames++;
    if (this._fpsAccum >= 0.4) {
      this.fps = Math.round(this._fpsFrames / this._fpsAccum);
      this.frameMs = Number(((this._fpsAccum / this._fpsFrames) * 1000).toFixed(1));
      this._fpsAccum = 0;
      this._fpsFrames = 0;
    }

    // Smoothly color-grade fog & ambient skylight between connected rooms
    const blend = 1 - Math.exp(-1.8 * dt);
    this.scene.fog.color.lerp(this._targetFogColor, blend);
    this.scene.background.copy(this.scene.fog.color);
    this.scene.fog.density = THREE.MathUtils.lerp(this.scene.fog.density, this._targetFogDensity, blend);
    this.hemiLight.color.lerp(this._targetHemiColor, blend);

    // Drift dust motes gently (only when visible)
    if (this.dustSystem.visible) {
      const pos = this.dustSystem.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + Math.sin(elapsed * 0.4 + i) * 0.0008 + 0.0003;
        let x = pos.getX(i) + Math.cos(elapsed * 0.3 + i * 0.7) * 0.0007;
        if (y > 4.6) y = 0.2;
        pos.setX(i, x);
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }

    // Decay glitch, chromatic surge, and shake
    this.glitchIntensity = Math.max(0, this.glitchIntensity - dt * 1.4);
    this.chromaticIntensity = Math.max(0, this.chromaticIntensity - dt * 1.6);
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 2.8);

    // Update film grain using pre-allocated ImageData buffer (zero per-frame allocations!)
    this._grainTimer += dt;
    if (this.grainCtx && this._grainImg && this._grainTimer > this._grainInterval) {
      this._grainTimer = 0;
      const data = this._grainImg.data;
      const boost = this.glitchIntensity > 0.05 ? 95 : 30;
      const alphaVal = Math.min(255, boost + this.fearLevel * 45);
      for (let i = 0; i < data.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = alphaVal;
      }
      this.grainCtx.putImageData(this._grainImg, 0, 0);
    }

    // Update fear vignette & paranormal interference DOM overlays
    const fearEl = document.getElementById('fear-vignette');
    if (fearEl) {
      const pulse = this.fearLevel > 0.05
        ? this.fearLevel * (0.68 + 0.32 * Math.sin(elapsed * (4.5 + this.fearLevel * 6)))
        : 0;
      fearEl.style.opacity = String(Math.min(0.95, pulse));
    }

    const glitchEl = document.getElementById('glitch-overlay');
    if (glitchEl) {
      glitchEl.style.opacity = String(Math.min(0.85, this.glitchIntensity));
    }

    const frostEl = document.getElementById('frost-overlay');
    if (frostEl) {
      frostEl.style.opacity = String(Math.min(0.85, this.frostIntensity));
    }

    const chromaEl = document.getElementById('chromatic-overlay');
    if (chromaEl) {
      chromaEl.style.opacity = String(Math.min(0.75, this.chromaticIntensity));
    }
  }

  render() {
    if (this.shakeAmount > 0.001) {
      const ox = (Math.random() - 0.5) * this.shakeAmount * 0.08;
      const oy = (Math.random() - 0.5) * this.shakeAmount * 0.08;
      this.camera.position.x += ox;
      this.camera.position.y += oy;
      this.renderer.render(this.scene, this.camera);
      this.camera.position.x -= ox;
      this.camera.position.y -= oy;
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
