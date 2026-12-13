import * as THREE from '../../vendor/three/three.module.min.js';
import { LORE_NOTES } from '../puzzle/EscapePuzzle.js';

/**
 * Builds the connected 2nd-floor wings of Blackwood Manor (Y = 0):
 * 1. The Blackwood Library (X: [-10.4, -2.16], Z: [-14.2, -7.4])
 *    - Three-Tome Bookshelf Puzzle, sliding Secret Bookshelf, Fuse #1 desk drawer
 * 2. Secret Stone Passage (X: [-9.2, -7.4], Z: [-16.2, -14.2])
 * 3. Dr. Mercer's Study & Apothecary (X: [-10.4, -2.16], Z: [-21.8, -16.2])
 *    - Heavy Crowbar, Silver Crest (Left), Nailed Supply Crate (Fuse #2 + Brass Matchbook)
 * 4. The Moonlit Sanctum Chapel (X: [-4.0, +4.0], Z: [-28.8, -22.46])
 *    - Stained glass rose window, pews, Sanctum Altar accepting the Blackwood Family Crest
 */
export class UpperMansionRooms {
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

    this.altarCrestMesh = null;
    this.altarLight = null;
    this.bookPivots = {};

    this._buildLibrary();
    this._buildSecretPassage();
    this._buildStudy();
    this._buildSanctumChapel();
  }

  _addBox(w, h, d, mat, x, y, z, { cast = true, receive = true, parent = this.group } = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }

  _addWall(w, h, x, z, rotY, mat = this.tex.hallWallpaper) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.group.add(g);

    const wainH = 1.05;
    const low = new THREE.Mesh(new THREE.PlaneGeometry(w, wainH), this.tex.wainscot);
    low.position.y = wainH / 2;
    low.receiveShadow = true;
    g.add(low);

    const high = new THREE.Mesh(new THREE.PlaneGeometry(w, h - wainH), mat);
    high.position.y = wainH + (h - wainH) / 2;
    high.receiveShadow = true;
    g.add(high);

    this._addBox(w, 0.08, 0.06, this.tex.darkWood, 0, wainH, 0.03, { cast: false, parent: g });
  }

  // =========================================================================
  // 1. THE BLACKWOOD LIBRARY
  // =========================================================================
  _buildLibrary() {
    // Bounds: X in [-10.4, -2.16] (8.24m), Z in [-14.2, -7.4] (6.8m), H = 4.2m
    const W = 8.24;
    const D = 6.8;
    const H = 4.2;
    const cx = -6.28;
    const cz = -10.8;

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.woodFloor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    floor.receiveShadow = true;
    this.group.add(floor);

    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.6), this.tex.rug);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-6.1, 0.008, -10.8);
    rug.receiveShadow = true;
    this.group.add(rug);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.plaster);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, H, cz);
    this.group.add(ceil);

    // Walls
    // South wall (Z = -7.4, facing North -Z -> rotY = Math.PI)
    this._addWall(W, H, cx, -7.4, Math.PI);
    this.player.addCollider({ minX: -10.6, maxX: -2.0, minZ: -7.52, maxZ: -7.15 });

    // West wall (X = -10.4, facing East +X -> rotY = Math.PI / 2)
    this._addWall(D, H, -10.4, cz, Math.PI / 2);
    this.player.addCollider({ minX: -10.65, maxX: -10.28, minZ: -14.4, maxZ: -7.2 });

    // East wall (X = -2.16, facing West -X -> rotY = -Math.PI / 2) around Library doorway Z in [-11.44, -10.16]
    this._addWall(2.76, H, -2.16, -8.78, -Math.PI / 2);
    this._addWall(2.76, H, -2.16, -12.82, -Math.PI / 2);
    const eastHdr = new THREE.Mesh(new THREE.PlaneGeometry(1.28, H - 2.42), this.tex.hallWallpaper);
    eastHdr.rotation.y = -Math.PI / 2;
    eastHdr.position.set(-2.16, 2.42 + (H - 2.42) / 2, -10.8);
    this.group.add(eastHdr);

    // North wall (Z = -14.2, facing South +Z -> rotY = 0) with SECRET PASSAGE GAP X in [-9.15, -7.45]
    this._addWall(1.25, H, -9.775, -14.2, 0);
    this._addWall(5.29, H, -4.805, -14.2, 0);
    const northHdr = new THREE.Mesh(new THREE.PlaneGeometry(1.70, H - 2.48), this.tex.hallWallpaper);
    northHdr.position.set(-8.30, 2.48 + (H - 2.48) / 2, -14.2);
    this.group.add(northHdr);
    this.player.addCollider({ minX: -10.6, maxX: -9.15, minZ: -14.42, maxZ: -14.08 });
    this.player.addCollider({ minX: -7.45, maxX: -2.0, minZ: -14.42, maxZ: -14.08 });

    // ---- TOWERING MAHOGANY BOOKSHELVES ----
    // South bookshelves (facing North -Z -> rotY = Math.PI)
    this._buildBookcase(-5.2, -7.75, Math.PI, 2.8);
    this._buildBookcase(-8.4, -7.75, Math.PI, 2.4);
    // West bookshelves (facing East +X -> rotY = Math.PI / 2)
    this._buildBookcase(-10.05, -10.8, Math.PI / 2, 3.6);
    // North-East bookshelves (facing South +Z -> rotY = 0)
    this._buildBookcase(-4.8, -13.85, 0, 3.2);

    // ---- SECRET SLIDING BOOKSHELF (Blocks X in [-9.15, -7.45], Z = -14.02) ----
    const secretShelf = new THREE.Group();
    secretShelf.position.set(-8.30, 0, -13.98);
    this.group.add(secretShelf);
    this._addBox(1.74, 2.46, 0.42, this.tex.darkWood, 0, 1.23, 0, { parent: secretShelf });
    const bookFace = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 2.24), this.tex.bookshelf);
    bookFace.position.set(0, 1.23, 0.215);
    secretShelf.add(bookFace);

    const secretCollider = this.player.addCollider({
      id: 'library_secret_shelf',
      minX: -9.2,
      maxX: -7.4,
      minZ: -14.32,
      maxZ: -13.72,
      enabled: true,
    });

    const openSecretBookshelf = () => {
      secretCollider.enabled = false;
      this.audio.playStoneSlide(new THREE.Vector3(-8.3, 1.2, -14.0));
      this.renderer.triggerScreenShake(0.35);
      // Slide smoothly east along wall to expose the dark Secret Stone Passage!
      this.interactables.animateSlide('secret_shelf_slide', secretShelf, 'x', -6.45, 1.65);
    };

    // ---- THREE-TOME BOOKSHELF PUZZLE (Pull Crimson -> Emerald -> Obsidian in order!) ----
    this._addPuzzleBook({
      key: 'crimson',
      title: 'Crimson Tome ("Blood of Blackwood")',
      color: '#7d1515',
      pos: new THREE.Vector3(-5.2, 1.42, -7.96),
      rotY: Math.PI,
      onSolved: openSecretBookshelf,
    });
    this._addPuzzleBook({
      key: 'emerald',
      title: 'Emerald Tome ("Roots Beneath the Floor")',
      color: '#185c37',
      pos: new THREE.Vector3(-9.82, 1.48, -10.8),
      rotY: Math.PI / 2,
      onSolved: openSecretBookshelf,
    });
    this._addPuzzleBook({
      key: 'obsidian',
      title: 'Obsidian Tome ("The Seventh Bell")',
      color: '#1b1d29',
      pos: new THREE.Vector3(-5.6, 1.52, -13.62),
      rotY: 0,
      onSolved: openSecretBookshelf,
    });

    // ---- CENTRAL READING TABLE WITH BANKER'S LAMP, ARCHIVIST LEDGER, AND FUSE #1 DRAWER ----
    const table = new THREE.Group();
    table.position.set(-6.1, 0, -10.8);
    this.group.add(table);
    this._addBox(2.2, 0.08, 1.24, this.tex.darkWood, 0, 0.80, 0, { parent: table });
    this._addBox(2.04, 0.22, 1.08, this.tex.weatheredWood, 0, 0.65, 0, { parent: table });
    for (const [lx, lz] of [[-0.95, -0.52], [0.95, -0.52], [-0.95, 0.52], [0.95, 0.52]]) {
      this._addBox(0.08, 0.78, 0.08, this.tex.darkWood, lx, 0.39, lz, { parent: table });
    }
    this.player.addCollider({ minX: -7.24, maxX: -4.96, minZ: -11.46, maxZ: -10.14 });

    // Glowing Emerald Banker's Lamp
    const bBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.06, 12), this.tex.tarnishedBrass);
    bBase.position.set(-0.62, 0.87, -0.22);
    const bStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.28, 8), this.tex.tarnishedBrass);
    bStem.position.set(-0.62, 1.02, -0.22);
    const shadeMat = new THREE.MeshStandardMaterial({
      color: '#287a4e',
      emissive: '#1e7545',
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const bShade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.18, 10), shadeMat);
    bShade.rotation.z = Math.PI / 2;
    bShade.position.set(-0.62, 1.15, -0.22);
    table.add(bBase, bStem, bShade);

    const libLight = new THREE.PointLight('#6ce09e', 5.2, 11.5, 1.5);
    libLight.position.set(-6.7, 1.38, -11.0);
    this.group.add(libLight);
    this.lighting.registerFlickerLight(libLight, 5.2, {
      flickerSpeed: 5.0,
      flickerDepth: 0.16,
      bulbMesh: bShade,
    });

    // Archivist's Secret Passage Note resting on table
    const ledgerMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.36), this.tex.paper);
    ledgerMesh.rotation.x = -Math.PI / 2;
    ledgerMesh.rotation.z = 0.12;
    ledgerMesh.position.set(0.35, 0.848, 0.12);
    table.add(ledgerMesh);

    this.interactables.register({
      id: 'library_archivist_note',
      mesh: ledgerMesh,
      label: "[E] Read Archivist's Secret Passage Note",
      onInteract: () => {
        this.audio.playPaperRustle();
        this.ui.openNote(LORE_NOTES.libraryLedger);
      },
    });

    // Sliding Library Table Drawer (slides East +X toward doorway -> contains 15A CERAMIC FUSE #1!)
    const libDrawer = new THREE.Group();
    libDrawer.position.set(0.66, 0.65, 0);
    table.add(libDrawer);
    this._addBox(0.68, 0.02, 0.56, this.tex.weatheredWood, 0, -0.07, 0, { parent: libDrawer });
    const dFront = this._addBox(0.04, 0.16, 0.60, this.tex.darkWood, 0.36, 0, 0, { parent: libDrawer });
    const dKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), this.tex.tarnishedBrass);
    dKnob.position.set(0.395, 0, 0);
    libDrawer.add(dKnob);

    const fuse1 = this._makeFuseMesh();
    fuse1.position.set(0.12, -0.03, 0.02);
    libDrawer.add(fuse1);

    const fuse1Interact = this.interactables.register({
      id: 'pickup_fuse_1',
      mesh: fuse1,
      enabled: false,
      label: '[E] Take 15A Ceramic Fuse (Library)',
      onInteract: () => {
        fuse1.visible = false;
        fuse1Interact.enabled = false;
        this.audio.playKeyJingle();
        this.puzzle.onFuseCollected('fuse_1', '15A Ceramic Fuse (Library)');
      },
    });

    let libDrawerOpen = false;
    this.interactables.register({
      id: 'library_table_drawer',
      mesh: dFront,
      getLabel: () => (libDrawerOpen ? '[E] Close Library Table Drawer' : '[E] Open Library Table Drawer'),
      onInteract: () => {
        libDrawerOpen = !libDrawerOpen;
        this.audio.playDrawerSlide(libDrawerOpen, new THREE.Vector3(-5.0, 0.65, -10.8));
        this.interactables.animateSlide('lib_drawer', libDrawer, 'x', libDrawerOpen ? 1.04 : 0.66, 0.4);
        if (fuse1.visible) fuse1Interact.enabled = libDrawerOpen;
      },
    });
  }

  _buildBookcase(x, z, rotY, width) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.group.add(g);
    this._addBox(width, 2.95, 0.44, this.tex.darkWood, 0, 1.475, 0, { parent: g });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.16, 2.72), this.tex.bookshelf);
    face.position.set(0, 1.475, 0.225);
    g.add(face);

    // Shelf collider
    const hw = rotY === 0 || rotY === Math.PI ? width / 2 : 0.26;
    const hd = rotY === 0 || rotY === Math.PI ? 0.26 : width / 2;
    this.player.addCollider({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
  }

  _addPuzzleBook({ key, title, color, pos, rotY, onSolved }) {
    const pivot = new THREE.Group();
    pivot.position.copy(pos);
    pivot.rotation.y = rotY;
    this.group.add(pivot);

    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.55,
      emissive: color,
      emissiveIntensity: 0.22,
    });
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.30, 0.24), mat);
    book.position.set(0, 0.15, 0.08);
    pivot.add(book);
    // Gold spine inlay band
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.03, 0.02), this.tex.tarnishedBrass);
    band.position.set(0, 0.22, 0.195);
    pivot.add(band);

    this.bookPivots[key] = pivot;

    this.interactables.register({
      id: `book_${key}`,
      mesh: pivot,
      getLabel: () =>
        this.puzzle.secretPassageOpen
          ? `[E] ${title} (Mechanism Unlocked)`
          : `[E] Pull ${title}`,
      onInteract: () => {
        if (this.puzzle.secretPassageOpen) return;
        this.audio.playBookPull(pos);
        const res = this.puzzle.onBookPulled(key);
        if (res.reset) {
          for (const k of Object.keys(this.bookPivots)) {
            this.interactables.animateRotate(`book_${k}_rot`, this.bookPivots[k], 'x', 0, 0.35);
          }
        } else {
          this.interactables.animateRotate(`book_${key}_rot`, pivot, 'x', 0.42, 0.35);
          if (res.solved && onSolved) {
            onSolved();
          }
        }
      },
    });
  }

  // =========================================================================
  // 2. SECRET STONE PASSAGE (Connects Library Z=-14.2 to Study Z=-16.2)
  // =========================================================================
  _buildSecretPassage() {
    // Bounds: X in [-9.15, -7.45] (1.7m), Z in [-16.2, -14.2] (2.0m), H = 2.5m
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.1), this.tex.stone);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(-8.30, 0, -15.2);
    floor.receiveShadow = true;
    this.group.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.1), this.tex.cellarBrick);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(-8.30, 2.5, -15.2);
    this.group.add(ceil);

    // Side brick passage walls
    const wLeft = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.5), this.tex.cellarBrick);
    wLeft.rotation.y = Math.PI / 2;
    wLeft.position.set(-9.15, 1.25, -15.2);
    this.group.add(wLeft);

    const wRight = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.5), this.tex.cellarBrick);
    wRight.rotation.y = -Math.PI / 2;
    wRight.position.set(-7.45, 1.25, -15.2);
    this.group.add(wRight);

    this.player.addCollider({ minX: -9.4, maxX: -9.12, minZ: -16.25, maxZ: -14.15 });
    this.player.addCollider({ minX: -7.48, maxX: -7.2, minZ: -16.25, maxZ: -14.15 });

    const passLight = new THREE.PointLight('#ff8f3a', 2.4, 5.5, 1.8);
    passLight.position.set(-8.30, 2.2, -15.2);
    this.group.add(passLight);
    this.lighting.registerFlickerLight(passLight, 2.4, { flickerSpeed: 9.0, flickerDepth: 0.35 });
  }

  // =========================================================================
  // 3. DR. MERCER'S STUDY & APOTHECARY
  // =========================================================================
  _buildStudy() {
    // Bounds: X in [-10.4, -2.16] (8.24m), Z in [-21.8, -16.2] (5.6m), H = 4.2m
    const W = 8.24;
    const D = 5.6;
    const H = 4.2;
    const cx = -6.28;
    const cz = -19.0;

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.woodFloor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    floor.receiveShadow = true;
    this.group.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.plaster);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, H, cz);
    this.group.add(ceil);

    // North wall (Z = -21.8)
    this._addWall(W, H, cx, -21.8, 0);
    this.player.addCollider({ minX: -10.6, maxX: -2.0, minZ: -22.1, maxZ: -21.72 });

    // West wall (X = -10.4)
    this._addWall(D, H, -10.4, cz, Math.PI / 2);
    this.player.addCollider({ minX: -10.65, maxX: -10.28, minZ: -22.0, maxZ: -16.0 });

    // South wall (Z = -16.2) with SECRET PASSAGE opening X in [-9.15, -7.45]
    this._addWall(1.25, H, -9.775, -16.2, Math.PI);
    this._addWall(5.29, H, -4.805, -16.2, Math.PI);
    const southHdr = new THREE.Mesh(new THREE.PlaneGeometry(1.70, H - 2.48), this.tex.hallWallpaper);
    southHdr.rotation.y = Math.PI;
    southHdr.position.set(-8.30, 2.48 + (H - 2.48) / 2, -16.2);
    this.group.add(southHdr);
    this.player.addCollider({ minX: -10.6, maxX: -9.15, minZ: -16.32, maxZ: -16.02 });
    this.player.addCollider({ minX: -7.45, maxX: -2.0, minZ: -16.32, maxZ: -16.02 });

    // East wall (X = -2.16) around Study Shortcut Doorway Z in [-18.84, -17.56]
    this._addWall(1.36, H, -2.16, -16.88, -Math.PI / 2);
    this._addWall(2.96, H, -2.16, -20.32, -Math.PI / 2);
    const eastHdr = new THREE.Mesh(new THREE.PlaneGeometry(1.28, H - 2.42), this.tex.hallWallpaper);
    eastHdr.rotation.y = -Math.PI / 2;
    eastHdr.position.set(-2.16, 2.42 + (H - 2.42) / 2, -18.2);
    this.group.add(eastHdr);

    // ---- APOTHECARY WORKBENCH (North wall X = -6.2, Z = -21.1) ----
    const bench = new THREE.Group();
    bench.position.set(-6.2, 0, -21.1);
    this.group.add(bench);
    this._addBox(2.8, 0.08, 0.92, this.tex.darkWood, 0, 0.88, 0, { parent: bench });
    for (const [lx, lz] of [[-1.3, -0.38], [1.3, -0.38], [-1.3, 0.38], [1.3, 0.38]]) {
      this._addBox(0.09, 0.86, 0.09, this.tex.darkWood, lx, 0.43, lz, { parent: bench });
    }
    this.player.addCollider({ minX: -7.65, maxX: -4.75, minZ: -21.62, maxZ: -20.58 });

    // Eerie glowing specimen jars on workbench
    const jarMat = new THREE.MeshStandardMaterial({
      color: '#9ee0b8',
      emissive: '#3b8c61',
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.72,
      roughness: 0.15,
    });
    for (const jx of [-1.05, -0.82, 0.98]) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.24, 12), jarMat);
      jar.position.set(jx, 1.04, -0.18);
      bench.add(jar);
    }

    const studyLight = new THREE.PointLight('#a6d6c4', 4.6, 10.5, 1.55);
    studyLight.position.set(-6.2, 2.2, -19.8);
    this.group.add(studyLight);
    this.lighting.registerFlickerLight(studyLight, 4.6, { flickerSpeed: 6.2, flickerDepth: 0.2 });

    // Dr. Mercer's Cellar Schematic Note
    const sNote = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.34), this.tex.paper);
    sNote.rotation.x = -Math.PI / 2;
    sNote.rotation.z = -0.14;
    sNote.position.set(-0.22, 0.928, 0.08);
    bench.add(sNote);
    this.interactables.register({
      id: 'study_cellar_schematic',
      mesh: sNote,
      label: "[E] Read Dr. Mercer's Cellar Schematic",
      onInteract: () => {
        this.audio.playPaperRustle();
        this.ui.openNote(LORE_NOTES.studyNotes);
      },
    });

    // PICKUP: SILVER CREST (LEFT HALF) resting on workbench!
    const crestLeft = this._makeCrestHalfMesh('left');
    crestLeft.position.set(0.45, 0.95, 0.12);
    bench.add(crestLeft);
    const crestLInteract = this.interactables.register({
      id: 'pickup_crest_left',
      mesh: crestLeft,
      label: '[E] Take Silver Crest (Left Half)',
      onInteract: () => {
        crestLeft.visible = false;
        crestLInteract.enabled = false;
        this.audio.playKeyJingle();
        this.puzzle.onCrestHalfCollected('left');
      },
    });

    // PICKUP: HEAVY CROWBAR leaning against the west side of workbench!
    const crowbar = new THREE.Group();
    crowbar.position.set(-7.88, 0.48, -21.02);
    crowbar.rotation.z = -0.24;
    const cBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.88, 10), this.tex.darkSteel);
    const cHook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 12, Math.PI), this.tex.rustedIron);
    cHook.position.set(0.06, 0.42, 0);
    crowbar.add(cBar, cHook);
    this.group.add(crowbar);

    const crowbarInteract = this.interactables.register({
      id: 'pickup_crowbar',
      mesh: crowbar,
      label: '[E] Take Heavy Crowbar',
      onInteract: () => {
        crowbar.visible = false;
        crowbarInteract.enabled = false;
        this.audio.playKeyJingle();
        this.puzzle.onCrowbarCollected();
      },
    });

    // ---- NAILED WOODEN SUPPLY CRATE (SW corner of Study: X = -9.6, Z = -19.2) ----
    // Pry open with Heavy Crowbar -> reveals 15A CERAMIC FUSE #2 + BRASS MATCHBOOK!
    const crate = new THREE.Group();
    crate.position.set(-9.55, 0, -19.2);
    this.group.add(crate);

    // Open hollow crate base
    this._addBox(0.92, 0.06, 0.92, this.tex.crateWood, 0, 0.03, 0, { parent: crate });
    this._addBox(0.92, 0.72, 0.06, this.tex.crateWood, 0, 0.38, -0.43, { parent: crate });
    this._addBox(0.92, 0.72, 0.06, this.tex.crateWood, 0, 0.38, 0.43, { parent: crate });
    this._addBox(0.06, 0.72, 0.82, this.tex.crateWood, -0.43, 0.38, 0, { parent: crate });
    this._addBox(0.06, 0.72, 0.82, this.tex.crateWood, 0.43, 0.38, 0, { parent: crate });
    // Interior shelf so items sit clearly visible once pried open
    this._addBox(0.82, 0.04, 0.82, this.tex.weatheredWood, 0, 0.56, 0, { parent: crate });

    const crateLid = this._addBox(0.96, 0.07, 0.96, this.tex.crateWood, 0, 0.76, 0, { parent: crate });
    this.player.addCollider({ minX: -10.08, maxX: -9.02, minZ: -19.72, maxZ: -18.68 });

    // Items inside crate
    const fuse2 = this._makeFuseMesh();
    fuse2.position.set(-0.14, 0.62, -0.10);
    fuse2.visible = false;
    crate.add(fuse2);

    const matchbook = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.18), this.tex.tarnishedBrass);
    matchbook.position.set(0.16, 0.60, 0.12);
    matchbook.rotation.y = 0.4;
    matchbook.visible = false;
    crate.add(matchbook);

    const fuse2Interact = this.interactables.register({
      id: 'pickup_fuse_2',
      mesh: fuse2,
      enabled: false,
      label: '[E] Take 15A Ceramic Fuse (Study Crate)',
      onInteract: () => {
        fuse2.visible = false;
        fuse2Interact.enabled = false;
        this.audio.playKeyJingle();
        this.puzzle.onFuseCollected('fuse_2', '15A Ceramic Fuse (Study)');
      },
    });

    const matchInteract = this.interactables.register({
      id: 'pickup_matchbook',
      mesh: matchbook,
      enabled: false,
      label: '[E] Take Brass Matchbook',
      onInteract: () => {
        matchbook.visible = false;
        matchInteract.enabled = false;
        this.audio.playMatchStrike(new THREE.Vector3(-9.55, 0.7, -19.2));
        this.puzzle.onMatchbookCollected();
      },
    });

    const lidInteract = this.interactables.register({
      id: 'study_nailed_crate',
      mesh: crateLid,
      getLabel: () =>
        this.puzzle.inventory.hasItem('crowbar')
          ? '[E] Pry Open Nailed Supply Crate (Heavy Crowbar)'
          : '[E] Nailed Supply Crate (Requires Heavy Crowbar)',
      onInteract: () => {
        const pos = new THREE.Vector3(-9.55, 0.76, -19.2);
        if (!this.puzzle.inventory.hasItem('crowbar')) {
          this.audio.playLockedRattle(pos);
          this.ui.showToast('The heavy lid is nailed shut. Check near the workbench for a Heavy Crowbar.');
          return;
        }
        this.puzzle.crateOpened = true;
        crateLid.visible = false;
        lidInteract.enabled = false;
        fuse2.visible = true;
        matchbook.visible = true;
        fuse2Interact.enabled = true;
        matchInteract.enabled = true;
        this.audio.playWoodBreak(pos);
        this.ui.showToast('Pried open the supply crate! Found a 15A Ceramic Fuse and Brass Matchbook inside.');
      },
    });
  }

  // =========================================================================
  // 4. THE MOONLIT SANCTUM CHAPEL (North of Upper Gallery, Z in [-28.8, -22.46])
  // =========================================================================
  _buildSanctumChapel() {
    const W = 8.0;
    const D = 6.34;
    const H = 4.6;
    const cz = -25.63;

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.stone);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, cz);
    floor.receiveShadow = true;
    this.group.add(floor);

    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(1.9, D - 0.6), this.tex.runner);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.008, cz);
    carpet.receiveShadow = true;
    this.group.add(carpet);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.tex.plaster);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, H, cz);
    this.group.add(ceil);

    // Walls
    this._addWall(W, H, 0, -28.8, 0, this.tex.stone);
    this._addWall(D, H, -4.0, cz, Math.PI / 2, this.tex.stone);
    this._addWall(D, H, 4.0, cz, -Math.PI / 2, this.tex.stone);

    // South wall around Sanctum Gate doorway X in [-0.70, +0.70]
    this._addWall(3.30, H, -2.35, -22.46, Math.PI, this.tex.stone);
    this._addWall(3.30, H, 2.35, -22.46, Math.PI, this.tex.stone);
    const sHdr = new THREE.Mesh(new THREE.PlaneGeometry(1.40, H - 2.50), this.tex.stone);
    sHdr.rotation.y = Math.PI;
    sHdr.position.set(0, 2.50 + (H - 2.50) / 2, -22.46);
    this.group.add(sHdr);

    // Colliders
    this.player.addCollider({ minX: -4.2, maxX: 4.2, minZ: -29.1, maxZ: -28.72 });
    this.player.addCollider({ minX: -4.25, maxX: -3.92, minZ: -29.0, maxZ: -22.3 });
    this.player.addCollider({ minX: 3.92, maxX: 4.25, minZ: -29.0, maxZ: -22.3 });
    this.player.addCollider({ minX: -4.2, maxX: -0.70, minZ: -22.62, maxZ: -22.25 });
    this.player.addCollider({ minX: 0.70, maxX: 4.2, minZ: -22.62, maxZ: -22.25 });

    // Towering Moonlit Stained Glass Rose Window on North Wall (Z = -28.74)
    const stained = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.6), this.tex.stainedGlass);
    stained.position.set(0, 2.55, -28.74);
    this.group.add(stained);

    const roseMoon = new THREE.PointLight('#6ea0e8', 7.5, 13.0, 1.45);
    roseMoon.position.set(0, 2.7, -27.9);
    this.group.add(roseMoon);

    // Gothic Wooden Chapel Pews flanking the central aisle
    for (const pz of [-24.2, -25.4]) {
      for (const side of [-1, 1]) {
        const px = side * 2.35;
        this._addBox(2.1, 0.50, 0.48, this.tex.darkWood, px, 0.25, pz);
        this._addBox(2.1, 0.56, 0.08, this.tex.darkWood, px, 0.72, pz + 0.20);
        this.player.addCollider({ minX: px - 1.08, maxX: px + 1.08, minZ: pz - 0.28, maxZ: pz + 0.28 });
      }
    }

    // ---- CARVED SANCTUM ALTAR PEDESTAL (X = 0, Z = -27.45) ----
    const altar = new THREE.Group();
    altar.position.set(0, 0, -27.45);
    this.group.add(altar);

    this._addBox(1.85, 0.18, 1.25, this.tex.stone, 0, 0.09, 0, { parent: altar });
    this._addBox(1.15, 1.02, 0.85, this.tex.altarStone, 0, 0.68, 0, { parent: altar });
    // Recessed brass slot on altar top
    this._addBox(0.38, 0.04, 0.38, this.tex.tarnishedBrass, 0, 1.20, 0, { parent: altar });

    // Completed Silver Crest visual (appears once placed!)
    const placedCrest = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({
        color: '#e6f4ff',
        emissive: '#6cc4ff',
        emissiveIntensity: 2.2,
        metalness: 0.9,
        roughness: 0.15,
      })
    );
    placedCrest.position.set(0, 1.42, 0);
    placedCrest.visible = false;
    altar.add(placedCrest);
    this.altarCrestMesh = placedCrest;

    this.altarLight = new THREE.PointLight('#73c9ff', 0, 14, 1.3);
    this.altarLight.position.set(0, 1.65, -27.45);
    this.group.add(this.altarLight);

    this.player.addCollider({ minX: -0.68, maxX: 0.68, minZ: -27.95, maxZ: -26.95 });

    this.interactables.register({
      id: 'sanctum_altar',
      mesh: altar,
      getLabel: () => {
        if (this.puzzle.curseBanished) return '[E] Sanctum Altar (Curse Banished Forever!)';
        if (this.puzzle.sanctumAltarActivated) {
          return this.puzzle.inventory.hasItem('eleanor_locket')
            ? "[E] Perform Purifying Banishment Rite (Eleanor's Locket — TRUE ENDING)"
            : '[E] Sanctum Altar (Manor Seal Broken — Run to Great Front Doors!)';
        }
        if (this.puzzle.inventory.hasItem('family_crest')) {
          return '[E] Place Blackwood Family Crest on Sanctum Altar';
        }
        return '[E] Sanctum Altar (Requires Complete Blackwood Family Crest)';
      },
      onInteract: () => {
        const pos = new THREE.Vector3(0, 1.3, -27.45);
        // TRUE ENDING PATH: Banish the curse with Lady Eleanor's Silver Locket once Crest is placed!
        if (this.puzzle.sanctumAltarActivated && !this.puzzle.curseBanished) {
          if (this.puzzle.inventory.hasItem('eleanor_locket')) {
            this.altarLight.color.set('#ffe49e');
            this.altarLight.intensity = 28.0;
            roseMoon.color.set('#fff0c2');
            roseMoon.intensity = 18.0;
            this.audio.playCombineChime();
            this.audio.playPowerRestore(pos);
            this.renderer.triggerScreenShake(0.9);
            this.puzzle.onCurseBanished();
            return;
          }
          this.ui.showToast("The Great Front Doors downstairs are unsealed! (Or bring Lady Eleanor's Silver Locket from the Cellar for the True Ending.)");
          return;
        }
        if (this.puzzle.curseBanished) return;

        if (!this.puzzle.inventory.hasItem('family_crest')) {
          this.audio.playLockedRattle(pos);
          if (this.puzzle.inventory.hasItem('crest_left') && this.puzzle.inventory.hasItem('crest_right')) {
            this.ui.showToast('Press [I] to open your Inventory and COMBINE both halves of the Silver Crest first!');
          } else {
            this.ui.showToast('A crest-shaped hollow sits in the stone. Collect and combine both halves of the Silver Family Crest.');
          }
          return;
        }
        placedCrest.visible = true;
        this.altarLight.intensity = 16.0;
        this.audio.playCombineChime();
        this.audio.playThunder(1.0);
        this.lighting.triggerLightning(1.0);
        this.renderer.triggerScreenShake(1.1);
        this.renderer.triggerGlitch(0.8);
        this.puzzle.onSanctumAltarActivated();
      },
    });

    // ---- LADY ELEANOR'S CONFESSION NOTE ON FRONT-LEFT PEW ----
    const confNote = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.34), this.tex.paper);
    confNote.rotation.x = -Math.PI / 2;
    confNote.rotation.z = 0.22;
    confNote.position.set(-2.15, 0.515, -25.4);
    this.group.add(confNote);
    this.interactables.register({
      id: 'note_eleanor_confession',
      mesh: confNote,
      label: "[E] Read Lady Eleanor's Final Confession",
      onInteract: () => {
        this.audio.playPaperRustle();
        this.ui.openNote(LORE_NOTES.eleanorConfession);
      },
    });

    // ---- DARK OCCULT PACT LECTERN (East Side of Chapel — ENDING III: CLAIMED BY THE HOUSE) ----
    const lectern = new THREE.Group();
    lectern.position.set(2.65, 0, -26.8);
    lectern.rotation.y = -0.5;
    this.group.add(lectern);
    this._addBox(0.18, 1.15, 0.18, this.tex.darkWood, 0, 0.575, 0, { parent: lectern });
    const deskTop = this._addBox(0.68, 0.08, 0.50, this.tex.darkWood, 0, 1.18, 0, { parent: lectern });
    deskTop.rotation.x = 0.24;
    const pactBook = this._addBox(0.46, 0.06, 0.34, this.tex.blanket, 0, 1.24, 0, { parent: lectern });
    pactBook.rotation.x = 0.24;
    const pactGlow = new THREE.PointLight('#c92828', 2.4, 4.2, 1.8);
    pactGlow.position.set(0, 1.52, 0.12);
    lectern.add(pactGlow);
    this.lighting.registerFlickerLight(pactGlow, 2.4, { flickerSpeed: 6.5, flickerDepth: 0.35 });
    this.player.addCollider({ minX: 2.30, maxX: 3.00, minZ: -27.15, maxZ: -26.45 });

    let pactReadOnce = false;
    this.interactables.register({
      id: 'sanctum_dark_pact',
      mesh: lectern,
      getLabel: () => {
        const lowSanity = this.player.survival && this.player.survival.sanity < 45;
        if (pactReadOnce && lowSanity) {
          return '[E] Sign Your Name in Blood (DARK PACT — ENDING III)';
        }
        return '[E] Inspect The Whispering Ledger of Blackwood';
      },
      onInteract: () => {
        const lowSanity = this.player.survival && this.player.survival.sanity < 45;
        if (!pactReadOnce || !lowSanity) {
          pactReadOnce = true;
          this.audio.playPaperRustle();
          this.audio.playWhisper(new THREE.Vector3(2.65, 1.4, -26.8));
          this.ui.openNote(LORE_NOTES.blackwoodPact);
          return;
        }
        // Dark Ending III triggered!
        this.audio.playStinger(1.0);
        this.renderer.triggerGlitch(1.0);
        this.renderer.triggerScreenShake(0.85);
        this.puzzle.onDarkPactSigned('pact');
      },
    });
  }

  _makeFuseMesh() {
    const g = new THREE.Group();
    const ceramic = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10),
      new THREE.MeshStandardMaterial({ color: '#dfd6c3', roughness: 0.4 })
    );
    ceramic.rotation.z = Math.PI / 2;
    const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.025, 10), this.tex.tarnishedBrass);
    cap1.rotation.z = Math.PI / 2;
    cap1.position.x = -0.055;
    const cap2 = cap1.clone();
    cap2.position.x = 0.055;
    g.add(ceramic, cap1, cap2);
    return g;
  }

  _makeCrestHalfMesh(side) {
    const mat = new THREE.MeshStandardMaterial({
      color: '#cfd9e3',
      emissive: '#34495e',
      emissiveIntensity: 0.35,
      metalness: 0.9,
      roughness: 0.22,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.22), mat);
    mesh.rotation.y = side === 'left' ? 0.25 : -0.25;
    return mesh;
  }

  update(dt, elapsed) {
    if (this.altarCrestMesh && this.altarCrestMesh.visible) {
      this.altarCrestMesh.rotation.y = elapsed * 1.4;
      this.altarCrestMesh.position.y = 1.42 + Math.sin(elapsed * 2.5) * 0.06;
    }
  }
}
