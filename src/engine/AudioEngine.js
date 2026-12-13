import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Procedural 3D Web Audio Engine for THE HAUNTED: No Way Out
 * Synthesizes realistic horror room ambience, rain/thunder, footsteps,
 * wood drawers, iron chains, heartbeat, whispers, clock chimes, and jump scares.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.initialized = false;
    this.muted = false;

    this._noiseBuffer = null;
    this._heartTimer = 0;
    this._heartIntensity = 0; // 0..1
    this._droneGain = null;
    this._rainGain = null;
    this._cellarHumGain = null;
    this._reverbNode = null;
    this._reverbSend = null;
    this._currentAcousticRoom = 'West Guest Room';
    this._dripTimer = 3.5;
    this._whisperCooldown = 0;
    this.volume = 0.85;
    this._tmpPos = new THREE.Vector3();
    this._tmpFwd = new THREE.Vector3();
    this._tmpUp = new THREE.Vector3();
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.85;

    // Gentle limiter/compressor so sudden scares hit hard without harsh digital clipping
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -10;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 8;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.2;

    this.masterGain.connect(this.compressor);
    this.compressor.connect(this.ctx.destination);

    // Procedural Gothic Mansion Hall Reverb Bus (2.4s decaying dark stone/wood impulse)
    this._reverbNode = this.ctx.createConvolver();
    this._reverbNode.buffer = this._createReverbImpulse(2.4, 2.8);
    this._reverbSend = this.ctx.createGain();
    this._reverbSend.gain.value = 0.36;
    const revLP = this.ctx.createBiquadFilter();
    revLP.type = 'lowpass';
    revLP.frequency.value = 2600;
    this._reverbSend.connect(this._reverbNode);
    this._reverbNode.connect(revLP);
    revLP.connect(this.masterGain);

    this._noiseBuffer = this._createNoiseBuffer(3.0);
    this._startAmbience();
    this.initialized = true;
  }

  setMasterVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  _createReverbImpulse(duration, decay) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * duration);
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return buf;
  }

  /**
   * Smoothly adapts rain, room drone, and subterranean cellar hum to the active room.
   */
  setRoomAcoustics(roomName, cellarPowered = false) {
    if (!this.initialized || !this.ctx) return;
    this._currentAcousticRoom = roomName;
    const t = this.ctx.currentTime;
    const isCellar = roomName.includes('Cellar');
    const isWindowRoom = roomName === 'West Guest Room' || roomName.includes('Chapel') || roomName.includes('Library');

    if (this._rainGain) {
      const targetRain = isCellar ? 0.025 : isWindowRoom ? 0.14 : 0.075;
      this._rainGain.gain.setTargetAtTime(targetRain, t, 0.8);
    }
    if (this._reverbSend) {
      const targetWet = isCellar || roomName === 'Grand Foyer' || roomName.includes('Chapel') ? 0.54 : 0.30;
      this._reverbSend.gain.setTargetAtTime(targetWet, t, 0.6);
    }
    if (this._cellarHumGain) {
      const targetHum = isCellar ? (cellarPowered ? 0.14 : 0.04) : 0.0;
      this._cellarHumGain.gain.setTargetAtTime(targetHum, t, 0.7);
    }
  }

  _createNoiseBuffer(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Pink-ish weighted noise for richer rain/wind/rumble
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 1.4));
    }
    return buf;
  }

  _startAmbience() {
    const now = this.ctx.currentTime;

    // 1. Sub-bass haunted mansion room tone drone
    this._droneGain = this.ctx.createGain();
    this._droneGain.gain.value = 0.16;

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 115;

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 41.2; // Deep E1
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 43.4; // Eerie slow beating detune

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 32;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);

    osc1.connect(droneFilter);
    osc2.connect(droneFilter);
    droneFilter.connect(this._droneGain);
    this._droneGain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);

    // 2. Stormy rain pattering against window glass
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this._noiseBuffer;
    rainSrc.loop = true;

    const rainBP = this.ctx.createBiquadFilter();
    rainBP.type = 'bandpass';
    rainBP.frequency.value = 1150;
    rainBP.Q.value = 0.65;

    this._rainGain = this.ctx.createGain();
    this._rainGain.gain.value = 0.11;

    rainSrc.connect(rainBP);
    rainBP.connect(this._rainGain);
    this._rainGain.connect(this.masterGain);
    rainSrc.start(now);

    // 3. Eerie attic draft / distant wind howl
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this._noiseBuffer;
    windSrc.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 280;
    windFilter.Q.value = 4.2;

    const windLfo = this.ctx.createOscillator();
    windLfo.frequency.value = 0.08;
    const windLfoGain = this.ctx.createGain();
    windLfoGain.gain.value = 120;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);

    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.06;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.masterGain);
    windSrc.start(now);
    windLfo.start(now);

    // 4. Subterranean Cellar Electrical Hum (fades in inside Underground Cellar Tunnels)
    const humOsc = this.ctx.createOscillator();
    humOsc.type = 'sawtooth';
    humOsc.frequency.value = 60.0;
    const humLP = this.ctx.createBiquadFilter();
    humLP.type = 'lowpass';
    humLP.frequency.value = 180;
    this._cellarHumGain = this.ctx.createGain();
    this._cellarHumGain.gain.value = 0.0;
    humOsc.connect(humLP);
    humLP.connect(this._cellarHumGain);
    this._cellarHumGain.connect(this.masterGain);
    humOsc.start(now);
  }

  updateListener(camera) {
    if (!this.initialized || !this.ctx) return;
    const listener = this.ctx.listener;
    camera.getWorldPosition(this._tmpPos);
    this._tmpFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    this._tmpUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const pos = this._tmpPos;
    const fwd = this._tmpFwd;
    const up = this._tmpUp;

    if (listener.positionX) {
      listener.positionX.value = pos.x;
      listener.positionY.value = pos.y;
      listener.positionZ.value = pos.z;
      listener.forwardX.value = fwd.x;
      listener.forwardY.value = fwd.y;
      listener.forwardZ.value = fwd.z;
      listener.upX.value = up.x;
      listener.upY.value = up.y;
      listener.upZ.value = up.z;
    } else if (listener.setPosition) {
      listener.setPosition(pos.x, pos.y, pos.z);
      listener.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
    }
  }

  setFearIntensity(level) {
    this._heartIntensity = Math.max(0, Math.min(1, level));
    if (this._droneGain && this.ctx) {
      this._droneGain.gain.setTargetAtTime(0.16 + this._heartIntensity * 0.24, this.ctx.currentTime, 0.25);
    }
  }

  update(dt) {
    if (!this.initialized || !this.ctx) return;
    this._whisperCooldown = Math.max(0, this._whisperCooldown - dt);

    if (this._heartIntensity > 0.08) {
      const bpm = 58 + this._heartIntensity * 92;
      const period = 60 / bpm;
      this._heartTimer += dt;
      if (this._heartTimer >= period) {
        this._heartTimer = 0;
        this.playHeartbeat(0.18 + this._heartIntensity * 0.52);
      }
    } else {
      this._heartTimer = 0;
    }

    // Subterranean echoing water drips while in the Underground Cellar Tunnels
    if (this._currentAcousticRoom.includes('Cellar')) {
      this._dripTimer -= dt;
      if (this._dripTimer <= 0) {
        this._dripTimer = 2.4 + Math.random() * 4.2;
        this.playWaterDrip(new THREE.Vector3(6 + Math.random() * 6, -3.2, -17 - Math.random() * 8));
      }
    }
  }

  _makePanner(worldPos, sendReverb = true) {
    if (!worldPos) {
      return this.masterGain;
    }
    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 1.6;
    panner.maxDistance = 28;
    panner.rolloffFactor = 1.2;
    panner.positionX.value = worldPos.x;
    panner.positionY.value = worldPos.y;
    panner.positionZ.value = worldPos.z;
    panner.connect(this.masterGain);
    if (sendReverb && this._reverbSend) {
      panner.connect(this._reverbSend);
    }
    return panner;
  }

  playHeartbeat(volume = 0.4) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const thump = (offset, freq, gainScale) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + offset);
      osc.frequency.exponentialRampToValueAtTime(28, t + offset + 0.14);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(volume * gainScale, t + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.17);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.18);
    };
    thump(0, 68, 1.0);
    thump(0.17, 56, 0.72);
  }

  playFootstep(mode = 'walk', onCarpet = false) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const vol = mode === 'crouch' ? 0.08 : mode === 'sprint' ? 0.34 : 0.2;

    // Low heel thud on wood floor
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = onCarpet ? 64 : 88 + Math.random() * 24;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.09);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.11);

    // Crisp wood scuff noise burst
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = onCarpet ? 450 : 900 + Math.random() * 400;
    f.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(vol * (onCarpet ? 0.35 : 0.65), t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    n.connect(f);
    f.connect(ng);
    ng.connect(this.masterGain);
    n.start(t, Math.random() * 1.5, 0.09);

    // Occasional old floorboard creak
    if (!onCarpet && Math.random() < (mode === 'crouch' ? 0.07 : 0.26)) {
      this.playCreak(0.12 + Math.random() * 0.08, 220 + Math.random() * 160);
    }
  }

  playCreak(volume = 0.2, pitch = 280, worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.linearRampToValueAtTime(pitch * 0.72, t + 0.22);
    osc.frequency.linearRampToValueAtTime(pitch * 1.15, t + 0.42);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = pitch * 2.1;
    bp.Q.value = 7;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);

    osc.connect(bp);
    bp.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  playDrawerSlide(opening = true, worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);

    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(opening ? 320 : 480, t);
    f.frequency.linearRampToValueAtTime(opening ? 520 : 240, t + 0.34);
    f.Q.value = 2.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

    n.connect(f);
    f.connect(g);
    g.connect(dest);
    n.start(t, Math.random(), 0.42);
  }

  playClick(pitch = 1600, vol = 0.25) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.28, t + 0.032);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  playKeyJingle() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    [2480, 3120, 3890, 2790].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      const st = t + i * 0.045;
      g.gain.setValueAtTime(0.11, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.24);
    });
  }

  playPaperRustle() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    n.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    n.start(t, Math.random(), 0.3);
  }

  playLockedRattle(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    for (let i = 0; i < 3; i++) {
      const st = t + i * 0.085;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160 + i * 25, st);
      osc.frequency.exponentialRampToValueAtTime(55, st + 0.07);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.08);
      osc.connect(g);
      g.connect(dest);
      osc.start(st);
      osc.stop(st + 0.09);
    }
  }

  playHeavyUnlock(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    // Padlock bolt snap + metallic chain drop
    [0, 0.14, 0.24].forEach((off, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'square' : 'sawtooth';
      osc.frequency.setValueAtTime(idx === 0 ? 520 : 940 - idx * 140, t + off);
      osc.frequency.exponentialRampToValueAtTime(120, t + off + 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.14);
      osc.connect(g);
      g.connect(dest);
      osc.start(t + off);
      osc.stop(t + off + 0.15);
    });
    setTimeout(() => this.playCreak(0.35, 190, worldPos), 260);
  }

  playThunder(intensity = 0.75) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(240, t);
    lp.frequency.exponentialRampToValueAtTime(55, t + 2.6);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(intensity * 0.72, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.8);

    n.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    n.start(t, 0, 2.9);
  }

  playClockChime(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    // Deep antique bell partials
    [130.8, 261.6, 392.4, 528.2].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28 / (idx + 1), t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 2.4 - idx * 0.35);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 2.5);
    });
  }

  playKnock(count = 3, worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    for (let i = 0; i < count; i++) {
      const st = t + i * 0.26;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, st);
      osc.frequency.exponentialRampToValueAtTime(52, st + 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.45, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.15);
      osc.connect(g);
      g.connect(dest);
      osc.start(st);
      osc.stop(st + 0.16);
    }
  }

  playWhisper(worldPos = null) {
    if (!this.initialized || this._whisperCooldown > 0) return;
    this._whisperCooldown = 2.5;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);

    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;

    // Two vowel-like formants sweeping eerily ("ssshhh... leave...")
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 10;
    f1.frequency.setValueAtTime(750, t);
    f1.frequency.linearRampToValueAtTime(1450, t + 0.5);
    f1.frequency.linearRampToValueAtTime(920, t + 1.3);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.22);
    g.gain.linearRampToValueAtTime(0.1, t + 0.7);
    g.gain.linearRampToValueAtTime(0.24, t + 1.0);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);

    n.connect(f1);
    f1.connect(g);
    g.connect(dest);
    n.start(t, Math.random(), 1.65);
  }

  playStinger(intensity = 0.7) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    // Dissonant horror minor-second bowed screech + sub boom
    [466.16, 493.88, 932.3, 1020].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.91, t + 1.1);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq * 1.4;
      bp.Q.value = 5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14 * intensity, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 1.35);
    });

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(86, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + 0.7);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.55 * intensity, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.85);
  }

  playJumpScare() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    // Multi-layered terrifying shriek + distorted brass hit + sub impact
    const freqs = [220, 233, 622, 659, 1244, 1396];
    freqs.forEach((f) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.2, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.68, t + 0.95);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 1.2);
    });

    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1750, t);
    bp.frequency.exponentialRampToValueAtTime(620, t + 0.9);
    bp.Q.value = 1.8;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.85, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    n.start(t, 0, 1.15);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, t);
    sub.frequency.exponentialRampToValueAtTime(22, t + 0.8);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.9, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.9);
  }

  playWoodBreak(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    for (let i = 0; i < 3; i++) {
      const st = t + i * 0.07;
      const n = this.ctx.createBufferSource();
      n.buffer = this._noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 620 + i * 240;
      bp.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.45, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.16);
      n.connect(bp);
      bp.connect(g);
      g.connect(dest);
      n.start(st, Math.random(), 0.18);
    }
  }

  playMatchStrike(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    n.connect(hp);
    hp.connect(g);
    g.connect(dest);
    n.start(t, Math.random(), 0.26);
  }

  playStoneSlide(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(190, t);
    lp.frequency.linearRampToValueAtTime(110, t + 1.5);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.55, t + 0.2);
    g.gain.linearRampToValueAtTime(0.42, t + 1.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.65);
    n.connect(lp);
    lp.connect(g);
    g.connect(dest);
    n.start(t, 0, 1.7);
  }

  playBookPull(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  playPowerRestore(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(48, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 1.2);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.36, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    osc.connect(lp);
    lp.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 1.55);
  }

  playCombineChime() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      const st = t + idx * 0.08;
      g.gain.setValueAtTime(0.16, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.48);
    });
  }

  playBreathGasp() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(680, t);
    bp.frequency.exponentialRampToValueAtTime(1280, t + 0.24);
    bp.frequency.exponentialRampToValueAtTime(520, t + 0.52);
    bp.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.56);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    n.start(t, Math.random(), 0.6);
  }

  playBatteryReload() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    [0, 0.14, 0.28].forEach((off, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i === 1 ? 820 : 1450, t + off);
      osc.frequency.exponentialRampToValueAtTime(340, t + off + 0.045);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.05);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + off);
      osc.stop(t + off + 0.06);
    });
  }

  playTinctureDrink() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    // Soft cork pop + soothing warm tone
    const pop = this.ctx.createOscillator();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(340, t);
    pop.frequency.exponentialRampToValueAtTime(880, t + 0.05);
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(0.2, t);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    pop.connect(pg);
    pg.connect(this.masterGain);
    pop.start(t);
    pop.stop(t + 0.07);

    const calm = this.ctx.createOscillator();
    calm.type = 'sine';
    calm.frequency.value = 261.6;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.001, t + 0.08);
    cg.gain.linearRampToValueAtTime(0.11, t + 0.35);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    calm.connect(cg);
    cg.connect(this.masterGain);
    calm.start(t + 0.08);
    calm.stop(t + 1.25);
  }

  playEntityDetected(level = 0.6) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(290, t);
    osc.frequency.exponentialRampToValueAtTime(590, t + 0.35);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 920;
    bp.Q.value = 6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14 * level, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.48);
  }

  playWraithFlinch(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, t);
    bp.frequency.exponentialRampToValueAtTime(480, t + 0.55);
    bp.Q.value = 4.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    n.connect(bp);
    bp.connect(g);
    g.connect(dest);
    n.start(t, Math.random(), 0.65);
  }

  playHallucinationWhisper(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos);
    [0, 0.32].forEach((off, idx) => {
      const n = this.ctx.createBufferSource();
      n.buffer = this._noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 12;
      bp.frequency.setValueAtTime(idx === 0 ? 880 : 1320, t + off);
      bp.frequency.linearRampToValueAtTime(idx === 0 ? 1560 : 760, t + off + 0.9);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.linearRampToValueAtTime(0.22, t + off + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 1.05);
      n.connect(bp);
      bp.connect(g);
      g.connect(dest);
      n.start(t + off, Math.random(), 1.1);
    });
  }

  // ---- PRIORITY 7 & 8: CINEMATIC PARANORMAL & ENVIRONMENTAL HORROR SFX ----

  playDoorSlam(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos, true);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(108, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 0.42);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.85, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    sub.connect(sg);
    sg.connect(dest);
    sub.start(t);
    sub.stop(t + 0.52);

    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 340;
    bp.Q.value = 1.1;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.75, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(dest);
    n.start(t, Math.random(), 0.32);
  }

  playMusicBox(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos, true);
    // Haunting detuned minor Victorian music-box melody that slows down & sags in pitch
    const notes = [
      { f: 659.25, dt: 0.0,  detune: 0 },
      { f: 493.88, dt: 0.55, detune: -6 },
      { f: 523.25, dt: 1.12, detune: -10 },
      { f: 392.00, dt: 1.78, detune: -18 },
      { f: 369.99, dt: 2.55, detune: -32 },
      { f: 329.63, dt: 3.45, detune: -58 },
    ];
    notes.forEach((n) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.f, t + n.dt);
      osc.detune.setValueAtTime(n.detune, t + n.dt);
      osc.detune.linearRampToValueAtTime(n.detune - 24, t + n.dt + 0.9);

      const bell = this.ctx.createOscillator();
      bell.type = 'triangle';
      bell.frequency.value = n.f * 2.01;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t + n.dt);
      g.gain.linearRampToValueAtTime(0.16, t + n.dt + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + n.dt + 1.25);

      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.05, t + n.dt);
      bg.gain.exponentialRampToValueAtTime(0.0008, t + n.dt + 0.4);

      osc.connect(g);
      bell.connect(bg);
      g.connect(dest);
      bg.connect(dest);
      osc.start(t + n.dt);
      osc.stop(t + n.dt + 1.3);
      bell.start(t + n.dt);
      bell.stop(t + n.dt + 0.45);
    });
  }

  playDraggingChains(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos, true);
    for (let i = 0; i < 8; i++) {
      const st = t + i * (0.18 + Math.random() * 0.14);
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 1400 + Math.random() * 1900;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2200 + Math.random() * 1400;
      bp.Q.value = 8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.14);
      osc.connect(bp);
      bp.connect(g);
      g.connect(dest);
      osc.start(st);
      osc.stop(st + 0.16);
    }
  }

  playElectricArc(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos, true);
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.42, t + 0.02);
    g.gain.setValueAtTime(0.08, t + 0.11);
    g.gain.linearRampToValueAtTime(0.48, t + 0.17);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    n.connect(hp);
    hp.connect(g);
    g.connect(dest);
    n.start(t, Math.random(), 0.48);
  }

  playWoodScratch(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos, true);
    for (let i = 0; i < 3; i++) {
      const st = t + i * 0.42;
      const n = this.ctx.createBufferSource();
      n.buffer = this._noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, st);
      bp.frequency.linearRampToValueAtTime(750, st + 0.34);
      bp.Q.value = 6.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.28, st + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.36);
      n.connect(bp);
      bp.connect(g);
      g.connect(dest);
      n.start(st, Math.random(), 0.38);
    }
  }

  playColdExhale() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, t);
    bp.frequency.exponentialRampToValueAtTime(480, t + 0.95);
    bp.Q.value = 2.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    n.start(t, Math.random(), 1.05);
  }

  playWaterDrip(worldPos = null) {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dest = this._makePanner(worldPos, true);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const startF = 1150 + Math.random() * 550;
    osc.frequency.setValueAtTime(startF, t);
    osc.frequency.exponentialRampToValueAtTime(startF * 1.85, t + 0.065);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.1);
  }
}
