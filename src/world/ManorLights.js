import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Populates every connected wing of Blackwood Manor with authentic, somewhat dim
 * Victorian 3D light fixtures (pendant lamps, brass wall sconces, caged industrial
 * cellar lamps, chapel candle sconces) and interactive brass wall light switches
 * that react dynamically to paranormal entities, sounds, cold spots, and storms.
 */
export class ManorLights {
  constructor(scene, textures, lighting, interactables, ui) {
    this.scene = scene;
    this.tex = textures.materials;
    this.lighting = lighting;
    this.interactables = interactables;
    this.ui = ui;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this._buildBedroomLights();
    this._buildGalleryAndStairLights();
    this._buildLibraryLights();
    this._buildStudyLights();
    this._buildGrandFoyerLights();
    this._buildDiningHallLights();
    this._buildCellarExtraLights();
    this._buildSanctumChapelLights();
  }

  /**
   * Builds a hanging Victorian wrought-iron & frosted-glass ceiling pendant lamp.
   */
  _addCeilingPendant({
    x, ceilY, z,
    drop = 0.65,
    color = '#ff9c48',
    intensity = 2.0,
    distance = 9.0,
    roomId = 'mansion',
    shadeColor = '#2a221c',
    flickerSpeed = 6.2,
    flickerDepth = 0.24,
  }) {
    const g = new THREE.Group();
    g.position.set(x, ceilY, z);
    this.group.add(g);

    // Ceiling rosette & drop chain
    const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.05, 12), this.tex.rustedIron);
    rosette.position.y = -0.025;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, drop, 8), this.tex.rustedIron);
    rod.position.y = -drop / 2;

    // Antique lampshade cone
    const shadeMat = new THREE.MeshStandardMaterial({
      color: shadeColor,
      roughness: 0.55,
      metalness: 0.45,
      side: THREE.DoubleSide,
    });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 14, 1, true), shadeMat);
    shade.position.y = -drop + 0.03;

    // Glowing dim Edison filament bulb
    const bulbMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), bulbMat);
    bulb.position.y = -drop - 0.03;

    g.add(rosette, rod, shade, bulb);

    const light = new THREE.PointLight(color, intensity, distance, 1.75);
    light.position.set(0, -drop - 0.14, 0);
    g.add(light);

    return this.lighting.registerFlickerLight(light, intensity, {
      flickerSpeed,
      flickerDepth,
      bulbMesh: bulb,
      roomId,
      kind: 'electric',
    });
  }

  /**
   * Builds a tarnished brass Victorian wall sconce with glowing glass globe.
   */
  _addWallSconce({
    x, y, z, rotY = 0,
    color = '#ff9842',
    intensity = 1.65,
    distance = 7.8,
    roomId = 'mansion',
    kind = 'electric',
  }) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.group.add(g);

    // Ornate wall backplate & curved brass arm (projects along local +Z)
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.03), this.tex.tarnishedBrass);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.16), this.tex.tarnishedBrass);
    arm.position.set(0, -0.02, 0.09);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.03, 0.05, 10), this.tex.tarnishedBrass);
    cup.position.set(0, 0.02, 0.16);

    const bulbMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.45,
      transparent: true,
      opacity: 0.92,
      roughness: 0.25,
    });
    const globe = new THREE.Mesh(
      kind === 'flame' ? new THREE.ConeGeometry(0.028, 0.10, 8) : new THREE.SphereGeometry(0.062, 10, 10),
      bulbMat
    );
    globe.position.set(0, kind === 'flame' ? 0.11 : 0.09, 0.16);

    g.add(plate, arm, cup, globe);

    const light = new THREE.PointLight(color, intensity, distance, 1.8);
    light.position.set(0, 0.12, 0.28);
    g.add(light);

    return this.lighting.registerFlickerLight(light, intensity, {
      flickerSpeed: kind === 'flame' ? 9.5 + Math.random() * 3 : 6.0 + Math.random() * 3.5,
      flickerDepth: kind === 'flame' ? 0.30 : 0.22,
      bulbMesh: globe,
      roomId,
      kind,
    });
  }

  /**
   * Builds an interactive vintage brass wall light switch for a room.
   */
  _addWallSwitch({ id, roomId, label, x, y, z, rotY, entries }) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.group.add(g);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.02), this.tex.tarnishedBrass);
    const toggle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.045, 0.035), this.tex.darkSteel);
    toggle.position.set(0, 0, 0.02);
    toggle.rotation.x = -0.35;
    g.add(plate, toggle);

    // Comfortable invisible hitbox so small switch is effortless to click
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.28, 0.12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.z = 0.04;
    g.add(hit);

    // Combine newly created fixtures + any existing room fixtures registered earlier (e.g. hall sconces)
    const allRoomLights = this.lighting.flickerLights.filter((e) => e.roomId === roomId && e.kind === 'electric');
    const merged = Array.from(new Set([...entries, ...allRoomLights]));
    this.lighting.registerRoomSwitch(roomId, merged, toggle);

    this.interactables.register({
      id,
      mesh: g,
      range: 2.3,
      getLabel: () => {
        const sw = this.lighting.roomSwitches.get(roomId);
        return sw && sw.enabled
          ? `[E] Switch Off ${label} Lights`
          : `[E] Switch On ${label} Lights`;
      },
      onInteract: () => {
        const isOn = this.lighting.toggleRoomLights(roomId, null, new THREE.Vector3(x, y, z));
        this.ui.showToast(`${label} lights switched ${isOn ? 'ON (dim)' : 'OFF'}.`);
      },
    });
  }

  // ---- ROOM-BY-ROOM DIM ANTIQUE FIXTURES ----

  _buildBedroomLights() {
    const entries = [
      this._addCeilingPendant({
        x: 0.0, ceilY: 3.5, z: 0.1,
        drop: 0.56, color: '#ff9b45', intensity: 1.75, distance: 8.6,
        roomId: 'bedroom', flickerDepth: 0.26,
      }),
      this._addWallSconce({
        x: 3.54, y: 2.15, z: -1.85, rotY: -Math.PI / 2,
        color: '#ff9440', intensity: 1.45, distance: 6.8, roomId: 'bedroom',
      }),
    ];
    this._addWallSwitch({
      id: 'switch_bedroom', roomId: 'bedroom', label: 'Bedroom',
      x: 0.96, y: 1.38, z: -3.15, rotY: 0, entries,
    });
  }

  _buildGalleryAndStairLights() {
    const entries = [
      this._addCeilingPendant({
        x: 0.0, ceilY: 4.2, z: -9.2,
        drop: 0.62, color: '#ff9640', intensity: 1.95, distance: 9.2,
        roomId: 'gallery', flickerDepth: 0.28,
      }),
      this._addCeilingPendant({
        x: 0.0, ceilY: 4.2, z: -16.8,
        drop: 0.62, color: '#ff9640', intensity: 1.95, distance: 9.2,
        roomId: 'gallery', flickerDepth: 0.28,
      }),
      // Sweeping Grand Staircase dim brass landing sconce
      this._addWallSconce({
        x: 4.2, y: -0.32, z: -16.25, rotY: 0,
        color: '#ff9c48', intensity: 2.35, distance: 9.5, roomId: 'gallery',
      }),
    ];
    this._addWallSwitch({
      id: 'switch_gallery', roomId: 'gallery', label: 'Upper Gallery',
      x: -1.94, y: 1.38, z: -4.05, rotY: Math.PI / 2, entries,
    });
  }

  _buildLibraryLights() {
    const entries = [
      this._addCeilingPendant({
        x: -6.2, ceilY: 4.2, z: -10.8,
        drop: 0.72, color: '#ffa352', intensity: 2.25, distance: 10.5,
        roomId: 'library', shadeColor: '#1b3827',
      }),
      this._addWallSconce({
        x: -10.32, y: 2.2, z: -8.35, rotY: Math.PI / 2,
        color: '#ff9842', intensity: 1.55, distance: 7.5, roomId: 'library',
      }),
      this._addWallSconce({
        x: -3.55, y: 2.2, z: -7.46, rotY: Math.PI,
        color: '#ff9842', intensity: 1.55, distance: 7.5, roomId: 'library',
      }),
    ];
    this._addWallSwitch({
      id: 'switch_library', roomId: 'library', label: 'Library',
      x: -2.21, y: 1.38, z: -9.85, rotY: -Math.PI / 2, entries,
    });
  }

  _buildStudyLights() {
    const entries = [
      this._addCeilingPendant({
        x: -6.2, ceilY: 4.2, z: -18.8,
        drop: 0.68, color: '#c4d9a8', intensity: 2.15, distance: 10.0,
        roomId: 'study', shadeColor: '#1d2e28',
      }),
      this._addWallSconce({
        x: -10.32, y: 2.15, z: -20.55, rotY: Math.PI / 2,
        color: '#ff9a46', intensity: 1.65, distance: 7.5, roomId: 'study',
      }),
    ];
    this._addWallSwitch({
      id: 'switch_study', roomId: 'study', label: 'Study',
      x: -2.21, y: 1.38, z: -17.25, rotY: -Math.PI / 2, entries,
    });
  }

  _buildGrandFoyerLights() {
    const entries = [
      this._addWallSconce({
        x: 10.50, y: -1.35, z: -9.55, rotY: -Math.PI / 2,
        color: '#ff9842', intensity: 2.2, distance: 9.2, roomId: 'foyer',
      }),
      this._addWallSconce({
        x: 10.50, y: -1.35, z: -13.65, rotY: -Math.PI / 2,
        color: '#ff9842', intensity: 2.2, distance: 9.2, roomId: 'foyer',
      }),
    ];
    this._addWallSwitch({
      id: 'switch_foyer', roomId: 'foyer', label: 'Grand Foyer Sconces',
      x: 7.35, y: -2.22, z: -16.34, rotY: 0, entries,
    });
  }

  _buildDiningHallLights() {
    const entries = [
      this._addCeilingPendant({
        x: 9.0, ceilY: 0.4, z: -4.55,
        drop: 0.86, color: '#ff9742', intensity: 2.55, distance: 11.0,
        roomId: 'dining', shadeColor: '#2d1a16', flickerDepth: 0.25,
      }),
      this._addWallSconce({
        x: 7.35, y: -1.45, z: -1.26, rotY: Math.PI,
        color: '#ff9440', intensity: 1.55, distance: 7.5, roomId: 'dining',
      }),
      this._addWallSconce({
        x: 10.65, y: -1.45, z: -1.26, rotY: Math.PI,
        color: '#ff9440', intensity: 1.55, distance: 7.5, roomId: 'dining',
      }),
    ];
    this._addWallSwitch({
      id: 'switch_dining', roomId: 'dining', label: 'Dining Hall',
      x: 7.35, y: -2.22, z: -7.58, rotY: 0, entries,
    });
  }

  _buildCellarExtraLights() {
    // Damp flickering bulkhead lamps inside the West & East brick cellar arches
    this._addWallSconce({
      x: 5.46, y: -1.45, z: -23.6, rotY: Math.PI / 2,
      color: '#ff9130', intensity: 1.85, distance: 8.2, roomId: 'cellar',
    });
    this._addWallSconce({
      x: 12.54, y: -1.45, z: -20.8, rotY: -Math.PI / 2,
      color: '#ff9130', intensity: 1.85, distance: 8.2, roomId: 'cellar',
    });
  }

  _buildSanctumChapelLights() {
    // 4 Dim Gothic Pillar Candle Sconces lining the Moonlit Sanctum Chapel nave
    const spots = [
      [-3.94, 2.2, -24.0, Math.PI / 2],
      [3.94, 2.2, -24.0, -Math.PI / 2],
      [-3.94, 2.2, -26.5, Math.PI / 2],
      [3.94, 2.2, -26.5, -Math.PI / 2],
    ];
    for (const [x, y, z, ry] of spots) {
      this._addWallSconce({
        x, y, z, rotY: ry,
        color: '#ffab52', intensity: 1.75, distance: 8.0,
        roomId: 'chapel', kind: 'flame',
      });
    }
  }
}
