import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Unified manager for all interactive 3D world objects:
 * - Animated sliding drawers, hinged cabinet/room doors, pivoting portrait
 * - Pickable items, readable notes, combination wall safe, toggleable lamps
 */
export class InteractableManager {
  constructor() {
    this.items = [];
    this.animations = []; // active smooth tween animations
  }

  register({
    id,
    mesh,
    label,
    getLabel = null,
    range = 2.65,
    enabled = true,
    onInteract,
  }) {
    const entry = {
      id,
      mesh,
      label,
      getLabel,
      range,
      enabled,
      onInteract,
    };
    this.items.push(entry);
    return entry;
  }

  getPrompt(entry) {
    if (!entry) return '';
    return entry.getLabel ? entry.getLabel() : entry.label;
  }

  /**
   * Adds a smooth spring/eased animation on a Three.js object property.
   */
  animate({
    id,
    update,
    duration = 0.45,
    onDone = null,
  }) {
    // Replace existing animation with same id
    this.animations = this.animations.filter((a) => a.id !== id);
    this.animations.push({ id, elapsed: 0, duration, update, onDone });
  }

  /**
   * Helper to animate sliding drawers along local axis.
   */
  animateSlide(id, object3D, axis, targetValue, duration = 0.42, onDone = null) {
    const startValue = object3D.position[axis];
    this.animate({
      id,
      duration,
      update: (t) => {
        const ease = 1 - Math.pow(1 - t, 3);
        object3D.position[axis] = THREE.MathUtils.lerp(startValue, targetValue, ease);
      },
      onDone,
    });
  }

  /**
   * Helper to animate hinged doors/portraits rotating around Y or Z.
   */
  animateRotate(id, pivot3D, axis, targetAngle, duration = 0.65, onDone = null) {
    const startAngle = pivot3D.rotation[axis];
    this.animate({
      id,
      duration,
      update: (t) => {
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        pivot3D.rotation[axis] = THREE.MathUtils.lerp(startAngle, targetAngle, ease);
      },
      onDone,
    });
  }

  update(dt) {
    for (let i = this.animations.length - 1; i >= 0; i--) {
      const anim = this.animations[i];
      anim.elapsed += dt;
      const t = Math.min(1, anim.elapsed / anim.duration);
      anim.update(t);
      if (t >= 1) {
        this.animations.splice(i, 1);
        if (anim.onDone) anim.onDone();
      }
    }
  }
}
