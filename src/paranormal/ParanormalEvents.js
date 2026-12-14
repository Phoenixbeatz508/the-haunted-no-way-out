import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Priority 7: Randomized 3D Paranormal Event System
 * Implements 12 distinct, weighted, room-aware supernatural occurrences:
 * - Phantom Shadow Crossing (3D dark silhouette darting across vision)
 * - Paranormal Cold Spot (icy frost rim + visible 3D breath vapor clouds)
 * - Corner Peek Apparition (vanishes with stinger the instant your flashlight touches it!)
 * - Crimson Ghostly Handprints (materializing temporarily on nearby walls)
 * - Poltergeist Portrait Tilting (gallery portraits twist crooked with creaks)
 * - Rolling Electrical Surge & Blackout Wave
 * - Haunted Detuning Victorian Music Box (3D spatialized)
 * - Dragging Chains Overhead, Wall Fingernail Scratching, Phantom Locker/Door Knocks,
 *   Distant Door Slam, and Supernatural Chandelier Storm Surge.
 */
export class ParanormalEventEngine {
  constructor(scene, player, audio, lighting, renderer, atmosphere, survival, bedroom, mansion, interactables) {
    this.scene = scene;
    this.player = player;
    this.audio = audio;
    this.lighting = lighting;
    this.renderer = renderer;
    this.atmosphere = atmosphere;
    this.survival = survival;
    this.bedroom = bedroom;
    this.mansion = mansion;
    this.interactables = interactables;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    // Active timed effects
    this.coldSpotTimer = 0;
    this.shadowRun = null; // { start, end, elapsed, duration }
    this.peekApparition = null; // { pos, timer, snapped }
    this.handprintTimer = 0;
    this.chandelierSurgeTimer = 0;

    // Anti-repeat history
    this.recentEvents = [];

    this._buildShadowRunnerMesh();
    this._buildPeekFigureMesh();
    this._buildHandprintDecal();
  }

  _buildShadowRunnerMesh() {
    const g = new THREE.Group();
    g.visible = false;
    const mat = new THREE.MeshBasicMaterial({
      color: '#050608',
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 1.68, 10), mat);
    body.position.y = 0.88;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), mat);
    head.position.y = 1.84;
    g.add(body, head);
    this.group.add(g);
    this.shadowMesh = g;
    this._shadowMat = mat;
  }

  _buildPeekFigureMesh() {
    const g = new THREE.Group();
    g.visible = false;
    const robeMat = new THREE.MeshStandardMaterial({
      color: '#0c0d11',
      roughness: 0.9,
      transparent: true,
      opacity: 0.9,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      color: '#aeb8c2',
      emissive: '#222c38',
      emissiveIntensity: 0.55,
      roughness: 0.65,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.28, 1.55, 10), robeMat);
    body.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 12), faceMat);
    head.scale.set(0.84, 1.16, 0.9);
    head.position.set(0.08, 1.76, 0);
    head.rotation.z = -0.32; // eerie peeking tilt!
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#e6f5ff' });
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeMat);
    e1.position.set(0.04, 1.77, 0.13);
    const e2 = e1.clone();
    e2.position.x = 0.12;
    g.add(body, head, e1, e2);
    this.group.add(g);
    this.peekMesh = g;
  }

  _buildHandprintDecal() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    const drawHand = (cx, cy, rot, scale) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(115, 16, 18, 0.82)';
      // Palm
      ctx.beginPath();
      ctx.ellipse(0, 16, 24, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      // 5 outstretched fingers + trailing blood streaks
      const fingers = [
        [-22, -2, -0.5, 22],
        [-12, -22, -0.15, 32],
        [0, -28, 0.0, 36],
        [12, -23, 0.14, 33],
        [22, -12, 0.32, 25],
      ];
      for (const [fx, fy, a, len] of fingers) {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(a);
        ctx.fillRect(-4, -len * 0.5, 8, len);
        ctx.restore();
      }
      // Subtle downward drag smudges
      ctx.fillStyle = 'rgba(95, 12, 14, 0.45)';
      ctx.fillRect(-14, 32, 5, 42);
      ctx.fillRect(4, 34, 4, 34);
      ctx.restore();
    };

    drawHand(92, 118, -0.18, 0.95);
    drawHand(174, 142, 0.24, 0.88);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mat);
    plane.visible = false;
    this.group.add(plane);
    this.handprintMesh = plane;
  }

  /**
   * Picks and fires a room-appropriate randomized paranormal event, avoiding recent repeats.
   */
  triggerRandomEvent(roomName, tension = 0.5) {
    const inBedroom = roomName === 'West Guest Room';
    const isHiding = this.player.isHidden;

    // Weighted pool tailored to current situation & tension level
    const candidates = [];
    const add = (id, weight) => {
      if (this.recentEvents.includes(id)) weight *= 0.15;
      candidates.push({ id, weight });
    };

    if (isHiding) {
      // Extra terrifying events when tucked inside a hiding cabinet!
      add('lockerKnocks', 4.5);
      add('coldSpot', 2.8);
      add('whisperCircle', 2.5);
      add('phantomMusicBox', 2.0);
    } else if (inBedroom) {
      add('coldSpot', 2.4);
      add('wallScratching', 2.5);
      add('draggingChains', 2.2);
      add('phantomMusicBox', 2.0);
      add('phantomKnocks', 2.5);
      add('crimsonHandprints', 1.8);
      add('whisperCircle', 2.2);
      add('phantomLightSwitch', 2.6);
    } else {
      // Full mansion event pool!
      add('shadowCrossing', 3.0 + tension * 2.0);
      add('coldSpot', 2.5);
      add('rollingBlackout', 2.2 + tension * 1.8);
      add('phantomLightSwitch', 2.8 + tension * 1.2);
      add('phantomMusicBox', 2.2);
      add('draggingChains', 2.0);
      add('wallScratching', 2.0);
      add('phantomDoorSlam', 2.4);
      add('phantomKnocks', 2.2);
      add('crimsonHandprints', 2.2);
      add('whisperCircle', 2.3);
      add('chandelierStorm', 1.9);
      if (roomName === 'Upper Gallery') add('portraitTilt', 2.8);
      if (tension > 0.35 || (this.survival && this.survival.sanity < 68)) {
        add('cornerPeekScare', 2.6 + tension * 2.0);
      }
    }

    const total = candidates.reduce((s, c) => s + c.weight, 0);
    let r = Math.random() * total;
    let chosen = candidates[0].id;
    for (const c of candidates) {
      r -= c.weight;
      if (r <= 0) {
        chosen = c.id;
        break;
      }
    }

    this.recentEvents.push(chosen);
    if (this.recentEvents.length > 4) this.recentEvents.shift();

    this.fireEvent(chosen, roomName);
    return chosen;
  }

  fireEvent(eventId, roomName) {
    const p = this.player.position;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.player.camera.quaternion);
    fwd.y = 0;
    if (fwd.lengthSq() < 0.01) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);

    switch (eventId) {
      case 'shadowCrossing': {
        const dist = 6.5 + Math.random() * 2.5;
        const center = p.clone().addScaledVector(fwd, dist);
        const start = center.clone().addScaledVector(right, -2.6);
        const end = center.clone().addScaledVector(right, 2.6);
        start.y = this.player.floorY;
        end.y = this.player.floorY;
        this.shadowMesh.visible = true;
        this.shadowMesh.position.copy(start);
        this.shadowRun = { start, end, elapsed: 0, duration: 1.15 };
        this.audio.playWhisper(center);
        this.lighting.triggerLocalDisturbance(center, 9.5, 1.15, 2.4, '#799ec7');
        this.renderer.triggerGlitch(0.32);
        if (this.survival) this.survival.applySanityShock(5);
        break;
      }

      case 'coldSpot': {
        this.coldSpotTimer = 9.5;
        this.atmosphere.coldSpotActive = true;
        this.atmosphere.spawnBreathPuff();
        this.audio.playColdExhale();
        this.lighting.setColdSpot(p, 9.5);
        if (this.survival) this.survival.applySanityShock(4);
        break;
      }

      case 'phantomLightSwitch': {
        const map = {
          'West Guest Room': 'bedroom',
          'Upper Gallery': 'gallery',
          'The Blackwood Library': 'library',
          "Dr. Mercer's Study": 'study',
          'Grand Foyer': 'foyer',
          'Abandoned Dining Hall': 'dining',
        };
        const rId = map[roomName];
        const sw = rId ? this.lighting.roomSwitches.get(rId) : null;
        if (sw && sw.enabled) {
          this.lighting.toggleRoomLights(rId, false, p);
          this.audio.playWhisper(p.clone().addScaledVector(fwd, -1.6));
          this.renderer.triggerGlitch(0.35);
          if (this.survival) this.survival.applySanityShock(6);
        } else {
          // If room switch is already off, sputter nearby bulbs instead
          this.lighting.triggerLocalDisturbance(p, 9.0, 1.0, 2.5);
          this.audio.playElectricArc(p.clone().add(new THREE.Vector3(0, 2.4, 0)));
        }
        break;
      }

      case 'cornerPeekScare': {
        const spot = p.clone().addScaledVector(fwd, 7.2).addScaledVector(right, Math.random() > 0.5 ? 0.95 : -0.95);
        spot.y = this.player.floorY;
        this.peekMesh.visible = true;
        this.peekMesh.position.copy(spot);
        this.peekMesh.lookAt(p.x, spot.y + 1.5, p.z);
        this.peekApparition = { pos: spot, timer: 3.4, snapped: false };
        this.lighting.triggerLocalDisturbance(spot, 8.5, 1.05, 3.2, '#7ba4d4');
        this.audio.playWhisper(spot);
        break;
      }

      case 'crimsonHandprints': {
        const wallPos = p.clone().addScaledVector(fwd, 2.4);
        wallPos.y = this.player.floorY + 1.55;
        this.handprintMesh.position.copy(wallPos);
        this.handprintMesh.lookAt(p.x, wallPos.y, p.z);
        this.handprintMesh.visible = true;
        this.handprintTimer = 8.5;
        this.lighting.triggerLocalDisturbance(wallPos, 7.5, 0.85, 3.5, '#c93838');
        this.audio.playWoodScratch(wallPos);
        if (this.survival) this.survival.applySanityShock(5);
        break;
      }

      case 'portraitTilt': {
        if (this.mansion && this.mansion.hallPortraits) {
          this.mansion.hallPortraits.forEach((port, idx) => {
            const targetTilt = (idx % 2 === 0 ? 1 : -1) * (0.28 + Math.random() * 0.16);
            this.interactables.animateRotate(`port_tilt_${idx}`, port, 'x', targetTilt, 0.35);
          });
          this.audio.playCreak(0.35, 190, p.clone().addScaledVector(right, -1.5));
          this.lighting.triggerLocalDisturbance(p, 9.0, 0.9, 2.2);
          this.renderer.triggerScreenShake(0.25);
        }
        break;
      }

      case 'rollingBlackout': {
        this.lighting.triggerRollingBlackout(4.8);
        this.renderer.triggerGlitch(0.65);
        if (this.survival) this.survival.applySanityShock(7);
        break;
      }

      case 'phantomMusicBox': {
        const offset = p.clone().addScaledVector(fwd, 5.5).addScaledVector(right, (Math.random() - 0.5) * 5);
        offset.y = this.player.floorY + 1.2;
        this.audio.playMusicBox(offset);
        break;
      }

      case 'draggingChains': {
        const above = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 3.6, (Math.random() - 0.5) * 4));
        this.audio.playDraggingChains(above);
        break;
      }

      case 'wallScratching': {
        const side = p.clone().addScaledVector(right, Math.random() > 0.5 ? 1.8 : -1.8);
        side.y = this.player.floorY + 1.4;
        this.audio.playWoodScratch(side);
        break;
      }

      case 'phantomDoorSlam': {
        const behind = p.clone().addScaledVector(fwd, -6.5);
        behind.y = this.player.floorY + 1.3;
        this.audio.playDoorSlam(behind);
        this.lighting.triggerLocalDisturbance(behind, 11.0, 1.0, 2.4);
        this.renderer.triggerScreenShake(0.45);
        if (this.survival) this.survival.applySanityShock(6);
        break;
      }

      case 'phantomKnocks': {
        const pos = p.clone().addScaledVector(fwd, 4.0);
        pos.y = this.player.floorY + 1.4;
        this.audio.playKnock(3, pos);
        this.lighting.triggerLocalDisturbance(pos, 7.5, 0.7, 2.0);
        break;
      }

      case 'lockerKnocks': {
        // Terrifying knocks RIGHT ON THE OUTSIDE of the hiding locker!
        const rightOutside = p.clone().addScaledVector(fwd, 0.75);
        rightOutside.y = this.player.floorY + 1.45;
        this.audio.playKnock(3, rightOutside);
        this.lighting.triggerLocalDisturbance(rightOutside, 8.5, 1.15, 2.8);
        this.renderer.triggerScreenShake(0.5);
        this.renderer.triggerGlitch(0.4);
        if (this.survival) this.survival.applySanityShock(8);
        break;
      }

      case 'chandelierStorm': {
        this.lighting.triggerLightning(1.0);
        this.chandelierSurgeTimer = 5.5;
        this.audio.playClockChime(new THREE.Vector3(3.05, 1.9, -2.68));
        this.renderer.triggerScreenShake(0.32);
        break;
      }

      case 'whisperCircle':
      default: {
        const leftEar = p.clone().addScaledVector(right, -1.2).add(new THREE.Vector3(0, 1.6, 0));
        const rightEar = p.clone().addScaledVector(right, 1.2).add(new THREE.Vector3(0, 1.6, 0));
        this.audio.playHallucinationWhisper(leftEar);
        setTimeout(() => this.audio.playWhisper(rightEar), 680);
        this.renderer.triggerGlitch(0.3);
        break;
      }
    }
  }

  update(dt, elapsed) {
    // 1. Cold Spot frost vignette + icy breath puffs
    if (this.coldSpotTimer > 0) {
      this.coldSpotTimer = Math.max(0, this.coldSpotTimer - dt);
      const fade = Math.min(1, this.coldSpotTimer / 2.2);
      this.renderer.setFrost(0.75 * fade);
      if (this.coldSpotTimer <= 0) {
        this.atmosphere.coldSpotActive = false;
        this.lighting.setColdSpot(null);
        this.renderer.setFrost(0);
      }
    }

    // 2. Phantom Shadow Runner crossing vision
    if (this.shadowRun) {
      this.shadowRun.elapsed += dt;
      const t = Math.min(1, this.shadowRun.elapsed / this.shadowRun.duration);
      this.shadowMesh.position.lerpVectors(this.shadowRun.start, this.shadowRun.end, t);
      this.shadowMesh.position.y += Math.sin(t * Math.PI * 3) * 0.08;
      this._shadowMat.opacity = (t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8) * 0.85;
      if (t >= 1) {
        this.shadowMesh.visible = false;
        this.shadowRun = null;
      }
    }

    // 3. Corner Peek Apparition (snaps away with stinger when player shines light or stares directly at it!)
    if (this.peekApparition) {
      this.peekApparition.timer -= dt;
      const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.player.camera.quaternion);
      const toPeek = this.peekApparition.pos.clone()
        .add(new THREE.Vector3(0, 1.6, 0))
        .sub(this.player.camera.position)
        .normalize();
      const lookingAtIt = camFwd.dot(toPeek) > 0.92;

      if ((lookingAtIt && this.player.flashlightOn && !this.peekApparition.snapped) || this.peekApparition.timer <= 0) {
        if (lookingAtIt && !this.peekApparition.snapped) {
          this.peekApparition.snapped = true;
          this.audio.playStinger(0.78);
          this.renderer.triggerGlitch(0.7);
          this.renderer.triggerScreenShake(0.45);
          if (this.survival) this.survival.applySanityShock(9);
        }
        this.peekMesh.visible = false;
        this.peekApparition = null;
      }
    }

    // 4. Crimson Handprints fade-in & fade-out
    if (this.handprintTimer > 0) {
      this.handprintTimer = Math.max(0, this.handprintTimer - dt);
      const alpha = this.handprintTimer > 7.5
        ? (8.5 - this.handprintTimer) * 0.8
        : Math.min(0.8, this.handprintTimer / 2.2);
      this.handprintMesh.material.opacity = alpha;
      if (this.handprintTimer <= 0) {
        this.handprintMesh.visible = false;
      }
    }

    // 5. Violent Chandelier Supernatural Swing Surge
    if (this.chandelierSurgeTimer > 0 && this.mansion && this.mansion.chandelierPivot) {
      this.chandelierSurgeTimer = Math.max(0, this.chandelierSurgeTimer - dt);
      const amp = Math.min(1, this.chandelierSurgeTimer / 2.0);
      this.mansion.chandelierPivot.rotation.z = Math.sin(elapsed * 2.6) * 0.24 * amp;
    }
  }
}
