import * as THREE from '../../vendor/three/three.module.min.js';
import { LORE_NOTES } from '../puzzle/EscapePuzzle.js';

/**
 * Builds the connected Ground-Floor & Subterranean wings off the Grand Foyer (Y = -3.6):
 * 1. Abandoned Dining Hall (X: [5.4, 12.6], Z: [-7.64, -1.2], Y = -3.6)
 *    - Grand banquet table, 3 interactive lightable candelabras, poltergeist chair scare,
 *      concealed sideboard drawer holding Silver Crest (Right Half)
 * 2. Underground Cellar Tunnels (X: [5.4, 12.6], Z: [-25.6, -16.46], Y = -3.6)
 *    - Damp brick arches, wine racks, overhead pipes, cage lamps, Engineer Log,
 *      and interactive 240V Wall Electrical Breaker Panel
 */
export class LowerMansionRooms {
  constructor(scene, textures, lighting, player, interactables, puzzle, audio, ui, renderer) {
    this.scene = scene;
    this.tex = textures.materials;
    this.lighting = lighting;
    this.player = player;
    this.interactables = interactables;
    this.puzzle = puzzle;
    this.audio = audio;
    this.ui = ui;
    this.renderer = renderer;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.floorY = -3.6;
    this.poltergeistChair = null;
    this.sideboardSecretDrawer = null;
    this.crestRightMesh = null;
    this.crestRightInteract = null;
    this.breakerLedMat = null;
    this.cellarEmergencyLights = [];

    this._buildDiningHall();
    this._buildCellarTunnels();
  }

  _addBox(w, h, d, mat, x, y, z, { cast = true, receive = true, parent = this.group } = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }

  // =========================================================================
  // 1. THE ABANDONED DINING HALL (South of Grand Foyer, Y = -3.6)
  // =========================================================================
  _buildDiningHall() {
    const y0 = this.floorY;
    const W = 7.2;
    const D = 6.44;
    const H = 4.0;
    const cx = 9.0;
    const cz = -4.42;

    // Checkered marble floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.checkeredFloor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, y0, cz);
    floor.receiveShadow = true;
    this.group.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.plaster);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, y0 + H, cz);
    this.group.add(ceil);

    const addDiningWall = (w, h, x, y, z, rotY) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.tex.hallWallpaper);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      m.receiveShadow = true;
      this.group.add(m);
    };

    // South wall Z = -1.2 (facing -Z => rotY = Math.PI)
    addDiningWall(W, H, cx, y0 + H / 2, -1.2, Math.PI);
    // West wall X = 5.4 (facing +X => rotY = Math.PI / 2)
    addDiningWall(D, H, 5.4, y0 + H / 2, cz, Math.PI / 2);
    // East wall X = 12.6 (facing -X => rotY = -Math.PI / 2)
    addDiningWall(D, H, 12.6, y0 + H / 2, cz, -Math.PI / 2);

    // North wall Z = -7.64 (facing +Z => rotY = 0) around Foyer doorway X in [7.76, 9.04]
    addDiningWall(2.36, H, 6.58, y0 + H / 2, -7.64, 0);
    addDiningWall(3.56, H, 10.82, y0 + H / 2, -7.64, 0);
    addDiningWall(1.28, H - 2.50, 8.40, y0 + 2.50 + (H - 2.50) / 2, -7.64, 0);

    // Colliders (only active on lower level minY=-4.2, maxY=-0.4)
    this.player.addCollider({ minX: 5.2, maxX: 12.8, minZ: -1.32, maxZ: -1.0, minY: -4.2, maxY: -0.4 });
    this.player.addCollider({ minX: 5.15, maxX: 5.50, minZ: -7.8, maxZ: -1.1, minY: -4.2, maxY: -0.4 });
    this.player.addCollider({ minX: 12.50, maxX: 12.85, minZ: -7.8, maxZ: -1.1, minY: -4.2, maxY: -0.4 });

    // Subtle dim fill paired with the physical Dining Chandelier in ManorLights.js
    const dLight = new THREE.PointLight('#ff9a4e', 1.6, 11.0, 1.75);
    dLight.position.set(9.0, y0 + 2.8, -4.4);
    this.group.add(dLight);
    this.lighting.registerFlickerLight(dLight, 1.6, { flickerSpeed: 5.4, flickerDepth: 0.25, roomId: 'dining' });

    // ---- GRAND BANQUET TABLE (X = 9.0, Z = -4.55) ----
    const table = new THREE.Group();
    table.position.set(9.0, y0, -4.55);
    this.group.add(table);

    this._addBox(3.7, 0.09, 1.36, this.tex.darkWood, 0, 0.84, 0, { parent: table });
    // Crimson banquet runner cloth down center
    this._addBox(3.4, 0.015, 0.56, this.tex.blanket, 0, 0.89, 0, { cast: false, parent: table });
    for (const [lx, lz] of [[-1.65, -0.56], [1.65, -0.56], [-1.65, 0.56], [1.65, 0.56]]) {
      this._addBox(0.10, 0.82, 0.10, this.tex.darkWood, lx, 0.41, lz, { parent: table });
    }
    this.player.addCollider({ minX: 7.08, maxX: 10.92, minZ: -5.32, maxZ: -3.78, minY: -4.2, maxY: -0.4 });

    // High-backed dining chairs flanking the table
    const chairOffsets = [
      [-1.15, -0.95, 0],
      [0.0, -0.95, 0],
      [1.15, -0.95, 0],
      [-1.15, 0.95, Math.PI],
      [0.0, 0.95, Math.PI],
      [1.15, 0.95, Math.PI],
    ];
    chairOffsets.forEach(([cxOff, czOff, ry], idx) => {
      const ch = new THREE.Group();
      ch.position.set(cxOff, 0, czOff);
      ch.rotation.y = ry + (idx % 2 === 0 ? 0.08 : -0.11);
      table.add(ch);
      this._addBox(0.46, 0.06, 0.46, this.tex.blanket, 0, 0.48, 0, { parent: ch });
      this._addBox(0.46, 0.68, 0.06, this.tex.darkWood, 0, 0.84, -0.20, { parent: ch });
      for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
        this._addBox(0.04, 0.48, 0.04, this.tex.darkWood, lx, 0.24, lz, { parent: ch });
      }
      if (idx === 4) {
        this.poltergeistChair = ch;
      }
    });

    // Last Supper Place Card Note resting on banquet table
    const placeCard = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.30), this.tex.paper);
    placeCard.rotation.x = -Math.PI / 2;
    placeCard.rotation.z = -0.18;
    placeCard.position.set(-0.55, 0.905, 0.42);
    table.add(placeCard);

    this.interactables.register({
      id: 'dining_place_card',
      mesh: placeCard,
      label: '[E] Read Last Supper Place Card',
      onInteract: () => {
        this.audio.playPaperRustle();
        this.ui.openNote(LORE_NOTES.diningNote);
      },
    });

    // ---- 3 INTERACTIVE SILVER CANDELABRAS (Light with Brass Matchbook!) ----
    const candleX = [-1.25, 0.0, 1.25];
    candleX.forEach((kx, idx) => {
      const id = `candelabra_${idx + 1}`;
      const cand = new THREE.Group();
      cand.position.set(kx, 0.90, 0);
      table.add(cand);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.10, 0.06, 12), this.tex.tarnishedBrass);
      base.position.y = 0.03;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.26, 8), this.tex.tarnishedBrass);
      stem.position.y = 0.16;
      const wax = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.024, 0.18, 10),
        new THREE.MeshStandardMaterial({ color: '#d4c9b2', roughness: 0.7 })
      );
      wax.position.y = 0.34;
      cand.add(base, stem, wax);

      // Flame mesh + live PointLight (starts hidden & off!)
      const flameMat = new THREE.MeshBasicMaterial({ color: '#ffbe55' });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.08, 8), flameMat);
      flame.position.y = 0.47;
      flame.visible = false;
      cand.add(flame);

      const flameLight = new THREE.PointLight('#ff9c3b', 0, 5.5, 1.8);
      flameLight.position.set(0, 0.56, 0);
      cand.add(flameLight);

      let lit = false;
      this.interactables.register({
        id,
        mesh: cand,
        getLabel: () => {
          if (lit) return `[E] Lit Vigil Candelabra #${idx + 1}`;
          return this.puzzle.inventory.hasItem('matchbook')
            ? `[E] Ignite Cold Candelabra #${idx + 1} (Brass Matchbook)`
            : `[E] Cold Candelabra #${idx + 1} (Requires Matchbook)`;
        },
        onInteract: () => {
          if (lit) return;
          const worldPos = new THREE.Vector3(9.0 + kx, y0 + 1.35, -4.55);
          if (!this.puzzle.inventory.hasItem('matchbook')) {
            this.audio.playClick(700, 0.18);
            this.ui.showToast('The wicks are dry and cold. Find a Brass Matchbook (check nailed crates in the Study).');
            return;
          }
          lit = true;
          flame.visible = true;
          this.lighting.registerFlickerLight(flameLight, 3.2, { flickerSpeed: 10.5, flickerDepth: 0.28 });
          this.audio.playMatchStrike(worldPos);

          // Live poltergeist scare on lighting the 2nd candelabra!
          if (this.puzzle.candlesLit.size === 1 && this.poltergeistChair) {
            this.audio.playCreak(0.38, 140, new THREE.Vector3(9.0, y0 + 0.6, -3.6));
            this.audio.playWhisper(new THREE.Vector3(9.0, y0 + 1.6, -2.5));
            this.interactables.animateRotate('poltergeist_chair_tip', this.poltergeistChair, 'x', -1.25, 0.45);
            this.ui.showToast('A heavy dining chair violently scrapes backward and topples on its own!');
          }

          const allLit = this.puzzle.onCandleLit(id);
          if (allLit) {
            this._openDiningSideboardSecret();
          }
        },
      });
    });

    // ---- ORNATE BANQUET SIDEBOARD ALONG SOUTH WALL (X = 9.0, Z = -1.65) ----
    const sb = new THREE.Group();
    sb.position.set(9.0, y0, -1.65);
    this.group.add(sb);
    this._addBox(2.3, 0.96, 0.64, this.tex.darkWood, 0, 0.48, 0, { parent: sb });
    this._addBox(2.42, 0.08, 0.72, this.tex.marble, 0, 0.99, 0, { parent: sb });
    this.player.addCollider({ minX: 7.76, maxX: 10.24, minZ: -2.05, maxZ: -1.25, minY: -4.2, maxY: -0.4 });

    // Concealed Center Compartment Drawer (pops out North -Z once all 3 candelabras are lit!)
    const secretDrawer = new THREE.Group();
    secretDrawer.position.set(0, 0.72, -0.02);
    sb.add(secretDrawer);
    this._addBox(0.68, 0.03, 0.48, this.tex.weatheredWood, 0, -0.07, 0, { parent: secretDrawer });
    this._addBox(0.72, 0.18, 0.05, this.tex.darkWood, 0, 0, -0.32, { parent: secretDrawer });
    const brassKnob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), this.tex.tarnishedBrass);
    brassKnob.position.set(0, 0, -0.36);
    secretDrawer.add(brassKnob);
    this.sideboardSecretDrawer = secretDrawer;

    // PICKUP: SILVER CREST (RIGHT HALF) inside concealed drawer!
    const crestRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.025, 0.22),
      new THREE.MeshStandardMaterial({
        color: '#cfd9e3',
        emissive: '#34495e',
        emissiveIntensity: 0.45,
        metalness: 0.9,
        roughness: 0.2,
      })
    );
    crestRight.position.set(0, -0.04, -0.10);
    crestRight.rotation.y = -0.3;
    secretDrawer.add(crestRight);
    this.crestRightMesh = crestRight;

    this.crestRightInteract = this.interactables.register({
      id: 'pickup_crest_right',
      mesh: crestRight,
      enabled: false,
      label: '[E] Take Silver Crest (Right Half)',
      onInteract: () => {
        crestRight.visible = false;
        this.crestRightInteract.enabled = false;
        this.audio.playKeyJingle();
        this.puzzle.onCrestHalfCollected('right');
      },
    });
  }

  _openDiningSideboardSecret() {
    this.audio.playHeavyUnlock(new THREE.Vector3(9.0, this.floorY + 0.8, -1.7));
    this.audio.playDrawerSlide(true, new THREE.Vector3(9.0, this.floorY + 0.8, -1.7));
    this.interactables.animateSlide('sb_secret_open', this.sideboardSecretDrawer, 'z', -0.42, 0.55, () => {
      if (this.crestRightMesh.visible) {
        this.crestRightInteract.enabled = true;
      }
    });
  }

  // =========================================================================
  // 2. UNDERGROUND CELLAR TUNNELS & 240V BREAKER ROOM (North of Foyer, Y = -3.6)
  // =========================================================================
  _buildCellarTunnels() {
    const y0 = this.floorY;
    const W = 7.2;
    const D = 9.14;
    const H = 3.2;
    const cx = 9.0;
    const cz = -21.03;

    // Damp subterranean cobblestone floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.stone);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, y0, cz);
    floor.receiveShadow = true;
    this.group.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.cellarBrick);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, y0 + H, cz);
    this.group.add(ceil);

    const addBrickWall = (w, h, x, y, z, rotY) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.tex.cellarBrick);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      m.receiveShadow = true;
      this.group.add(m);
    };

    // North end wall Z = -25.6 (facing +Z -> rotY = 0)
    addBrickWall(W, H, cx, y0 + H / 2, -25.6, 0);
    // West wall X = 5.4 (facing +X -> rotY = Math.PI / 2)
    addBrickWall(D, H, 5.4, y0 + H / 2, cz, Math.PI / 2);
    // East wall X = 12.6 (facing -X -> rotY = -Math.PI / 2)
    addBrickWall(D, H, 12.6, y0 + H / 2, cz, -Math.PI / 2);
    // South wall Z = -16.46 (facing -Z -> rotY = Math.PI) around Cellar Doorway X in [7.76, 9.04]
    addBrickWall(2.36, H, 6.58, y0 + H / 2, -16.46, Math.PI);
    addBrickWall(3.56, H, 10.82, y0 + H / 2, -16.46, Math.PI);
    addBrickWall(1.28, H - 2.45, 8.40, y0 + 2.45 + (H - 2.45) / 2, -16.46, Math.PI);

    // Outer cellar colliders
    this.player.addCollider({ minX: 5.2, maxX: 12.8, minZ: -25.9, maxZ: -25.48, minY: -4.2, maxY: -0.4 });
    this.player.addCollider({ minX: 5.15, maxX: 5.50, minZ: -25.8, maxZ: -16.3, minY: -4.2, maxY: -0.4 });
    this.player.addCollider({ minX: 12.50, maxX: 12.85, minZ: -25.8, maxZ: -16.3, minY: -4.2, maxY: -0.4 });

    // ---- ARCHED SUBTERRANEAN STONE TUNNEL DIVIDERS (Creates a real claustrophobic loop!) ----
    // Center brick partition wall leaving West passage (X: 5.4..7.6) & East passage (X: 10.4..12.6)
    this._addBox(2.6, H, 0.72, this.tex.cellarBrick, 9.0, y0 + H / 2, -20.8);
    this.player.addCollider({ minX: 7.66, maxX: 10.34, minZ: -21.22, maxZ: -20.38, minY: -4.2, maxY: -0.4 });

    // Overhead rusted iron steam pipes running along the ceiling
    for (const px of [6.4, 11.5]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, D - 0.6, 8), this.tex.rustedIron);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(px, y0 + H - 0.25, cz);
      this.group.add(pipe);
    }

    // Wooden cellar wine racks along West & East brick walls
    for (const [rx, rz] of [[5.8, -19.2], [5.8, -22.6], [12.18, -19.2], [12.18, -22.6]]) {
      this._addBox(0.56, 2.0, 1.8, this.tex.weatheredWood, rx, y0 + 1.0, rz);
      this.player.addCollider({ minX: rx - 0.34, maxX: rx + 0.34, minZ: rz - 0.96, maxZ: rz + 0.96, minY: -4.2, maxY: -0.4 });
    }

    // Flickering Industrial Cage Work-Lamps
    const cageSpots = [
      [8.4, y0 + 2.85, -18.2],
      [6.6, y0 + 2.85, -21.0],
      [9.0, y0 + 2.85, -24.2],
    ];
    for (const [lx, ly, lz] of cageSpots) {
      const bulbMat = new THREE.MeshStandardMaterial({
        color: '#ffb454',
        emissive: '#e67e22',
        emissiveIntensity: 1.5,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), bulbMat);
      bulb.position.set(lx, ly, lz);
      this.group.add(bulb);

      const light = new THREE.PointLight('#ff9336', 2.4, 9.0, 1.75);
      light.position.set(lx, ly - 0.1, lz);
      this.group.add(light);
      const entry = this.lighting.registerFlickerLight(light, 2.4, {
        flickerSpeed: 9.5 + Math.random() * 4,
        flickerDepth: 0.42,
        bulbMesh: bulb,
        roomId: 'cellar',
      });
      this.cellarEmergencyLights.push(entry);
    }

    // Wooden crate near center holding Maintenance Engineer Log
    const logCrate = this._addBox(0.75, 0.75, 0.75, this.tex.crateWood, 11.4, y0 + 0.375, -24.4);
    this.player.addCollider({ minX: 10.98, maxX: 11.82, minZ: -24.82, maxZ: -23.98, minY: -4.2, maxY: -0.4 });
    const engNote = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.32), this.tex.paper);
    engNote.rotation.x = -Math.PI / 2;
    engNote.position.set(11.4, y0 + 0.76, -24.4);
    this.group.add(engNote);

    this.interactables.register({
      id: 'cellar_engineer_log',
      mesh: engNote,
      label: '[E] Read Maintenance Engineer Log',
      onInteract: () => {
        this.audio.playPaperRustle();
        this.ui.openNote(LORE_NOTES.cellarLog);
      },
    });

    // ---- SECRET LOOSE CELLAR STONE SLAB (True Ending Artifact: Lady Eleanor's Silver Locket!) ----
    const slabGroup = new THREE.Group();
    slabGroup.position.set(6.85, y0 + 0.025, -24.45);
    this.group.add(slabGroup);

    const slabMesh = this._addBox(0.66, 0.05, 0.66, this.tex.altarStone, 0, 0, 0, { cast: false, parent: slabGroup });
    const locketMesh = new THREE.Group();
    const lDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.018, 14),
      new THREE.MeshStandardMaterial({
        color: '#eef6ff',
        emissive: '#ffd27a',
        emissiveIntensity: 1.4,
        metalness: 0.92,
        roughness: 0.16,
      })
    );
    const lRing = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 6, 12), this.tex.tarnishedBrass);
    lRing.position.z = -0.07;
    locketMesh.add(lDisc, lRing);
    locketMesh.position.set(0, 0.03, 0);
    locketMesh.visible = false;
    slabGroup.add(locketMesh);

    const locketHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.18, 0.32),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    locketMesh.add(locketHit);

    const locketInteract = this.interactables.register({
      id: 'pickup_eleanor_locket',
      mesh: locketMesh,
      enabled: false,
      label: "[E] Take Lady Eleanor's Silver Locket (True Ending Relic)",
      onInteract: () => {
        locketMesh.visible = false;
        locketInteract.enabled = false;
        this.audio.playCombineChime();
        this.puzzle.onLocketCollected();
      },
    });

    const slabInteract = this.interactables.register({
      id: 'cellar_loose_slab',
      mesh: slabMesh,
      getLabel: () =>
        this.puzzle.inventory.hasItem('crowbar')
          ? '[E] Pry Up Loose Stone Slab (Heavy Crowbar)'
          : '[E] Hollow Loose Stone Slab (Requires Heavy Crowbar)',
      onInteract: () => {
        const pos = new THREE.Vector3(6.85, y0 + 0.1, -24.45);
        if (!this.puzzle.inventory.hasItem('crowbar')) {
          this.audio.playLockedRattle(pos);
          this.ui.showToast('The heavy stone slab shifts slightly, hollow underneath. Use a Heavy Crowbar.');
          return;
        }
        this.puzzle.cellarSlabOpened = true;
        slabInteract.enabled = false;
        this.audio.playStoneSlide(pos);
        this.interactables.animateSlide('cellar_slab_slide', slabMesh, 'x', 0.62, 0.65, () => {
          locketMesh.visible = true;
          locketInteract.enabled = true;
        });
        this.ui.showToast("You pry back the stone slab! Something gleaming silver lies buried in the mud...");
      },
    });

    // ---- INTERACTIVE 240V ELECTRICAL BREAKER PANEL (North Brick Wall X = 9.0, Z = -25.46) ----
    const panel = new THREE.Group();
    panel.position.set(9.0, y0 + 1.55, -25.46);
    this.group.add(panel);

    this._addBox(0.86, 1.04, 0.16, this.tex.darkSteel, 0, 0, 0, { parent: panel });
    this._addBox(0.74, 0.88, 0.04, this.tex.rustedIron, 0, 0, 0.08, { parent: panel });

    // Status LED on breaker box (red dead -> bright green energized!)
    this.breakerLedMat = new THREE.MeshStandardMaterial({
      color: '#ff5252',
      emissive: '#c01a1a',
      emissiveIntensity: 2.0,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), this.breakerLedMat);
    led.position.set(0.26, 0.34, 0.12);
    panel.add(led);

    // 4 tactile visual knife switch levers on the panel box
    for (let i = 0; i < 4; i++) {
      this._addBox(0.06, 0.16, 0.08, this.tex.tarnishedBrass, -0.24 + i * 0.16, -0.14, 0.12, { parent: panel });
    }

    this.interactables.register({
      id: 'cellar_breaker_panel',
      mesh: panel,
      getLabel: () => {
        if (this.puzzle.cellarPowerRestored) return '[E] 240V Cellar Breaker Panel (ENERGIZED)';
        const fuses = this.puzzle.getFuseCount();
        return `[E] Inspect Cellar Breaker Panel (${fuses}/2 Ceramic Fuses Carried)`;
      },
      onInteract: () => {
        if (this.puzzle.cellarPowerRestored) {
          this.ui.showToast('240V steady power is flowing to the Sanctum Chapel Gate upstairs.');
          return;
        }
        this.ui.openBreakerModal(this.puzzle);
      },
    });

    // Energize cellar lamps cleanly once power is restored!
    this.puzzle.onPowerRestored(() => {
      if (this.breakerLedMat) {
        this.breakerLedMat.color.set('#96f7be');
        this.breakerLedMat.emissive.set('#22c55e');
      }
      for (const entry of this.cellarEmergencyLights) {
        entry.baseIntensity = 6.2;
        entry.flickerDepth = 0.08;
      }
    });
  }
}
