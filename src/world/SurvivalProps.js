import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Priority 6 World Placement:
 * - Interactive Slatted Hiding Cabinets across every mansion wing ([E] Hide Inside + [SPACE] Hold Breath)
 * - 5 Collectible Vintage Batteries ([R] to reload flashlight)
 * - 3 Collectible Calming Tincture Vials ([Q] to restore +42% Sanity)
 * - Registers warm safe-light sanctuaries for passive Sanity stabilization
 */
export class SurvivalProps {
  constructor(scene, textures, player, interactables, survival, bedroom, puzzle, lighting) {
    this.scene = scene;
    this.tex = textures.materials;
    this.player = player;
    this.interactables = interactables;
    this.survival = survival;
    this.bedroom = bedroom;
    this.puzzle = puzzle;
    this.lighting = lighting;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this._placeHidingCabinets();
    this._placeBatteries();
    this._placeTinctures();
    this._registerSafeLights();
  }

  _placeHidingCabinets() {
    const spots = [
      {
        id: 'hide_library_armoire',
        name: 'Library Armoire',
        pos: new THREE.Vector3(-3.1, 0, -13.68),
        rotY: 0, // front faces South (+Z)
        lookYaw: Math.PI,
        insideOffset: new THREE.Vector3(0, 0, 0.08),
        exitOffset: new THREE.Vector3(0, 0, 0.92),
        floorY: 0,
      },
      {
        id: 'hide_study_locker',
        name: 'Apothecary Locker',
        pos: new THREE.Vector3(-9.95, 0, -17.0),
        rotY: Math.PI / 2, // front faces East (+X)
        lookYaw: -Math.PI / 2,
        insideOffset: new THREE.Vector3(0.08, 0, 0),
        exitOffset: new THREE.Vector3(0.92, 0, 0),
        floorY: 0,
      },
      {
        id: 'hide_foyer_cabinet',
        name: 'Foyer Coat Closet',
        pos: new THREE.Vector3(6.62, -3.6, -8.35),
        rotY: Math.PI / 2, // front faces East (+X)
        lookYaw: -Math.PI / 2,
        insideOffset: new THREE.Vector3(0.08, 0, 0),
        exitOffset: new THREE.Vector3(0.95, 0, 0),
        floorY: -3.6,
      },
      {
        id: 'hide_dining_pantry',
        name: 'Dining Pantry Cupboard',
        pos: new THREE.Vector3(12.16, -3.6, -2.35),
        rotY: -Math.PI / 2, // front faces West (-X)
        lookYaw: Math.PI / 2,
        insideOffset: new THREE.Vector3(-0.08, 0, 0),
        exitOffset: new THREE.Vector3(-0.95, 0, 0),
        floorY: -3.6,
      },
      {
        id: 'hide_cellar_locker',
        name: 'Cellar Iron Locker',
        pos: new THREE.Vector3(5.92, -3.6, -24.85),
        rotY: Math.PI / 2, // front faces East (+X)
        lookYaw: -Math.PI / 2,
        insideOffset: new THREE.Vector3(0.08, 0, 0),
        exitOffset: new THREE.Vector3(0.95, 0, 0),
        floorY: -3.6,
      },
    ];

    for (const s of spots) {
      const g = new THREE.Group();
      g.position.copy(s.pos);
      g.rotation.y = s.rotY;
      this.group.add(g);

      const mat = s.floorY < -1 && s.id.includes('cellar') ? this.tex.darkSteel : this.tex.darkWood;

      // Tall hiding cabinet shell with slatted peek vent at eye level
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.22, 0.72), mat);
      body.position.y = 1.11;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      // Slatted peek grill visual on front face (+Z)
      for (let sy = 1.38; sy <= 1.66; sy += 0.065) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.03), this.tex.rustedIron);
        slat.position.set(0, sy, 0.365);
        g.add(slat);
      }
      // Brass door handle
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), this.tex.tarnishedBrass);
      handle.position.set(0.32, 1.05, 0.38);
      g.add(handle);

      // Collider for cabinet footprint
      const isEW = Math.abs(Math.sin(s.rotY)) > 0.5;
      const hx = isEW ? 0.38 : 0.48;
      const hz = isEW ? 0.48 : 0.38;
      this.player.addCollider({
        minX: s.pos.x - hx,
        maxX: s.pos.x + hx,
        minZ: s.pos.z - hz,
        maxZ: s.pos.z + hz,
        minY: s.floorY - 0.5,
        maxY: s.floorY + 2.6,
      });

      const hideSpot = {
        id: s.id,
        name: s.name,
        insidePos: s.pos.clone().add(s.insideOffset),
        exitPos: s.pos.clone().add(s.exitOffset),
        lookYaw: s.lookYaw,
        floorY: s.floorY,
      };

      this.interactables.register({
        id: s.id,
        mesh: g,
        range: 2.5,
        getLabel: () => `[E] Hide Inside ${s.name}`,
        onInteract: () => {
          this.player.enterHidingSpot(hideSpot);
        },
      });
    }
  }

  _placeBatteries() {
    const locations = [
      { id: 'bat_bedroom', pos: new THREE.Vector3(3.04, 1.54, -0.05) },
      { id: 'bat_library', pos: new THREE.Vector3(-5.45, 0.87, -11.18) },
      { id: 'bat_study', pos: new THREE.Vector3(-5.15, 0.96, -20.85) },
      { id: 'bat_dining', pos: new THREE.Vector3(9.75, -3.6 + 1.07, -1.65) },
      { id: 'bat_cellar', pos: new THREE.Vector3(11.18, -3.6 + 0.80, -24.22) },
    ];

    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#1b2631',
      emissive: '#3a2b12',
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.6,
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: '#c87f38',
      emissive: '#6e4214',
      emissiveIntensity: 0.4,
      roughness: 0.3,
      metalness: 0.85,
    });

    for (const loc of locations) {
      const g = new THREE.Group();
      g.position.copy(loc.pos);
      g.rotation.z = Math.PI / 2;
      g.rotation.y = 0.4;
      this.group.add(g);

      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.095, 10), bodyMat);
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.024, 10), copperMat);
      topCap.position.y = 0.042;
      const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 8), copperMat);
      nub.position.y = 0.058;
      g.add(cell, topCap, nub);

      // Subtle pickup hitbox so small battery is effortless to grab
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.16, 0.18),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      g.add(hit);

      const entry = this.interactables.register({
        id: loc.id,
        mesh: g,
        label: '[E] Take Vintage Battery (+1 Spare)',
        onInteract: () => {
          g.visible = false;
          entry.enabled = false;
          this.survival.addSpareBattery(1);
        },
      });
    }
  }

  _placeTinctures() {
    const locations = [
      { id: 'tinc_bedroom', pos: new THREE.Vector3(-1.26, 0.94, 2.66) },
      { id: 'tinc_study', pos: new THREE.Vector3(-7.12, 0.99, -20.82) },
      { id: 'tinc_dining', pos: new THREE.Vector3(9.65, -3.6 + 0.98, -4.22) },
    ];

    const glassMat = new THREE.MeshStandardMaterial({
      color: '#5ec9a8',
      emissive: '#227a61',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.85,
      roughness: 0.18,
    });
    const corkMat = new THREE.MeshStandardMaterial({ color: '#6b4c32', roughness: 0.9 });

    for (const loc of locations) {
      const g = new THREE.Group();
      g.position.copy(loc.pos);
      this.group.add(g);

      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.13, 12), glassMat);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.04, 10), glassMat);
      neck.position.y = 0.08;
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.013, 0.025, 8), corkMat);
      cork.position.y = 0.105;
      g.add(bottle, neck, cork);

      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.22, 0.18),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      g.add(hit);

      const entry = this.interactables.register({
        id: loc.id,
        mesh: g,
        label: '[E] Take Calming Tincture Vial ([Q] +Sanity)',
        onInteract: () => {
          g.visible = false;
          entry.enabled = false;
          this.survival.addTincture(1);
        },
      });
    }
  }

  _registerSafeLights() {
    // 1. Bedroom Bedside Oil Lamp
    this.survival.registerSafeLight(
      new THREE.Vector3(-3.12, 0, -0.95),
      3.3,
      () => this.bedroom.bedsideLampEntry?.enabled && this.lighting.blackoutTimer <= 0
    );
    // 2. Blackwood Library Emerald Banker's Lamp
    this.survival.registerSafeLight(
      new THREE.Vector3(-6.1, 0, -10.8),
      3.9,
      () => this.lighting.blackoutTimer <= 0
    );
    // 3. Grand Foyer Chandelier Center
    this.survival.registerSafeLight(
      new THREE.Vector3(8.2, -3.6, -11.4),
      4.2,
      () => this.lighting.blackoutTimer <= 0
    );
    // 4. Dining Hall Lit Vigil Candelabras
    this.survival.registerSafeLight(
      new THREE.Vector3(9.0, -3.6, -4.55),
      3.8,
      () => this.puzzle.candlesLit.size >= 1
    );
    // 5. Moonlit Sanctum Chapel Stained-Glass Rose Window
    this.survival.registerSafeLight(
      new THREE.Vector3(0, 0, -27.2),
      4.4,
      () => true
    );
  }
}
