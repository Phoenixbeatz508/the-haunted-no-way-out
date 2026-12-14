import * as THREE from '../../vendor/three/three.module.min.js';
import { LORE_NOTES } from '../puzzle/EscapePuzzle.js';

/**
 * Builds the central Blackwood Manor Upper Gallery & Grand Foyer hub with
 * REAL walkable doorway openings into all connected mansion wings:
 * - West Door A (Z = -10.8): The Blackwood Library
 * - West Door B (Z = -18.2): Dr. Mercer's Study (bolted from inside; opened via Library Secret Passage!)
 * - North Gate  (Z = -22.4): The Moonlit Sanctum Chapel (powered by Cellar 240V Breaker)
 * - Grand Foyer South Door (X = 8.4, Z = -7.6, Y = -3.6): Abandoned Dining Hall
 * - Grand Foyer North Door (X = 8.4, Z = -16.4, Y = -3.6): Boarded Underground Cellar Tunnels
 * - Grand Foyer East Doors (X = 10.5, Z = -11.6, Y = -3.6): Sealed Great Front Mansion Doors
 */
export class MansionWing {
  constructor(scene, textures, lighting, player, interactables, puzzle, audio, ui) {
    this.scene = scene;
    this.tex = textures.materials;
    this.lighting = lighting;
    this.player = player;
    this.interactables = interactables;
    this.puzzle = puzzle;
    this.audio = audio;
    this.ui = ui;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.chandelierPivot = null;
    this.sconces = [];
    this.hallPortraits = [];
    this.sanctumIndicatorMat = null;
    this.sanctumLight = null;
    this.frontChainsGroup = null;
    this.frontLeftPivot = null;
    this.frontRightPivot = null;
    this.studyBoltMesh = null;

    this._buildUpperGallery();
    this._buildStealthAlcove();
    this._buildGrandFoyerAndStairs();
    this._buildSanctumGateDoor();
    this._buildHallPropsAndSconces();
    this._registerElevationAndCarpet();
    this._hookPuzzleCallbacks();
  }

  _addBox(w, h, d, mat, x, y, z, { cast = true, receive = true, parent = this.group } = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }

  _buildUpperGallery() {
    const len = 19.2;
    const midZ = -12.8;
    const H = 4.2;

    // Hallway floorboards
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.2, len), this.tex.hallFloor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, midZ);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Ornate crimson runner carpet down the center
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.55, len - 0.8), this.tex.runner);
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.008, midZ);
    runner.receiveShadow = true;
    this.group.add(runner);

    // High gothic ceiling with heavy cross-beams
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(4.2, len), this.tex.plaster);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, H, midZ);
    this.group.add(ceil);

    for (let z = -4.6; z >= -21.5; z -= 2.8) {
      this._addBox(4.1, 0.24, 0.22, this.tex.weatheredWood, 0, H - 0.12, z, { cast: false });
    }

    // ---- WEST GALLERY WALL (X = -2.0) WITH TWO REAL DOORWAYS: Library (-10.8) & Study (-18.2) ----
    // Strip 1: Z in [-10.16, -3.2] (len 6.96, center -6.68)
    this._buildWallStrip(6.96, H, -2.0, -6.68, Math.PI / 2);
    // Strip 2: Z in [-17.56, -11.44] (len 6.12, center -14.50)
    this._buildWallStrip(6.12, H, -2.0, -14.50, Math.PI / 2);
    // Strip 3: Z in [-22.4, -18.84] (len 3.56, center -20.62)
    this._buildWallStrip(3.56, H, -2.0, -20.62, Math.PI / 2);

    // Headers above Library & Study doorways
    for (const dz of [-10.8, -18.2]) {
      const hdr = new THREE.Mesh(new THREE.PlaneGeometry(1.28, H - 2.42), this.tex.hallWallpaper);
      hdr.rotation.y = Math.PI / 2;
      hdr.position.set(-2.0, 2.42 + (H - 2.42) / 2, dz);
      this.group.add(hdr);
    }

    // West wall colliders (leaving exact doorway gaps at [-11.44..-10.16] and [-18.84..-17.56])
    this.player.addCollider({ minX: -2.26, maxX: -1.96, minZ: -10.16, maxZ: -3.2 });
    this.player.addCollider({ minX: -2.26, maxX: -1.96, minZ: -17.56, maxZ: -11.44 });
    this.player.addCollider({ minX: -2.26, maxX: -1.96, minZ: -22.6, maxZ: -18.84 });

    // Hinged Walkable Door A: The Blackwood Library (X = -2.0, Z = -10.8)
    this._buildGalleryWestDoor({
      id: 'library_door',
      zCenter: -10.8,
      name: 'The Blackwood Library',
      boltedFromInside: false,
    });

    // Hinged Walkable Door B: Dr. Mercer's Study (X = -2.0, Z = -18.2, bolted from inside!)
    this._buildGalleryWestDoor({
      id: 'study_door',
      zCenter: -18.2,
      name: "Dr. Mercer's Study",
      boltedFromInside: true,
    });

    // ---- SOUTH CORRIDOR END WALL (Z = -3.2 outside bedroom) ----
    this._buildWallStrip(1.38, H, -1.31, -3.24, Math.PI);
    this._buildWallStrip(1.38, H, 1.31, -3.24, Math.PI);
    const doorOver = new THREE.Mesh(new THREE.PlaneGeometry(1.26, H - 2.38), this.tex.hallWallpaper);
    doorOver.rotation.y = Math.PI;
    doorOver.position.set(0, 2.38 + (H - 2.38) / 2, -3.24);
    this.group.add(doorOver);
    this.player.addCollider({ minX: -2.1, maxX: -0.62, minZ: -3.45, maxZ: -3.12 });
    this.player.addCollider({ minX: 0.62, maxX: 2.1, minZ: -3.45, maxZ: -3.12 });

    // ---- EAST GALLERY WALL SEGMENTS (leaving Alcove [-7.6..-5.6] and Grand Foyer Balcony [-16.2..-7.8] open) ----
    this._buildWallStrip(2.4, H, 2.0, -4.4, -Math.PI / 2);
    this.player.addCollider({ minX: 1.96, maxX: 2.3, minZ: -5.6, maxZ: -3.2 });

    this._buildWallStrip(6.2, H, 2.0, -19.3, -Math.PI / 2);
    this.player.addCollider({ minX: 1.96, maxX: 2.3, minZ: -22.5, maxZ: -16.2 });

    // ---- NORTH END WALL (Z = -22.4) WITH SANCTUM CHAPEL DOORWAY OPENING (X in [-0.70, +0.70]) ----
    this._buildWallStrip(1.30, H, -1.35, -22.4, 0);
    this._buildWallStrip(1.30, H, 1.35, -22.4, 0);
    const northHdr = new THREE.Mesh(new THREE.PlaneGeometry(1.40, H - 2.50), this.tex.hallWallpaper);
    northHdr.position.set(0, 2.50 + (H - 2.50) / 2, -22.4);
    this.group.add(northHdr);
    this.player.addCollider({ minX: -2.2, maxX: -0.70, minZ: -22.62, maxZ: -22.25 });
    this.player.addCollider({ minX: 0.70, maxX: 2.2, minZ: -22.62, maxZ: -22.25 });
  }

  _buildGalleryWestDoor({ id, zCenter, name, boltedFromInside }) {
    // Frame casing around X = -2.08 doorway
    this._addBox(0.24, 2.48, 0.12, this.tex.darkWood, -2.08, 1.24, zCenter - 0.66);
    this._addBox(0.24, 2.48, 0.12, this.tex.darkWood, -2.08, 1.24, zCenter + 0.66);
    this._addBox(0.26, 0.14, 1.44, this.tex.darkWood, -2.08, 2.46, zCenter);

    // Door pivot at north jamb (z = zCenter - 0.62) swinging WEST into the room (-X)
    const pivot = new THREE.Group();
    pivot.position.set(-2.08, 0, zCenter - 0.62);
    this.group.add(pivot);

    const panel = this._addBox(0.08, 2.38, 1.24, this.tex.weatheredWood, 0, 1.19, 0.62, { parent: pivot });
    // Brass handles both sides
    const hEast = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), this.tex.tarnishedBrass);
    hEast.position.set(0.075, 1.04, 1.08);
    const hWest = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), this.tex.tarnishedBrass);
    hWest.position.set(-0.075, 1.04, 1.08);
    pivot.add(hEast, hWest);
    // Brass nameplate plaque on hallway side
    this._addBox(0.02, 0.10, 0.36, this.tex.tarnishedBrass, 0.055, 1.66, 0.62, { cast: false, parent: pivot });

    // Iron deadbolt bar on the INSIDE (west side) of Study Door
    let boltMesh = null;
    if (boltedFromInside) {
      boltMesh = this._addBox(0.05, 0.06, 0.34, this.tex.rustedIron, -0.07, 1.22, 1.06, { parent: pivot });
      this.studyBoltMesh = boltMesh;
    }

    const collider = this.player.addCollider({
      id: `${id}_collider`,
      minX: -2.26,
      maxX: -1.94,
      minZ: zCenter - 0.64,
      maxZ: zCenter + 0.64,
      enabled: true,
    });

    let isOpen = false;
    this.interactables.register({
      id,
      mesh: pivot,
      getLabel: () => {
        if (boltedFromInside && !this.puzzle.studyShortcutUnbolted) {
          if (this.player.position.x < -2.1) {
            return `[E] Unbolt ${name} Shortcut Door`;
          }
          return `[E] ${name} (Bolted From Inside)`;
        }
        return isOpen ? `[E] Close ${name} Door` : `[E] Open ${name} Door`;
      },
      onInteract: () => {
        const pos = new THREE.Vector3(-2.08, 1.2, zCenter);
        if (boltedFromInside && !this.puzzle.studyShortcutUnbolted) {
          if (this.player.position.x >= -2.1) {
            this.audio.playLockedRattle(pos);
            this.ui.showToast("The Study door is deadbolted from the inside. Look for a secret passage through the Library.");
            return;
          }
          // Player reached the inside via the Library secret passage! Unbolt shortcut!
          this.puzzle.studyShortcutUnbolted = true;
          if (boltMesh) boltMesh.visible = false;
          this.audio.playHeavyUnlock(pos);
          this.ui.showToast("Unbolted Dr. Mercer's Study door! Shortcut to the Upper Gallery is now open.");
        }

        isOpen = !isOpen;
        this.audio.playCreak(0.28, 195, pos);
        collider.enabled = !isOpen;
        // Swing into room (-X): local z=+0.62 rotated by -1.62 rad => x' = 0.62*sin(-1.62) = -0.62!
        this.interactables.animateRotate(`${id}_anim`, pivot, 'y', isOpen ? -1.62 : 0, 0.85);
      },
    });
  }

  _buildWallStrip(width, height, x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.group.add(g);

    const wainH = 1.08;
    const low = new THREE.Mesh(new THREE.PlaneGeometry(width, wainH), this.tex.wainscot);
    low.position.y = wainH / 2;
    low.receiveShadow = true;
    g.add(low);

    const high = new THREE.Mesh(new THREE.PlaneGeometry(width, height - wainH), this.tex.hallWallpaper);
    high.position.y = wainH + (height - wainH) / 2;
    high.receiveShadow = true;
    g.add(high);

    this._addBox(width, 0.08, 0.06, this.tex.darkWood, 0, wainH, 0.03, { cast: false, parent: g });
    this._addBox(width, 0.14, 0.12, this.tex.darkWood, 0, height - 0.07, 0.06, { cast: false, parent: g });
  }

  _buildStealthAlcove() {
    const alc = new THREE.Group();
    this.group.add(alc);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.0), this.tex.woodFloor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(2.65, 0, -6.6);
    floor.receiveShadow = true;
    alc.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.0), this.tex.plaster);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(2.65, 3.2, -6.6);
    alc.add(ceil);

    this._buildWallStrip(2.0, 3.2, 3.28, -6.6, -Math.PI / 2);
    this._buildWallStrip(1.3, 3.2, 2.64, -5.6, Math.PI);
    this._buildWallStrip(1.3, 3.2, 2.64, -7.6, 0);

    this._addBox(0.08, 3.1, 0.42, this.tex.blanket, 2.02, 1.55, -5.82, { parent: alc });
    this._addBox(0.08, 3.1, 0.42, this.tex.blanket, 2.02, 1.55, -7.38, { parent: alc });
    this._addBox(0.14, 1.0, 2.0, this.tex.darkWood, 2.02, 3.7, -6.6, { cast: false, parent: alc });

    this.player.addCollider({ minX: 3.22, maxX: 3.55, minZ: -7.7, maxZ: -5.5 });
    this.player.addCollider({ minX: 1.98, maxX: 3.4, minZ: -5.66, maxZ: -5.45 });
    this.player.addCollider({ minX: 1.98, maxX: 3.4, minZ: -7.75, maxZ: -7.54 });

    this.player.hidingZones.push({
      minX: 2.15,
      maxX: 3.22,
      minZ: -7.52,
      maxZ: -5.68,
      checkClosed: () => !this.player.flashlightOn || this.player.isCrouching,
    });
  }

  _buildGrandFoyerAndStairs() {
    const foyerW = 8.6;
    const foyerD = 8.8;
    const midX = 6.3;
    const midZ = -12.0;
    const lowerY = -3.6;
    const ceilY = 4.4;
    const wallH = ceilY - lowerY; // 8.0m

    // Lower Grand Foyer weathered checkered marble floor
    const lowerFloor = new THREE.Mesh(new THREE.PlaneGeometry(foyerW, foyerD), this.tex.checkeredFloor);
    lowerFloor.rotation.x = -Math.PI / 2;
    lowerFloor.position.set(midX, lowerY, midZ);
    lowerFloor.receiveShadow = true;
    this.group.add(lowerFloor);

    // High vaulted foyer ceiling
    const foyerCeil = new THREE.Mesh(new THREE.PlaneGeometry(foyerW + 0.4, foyerD + 0.4), this.tex.plaster);
    foyerCeil.rotation.x = Math.PI / 2;
    foyerCeil.position.set(midX, ceilY, midZ);
    this.group.add(foyerCeil);

    // ---- SOUTH FOYER WALL (Z = -7.6) WITH DINING HALL DOORWAY (X in [7.76, 9.04], Y in [-3.6, -1.10]) ----
    const addFoyerWall = (w, h, x, y, z, rotY) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.tex.hallWallpaper);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      m.receiveShadow = true;
      this.group.add(m);
    };
    // South wall segments (facing North -Z => rotY = Math.PI? Wait: default Plane faces +Z! Inside foyer Z < -7.6 so South wall at Z=-7.6 must face -Z => rotY = Math.PI!)
    // Wait: let's keep DoubleSide on foyer outer wall segments OR exact facing:
    // South wall at Z=-7.6 faces North (-Z) -> rotY = Math.PI!
    addFoyerWall(5.76, wallH, 4.88, lowerY + wallH / 2, -7.6, Math.PI);
    addFoyerWall(1.56, wallH, 9.82, lowerY + wallH / 2, -7.6, Math.PI);
    addFoyerWall(1.28, 5.50, 8.40, 1.65, -7.6, Math.PI);

    // North wall at Z=-16.4 faces South (+Z) -> rotY = 0!
    // Doorway to Underground Cellar Tunnels: X in [7.76, 9.04], Y in [-3.6, -1.15]
    addFoyerWall(5.76, wallH, 4.88, lowerY + wallH / 2, -16.4, 0);
    addFoyerWall(1.56, wallH, 9.82, lowerY + wallH / 2, -16.4, 0);
    addFoyerWall(1.28, 5.55, 8.40, 1.625, -16.4, 0);

    // East Foyer Wall at X=10.6 faces West (-X) -> rotY = -Math.PI / 2
    addFoyerWall(foyerD, wallH, 10.6, lowerY + wallH / 2, midZ, -Math.PI / 2);

    // Lower West wall beneath balcony
    const underBalc = new THREE.Mesh(new THREE.PlaneGeometry(foyerD, 3.6), this.tex.wainscot);
    underBalc.position.set(2.0, -1.8, midZ);
    underBalc.rotation.y = Math.PI / 2;
    underBalc.receiveShadow = true;
    this.group.add(underBalc);

    // Tall gothic columns
    for (const [cx, cz] of [[2.1, -7.8], [2.1, -13.4], [2.1, -16.1], [10.3, -7.9], [10.3, -16.1]]) {
      this._addBox(0.32, wallH, 0.32, this.tex.darkWood, cx, lowerY + wallH / 2, cz, { cast: false });
    }

    // ---- UPPER BALCONY BALUSTRADE RAILING ----
    this._addBox(0.12, 0.10, 5.9, this.tex.darkWood, 2.02, 1.02, -10.55);
    this._addBox(0.14, 0.14, 5.9, this.tex.darkWood, 2.02, 0.07, -10.55);
    for (let z = -7.9; z >= -13.3; z -= 0.42) {
      const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.96, 8), this.tex.darkWood);
      bal.position.set(2.02, 0.54, z);
      bal.castShadow = true;
      this.group.add(bal);
    }
    this.player.addCollider({ minX: 1.94, maxX: 2.22, minZ: -13.55, maxZ: -7.55, minY: -0.5, maxY: 3.0 });

    // ---- PLAYABLE SWEEPING GRAND STAIRCASE (X: 2.1 -> 6.4, Z: -16.0..-13.6, Y: 0 -> -3.6) ----
    const steps = 18;
    const stairStartX = 2.1;
    const stairEndX = 6.4;
    const stepW = (stairEndX - stairStartX) / steps;
    const stepH = 3.6 / steps;
    for (let i = 0; i < steps; i++) {
      const sx = stairStartX + (i + 0.5) * stepW;
      const sy = -(i + 1) * stepH;
      this._addBox(stepW + 0.04, stepH + 0.12, 2.36, this.tex.darkWood, sx, sy + stepH * 0.45, -14.8, { cast: false });
      this._addBox(stepW + 0.02, 0.02, 1.35, this.tex.blanket, sx, sy + stepH + 0.015, -14.8, { cast: false });
    }
    const railLen = Math.hypot(stairEndX - stairStartX, 3.6);
    const stairRail = this._addBox(railLen, 0.12, 0.12, this.tex.darkWood, 4.25, -0.82, -13.62);
    stairRail.rotation.z = -Math.atan2(3.6, stairEndX - stairStartX);

    // ---- FOYER PERIMETER COLLIDERS (leaving exact doorways at X in [7.76, 9.04] on South & North walls!) ----
    // Lower under-balcony drop wall
    this.player.addCollider({ minX: 1.9, maxX: 6.22, minZ: -13.62, maxZ: -7.5, minY: -4.2, maxY: -0.4 });
    // Stair South guardrail
    this.player.addCollider({ minX: 2.05, maxX: 6.35, minZ: -13.68, maxZ: -13.45 });
    // Foyer North wall (around Cellar doorway [7.76..9.04])
    this.player.addCollider({ minX: 2.0, maxX: 7.76, minZ: -16.65, maxZ: -16.22 });
    this.player.addCollider({ minX: 9.04, maxX: 10.9, minZ: -16.65, maxZ: -16.22 });
    // Foyer South wall (around Dining Hall doorway [7.76..9.04])
    this.player.addCollider({ minX: 5.4, maxX: 7.76, minZ: -7.75, maxZ: -7.42, minY: -4.2, maxY: -0.4 });
    this.player.addCollider({ minX: 9.04, maxX: 10.9, minZ: -7.75, maxZ: -7.42, minY: -4.2, maxY: -0.4 });
    // Foyer East wall
    this.player.addCollider({ minX: 10.42, maxX: 10.9, minZ: -16.6, maxZ: -7.35 });

    // ---- HINGED DOOR D: DINING HALL (South Foyer Z=-7.6, X=8.4, Y=-3.6) ----
    this._buildDiningHallDoor(lowerY);

    // ---- HINGED DOOR E: BOARDED CELLAR TUNNELS (North Foyer Z=-16.4, X=8.4, Y=-3.6) ----
    this._buildCellarDoor(lowerY);

    // ---- SWAYING WROUGHT-IRON CHANDELIER ----
    const chandPivot = new THREE.Group();
    chandPivot.position.set(6.8, ceilY, -11.4);
    this.group.add(chandPivot);
    this.chandelierPivot = chandPivot;

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.1, 8), this.tex.rustedIron);
    chain.position.y = -1.55;
    chandPivot.add(chain);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.055, 10, 28), this.tex.rustedIron);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -3.1;
    chandPivot.add(ring);

    const candleMat = new THREE.MeshStandardMaterial({
      color: '#ffcf86',
      emissive: '#ff8a2a',
      emissiveIntensity: 1.6,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), candleMat);
      bulb.position.set(Math.cos(a) * 1.15, -2.95, Math.sin(a) * 1.15);
      chandPivot.add(bulb);
    }

    const chandLight = new THREE.PointLight('#ff9a42', 8.2, 17, 1.5);
    chandLight.position.set(0, -3.2, 0);
    chandPivot.add(chandLight);
    this.lighting.registerFlickerLight(chandLight, 8.2, {
      flickerSpeed: 4.5,
      flickerDepth: 0.24,
      roomId: 'foyer',
      kind: 'flame',
    });

    // ---- GREAT FRONT MANSION DOORS (East Foyer Wall X=10.5, Y=-3.6, Z=-11.6) ----
    const frontFrame = new THREE.Group();
    frontFrame.position.set(10.52, lowerY, -11.6);
    this.group.add(frontFrame);

    // Double hinged grand oak doors
    this.frontLeftPivot = new THREE.Group();
    this.frontLeftPivot.position.set(0, 0, -1.24);
    frontFrame.add(this.frontLeftPivot);
    this._addBox(0.16, 3.6, 1.24, this.tex.darkWood, 0, 1.8, 0.62, { parent: this.frontLeftPivot });

    this.frontRightPivot = new THREE.Group();
    this.frontRightPivot.position.set(0, 0, 1.24);
    frontFrame.add(this.frontRightPivot);
    this._addBox(0.16, 3.6, 1.24, this.tex.darkWood, 0, 1.8, -0.62, { parent: this.frontRightPivot });

    // Iron seal chains (shatter when Sanctum Altar is activated!)
    this.frontChainsGroup = new THREE.Group();
    frontFrame.add(this.frontChainsGroup);
    const seal1 = this._addBox(0.10, 0.10, 2.35, this.tex.rustedIron, -0.11, 1.85, 0, { parent: this.frontChainsGroup });
    seal1.rotation.x = 0.28;
    const seal2 = this._addBox(0.10, 0.10, 2.35, this.tex.rustedIron, -0.11, 1.55, 0, { parent: this.frontChainsGroup });
    seal2.rotation.x = -0.28;
    const sealEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), this.tex.tarnishedBrass);
    sealEmblem.position.set(-0.14, 1.70, 0);
    this.frontChainsGroup.add(sealEmblem);

    this.interactables.register({
      id: 'great_front_doors',
      mesh: frontFrame,
      getLabel: () =>
        this.puzzle.sanctumAltarActivated
          ? '[E] Throw Open Great Front Doors — ESCAPE BLACKWOOD MANOR!'
          : '[E] Great Front Doors (Sealed — Break the Curse at Sanctum Altar)',
      onInteract: () => {
        const pos = new THREE.Vector3(10.4, lowerY + 1.6, -11.6);
        if (!this.puzzle.sanctumAltarActivated) {
          this.audio.playLockedRattle(pos);
          this.ui.showToast('Iron chains bind the Great Front Doors. Restore power & place the Blackwood Crest in the Sanctum Chapel.');
          return;
        }
        this.audio.playHeavyUnlock(pos);
        this.interactables.animateRotate('front_door_l', this.frontLeftPivot, 'y', 1.5, 1.2);
        this.interactables.animateRotate('front_door_r', this.frontRightPivot, 'y', -1.5, 1.2);
        this.puzzle.onManorEscaped();
        const endingId = this.puzzle.curseBanished ? 'purged' : 'escape';
        setTimeout(() => this.ui.showEndingScreen(endingId), 700);
      },
    });

    // ---- GRAND FOYER PEDESTAL WITH MANOR SEAL LEDGER ----
    const ped = new THREE.Group();
    ped.position.set(8.2, lowerY, -11.6);
    this.group.add(ped);
    this._addBox(0.68, 1.05, 0.68, this.tex.marble, 0, 0.525, 0, { parent: ped });
    const ledger = this._addBox(0.36, 0.06, 0.44, this.tex.blanket, 0, 1.08, 0, { parent: ped });
    this.player.addCollider({ minX: 7.82, maxX: 8.58, minZ: -11.98, maxZ: -11.22, minY: -4.2, maxY: -1.5 });

    this.interactables.register({
      id: 'foyer_ledger',
      mesh: ledger,
      label: '[E] Read Blackwood Manor Seal Ledger',
      onInteract: () => {
        this.audio.playPaperRustle();
        this.ui.openNote(LORE_NOTES.foyerLedger);
      },
    });
  }

  _buildDiningHallDoor(lowerY) {
    // South Foyer wall Z = -7.6, X = 8.40
    this._addBox(0.12, 2.52, 0.24, this.tex.darkWood, 7.74, lowerY + 1.26, -7.58);
    this._addBox(0.12, 2.52, 0.24, this.tex.darkWood, 9.06, lowerY + 1.26, -7.58);
    this._addBox(1.44, 0.14, 0.26, this.tex.darkWood, 8.40, lowerY + 2.52, -7.58);

    const pivot = new THREE.Group();
    pivot.position.set(7.78, lowerY, -7.58);
    this.group.add(pivot);

    this._addBox(1.24, 2.46, 0.08, this.tex.darkWood, 0.62, 1.23, 0, { parent: pivot });
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), this.tex.tarnishedBrass);
    handle.position.set(1.08, 1.08, -0.07);
    const handleBack = handle.clone();
    handleBack.position.z = 0.07;
    pivot.add(handle, handleBack);

    const collider = this.player.addCollider({
      id: 'dining_door_col',
      minX: 7.74,
      maxX: 9.06,
      minZ: -7.76,
      maxZ: -7.40,
      minY: -4.2,
      maxY: -0.4,
      enabled: true,
    });

    let open = false;
    this.interactables.register({
      id: 'dining_hall_door',
      mesh: pivot,
      getLabel: () => (open ? '[E] Close Dining Hall Door' : '[E] Open Dining Hall Door'),
      onInteract: () => {
        open = !open;
        this.audio.playCreak(0.28, 175, new THREE.Vector3(8.4, lowerY + 1.2, -7.6));
        collider.enabled = !open;
        // Swing south (+Z) into Dining Hall: local x=+0.62 rotated by -1.62 rad => z' = -0.62*sin(-1.62) = +0.62!
        this.interactables.animateRotate('dining_door_anim', pivot, 'y', open ? -1.62 : 0, 0.85);
      },
    });
  }

  _buildCellarDoor(lowerY) {
    // North Foyer wall Z = -16.4, X = 8.40 — initially sealed with wooden barricade planks!
    this._addBox(0.12, 2.48, 0.24, this.tex.darkWood, 7.74, lowerY + 1.24, -16.42);
    this._addBox(0.12, 2.48, 0.24, this.tex.darkWood, 9.06, lowerY + 1.24, -16.42);
    this._addBox(1.44, 0.14, 0.26, this.tex.darkWood, 8.40, lowerY + 2.48, -16.42);

    const pivot = new THREE.Group();
    pivot.position.set(7.78, lowerY, -16.42);
    this.group.add(pivot);

    this._addBox(1.24, 2.42, 0.08, this.tex.rustedIron, 0.62, 1.21, 0, { parent: pivot });
    // Iron rivets/bars
    this._addBox(1.16, 0.08, 0.11, this.tex.darkSteel, 0.62, 0.65, 0, { parent: pivot });
    this._addBox(1.16, 0.08, 0.11, this.tex.darkSteel, 0.62, 1.80, 0, { parent: pivot });

    // Wooden barricade planks nailed across the Foyer face (+Z)
    const planksGroup = new THREE.Group();
    planksGroup.position.set(8.40, lowerY, -16.32);
    this.group.add(planksGroup);
    const p1 = this._addBox(1.48, 0.16, 0.05, this.tex.crateWood, 0, 1.68, 0, { parent: planksGroup });
    p1.rotation.z = 0.09;
    const p2 = this._addBox(1.48, 0.16, 0.05, this.tex.crateWood, 0, 1.18, 0.01, { parent: planksGroup });
    p2.rotation.z = -0.07;
    const p3 = this._addBox(1.48, 0.16, 0.05, this.tex.crateWood, 0, 0.68, 0, { parent: planksGroup });
    p3.rotation.z = 0.05;

    const collider = this.player.addCollider({
      id: 'cellar_door_col',
      minX: 7.74,
      maxX: 9.06,
      minZ: -16.64,
      maxZ: -16.22,
      minY: -4.2,
      maxY: -0.4,
      enabled: true,
    });

    let open = false;
    const doorInteract = this.interactables.register({
      id: 'cellar_door',
      mesh: pivot,
      enabled: false,
      getLabel: () => (open ? '[E] Close Cellar Iron Door' : '[E] Open Underground Cellar Door'),
      onInteract: () => {
        open = !open;
        this.audio.playCreak(0.35, 130, new THREE.Vector3(8.4, lowerY + 1.2, -16.4));
        collider.enabled = !open;
        // Swing North (-Z) into Cellar Tunnels: local x=+0.62 rotated by +1.62 rad => z' = -0.62!
        this.interactables.animateRotate('cellar_door_anim', pivot, 'y', open ? 1.62 : 0, 0.95);
      },
    });

    const planksInteract = this.interactables.register({
      id: 'cellar_barricade',
      mesh: planksGroup,
      getLabel: () =>
        this.puzzle.inventory.hasItem('crowbar')
          ? '[E] Rip Off Cellar Barricade (Heavy Crowbar)'
          : '[E] Boarded Cellar Door (Requires Heavy Crowbar)',
      onInteract: () => {
        const pos = new THREE.Vector3(8.4, lowerY + 1.2, -16.32);
        if (!this.puzzle.inventory.hasItem('crowbar')) {
          this.audio.playLockedRattle(pos);
          this.ui.showToast('Thick nailed planks barricade the Cellar entrance. Find a Heavy Crowbar.');
          return;
        }
        this.puzzle.cellarUnboarded = true;
        planksGroup.visible = false;
        planksInteract.enabled = false;
        doorInteract.enabled = true;
        this.audio.playWoodBreak(pos);
        this.ui.showToast('You wrench the rotting planks off the Cellar door! Damp subterranean air rushes out...');
      },
    });
  }

  _buildSanctumGateDoor() {
    // North End of Upper Gallery (Z = -22.4, X = 0): Powered Iron Sanctum Chapel Gate
    this._addBox(0.14, 2.56, 0.24, this.tex.darkWood, -0.74, 1.28, -22.4);
    this._addBox(0.14, 2.56, 0.24, this.tex.darkWood, 0.74, 1.28, -22.4);
    this._addBox(1.62, 0.16, 0.26, this.tex.darkWood, 0, 2.54, -22.4);

    // Status lantern above gate (crimson while unpowered -> glowing emerald once 240V Cellar Power restored!)
    this.sanctumIndicatorMat = new THREE.MeshStandardMaterial({
      color: '#ff6b6b',
      emissive: '#b81d1d',
      emissiveIntensity: 1.8,
    });
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.22, 12), this.sanctumIndicatorMat);
    lantern.position.set(0, 2.86, -22.18);
    this.group.add(lantern);

    this.sanctumLight = new THREE.PointLight('#c93434', 3.5, 7.5, 1.6);
    this.sanctumLight.position.set(0, 2.82, -21.95);
    this.group.add(this.sanctumLight);

    // Hinged Sanctum Chapel Gate Pivot (opens North into Sanctum Chapel)
    const pivot = new THREE.Group();
    pivot.position.set(-0.68, 0, -22.4);
    this.group.add(pivot);

    this._addBox(1.36, 2.46, 0.09, this.tex.darkSteel, 0.68, 1.23, 0, { parent: pivot });
    // Gothic brass cross inlay
    this._addBox(0.08, 1.45, 0.11, this.tex.tarnishedBrass, 0.68, 1.38, 0, { parent: pivot });
    this._addBox(0.64, 0.08, 0.11, this.tex.tarnishedBrass, 0.68, 1.66, 0, { parent: pivot });

    const collider = this.player.addCollider({
      id: 'sanctum_gate_col',
      minX: -0.72,
      maxX: 0.72,
      minZ: -22.62,
      maxZ: -22.22,
      enabled: true,
    });

    let open = false;
    this.interactables.register({
      id: 'sanctum_chapel_gate',
      mesh: pivot,
      getLabel: () => {
        if (!this.puzzle.cellarPowerRestored) {
          return '[E] Sanctum Chapel Gate (Unpowered — Restore 240V in Cellar)';
        }
        return open ? '[E] Close Sanctum Chapel Gate' : '[E] Open Sanctum Chapel Gate';
      },
      onInteract: () => {
        const pos = new THREE.Vector3(0, 1.3, -22.4);
        if (!this.puzzle.cellarPowerRestored) {
          this.audio.playLockedRattle(pos);
          this.ui.showToast('The electromagnetic iron latch is dead. Restore 240V power in the Underground Cellar downstairs.');
          return;
        }
        open = !open;
        this.audio.playHeavyUnlock(pos);
        collider.enabled = !open;
        this.interactables.animateRotate('sanctum_gate_anim', pivot, 'y', open ? 1.65 : 0, 1.0);
      },
    });
  }

  _buildHallPropsAndSconces() {
    const table = new THREE.Group();
    table.position.set(-1.58, 0, -5.65);
    this.group.add(table);
    this._addBox(0.56, 0.05, 1.18, this.tex.darkWood, 0, 0.84, 0, { parent: table });
    for (const [lx, lz] of [[-0.22, -0.52], [0.22, -0.52], [-0.22, 0.52], [0.22, 0.52]]) {
      this._addBox(0.05, 0.84, 0.05, this.tex.darkWood, lx, 0.42, lz, { parent: table });
    }
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.30), this.tex.paper);
    note.rotation.x = -Math.PI / 2;
    note.rotation.z = 0.18;
    note.position.set(0.04, 0.87, 0.08);
    table.add(note);
    this.player.addCollider({ minX: -1.96, maxX: -1.26, minZ: -6.28, maxZ: -5.02 });

    this.interactables.register({
      id: 'gallery_warning_note',
      mesh: note,
      label: '[E] Read Scrawled Survival Warning',
      onInteract: () => {
        this.audio.playPaperRustle();
        this.ui.openNote(LORE_NOTES.galleryWarning);
      },
    });

    const sconceLocations = [
      [-1.88, 2.25, -4.8],
      [-1.88, 2.25, -13.6],
      [-1.88, 2.25, -20.5],
      [1.88, 2.25, -19.2],
    ];
    for (const [sx, sy, sz] of sconceLocations) {
      const mount = new THREE.Group();
      mount.position.set(sx, sy, sz);
      this.group.add(mount);

      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.10), this.tex.tarnishedBrass);
      mount.add(bracket);
      const bulbMat = new THREE.MeshStandardMaterial({
        color: '#ffd08e',
        emissive: '#ff8f34',
        emissiveIntensity: 1.5,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), bulbMat);
      bulb.position.set(sx < 0 ? 0.10 : -0.10, 0.12, 0);
      mount.add(bulb);

      const light = new THREE.PointLight('#ff9440', 2.2, 8.5, 1.75);
      light.position.set(sx + (sx < 0 ? 0.24 : -0.24), sy + 0.1, sz);
      this.group.add(light);
      this.sconces.push(
        this.lighting.registerFlickerLight(light, 2.2, {
          flickerSpeed: 6.5 + Math.random() * 4,
          flickerDepth: 0.30,
          bulbMesh: bulb,
          roomId: 'gallery',
        })
      );
    }

    const portraitSpots = [
      [-1.95, 1.95, -8.2, this.tex.portraitHall1],
      [-1.95, 1.95, -15.4, this.tex.portraitHall2],
      [1.95, 1.95, -17.8, this.tex.portraitHall1],
    ];
    for (const [px, py, pz, mat] of portraitSpots) {
      const pGroup = new THREE.Group();
      pGroup.position.set(px, py, pz);
      this._addBox(0.06, 1.24, 0.92, this.tex.darkWood, 0, 0, 0, { cast: false, parent: pGroup });
      const art = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.06), mat);
      art.rotation.y = px < 0 ? Math.PI / 2 : -Math.PI / 2;
      art.position.x = px < 0 ? 0.036 : -0.036;
      pGroup.add(art);
      this.group.add(pGroup);
      this.hallPortraits.push(pGroup);
    }
  }

  _hookPuzzleCallbacks() {
    this.puzzle.onPowerRestored(() => {
      if (this.sanctumIndicatorMat) {
        this.sanctumIndicatorMat.color.set('#a8f5cb');
        this.sanctumIndicatorMat.emissive.set('#2ecc71');
      }
      if (this.sanctumLight) {
        this.sanctumLight.color.set('#4ce08c');
        this.sanctumLight.intensity = 5.5;
      }
    });

    this.puzzle.onAltarActivated(() => {
      if (this.frontChainsGroup) {
        this.frontChainsGroup.visible = false;
      }
    });
  }

  _registerElevationAndCarpet() {
    this.player.heightResolver = (x, z) => {
      // Sweeping Grand Staircase connecting Upper Gallery (X=2.1, Y=0) to Grand Foyer (X=6.4, Y=-3.6)
      if (x > 2.1 && x < 6.4 && z <= -13.4 && z >= -16.35) {
        const t = Math.max(0, Math.min(1, (x - 2.1) / 4.3));
        return -3.6 * t;
      }
      // All ground-floor & subterranean rooms: Grand Foyer, Abandoned Dining Hall, Underground Cellar Tunnels
      if (x >= 5.15 && z <= -0.8 && z >= -26.4) {
        return -3.6;
      }
      return 0;
    };

    this.player.carpetCheck = (x, z) => {
      if (z > -1.3 && z < 1.6 && x > -1.5 && x < 1.9) return true; // Bedroom rug
      if (z < -3.3 && z > -22.2 && Math.abs(x) < 0.82) return true; // Gallery runner
      if (x < -3.2 && x > -9.2 && z < -8.6 && z > -13.0) return true; // Library rug
      if (z < -22.8 && z > -28.0 && Math.abs(x) < 1.1) return true; // Chapel aisle carpet
      return false;
    };
  }

  /**
   * Returns human-readable name of the connected room the player currently occupies.
   */
  getRoomName(x, z, y) {
    if (z >= -3.15) return 'West Guest Room';
    if (y < -1.5) {
      if (z > -7.55) return 'Abandoned Dining Hall';
      if (z < -16.45) return 'Underground Cellar Tunnels';
      return 'Grand Foyer';
    }
    if (z < -22.45) return 'Moonlit Sanctum Chapel';
    if (x < -2.1) {
      if (z > -14.2) return 'The Blackwood Library';
      if (z > -16.2) return 'Secret Stone Passage';
      return "Dr. Mercer's Study";
    }
    if (x > 2.05 && z > -7.65 && z < -5.55) return 'Upper Gallery Alcove';
    if (x > 2.15) return 'Grand Staircase';
    return 'Upper Gallery';
  }

  update(dt, elapsed) {
    if (this.chandelierPivot) {
      this.chandelierPivot.rotation.z = Math.sin(elapsed * 0.65) * 0.048;
      this.chandelierPivot.rotation.x = Math.cos(elapsed * 0.48) * 0.022;
    }
  }
}
