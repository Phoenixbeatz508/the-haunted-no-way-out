import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Priority 6: Unified Survival Systems for THE HAUNTED: No Way Out
 * Manages:
 * - Flashlight Battery (0..100%) + Spare Batteries ([R] to reload)
 * - Psychological Sanity (0..100%) with darkness/terror drain, warm-light recovery,
 *   Calming Tincture vials ([Q]), and escalating auditory/visual hallucinations
 * - Hold Breath (0..100%) while hiding from nearby entities
 * - Aggregated Enemy Detection Threat state for diegetic HUD feedback
 */
export class SurvivalSystems {
  constructor(audio, renderer, ui) {
    this.audio = audio;
    this.renderer = renderer;
    this.ui = ui;

    // Flashlight battery
    this.battery = 100; // 0..100
    this.spareBatteries = 1; // starts with 1 spare once flashlight found
    this.batteryDrainPerSec = 0.85;
    this._lowBatteryWarned = false;

    // Psychological Sanity
    this.sanity = 100; // 0..100
    this.tinctures = 0; // collectible Calming Tinctures ([Q])
    this.safeLights = []; // { pos: Vector3, radius: number, isActive: () => bool }
    this.inSafeLight = false;
    this._hallucinationTimer = 9;
    this._sanityDropSfxCooldown = 0;

    // Breath control while hiding
    this.breath = 100; // 0..100
    this.isHoldingBreath = false;
    this.breathExhausted = false;

    // Threat / Detection state reported by EntityAI(s)
    this.maxAwareness = 0; // 0..100
    this.threatState = 'CALM'; // CALM | SUSPICIOUS | INVESTIGATE | CHASE
    this.closestEntityDist = 999;

    // Hallucination visual state & difficulty multipliers
    this.fovOffset = 0;
    this.hallucinationFlash = 0;
    this.batteryDrainMult = 1.0;
    this.sanityDrainMult = 1.0;
    this.zeroSanityTimer = 0;
    this.onMadnessCollapse = null;
  }

  applyDifficulty(preset) {
    this.batteryDrainMult = preset.batteryDrainMult ?? 1.0;
    this.sanityDrainMult = preset.sanityDrainMult ?? 1.0;
  }

  registerSafeLight(pos, radius, isActive = () => true) {
    this.safeLights.push({ pos: pos.clone(), radius, isActive });
  }

  addSpareBattery(count = 1) {
    this.spareBatteries += count;
    this.audio.playKeyJingle();
    this.ui.showToast(`Collected Vintage Battery (${this.spareBatteries} spare — press [R] to reload flashlight)`);
  }

  reloadBattery(player) {
    if (!player.hasFlashlight) {
      this.ui.showToast('You have no flashlight to reload.');
      return false;
    }
    if (this.spareBatteries <= 0) {
      this.audio.playClick(500, 0.2);
      this.ui.showToast('No spare batteries left! Search drawers, shelves, and crates.');
      return false;
    }
    if (this.battery >= 95) {
      this.ui.showToast('Flashlight battery is already full.');
      return false;
    }
    this.spareBatteries -= 1;
    this.battery = 100;
    this._lowBatteryWarned = false;
    this.audio.playBatteryReload();
    this.ui.showToast(`Loaded fresh battery! (${this.spareBatteries} spare remaining)`);
    return true;
  }

  addTincture(count = 1) {
    this.tinctures += count;
    this.audio.playKeyJingle();
    this.ui.showToast(`Collected Calming Tincture (${this.tinctures} carried — press [Q] to restore Sanity)`);
  }

  useTincture() {
    if (this.tinctures <= 0) {
      this.ui.showToast('No Calming Tincture vials left. Stand near warm lamps to steady your nerves.');
      return false;
    }
    if (this.sanity >= 96) {
      this.ui.showToast('Your mind is already steady.');
      return false;
    }
    this.tinctures -= 1;
    this.sanity = Math.min(100, this.sanity + 42);
    this.audio.playTinctureDrink();
    this.ui.showToast(`Drank Calming Tincture — Sanity steadied (+42%). (${this.tinctures} left)`);
    return true;
  }

  applySanityShock(amount, reason = null) {
    this.sanity = Math.max(0, this.sanity - amount);
    if (this._sanityDropSfxCooldown <= 0 && amount >= 6) {
      this._sanityDropSfxCooldown = 3.0;
      this.renderer.triggerGlitch(0.45);
    }
    if (reason) this.ui.showToast(reason);
  }

  getSanityLabel() {
    if (this.sanity >= 75) return 'LUCID';
    if (this.sanity >= 45) return 'UNSETTLED';
    if (this.sanity >= 20) return 'FRACTURED';
    return 'TERRIFIED';
  }

  /**
   * Computes flashlight output multiplier based on current battery charge.
   */
  getBatteryLightFactor(elapsed) {
    if (this.battery <= 0.5) {
      // Faint dying emergency ember so player is never totally blind
      return 0.14 + Math.sin(elapsed * 11) * 0.03;
    }
    if (this.battery < 22) {
      const lowNorm = this.battery / 22;
      const sputter = Math.random() < (1 - lowNorm) * 0.25 ? 0.35 : 1.0;
      return (0.45 + lowNorm * 0.55) * sputter;
    }
    return 1.0;
  }

  resetForCheckpoint() {
    this.sanity = Math.max(this.sanity, 68);
    this.battery = Math.max(this.battery, 60);
    this.breath = 100;
    this.isHoldingBreath = false;
    this.breathExhausted = false;
    this.maxAwareness = 0;
    this.threatState = 'CALM';
    this.closestEntityDist = 999;
  }

  update(dt, elapsed, player, isPlaying) {
    this._sanityDropSfxCooldown = Math.max(0, this._sanityDropSfxCooldown - dt);
    this.hallucinationFlash = Math.max(0, this.hallucinationFlash - dt * 2.5);

    if (!isPlaying) return;

    // 1. Flashlight Battery Drain
    if (player.hasFlashlight && player.flashlightOn) {
      this.battery = Math.max(0, this.battery - dt * this.batteryDrainPerSec * this.batteryDrainMult);
      if (this.battery < 18 && !this._lowBatteryWarned) {
        this._lowBatteryWarned = true;
        this.ui.showToast(
          this.spareBatteries > 0
            ? 'Flashlight battery critically low! Press [R] to load a spare battery.'
            : 'Flashlight battery critically low! Search the mansion for spare batteries.'
        );
      }
    }

    // 2. Breath Control while Hiding ([SPACE])
    if (player.isHidden) {
      const wantsHold = player.keys.has('Space') && !this.breathExhausted;
      if (wantsHold && this.breath > 2) {
        this.isHoldingBreath = true;
        this.breath = Math.max(0, this.breath - dt * 19);
        if (this.breath <= 1) {
          this.breathExhausted = true;
          this.isHoldingBreath = false;
          this.audio.playBreathGasp();
          // Gasping loudly while hiding emits an audible sound!
          if (player.onEmitNoise) {
            player.onEmitNoise(player.position.clone(), 9.0);
          }
          this.ui.showToast('You gasped for air! Careful — something may have heard you!');
        }
      } else {
        this.isHoldingBreath = false;
        this.breath = Math.min(100, this.breath + dt * 24);
        if (this.breathExhausted && this.breath > 35) this.breathExhausted = false;
      }
    } else {
      this.isHoldingBreath = false;
      this.breath = Math.min(100, this.breath + dt * 32);
      if (this.breathExhausted && this.breath > 30) this.breathExhausted = false;
    }

    // 3. Check Safe Warm Light Proximity (stabilizes & restores Sanity)
    this.inSafeLight = false;
    for (const sl of this.safeLights) {
      if (!sl.isActive()) continue;
      const d = player.position.distanceTo(sl.pos);
      if (d <= sl.radius) {
        this.inSafeLight = true;
        break;
      }
    }

    // 4. Sanity Drain & Recovery
    let sanityDelta = 0;

    if (this.closestEntityDist < 10.5) {
      // Intense psychological dread near a paranormal entity
      const prox = 1 - Math.max(0, (this.closestEntityDist - 1.5) / 9.0);
      sanityDelta -= (1.4 + prox * 3.8);
      if (this.threatState === 'CHASE') sanityDelta -= 2.4;
    } else if (this.inSafeLight) {
      // Warm light gently calms the mind up to 88%
      if (this.sanity < 88) sanityDelta += 2.4;
    } else if (!player.flashlightOn || this.battery <= 1) {
      // Pitch darkness slowly erodes sanity
      sanityDelta -= player.isHidden ? 0.35 : 0.72;
    } else {
      // Flashlight on in dark hall: minimal steady tension
      sanityDelta -= 0.08;
    }

    if (sanityDelta < 0) sanityDelta *= this.sanityDrainMult;
    this.sanity = Math.max(0, Math.min(100, this.sanity + sanityDelta * dt));

    // Track continuous 0% sanity collapse (can trigger Dark Secret Ending III if player doesn't reach light/tincture!)
    if (this.sanity <= 0.1) {
      this.zeroSanityTimer += dt;
      if (this.zeroSanityTimer >= 12.0 && this.onMadnessCollapse) {
        this.zeroSanityTimer = 0;
        this.onMadnessCollapse();
      }
    } else {
      this.zeroSanityTimer = Math.max(0, this.zeroSanityTimer - dt * 2.5);
    }

    // 5. Low-Sanity Visual & Auditory Hallucinations
    const madness = Math.max(0, (60 - this.sanity) / 60); // 0 above 60%, 1 at 0%
    if (madness > 0.05) {
      // Subtle unsettling breathing FOV warp
      this.fovOffset = Math.sin(elapsed * (1.2 + madness * 1.4)) * madness * 4.2;

      this._hallucinationTimer -= dt;
      if (this._hallucinationTimer <= 0) {
        this._hallucinationTimer = 11 - madness * 6 + Math.random() * 6;
        const roll = Math.random();
        if (roll < 0.55) {
          // Phantom directional whispers panning behind player's ears
          const side = Math.random() > 0.5 ? 1.4 : -1.4;
          const pos = player.position.clone().add(new THREE.Vector3(side, 1.6, (Math.random() - 0.5) * 2));
          this.audio.playHallucinationWhisper(pos);
        } else if (madness > 0.45 && roll < 0.85) {
          // Creepy phantom visual flash + static glitch
          this.hallucinationFlash = 0.85;
          this.renderer.triggerGlitch(0.45 + madness * 0.4);
          this.audio.playCreak(0.24, 150 + Math.random() * 140);
        } else {
          // Phantom distant footsteps right behind you
          this.audio.playKnock(2, player.position.clone().add(new THREE.Vector3(0, 1.4, 2.5)));
        }
      }
    } else {
      this.fovOffset = THREE.MathUtils.lerp(this.fovOffset, 0, dt * 4);
    }

    // Apply Sanity visual overlays on DOM
    const sanityOverlay = document.getElementById('sanity-overlay');
    if (sanityOverlay) {
      const pulse = madness > 0.05 ? madness * (0.65 + 0.35 * Math.sin(elapsed * 2.6)) : 0;
      sanityOverlay.style.opacity = String(Math.min(0.9, pulse + this.hallucinationFlash * 0.4));
    }

    const canvasWrap = document.getElementById('game-container');
    if (canvasWrap) {
      if (madness > 0.15) {
        const desat = Math.round(madness * 55);
        const contrast = 100 + Math.round(madness * 22);
        canvasWrap.style.filter = `saturate(${100 - desat}%) contrast(${contrast}%)`;
      } else {
        canvasWrap.style.filter = '';
      }
    }
  }
}
