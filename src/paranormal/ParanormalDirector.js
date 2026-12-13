import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Dynamic Paranormal AI Director (Priority 7):
 * Manages a cinematic Tension Wave (BUILDUP -> PEAK -> DREAD LULL) and orchestrates
 * both milestone scares and randomized 3D paranormal events via ParanormalEventEngine.
 */
export class ParanormalDirector {
  constructor(bedroom, mansion, ghosts, events, audio, lighting, renderer, player, ui, survival) {
    this.bedroom = bedroom;
    this.mansion = mansion;
    this.ghosts = ghosts;
    this.events = events;
    this.audio = audio;
    this.lighting = lighting;
    this.renderer = renderer;
    this.player = player;
    this.ui = ui;
    this.survival = survival;

    this.elapsedInBedroom = 0;
    this.didCeilingSteps = false;
    this.didWardrobeCreak = false;
    this.didHallReveal = false;
    this.didWraithWake = false;

    // Dynamic Tension Wave Director (0..1)
    this.tension = 0.25;
    this.phase = 'BUILDUP'; // BUILDUP | PEAK | LULL
    this.nextRandomEventTimer = 14 + Math.random() * 8;
  }

  /**
   * Signature bedroom scare right when the player grabs the Skeleton Key from the safe!
   */
  triggerSafeKeyScare() {
    this.lighting.triggerBlackout(3.8);
    this.renderer.triggerGlitch(0.85);
    this.renderer.triggerScreenShake(0.65);
    this.audio.playStinger(0.9);
    this.bedroom.startClockChimes();
    if (this.survival) this.survival.applySanityShock(12);

    setTimeout(() => {
      this.audio.playKnock(3, new THREE.Vector3(0, 1.4, -3.35));
      this.ui.showToast('THREE HEAVY KNOCKS rattle the oak door from the hallway...');
    }, 850);

    setTimeout(() => {
      this.ghosts.matron.showBriefApparition(
        new THREE.Vector3(-0.95, 0, -2.55),
        this.player.position,
        1.15
      );
      this.audio.playWhisper(new THREE.Vector3(-0.95, 1.7, -2.55));
    }, 1400);
  }

  onPlayerEnteredMansion() {
    if (this.didHallReveal) return;
    this.didHallReveal = true;
    this.ui.showToast('Blackwood Manor — Upper Gallery. Something is gliding down the corridor...');

    setTimeout(() => {
      this.ghosts.matron.manifest(new THREE.Vector3(0, 0, -17.5));
      if (this.survival) this.survival.applySanityShock(10);
      this.ui.showToast('Stay quiet! Kill your flashlight [F], hide inside cabinets [E], and hold breath [SPACE].');
    }, 1600);
  }

  onSanctumCurseBroken() {
    this.ghosts.matron.resetToPatrol(new THREE.Vector3(0, 0, -14.5));
    this.ghosts.wraith.resetToPatrol(new THREE.Vector3(8.5, -3.6, -18.5));
    this.audio.playStinger(1.0);
    this.lighting.triggerRollingBlackout(3.2);
    if (this.survival) this.survival.applySanityShock(14);
  }

  update(dt, elapsed, isPlaying, roomName = 'West Guest Room') {
    this.events.update(dt, elapsed);
    if (!isPlaying) return;

    const inBedroom = roomName === 'West Guest Room';

    // Update dynamic tension wave
    const sanityFactor = this.survival ? (100 - this.survival.sanity) / 100 : 0;
    const entityNear = this.survival && this.survival.closestEntityDist < 8.5;

    if (this.phase === 'BUILDUP') {
      this.tension = Math.min(1, this.tension + dt * (0.015 + sanityFactor * 0.02));
      if (this.tension >= 0.82) this.phase = 'PEAK';
    } else if (this.phase === 'PEAK') {
      this.tension = Math.max(0.5, this.tension - dt * 0.01);
    } else {
      // Dread lull: tense quiet period before ramping back up
      this.tension = Math.max(0.15, this.tension - dt * 0.035);
      if (this.tension <= 0.18) this.phase = 'BUILDUP';
    }

    // Milestone bedroom triggers
    if (inBedroom) {
      this.elapsedInBedroom += dt;

      if (!this.didCeilingSteps && this.elapsedInBedroom > 18) {
        this.didCeilingSteps = true;
        const base = new THREE.Vector3(-1.0, 3.8, -0.5);
        for (let i = 0; i < 4; i++) {
          setTimeout(() => {
            this.audio.playCreak(0.18, 165 + i * 18, new THREE.Vector3(base.x + i * 0.7, 3.8, base.z));
          }, i * 620);
        }
      }

      if (!this.didWardrobeCreak && this.player.hasFlashlight && this.elapsedInBedroom > 26) {
        this.didWardrobeCreak = true;
        this.bedroom.triggerParanormalWardrobeCreak();
        this.audio.playWhisper(new THREE.Vector3(1.3, 1.5, 2.5));
        if (this.survival) this.survival.applySanityShock(6);
      }
    } else {
      // Mansion wing entity wakes
      if (!this.didHallReveal && this.player.position.z < -4.2) {
        this.onPlayerEnteredMansion();
      }
      if (!this.didWraithWake && this.player.position.y < -2.0 && this.player.position.z < -17.6) {
        this.didWraithWake = true;
        this.ghosts.wraith.manifest(new THREE.Vector3(11.0, -3.6, -23.4));
        this.audio.playKnock(3, new THREE.Vector3(11.6, -2.2, -23.0));
        if (this.survival) this.survival.applySanityShock(12);
        this.ui.showToast('THE CELLAR WRAITH stirs in the dark arches! Aim your flashlight straight into its eyes to make it recoil!');
      }
    }

    // Randomized Paranormal Event Scheduler (skips during active ghost chase so chases stay pure!)
    const inActiveChase = this.survival && this.survival.threatState === 'CHASE';
    if (!inActiveChase && this.phase !== 'LULL') {
      this.nextRandomEventTimer -= dt * (1 + sanityFactor * 0.55);
      if (this.nextRandomEventTimer <= 0) {
        // Don't interrupt the first 28s of bedroom wake-up tutorial
        if (!inBedroom || this.elapsedInBedroom > 32) {
          this.events.triggerRandomEvent(roomName, this.tension);
          if (this.phase === 'PEAK') {
            // Enter dread lull after a peak scare for cinematic horror pacing!
            this.phase = 'LULL';
            this.nextRandomEventTimer = 19 + Math.random() * 14;
          } else {
            this.nextRandomEventTimer = (entityNear ? 18 : 13) + Math.random() * 12;
          }
        } else {
          this.nextRandomEventTimer = 8;
        }
      }
    }
  }
}
