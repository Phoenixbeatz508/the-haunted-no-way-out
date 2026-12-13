import * as THREE from '../../vendor/three/three.module.min.js';
import { LORE_NOTES } from '../puzzle/EscapePuzzle.js';

/**
 * Priority 2: Builds the realistic Starting Bedroom ("West Guest Room")
 * Dimensions: X in [-3.6, +3.6] (7.2m), Z in [-3.2, +3.2] (6.4m), Y in [0, 3.5].
 * North doorway at X=0, Z=-3.2 opens out into Blackwood Manor's Upper Gallery.
 */
export class StartingBedroom {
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

    // References exposed for ParanormalDirector events
    this.bedsideLampEntry = null;
    this.clockPendulum = null;
    this.clockRunning = false;
    this.wardrobeLeftOpen = false;
    this.wardrobeRightOpen = false;
    this.wardrobeLeftPivot = null;
    this.wardrobeRightPivot = null;
    this.mirrorGhostMesh = null;
    this.mirrorGhostTimer = 0;
    this.bedroomDoorPivot = null;
    this.bedroomDoorCollider = null;
    this.bedroomDoorOpen = false;
    this.safeDoorPivot = null;
    this.skeletonKeyMesh = null;
    this.skeletonKeyInteractable = null;

    this._buildRoomShell();
    this._buildStormWindow();
    this._buildFourPosterBed();
    this._buildNightstandAndLamp();
    this._buildWritingDesk();
    this._buildGothicWardrobe();
    this._buildVanityAndMirror();
    this._buildGrandfatherClock();
    this._buildFireplace();
    this._buildPortraitAndWallSafe();
    this._buildExitDoor();
    this._buildAtmosphericProps();
  }

  _addBox(w, h, d, mat, x, y, z, { cast = true, receive = true, parent = this.group } = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }

  _buildRoomShell() {
    const W = 7.2;
    const D = 6.4;
    const H = 3.5;

    // Floorboards
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.woodFloor);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // Cracked plaster ceiling
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.plaster);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    ceiling.receiveShadow = true;
    this.group.add(ceiling);

    // Exposed dark oak ceiling beams
    for (const bz of [-2.1, -0.7, 0.7, 2.1]) {
      this._addBox(W, 0.22, 0.2, this.tex.weatheredWood, 0, H - 0.11, bz, { cast: false });
    }

    // Center worn Persian rug
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.8), this.tex.rug);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.2, 0.008, 0.15);
    rug.receiveShadow = true;
    this.group.add(rug);

    // ---- SOUTH WALL (Z = +3.2) ----
    this._buildWallWithWainscot(W, H, 0, 3.2, Math.PI);
    this.player.addCollider({ minX: -3.7, maxX: 3.7, minZ: 3.12, maxZ: 3.45 });

    // ---- EAST WALL (X = +3.6) ----
    this._buildWallWithWainscot(D, H, 3.6, 0, -Math.PI / 2);
    this.player.addCollider({ minX: 3.52, maxX: 3.85, minZ: -3.3, maxZ: 3.3 });

    // ---- WEST WALL (X = -3.6) WITH ARCHED WINDOW CUTOUT (Z in [-0.65, +0.85], Y in [0.9, 2.95]) ----
    const westWallGroup = new THREE.Group();
    westWallGroup.position.set(-3.6, 0, 0);
    westWallGroup.rotation.y = Math.PI / 2;
    this.group.add(westWallGroup);
    // Left section (Z from +3.2 to +0.85 => local X from -3.2 to -0.85, width 2.35)
    this._addWallSegment(westWallGroup, 2.35, H, -2.025, 0);
    // Right section (Z from -0.65 to -3.2 => local X from +0.65 to +3.2, width 2.55)
    this._addWallSegment(westWallGroup, 2.55, H, 1.925, 0);
    // Under window (width 1.5, height 0.9)
    const underWin = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), this.tex.wainscot);
    underWin.position.set(-0.1, 0.45, 0);
    underWin.receiveShadow = true;
    westWallGroup.add(underWin);
    // Above window (width 1.5, height 0.55)
    const overWin = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.55), this.tex.wallpaper);
    overWin.position.set(-0.1, 3.225, 0);
    overWin.receiveShadow = true;
    westWallGroup.add(overWin);
    this.player.addCollider({ minX: -3.85, maxX: -3.52, minZ: -3.3, maxZ: 3.3 });

    // ---- NORTH WALL (Z = -3.2) WITH EXIT DOORWAY OPENING (X in [-0.62, +0.62], Y in [0, 2.38]) ----
    const northGroup = new THREE.Group();
    northGroup.position.set(0, 0, -3.2);
    this.group.add(northGroup);
    // Left of doorway (X from -3.6 to -0.62, width 2.98, center -2.11)
    this._addWallSegment(northGroup, 2.98, H, -2.11, 0);
    // Right of doorway (X from +0.62 to +3.6, width 2.98, center +2.11)
    this._addWallSegment(northGroup, 2.98, H, 2.11, 0);
    // Header above doorway (width 1.24, height 1.12, center Y = 2.94)
    const doorHeader = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.12), this.tex.wallpaper);
    doorHeader.position.set(0, 2.94, 0);
    doorHeader.receiveShadow = true;
    northGroup.add(doorHeader);
    // Crown molding across north wall
    this._addBox(W, 0.14, 0.12, this.tex.darkWood, 0, H - 0.07, 0.06, { cast: false, parent: northGroup });

    // North wall colliders (leaving doorway gap [-0.62, +0.62] open for door collider)
    this.player.addCollider({ minX: -3.7, maxX: -0.62, minZ: -3.45, maxZ: -3.12 });
    this.player.addCollider({ minX: 0.62, maxX: 3.7, minZ: -3.45, maxZ: -3.12 });

    // Corner wooden pilasters for architectural realism
    for (const [cx, cz] of [[-3.53, -3.13], [3.53, -3.13], [-3.53, 3.13], [3.53, 3.13]]) {
      this._addBox(0.14, H, 0.14, this.tex.darkWood, cx, H / 2, cz, { cast: false });
    }
  }

  _buildWallWithWainscot(width, height, x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.group.add(g);
    this._addWallSegment(g, width, height, 0, 0);
    // Crown molding
    this._addBox(width, 0.14, 0.12, this.tex.darkWood, 0, height - 0.07, 0.06, { cast: false, parent: g });
  }

  _addWallSegment(parent, width, height, cx, cz) {
    const wainH = 1.02;
    const upperH = height - wainH;
    const lower = new THREE.Mesh(new THREE.PlaneGeometry(width, wainH), this.tex.wainscot);
    lower.position.set(cx, wainH / 2, cz);
    lower.receiveShadow = true;
    parent.add(lower);

    const upper = new THREE.Mesh(new THREE.PlaneGeometry(width, upperH), this.tex.wallpaper);
    upper.position.set(cx, wainH + upperH / 2, cz);
    upper.receiveShadow = true;
    parent.add(upper);

    // Chair rail molding
    this._addBox(width, 0.07, 0.06, this.tex.darkWood, cx, wainH, cz + 0.03, { cast: false, parent });
    // Baseboard
    this._addBox(width, 0.12, 0.05, this.tex.darkWood, cx, 0.06, cz + 0.025, { cast: false, parent });
  }

  _buildStormWindow() {
    const winGroup = new THREE.Group();
    winGroup.position.set(-3.62, 1.92, 0.1);
    this.group.add(winGroup);

    // Rain-streaked glass pane
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 2.04), this.tex.rainGlass);
    glass.rotation.y = Math.PI / 2;
    glass.position.x = -0.06;
    winGroup.add(glass);

    // Deep Victorian wooden casing & sill
    this._addBox(0.22, 0.1, 1.66, this.tex.darkWood, 0.04, -1.02, 0, { parent: winGroup });
    this._addBox(0.2, 0.12, 1.66, this.tex.darkWood, 0.02, 1.02, 0, { parent: winGroup });
    this._addBox(0.2, 2.1, 0.1, this.tex.darkWood, 0.02, 0, -0.78, { parent: winGroup });
    this._addBox(0.2, 2.1, 0.1, this.tex.darkWood, 0.02, 0, 0.78, { parent: winGroup });

    // Window mullions casting eerie shadows into the room
    this._addBox(0.06, 2.04, 0.05, this.tex.darkWood, 0.02, 0, 0, { parent: winGroup });
    this._addBox(0.06, 0.05, 1.5, this.tex.darkWood, 0.02, 0.25, 0, { parent: winGroup });
    this._addBox(0.06, 0.05, 1.5, this.tex.darkWood, 0.02, -0.35, 0, { parent: winGroup });

    // Rusted iron security bars outside window
    for (const bz of [-0.52, -0.26, 0, 0.26, 0.52]) {
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 2.04, 8),
        this.tex.rustedIron
      );
      bar.position.set(-0.02, 0, bz);
      bar.castShadow = true;
      winGroup.add(bar);
    }

    // Interactive inspect on window
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 2.0, 1.5),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0.05, 0, 0);
    winGroup.add(hitBox);

    this.interactables.register({
      id: 'storm_window',
      mesh: hitBox,
      label: '[E] Inspect Barred Window',
      onInteract: () => {
        this.audio.playLockedRattle(new THREE.Vector3(-3.5, 1.8, 0.1));
        this.ui.showToast('Heavy rusted iron bars seal the window. A sheer drop into a storm-lashed forest lies below.');
      },
    });
  }

  _buildFourPosterBed() {
    // Positioned in NW corner: X in [-3.48, -1.68], Z in [-2.98, -1.42]
    const bed = new THREE.Group();
    bed.position.set(-2.58, 0, -2.20);
    this.group.add(bed);

    // 4 carved corner posts with finials
    const postOffsets = [[-0.86, -0.72], [0.86, -0.72], [-0.86, 0.72], [0.86, 0.72]];
    for (const [px, pz] of postOffsets) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.052, 2.18, 10),
        this.tex.darkWood
      );
      post.position.set(px, 1.09, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      bed.add(post);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), this.tex.tarnishedBrass);
      finial.position.set(px, 2.22, pz);
      bed.add(finial);
    }

    // Upper canopy rails
    this._addBox(1.8, 0.06, 0.06, this.tex.darkWood, 0, 2.08, -0.72, { parent: bed });
    this._addBox(1.8, 0.06, 0.06, this.tex.darkWood, 0, 2.08, 0.72, { parent: bed });
    this._addBox(0.06, 0.06, 1.5, this.tex.darkWood, -0.86, 2.08, 0, { parent: bed });
    this._addBox(0.06, 0.06, 1.5, this.tex.darkWood, 0.86, 2.08, 0, { parent: bed });

    // Elevated bed frame (0.38m clearance underneath so player can crouch and see the hidden calendar!)
    this._addBox(1.78, 0.14, 1.48, this.tex.darkWood, 0, 0.45, 0, { parent: bed });
    // Headboard on West side
    this._addBox(0.08, 1.15, 1.48, this.tex.darkWood, -0.86, 1.05, 0, { parent: bed });
    // Footboard on East side
    this._addBox(0.08, 0.52, 1.48, this.tex.darkWood, 0.86, 0.74, 0, { parent: bed });

    // Mattress, rumpled dark crimson blanket, and pillow
    this._addBox(1.66, 0.22, 1.38, this.tex.linen, 0, 0.62, 0, { parent: bed });
    this._addBox(1.18, 0.24, 1.42, this.tex.blanket, 0.22, 0.63, 0, { parent: bed });
    // Pillow
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.62), this.tex.linen);
    pillow.position.set(-0.56, 0.77, -0.15);
    pillow.rotation.y = 0.08;
    pillow.castShadow = true;
    bed.add(pillow);

    // ---- CLUE #3: BLOOD-CIRCLED OCTOBER 1894 CALENDAR HIDDEN BENEATH THE BED ----
    // Placed near the front-east under-bed edge so crouching [C] beside the bed makes it clearly visible & reachable!
    const calendarMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.38),
      this.tex.calendarClue
    );
    calendarMesh.rotation.x = -Math.PI / 2;
    calendarMesh.rotation.z = 0.24;
    calendarMesh.position.set(-1.74, 0.015, -1.68);
    calendarMesh.receiveShadow = true;
    this.group.add(calendarMesh);

    // Larger invisible pickup volume right under the bed edge for effortless interaction while crouching
    const calHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.18, 0.44),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    calHit.position.set(-1.74, 0.09, -1.68);
    this.group.add(calHit);

    this.interactables.register({
      id: 'under_bed_calendar',
      mesh: calHit,
      range: 2.3,
      label: '[E] Inspect Blood-Stained Calendar (Under Bed)',
      onInteract: () => {
        this.audio.playPaperRustle();
        this.puzzle.recordClue('calendar', 'Clue III Logged: October 4th circled in blood ("4")');
        this.ui.openNote(LORE_NOTES.octoberCalendar);
      },
    });

    // Bed collision box (leaves room around it on East & South sides)
    this.player.addCollider({ minX: -3.52, maxX: -1.66, minZ: -3.02, maxZ: -1.42 });
  }

  _buildNightstandAndLamp() {
    // South of the bed along West wall: X in [-3.48, -2.86], Z in [-1.22, -0.68]
    const ns = new THREE.Group();
    ns.position.set(-3.17, 0, -0.95);
    this.group.add(ns);

    // Carcass & legs
    this._addBox(0.58, 0.05, 0.56, this.tex.darkWood, 0, 0.72, 0, { parent: ns });
    this._addBox(0.54, 0.44, 0.52, this.tex.weatheredWood, 0, 0.48, 0, { parent: ns });
    for (const [lx, lz] of [[-0.24, -0.22], [0.24, -0.22], [-0.24, 0.22], [0.24, 0.22]]) {
      this._addBox(0.05, 0.28, 0.05, this.tex.darkWood, lx, 0.14, lz, { parent: ns });
    }

    // Animated sliding nightstand drawer (slides toward +X)
    const drawerGroup = new THREE.Group();
    drawerGroup.position.set(0.02, 0.55, 0);
    ns.add(drawerGroup);

    // Hollow drawer tray
    this._addBox(0.46, 0.02, 0.44, this.tex.weatheredWood, 0, -0.08, 0, { parent: drawerGroup });
    this._addBox(0.03, 0.18, 0.48, this.tex.darkWood, 0.26, 0, 0, { parent: drawerGroup });
    this._addBox(0.46, 0.14, 0.02, this.tex.weatheredWood, 0, -0.01, -0.22, { parent: drawerGroup });
    this._addBox(0.46, 0.14, 0.02, this.tex.weatheredWood, 0, -0.01, 0.22, { parent: drawerGroup });
    // Brass knob
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), this.tex.tarnishedBrass);
    knob.position.set(0.295, 0, 0);
    drawerGroup.add(knob);

    // Torn Intake Slip inside nightstand drawer
    const noteMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.26), this.tex.paper);
    noteMesh.rotation.x = -Math.PI / 2;
    noteMesh.rotation.z = 0.15;
    noteMesh.position.set(0.04, -0.064, 0.02);
    drawerGroup.add(noteMesh);

    let drawerOpen = false;
    const noteInteractable = this.interactables.register({
      id: 'note_admission',
      mesh: noteMesh,
      enabled: false,
      label: '[E] Read Torn Intake Slip',
      onInteract: () => {
        this.audio.playPaperRustle();
        this.ui.openNote(LORE_NOTES.admission);
      },
    });

    this.interactables.register({
      id: 'nightstand_drawer',
      mesh: drawerGroup.children[1], // drawer front face
      getLabel: () => (drawerOpen ? '[E] Close Nightstand Drawer' : '[E] Open Nightstand Drawer'),
      onInteract: () => {
        drawerOpen = !drawerOpen;
        this.audio.playDrawerSlide(drawerOpen, new THREE.Vector3(-2.9, 0.55, -0.95));
        this.interactables.animateSlide('ns_drawer', drawerGroup, 'x', drawerOpen ? 0.34 : 0.02, 0.38);
        noteInteractable.enabled = drawerOpen;
      },
    });

    // Flickering Antique Brass Oil Lamp on top of nightstand
    const lampGroup = new THREE.Group();
    lampGroup.position.set(0, 0.75, 0);
    ns.add(lampGroup);

    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.12, 14), this.tex.tarnishedBrass);
    lampBase.position.y = 0.06;
    lampGroup.add(lampBase);

    const flameMat = new THREE.MeshStandardMaterial({
      color: '#ffbe6b',
      emissive: '#ff9632',
      emissiveIntensity: 1.6,
      transparent: true,
      opacity: 0.88,
      roughness: 0.15,
    });
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.22, 14), flameMat);
    chimney.position.y = 0.22;
    lampGroup.add(chimney);

    const lampLight = new THREE.PointLight('#ff9d47', 3.4, 8.2, 1.75);
    lampLight.position.set(-3.12, 1.08, -0.95);
    lampLight.castShadow = true;
    lampLight.shadow.mapSize.set(512, 512);
    lampLight.shadow.bias = -0.0008;
    this.group.add(lampLight);

    this.bedsideLampEntry = this.lighting.registerFlickerLight(lampLight, 3.4, {
      flickerSpeed: 8.5,
      flickerDepth: 0.26,
      bulbMesh: chimney,
      enabled: true,
    });

    this.interactables.register({
      id: 'bedside_lamp',
      mesh: lampGroup,
      getLabel: () => (this.bedsideLampEntry.enabled ? '[E] Extinguish Oil Lamp' : '[E] Light Oil Lamp'),
      onInteract: () => {
        this.bedsideLampEntry.enabled = !this.bedsideLampEntry.enabled;
        this.audio.playClick(900, 0.18);
      },
    });

    this.player.addCollider({ minX: -3.52, maxX: -2.84, minZ: -1.26, maxZ: -0.64 });
  }

  _buildWritingDesk() {
    // Along West wall South of the window: X in [-3.50, -2.56], Z in [+1.05, +2.65], drawers open toward +X
    const desk = new THREE.Group();
    desk.position.set(-3.04, 0, 1.85);
    this.group.add(desk);

    // Desktop surface
    this._addBox(0.92, 0.06, 1.64, this.tex.darkWood, 0, 0.78, 0, { parent: desk });
    // Back & left leg pedestal
    this._addBox(0.84, 0.75, 0.08, this.tex.darkWood, 0, 0.375, -0.74, { parent: desk });
    // Right drawer pedestal (Z from +0.16 to +0.76)
    this._addBox(0.82, 0.75, 0.56, this.tex.weatheredWood, -0.02, 0.375, 0.46, { parent: desk });
    // Modesty back panel
    this._addBox(0.05, 0.65, 1.54, this.tex.weatheredWood, -0.42, 0.42, 0, { parent: desk });

    // Wooden desk chair pushed slightly askew
    const chair = new THREE.Group();
    chair.position.set(0.68, 0, -0.22);
    chair.rotation.y = 0.38;
    desk.add(chair);
    this._addBox(0.44, 0.04, 0.44, this.tex.darkWood, 0, 0.46, 0, { parent: chair });
    this._addBox(0.04, 0.52, 0.44, this.tex.darkWood, 0.2, 0.72, 0, { parent: chair });
    for (const [cx, cz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
      this._addBox(0.04, 0.46, 0.04, this.tex.darkWood, cx, 0.23, cz, { parent: chair });
    }

    // Inkwell & brass candlestick prop on desktop
    const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.06, 10), this.tex.darkSteel);
    inkwell.position.set(-0.22, 0.84, -0.46);
    desk.add(inkwell);

    // ---- 3 INDIVIDUALLY ANIMATED SLIDING DESK DRAWERS ----
    // Drawer 1 (Top): Contains the HEAVY VINTAGE FLASHLIGHT!
    const topDrawer = this._makeDeskDrawer(desk, 0.63, 0.46);
    const flashPickup = new THREE.Group();
    const fBody = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.24, 12), this.tex.darkSteel);
    fBody.rotation.z = Math.PI / 2;
    fBody.rotation.y = 0.35;
    const fHead = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.028, 0.06, 14), this.tex.tarnishedBrass);
    fHead.rotation.z = Math.PI / 2;
    fHead.rotation.y = 0.35;
    fHead.position.set(0.12, 0, -0.04);
    flashPickup.add(fBody, fHead);
    flashPickup.position.set(0.04, -0.04, 0.0);
    topDrawer.group.add(flashPickup);

    const flashInteract = this.interactables.register({
      id: 'pickup_flashlight',
      mesh: flashPickup,
      enabled: false,
      label: '[E] Take Heavy Vintage Flashlight',
      onInteract: () => {
        flashPickup.visible = false;
        flashInteract.enabled = false;
        this.player.grantFlashlight(true);
        this.puzzle.onFlashlightCollected();
      },
    });

    let topOpen = false;
    this.interactables.register({
      id: 'desk_drawer_top',
      mesh: topDrawer.front,
      getLabel: () => (topOpen ? '[E] Close Top Desk Drawer' : '[E] Open Top Desk Drawer'),
      onInteract: () => {
        topOpen = !topOpen;
        this.audio.playDrawerSlide(topOpen, new THREE.Vector3(-2.6, 0.63, 2.3));
        this.interactables.animateSlide('desk_top', topDrawer.group, 'x', topOpen ? 0.38 : 0.03, 0.4);
        if (flashPickup.visible) flashInteract.enabled = topOpen;
      },
    });

    // Drawer 2 (Middle): Contains DR. MERCER'S FINAL ENTRY (Safe combination clue guide!)
    const midDrawer = this._makeDeskDrawer(desk, 0.42, 0.46);
    const diaryMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.28), this.tex.paper);
    diaryMesh.rotation.x = -Math.PI / 2;
    diaryMesh.rotation.z = -0.12;
    diaryMesh.position.set(0.05, -0.06, 0);
    midDrawer.group.add(diaryMesh);

    const diaryInteract = this.interactables.register({
      id: 'note_mercer_diary',
      mesh: diaryMesh,
      enabled: false,
      label: "[E] Read Dr. Mercer's Final Entry",
      onInteract: () => {
        this.audio.playPaperRustle();
        this.ui.openNote(LORE_NOTES.mercerDiary);
      },
    });

    let midOpen = false;
    this.interactables.register({
      id: 'desk_drawer_mid',
      mesh: midDrawer.front,
      getLabel: () => (midOpen ? '[E] Close Middle Desk Drawer' : '[E] Open Middle Desk Drawer'),
      onInteract: () => {
        midOpen = !midOpen;
        this.audio.playDrawerSlide(midOpen, new THREE.Vector3(-2.6, 0.42, 2.3));
        this.interactables.animateSlide('desk_mid', midDrawer.group, 'x', midOpen ? 0.38 : 0.03, 0.4);
        diaryInteract.enabled = midOpen;
      },
    });

    // Drawer 3 (Bottom): Empty dusty drawer with subtle spiderweb / creepy surprise whisper
    const botDrawer = this._makeDeskDrawer(desk, 0.21, 0.46);
    let botOpen = false;
    let botWhispered = false;
    this.interactables.register({
      id: 'desk_drawer_bot',
      mesh: botDrawer.front,
      getLabel: () => (botOpen ? '[E] Close Bottom Desk Drawer' : '[E] Open Bottom Desk Drawer'),
      onInteract: () => {
        botOpen = !botOpen;
        this.audio.playDrawerSlide(botOpen, new THREE.Vector3(-2.6, 0.21, 2.3));
        this.interactables.animateSlide('desk_bot', botDrawer.group, 'x', botOpen ? 0.36 : 0.03, 0.42);
        if (botOpen && !botWhispered) {
          botWhispered = true;
          this.ui.showToast('Only dead moths and ash... wait — did something just whisper behind you?');
          this.audio.playWhisper(new THREE.Vector3(1.2, 1.6, 2.6));
        }
      },
    });

    this.player.addCollider({ minX: -3.54, maxX: -2.50, minZ: 1.02, maxZ: 2.70 });
  }

  _makeDeskDrawer(parent, y, z) {
    const g = new THREE.Group();
    g.position.set(0.03, y, z);
    parent.add(g);

    // Tray bottom, sides, and decorative front face with brass pull handle
    this._addBox(0.72, 0.02, 0.46, this.tex.weatheredWood, 0, -0.075, 0, { parent: g });
    this._addBox(0.72, 0.14, 0.02, this.tex.weatheredWood, 0, 0, -0.22, { parent: g });
    this._addBox(0.72, 0.14, 0.02, this.tex.weatheredWood, 0, 0, 0.22, { parent: g });
    const front = this._addBox(0.04, 0.18, 0.50, this.tex.darkWood, 0.38, 0, 0, { parent: g });
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.025, 0.12), this.tex.tarnishedBrass);
    pull.position.set(0.415, 0, 0);
    g.add(pull);
    return { group: g, front };
  }

  _buildGothicWardrobe() {
    // South wall east-center: X in [+0.60, +2.00], Z in [+2.32, +3.16], opens North (-Z)
    // Player can actually walk INSIDE to hide!
    const w = new THREE.Group();
    w.position.set(1.30, 0, 2.74);
    this.group.add(w);

    // Carcass: back, left side, right side, top cornice, bottom floor
    this._addBox(1.42, 2.38, 0.06, this.tex.darkWood, 0, 1.19, 0.39, { parent: w });
    this._addBox(0.07, 2.38, 0.82, this.tex.darkWood, -0.68, 1.19, 0, { parent: w });
    this._addBox(0.07, 2.38, 0.82, this.tex.darkWood, 0.68, 1.19, 0, { parent: w });
    this._addBox(1.52, 0.14, 0.90, this.tex.darkWood, 0, 2.40, -0.02, { parent: w });
    this._addBox(1.40, 0.08, 0.80, this.tex.weatheredWood, 0, 0.04, 0, { parent: w });

    // Hanging rail & dark tattered Victorian coat on left side
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.28, 8), this.tex.rustedIron);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, 1.98, 0.05);
    w.add(rail);
    this._addBox(0.28, 1.15, 0.18, this.tex.blanket, -0.44, 1.38, 0.06, { parent: w });

    // ---- CLUE #2: CARVED "VII" (7 TALLY MARKS) ON INTERIOR BACK WALL ----
    const tallyPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), this.tex.wallTally);
    tallyPlane.rotation.y = Math.PI;
    tallyPlane.position.set(0.10, 1.48, 0.345);
    w.add(tallyPlane);

    const tallyInteract = this.interactables.register({
      id: 'wardrobe_tally_clue',
      mesh: tallyPlane,
      enabled: false,
      label: '[E] Examine Scratched Tally Marks',
      onInteract: () => {
        this.puzzle.recordClue('wardrobe', 'Clue II Logged: Seven souls carved inside the wardrobe ("7")');
      },
    });

    // Double Hinged Wardrobe Doors (swing open outward toward -Z)
    const leftPivot = new THREE.Group();
    leftPivot.position.set(-0.64, 1.19, -0.40);
    w.add(leftPivot);
    const leftDoor = this._addBox(0.63, 2.26, 0.05, this.tex.darkWood, 0.32, 0, 0, { parent: leftPivot });
    const lHandle = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), this.tex.tarnishedBrass);
    lHandle.position.set(0.56, -0.05, -0.04);
    leftPivot.add(lHandle);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(0.64, 1.19, -0.40);
    w.add(rightPivot);
    const rightDoor = this._addBox(0.63, 2.26, 0.05, this.tex.darkWood, -0.32, 0, 0, { parent: rightPivot });
    const rHandle = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), this.tex.tarnishedBrass);
    rHandle.position.set(-0.56, -0.05, -0.04);
    rightPivot.add(rHandle);

    this.wardrobeLeftPivot = leftPivot;
    this.wardrobeRightPivot = rightPivot;

    // Colliders for wardrobe walls (leaving front open when doors open so player can hide inside!)
    this.player.addCollider({ minX: 0.56, maxX: 0.68, minZ: 2.32, maxZ: 3.16 });
    this.player.addCollider({ minX: 1.92, maxX: 2.04, minZ: 2.32, maxZ: 3.16 });
    const frontCollider = this.player.addCollider({ minX: 0.66, maxX: 1.94, minZ: 2.28, maxZ: 2.42 });

    const refreshWardrobeState = () => {
      const anyOpen = this.wardrobeLeftOpen || this.wardrobeRightOpen;
      tallyInteract.enabled = anyOpen;
      frontCollider.enabled = !(this.wardrobeLeftOpen && this.wardrobeRightOpen);
    };

    this.interactables.register({
      id: 'wardrobe_door_left',
      mesh: leftDoor,
      getLabel: () => (this.wardrobeLeftOpen ? '[E] Close Wardrobe Left Door' : '[E] Open Wardrobe Left Door'),
      onInteract: () => {
        this.wardrobeLeftOpen = !this.wardrobeLeftOpen;
        this.audio.playCreak(0.24, 240, new THREE.Vector3(1.0, 1.4, 2.4));
        this.interactables.animateRotate('wardrobe_l', leftPivot, 'y', this.wardrobeLeftOpen ? 1.85 : 0, 0.55);
        refreshWardrobeState();
      },
    });

    this.interactables.register({
      id: 'wardrobe_door_right',
      mesh: rightDoor,
      getLabel: () => (this.wardrobeRightOpen ? '[E] Close Wardrobe Right Door' : '[E] Open Wardrobe Right Door'),
      onInteract: () => {
        this.wardrobeRightOpen = !this.wardrobeRightOpen;
        this.audio.playCreak(0.24, 210, new THREE.Vector3(1.6, 1.4, 2.4));
        this.interactables.animateRotate('wardrobe_r', rightPivot, 'y', this.wardrobeRightOpen ? -1.85 : 0, 0.55);
        refreshWardrobeState();
      },
    });

    // Register interior as a working stealth hiding spot!
    this.player.hidingZones.push({
      minX: 0.72,
      maxX: 1.88,
      minZ: 2.38,
      maxZ: 3.08,
      checkClosed: () => !this.wardrobeLeftOpen || !this.wardrobeRightOpen || this.player.isCrouching,
    });
  }

  _buildVanityAndMirror() {
    // South wall west-center: X in [-1.50, -0.20], Z in [+2.48, +3.14], facing North (-Z)
    const van = new THREE.Group();
    van.position.set(-0.85, 0, 2.82);
    this.group.add(van);

    // Dresser body
    this._addBox(1.32, 0.06, 0.62, this.tex.darkWood, 0, 0.84, 0, { parent: van });
    this._addBox(1.26, 0.78, 0.56, this.tex.weatheredWood, 0, 0.42, 0.02, { parent: van });

    // Cracked antique oval/rectangular mirror frame mounted on back
    this._addBox(0.86, 1.06, 0.07, this.tex.darkWood, 0, 1.42, 0.26, { parent: van });

    const mirrorMat = new THREE.MeshStandardMaterial({
      color: '#46525c',
      roughness: 0.12,
      metalness: 0.92,
      emissive: '#0c1218',
      emissiveIntensity: 0.35,
    });
    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.92), mirrorMat);
    mirrorGlass.rotation.y = Math.PI;
    mirrorGlass.position.set(0, 1.42, 0.222);
    van.add(mirrorGlass);

    // Subtle ghostly face silhouette plane embedded inside mirror (flashes during mirror scare!)
    const ghostMat = new THREE.MeshBasicMaterial({
      color: '#c9d7e8',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const ghostPlane = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), ghostMat);
    ghostPlane.rotation.y = Math.PI;
    ghostPlane.position.set(0.04, 1.48, 0.215);
    van.add(ghostPlane);
    this.mirrorGhostMesh = ghostPlane;

    let mirrorScared = false;
    this.interactables.register({
      id: 'vanity_mirror',
      mesh: mirrorGlass,
      label: '[E] Look into Cracked Mirror',
      onInteract: () => {
        if (!mirrorScared) {
          mirrorScared = true;
          this.mirrorGhostTimer = 0.65;
          this.audio.playStinger(0.65);
          this.ui.showToast('For a split second, a pale figure stood directly behind your shoulder...');
        } else {
          this.ui.showToast('Only your pale reflection stares back through the hairline cracks.');
        }
      },
    });

    // ---- LEFT VANITY DRAWER (Empty / silver comb) ----
    const leftD = this._makeVanityDrawer(van, -0.32, 0.64);
    let leftOpen = false;
    this.interactables.register({
      id: 'vanity_drawer_left',
      mesh: leftD.front,
      getLabel: () => (leftOpen ? '[E] Close Left Vanity Drawer' : '[E] Open Left Vanity Drawer'),
      onInteract: () => {
        leftOpen = !leftOpen;
        this.audio.playDrawerSlide(leftOpen, new THREE.Vector3(-1.1, 0.64, 2.5));
        this.interactables.animateSlide('van_left', leftD.group, 'z', leftOpen ? -0.34 : -0.02, 0.38);
      },
    });

    // ---- RIGHT VANITY DRAWER (Holds the RUSTY SCREWDRIVER for Lady Eleanor's Portrait!) ----
    const rightD = this._makeVanityDrawer(van, 0.32, 0.64);
    const screwGroup = new THREE.Group();
    const sHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.11, 10), this.tex.blanket);
    sHandle.rotation.z = Math.PI / 2;
    const sShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 8), this.tex.rustedIron);
    sShaft.rotation.z = Math.PI / 2;
    sShaft.position.x = 0.12;
    screwGroup.add(sHandle, sShaft);
    screwGroup.position.set(-0.04, -0.045, -0.04);
    screwGroup.rotation.y = 0.25;
    rightD.group.add(screwGroup);

    const screwInteract = this.interactables.register({
      id: 'pickup_screwdriver',
      mesh: screwGroup,
      enabled: false,
      label: '[E] Take Rusty Screwdriver',
      onInteract: () => {
        screwGroup.visible = false;
        screwInteract.enabled = false;
        this.audio.playKeyJingle();
        this.puzzle.onScrewdriverCollected();
      },
    });

    let rightOpen = false;
    this.interactables.register({
      id: 'vanity_drawer_right',
      mesh: rightD.front,
      getLabel: () => (rightOpen ? '[E] Close Right Vanity Drawer' : '[E] Open Right Vanity Drawer'),
      onInteract: () => {
        rightOpen = !rightOpen;
        this.audio.playDrawerSlide(rightOpen, new THREE.Vector3(-0.5, 0.64, 2.5));
        this.interactables.animateSlide('van_right', rightD.group, 'z', rightOpen ? -0.34 : -0.02, 0.38);
        if (screwGroup.visible) screwInteract.enabled = rightOpen;
      },
    });

    this.player.addCollider({ minX: -1.56, maxX: -0.14, minZ: 2.44, maxZ: 3.18 });
  }

  _makeVanityDrawer(parent, x, y) {
    const g = new THREE.Group();
    g.position.set(x, y, -0.02);
    parent.add(g);
    this._addBox(0.52, 0.02, 0.44, this.tex.weatheredWood, 0, -0.07, 0, { parent: g });
    this._addBox(0.02, 0.14, 0.44, this.tex.weatheredWood, -0.25, 0, 0, { parent: g });
    this._addBox(0.02, 0.14, 0.44, this.tex.weatheredWood, 0.25, 0, 0, { parent: g });
    const front = this._addBox(0.56, 0.18, 0.04, this.tex.darkWood, 0, 0, -0.26, { parent: g });
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), this.tex.tarnishedBrass);
    knob.position.set(0, 0, -0.295);
    g.add(knob);
    return { group: g, front };
  }

  _buildGrandfatherClock() {
    // North-East corner: X = 3.05, Z = -2.68, rotated facing room center
    const clock = new THREE.Group();
    clock.position.set(3.05, 0, -2.68);
    clock.rotation.y = -Math.PI * 0.72;
    this.group.add(clock);

    // Base plinth, waist, hood
    this._addBox(0.68, 0.42, 0.46, this.tex.darkWood, 0, 0.21, 0, { parent: clock });
    this._addBox(0.54, 1.34, 0.38, this.tex.weatheredWood, 0, 1.09, 0, { parent: clock });
    this._addBox(0.66, 0.64, 0.44, this.tex.darkWood, 0, 2.06, 0, { parent: clock });
    // Crown pediment
    this._addBox(0.74, 0.10, 0.50, this.tex.darkWood, 0, 2.41, 0, { parent: clock });

    // Clock Face (CLUE #1: Frozen at 3:00!)
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), this.tex.clockFace);
    face.position.set(0, 2.05, 0.226);
    clock.add(face);

    // Brass Pendulum inside recessed glass bay
    const pendPivot = new THREE.Group();
    pendPivot.position.set(0, 1.65, 0.195);
    clock.add(pendPivot);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.68, 8), this.tex.tarnishedBrass);
    rod.position.y = -0.34;
    const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16), this.tex.tarnishedBrass);
    bob.rotation.x = Math.PI / 2;
    bob.position.y = -0.70;
    pendPivot.add(rod, bob);
    this.clockPendulum = pendPivot;

    this.interactables.register({
      id: 'grandfather_clock',
      mesh: clock,
      label: '[E] Examine Grandfather Clock',
      onInteract: () => {
        this.audio.playClockChime(new THREE.Vector3(3.05, 1.9, -2.68));
        this.puzzle.recordClue('clock', 'Clue I Logged: The clock hands are frozen solid at 3:00 ("3")');
      },
    });

    this.player.addCollider({ minX: 2.66, maxX: 3.46, minZ: -3.08, maxZ: -2.28 });
  }

  _buildFireplace() {
    // East wall center: X = 3.22, Z = -0.35
    const fp = new THREE.Group();
    fp.position.set(3.22, 0, -0.35);
    this.group.add(fp);

    // Marble hearth & surround pillars
    this._addBox(0.78, 0.12, 1.88, this.tex.marble, -0.06, 0.06, 0, { parent: fp });
    this._addBox(0.68, 1.26, 0.34, this.tex.marble, 0, 0.69, -0.68, { parent: fp });
    this._addBox(0.68, 1.26, 0.34, this.tex.marble, 0, 0.69, 0.68, { parent: fp });
    this._addBox(0.74, 0.24, 1.86, this.tex.marble, -0.02, 1.38, 0, { parent: fp });
    // Chimney breast going up to ceiling
    this._addBox(0.56, 2.02, 1.56, this.tex.brick, 0.08, 2.48, 0, { parent: fp });
    // Dark soot firebox interior
    this._addBox(0.46, 1.10, 1.04, this.tex.brick, 0.12, 0.65, 0, { parent: fp });

    // Charred logs & iron grate
    const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.62, 8), this.tex.weatheredWood);
    log1.rotation.x = Math.PI / 2;
    log1.rotation.z = 0.2;
    log1.position.set(-0.08, 0.20, 0);
    fp.add(log1);

    // Melted wax candles on mantle
    const waxMat = new THREE.MeshStandardMaterial({ color: '#c4b89e', roughness: 0.7 });
    for (const [cz, ch] of [[-0.58, 0.18], [-0.46, 0.11], [0.54, 0.22]]) {
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, ch, 10), waxMat);
      candle.position.set(-0.18, 1.50 + ch / 2, cz);
      fp.add(candle);
    }

    // Charred servant note resting in the hearth ashes (hints screwdriver is in vanity drawer!)
    const ashNote = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), this.tex.paper);
    ashNote.rotation.x = -Math.PI / 2;
    ashNote.rotation.z = -0.35;
    ashNote.position.set(-0.28, 0.132, 0.18);
    fp.add(ashNote);

    this.interactables.register({
      id: 'note_servant_ash',
      mesh: ashNote,
      label: '[E] Read Charred Servant Note',
      onInteract: () => {
        this.audio.playPaperRustle();
        this.ui.openNote(LORE_NOTES.servantAshNote);
      },
    });

    this.player.addCollider({ minX: 2.82, maxX: 3.62, minZ: -1.32, maxZ: 0.62 });
  }

  _buildPortraitAndWallSafe() {
    // Eye-level on East Wall South of Fireplace: X = 3.55, Y = 1.62, Z = +1.75
    const station = new THREE.Group();
    station.position.set(3.55, 1.62, 1.75);
    this.group.add(station);

    // ---- RECESSED BRASS WALL SAFE (behind the portrait!) ----
    const safeBody = new THREE.Group();
    station.add(safeBody);
    // Recessed dark frame backing
    this._addBox(0.08, 0.56, 0.56, this.tex.darkSteel, 0.02, 0, 0, { parent: safeBody });
    // Interior hollow cavity backing
    this._addBox(0.02, 0.44, 0.44, this.tex.rustedIron, 0.05, 0, 0, { parent: safeBody });

    // Hinged Safe Door
    const safeDoorPivot = new THREE.Group();
    safeDoorPivot.position.set(-0.02, 0, -0.24);
    safeBody.add(safeDoorPivot);
    const safeDoorMesh = this._addBox(0.05, 0.46, 0.48, this.tex.darkSteel, 0, 0, 0.24, { parent: safeDoorPivot });
    // Brass combination dial on safe door
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.035, 18), this.tex.tarnishedBrass);
    dial.rotation.z = Math.PI / 2;
    dial.position.set(-0.04, 0, 0.24);
    safeDoorPivot.add(dial);
    this.safeDoorPivot = safeDoorPivot;

    // ---- ORNATE BEDROOM SKELETON KEY (inside safe!) ----
    const keyGroup = new THREE.Group();
    const keyBow = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.008, 8, 16), this.tex.tarnishedBrass);
    const keyShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.13, 8), this.tex.tarnishedBrass);
    keyShaft.position.y = -0.09;
    const keyBit = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.022, 0.01), this.tex.tarnishedBrass);
    keyBit.position.set(0.02, -0.13, 0);
    keyGroup.add(keyBow, keyShaft, keyBit);
    keyGroup.rotation.y = Math.PI / 2;
    keyGroup.position.set(0.01, -0.04, 0.02);
    keyGroup.visible = false;
    safeBody.add(keyGroup);
    this.skeletonKeyMesh = keyGroup;

    this.skeletonKeyInteractable = this.interactables.register({
      id: 'pickup_skeleton_key',
      mesh: keyGroup,
      enabled: false,
      label: '[E] Take Ornate Bedroom Skeleton Key',
      onInteract: () => {
        keyGroup.visible = false;
        this.skeletonKeyInteractable.enabled = false;
        this.audio.playKeyJingle();
        this.puzzle.onSkeletonKeyCollected();
      },
    });

    const safeInteract = this.interactables.register({
      id: 'wall_safe',
      mesh: safeDoorPivot,
      enabled: false,
      getLabel: () => (this.puzzle.safeUnlocked ? '[E] Wall Safe (Unlocked)' : '[E] Unlock Brass Wall Safe (3-Digit Code)'),
      onInteract: () => {
        if (this.puzzle.safeUnlocked) return;
        this.ui.openSafeModal();
      },
    });

    // Hook safe unlock animation
    this.puzzle.onSafeUnlocked(() => {
      safeInteract.enabled = false;
      keyGroup.visible = true;
      this.interactables.animateRotate('wall_safe_open', safeDoorPivot, 'y', -2.05, 0.85, () => {
        this.skeletonKeyInteractable.enabled = true;
      });
    });

    // ---- LADY ELEANOR BLACKWOOD'S CROOKED OIL PORTRAIT (covers safe!) ----
    const portraitPivot = new THREE.Group();
    portraitPivot.position.set(-0.06, 0, -0.44);
    station.add(portraitPivot);

    // Ornate gilded frame + portrait canvas
    const frame = this._addBox(0.06, 1.12, 0.86, this.tex.tarnishedBrass, 0, 0, 0.44, { parent: portraitPivot });
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.96), this.tex.portrait);
    canvas.rotation.y = -Math.PI / 2;
    canvas.position.set(-0.035, 0, 0.44);
    portraitPivot.add(canvas);
    // Slightly crooked unsettling tilt
    portraitPivot.rotation.x = 0.045;

    const portraitInteract = this.interactables.register({
      id: 'lady_portrait',
      mesh: portraitPivot,
      getLabel: () => {
        if (this.puzzle.portraitRemoved) return '';
        return this.player && this.puzzle.inventory.hasItem('screwdriver')
          ? "[E] Unscrew Lady Eleanor's Portrait (Rusty Screwdriver)"
          : "[E] Inspect Lady Eleanor's Portrait (Bolted Tight)";
      },
      onInteract: () => {
        if (this.puzzle.portraitRemoved) return;
        if (!this.puzzle.inventory.hasItem('screwdriver')) {
          this.audio.playLockedRattle(new THREE.Vector3(3.45, 1.62, 1.75));
          this.ui.showToast('The frame sits over a hollow cavity, bolted tight with two rusted screws. You need a screwdriver.');
          return;
        }
        portraitInteract.enabled = false;
        this.audio.playHeavyUnlock(new THREE.Vector3(3.45, 1.62, 1.75));
        this.interactables.animateRotate('portrait_swing', portraitPivot, 'y', -2.25, 0.9, () => {
          safeInteract.enabled = true;
        });
        this.puzzle.onPortraitUnscrewed();
      },
    });
  }

  _buildExitDoor() {
    // North Wall Exit Doorway: X in [-0.62, +0.62], Z = -3.20, height 2.38m
    // Frame jambs & lintel
    this._addBox(0.12, 2.42, 0.22, this.tex.darkWood, -0.66, 1.21, -3.20);
    this._addBox(0.12, 2.42, 0.22, this.tex.darkWood, 0.66, 1.21, -3.20);
    this._addBox(1.44, 0.14, 0.24, this.tex.darkWood, 0, 2.42, -3.20);

    // Hinged Heavy Oak Door Pivot (hinged left X = -0.60, opens outward into hallway -Z!)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.60, 0, -3.20);
    this.group.add(doorPivot);
    this.bedroomDoorPivot = doorPivot;

    const doorPanel = this._addBox(1.20, 2.36, 0.08, this.tex.darkWood, 0.60, 1.18, 0, { parent: doorPivot });

    // Raised decorative oak door moldings
    this._addBox(0.84, 0.72, 0.02, this.tex.weatheredWood, 0.60, 1.72, 0.045, { parent: doorPivot });
    this._addBox(0.84, 0.72, 0.02, this.tex.weatheredWood, 0.60, 0.66, 0.045, { parent: doorPivot });

    // Scratched warning decal on inner face ("DON'T OPEN IT — IT LISTENS IN THE HALL")
    const scratch = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.56), this.tex.doorScratch);
    scratch.position.set(0.60, 1.62, 0.058);
    doorPivot.add(scratch);

    // Brass handle & iron chains + padlock visual
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), this.tex.tarnishedBrass);
    handle.position.set(1.06, 1.04, 0.075);
    doorPivot.add(handle);

    const chainGroup = new THREE.Group();
    doorPivot.add(chainGroup);
    const bar1 = this._addBox(1.12, 0.04, 0.04, this.tex.rustedIron, 0.60, 1.15, 0.065, { parent: chainGroup });
    bar1.rotation.z = 0.16;
    const bar2 = this._addBox(1.12, 0.04, 0.04, this.tex.rustedIron, 0.60, 1.00, 0.065, { parent: chainGroup });
    bar2.rotation.z = -0.14;
    const padlock = this._addBox(0.10, 0.14, 0.06, this.tex.tarnishedBrass, 0.96, 1.05, 0.085, { parent: chainGroup });
    padlock.name = 'padlock';

    // Dynamic collider while door is shut
    this.bedroomDoorCollider = this.player.addCollider({
      id: 'bedroom_exit_door',
      minX: -0.64,
      maxX: 0.64,
      minZ: -3.34,
      maxZ: -3.06,
      enabled: true,
    });

    this.interactables.register({
      id: 'bedroom_exit_door',
      mesh: doorPivot,
      getLabel: () => {
        if (this.bedroomDoorOpen) return '[E] Close Bedroom Door';
        if (this.puzzle.bedroomEscaped) return '[E] Open Bedroom Door';
        return this.puzzle.inventory.hasItem('bedroom_key')
          ? '[E] Unlock Padlock (Bedroom Skeleton Key)'
          : '[E] Heavy Oak Door (Locked — Requires Skeleton Key)';
      },
      onInteract: () => {
        const doorPos = new THREE.Vector3(0, 1.2, -3.2);
        if (!this.puzzle.bedroomEscaped) {
          if (!this.puzzle.inventory.hasItem('bedroom_key')) {
            this.audio.playLockedRattle(doorPos);
            this.ui.showToast('Heavy iron chains and a tarnished padlock seal the oak door. Find the Skeleton Key.');
            return;
          }
          // Unlock & drop chains!
          chainGroup.visible = false;
          this.audio.playHeavyUnlock(doorPos);
          this.bedroomDoorOpen = true;
          this.bedroomDoorCollider.enabled = false;
          this.interactables.animateRotate('bedroom_door_swing', doorPivot, 'y', 1.62, 1.25);
          this.puzzle.onBedroomDoorUnlocked();
        } else {
          this.bedroomDoorOpen = !this.bedroomDoorOpen;
          this.audio.playCreak(0.32, 180, doorPos);
          this.bedroomDoorCollider.enabled = !this.bedroomDoorOpen;
          this.interactables.animateRotate(
            'bedroom_door_swing',
            doorPivot,
            'y',
            this.bedroomDoorOpen ? 1.62 : 0,
            0.85
          );
        }
      },
    });
  }

  _buildAtmosphericProps() {
    // Overturned antique wooden stool near South-East corner (environmental storytelling)
    const stool = new THREE.Group();
    stool.position.set(2.45, 0.20, 1.40);
    stool.rotation.set(1.42, 0.6, 0.2);
    this.group.add(stool);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 12), this.tex.darkWood);
    stool.add(seat);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.42, 8), this.tex.weatheredWood);
      leg.position.set(Math.cos(a) * 0.12, -0.21, Math.sin(a) * 0.12);
      stool.add(leg);
    }

    // Subtle dusty cobweb planes in top ceiling corners
    const webMat = new THREE.MeshBasicMaterial({
      color: '#6e757d',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const [wx, wz, ry] of [
      [-3.25, -2.85, Math.PI / 4],
      [3.25, 2.85, -Math.PI * 0.75],
      [-3.25, 2.85, -Math.PI / 4],
    ]) {
      const web = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.72), webMat);
      web.position.set(wx, 3.16, wz);
      web.rotation.y = ry;
      this.group.add(web);
    }
  }

  triggerParanormalWardrobeCreak() {
    if (!this.wardrobeLeftOpen) {
      this.wardrobeLeftOpen = true;
      this.audio.playCreak(0.28, 175, new THREE.Vector3(1.0, 1.4, 2.4));
      this.interactables.animateRotate('wardrobe_l_spook', this.wardrobeLeftPivot, 'y', 0.58, 1.4);
    }
  }

  startClockChimes() {
    this.clockRunning = true;
    const pos = new THREE.Vector3(3.05, 1.9, -2.68);
    this.audio.playClockChime(pos);
    setTimeout(() => this.audio.playClockChime(pos), 1450);
    setTimeout(() => this.audio.playClockChime(pos), 2900);
  }

  update(dt, elapsed) {
    if (this.clockRunning && this.clockPendulum) {
      this.clockPendulum.rotation.z = Math.sin(elapsed * 2.6) * 0.16;
    }

    if (this.mirrorGhostTimer > 0 && this.mirrorGhostMesh) {
      this.mirrorGhostTimer = Math.max(0, this.mirrorGhostTimer - dt);
      const alpha = this.mirrorGhostTimer > 0.15 ? 0.65 : this.mirrorGhostTimer * 4;
      this.mirrorGhostMesh.material.opacity = alpha * (0.7 + Math.random() * 0.3);
    } else if (this.mirrorGhostMesh) {
      this.mirrorGhostMesh.material.opacity = 0;
    }
  }
}
