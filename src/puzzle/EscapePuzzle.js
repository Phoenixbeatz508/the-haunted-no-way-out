/**
 * Coordinates the Starting Bedroom Escape Puzzle AND the full
 * interconnected Blackwood Manor multi-room puzzles & lore notes.
 */
export const LORE_NOTES = {
  admission: {
    id: 'admission',
    title: 'Torn Intake Slip',
    date: 'West Guest Room — Undated',
    clueTag: 'Mystery',
    body: `If you are reading this, the sedative has finally worn off.\n\nDo not try to remember how you reached Blackwood Manor. Only remember this: the locks on this bedroom door were not meant to keep you prisoner—they were meant to keep what walks the Upper Gallery OUT.\n\nStill... you cannot stay in the dark forever. Search the desk for a light.`,
  },
  mercerDiary: {
    id: 'mercerDiary',
    title: "Dr. Mercer's Final Entry",
    date: 'October 1894',
    clueTag: 'Safe Combination Clue',
    body: `I sealed the Bedroom Skeleton Key inside the brass wall safe behind Lady Eleanor's portrait, and fastened her frame tight with two iron screws so trembling hands could never pry it loose.\n\nShould anyone possess the courage to leave this room, the three digits remain where she left them:\n\n  I.   The hour the grandfather clock stopped beating.\n  II.  The number of souls scratched inside the Gothic wardrobe.\n  III. The October date she circled—hidden where children hide, beneath the bed.`,
  },
  servantAshNote: {
    id: 'servantAshNote',
    title: 'Charred Servant Note',
    date: 'Found in Fireplace Ashes',
    clueTag: 'Tool Hint',
    body: `...left the rusty screwdriver in the vanity dresser across the room after tightening the brackets behind Lady Eleanor's portrait.\n\nDo not look too long into the cracked vanity mirror. Sometimes the candle is behind you, and sometimes she is.`,
  },
  octoberCalendar: {
    id: 'octoberCalendar',
    title: 'Blood-Stained Calendar Page',
    date: 'October 1894',
    clueTag: 'Safe Digit III: 4',
    body: `A damp calendar sheet torn from 1894, hidden deep beneath the four-poster bed.\n\nA trembling crimson ring circles the number 4.\n\nScrawled across the bottom margin:\n"OCTOBER 4 — SHE NEVER LEFT THE UPPER HALL."`,
  },
  galleryWarning: {
    id: 'galleryWarning',
    title: 'Scrawled Warning on Hall Table',
    date: 'Upper Gallery',
    clueTag: 'Survival Tip',
    body: `SHE HUNTS BY SOUND AND LIGHT.\n\nWhen the bulbs begin to die and your pulse fills your ears:\n• Kill your flashlight [F].\n• Crouch [C] to silence your boots.\n• Slip into the shadowed alcove, library, or wardrobe until she glides past.\n\nOpen the Blackwood Library across the hall or descend the Grand Staircase to the Foyer.`,
  },
  foyerLedger: {
    id: 'foyerLedger',
    title: 'Blackwood Manor Seal Ledger',
    date: 'Grand Foyer Pedestal',
    clueTag: 'Escape Objective',
    body: `THE HOUSE REMEMBERS ALL WHO ENTER.\n\nThe Great Front Doors were sealed with cold iron in 1895. To break the curse and escape Blackwood Manor:\n\n  1. Restore 240V electrical power in the Underground Cellar Tunnels (North Foyer door) to unlock the Sanctum Chapel Gate upstairs.\n  2. Reassemble BOTH halves of the Silver Blackwood Family Crest (Press [I] to combine items in your Inventory).\n  3. Place the restored Family Crest upon the Sanctum Chapel Altar to shatter the iron chains sealing the Great Front Doors.`,
  },
  libraryLedger: {
    id: 'libraryLedger',
    title: "Archivist's Secret Passage Note",
    date: 'The Blackwood Library',
    clueTag: 'Bookshelf Puzzle',
    body: `Dr. Mercer bolted his Study door from within after the October incident. Only the concealed stone passage behind the north bookshelf still connects the Library to his Apothecary.\n\nPull the three hollow volumes in exact sequence:\n\n  FIRST  — The CRIMSON tome ("Blood of Blackwood") along the South shelf.\n  SECOND — The EMERALD tome ("Roots Beneath the Floor") along the West shelf.\n  THIRD  — The OBSIDIAN tome ("The Seventh Bell") along the North-West shelf.`,
  },
  studyNotes: {
    id: 'studyNotes',
    title: "Dr. Mercer's Cellar Schematic",
    date: "Dr. Mercer's Study",
    clueTag: 'Cellar Breaker Hint',
    body: `The iron lock sealing the Moonlit Sanctum Chapel draws exactly 240 Volts from the subterranean Cellar Breaker Panel.\n\nTwo 15A Ceramic Fuses were removed to prevent accidental activation—one locked in the Library desk, the other nailed inside my supply crate here. Use the crowbar to pry both the crate and the boarded Cellar door downstairs.\n\nOnce both fuses are seated, balance the breaker switches to hit 240V.`,
  },
  diningNote: {
    id: 'diningNote',
    title: 'Last Supper Place Card',
    date: 'Abandoned Dining Hall',
    clueTag: 'Banquet Ritual',
    body: `Seven seats were set for the October 4th vigil, yet only three silver candelabras remain cold upon the banquet cloth.\n\n"Ignite all three cold candelabras with a matchbook, and the dining sideboard shall yield the right half of Lady Eleanor's silver crest."`,
  },
  cellarLog: {
    id: 'cellarLog',
    title: 'Maintenance Engineer Log',
    date: 'Underground Cellar Tunnels',
    clueTag: 'Breaker Voltage',
    body: `WARNING — OLD WIRING IN NORTH TUNNEL:\nThe four breaker throws supply 120V, 80V, 60V, and 40V respectively.\n\nEngage switches totaling EXACTLY 240V with both ceramic fuses installed to energize the Sanctum Chapel Gate upstairs (e.g., 120V + 80V + 40V).\n\nP.S. A loose stone slab near the northwest cellar corner sounds hollow beneath my boots—too heavy to lift without a crowbar.`,
  },
  eleanorConfession: {
    id: 'eleanorConfession',
    title: "Lady Eleanor's Final Confession",
    date: 'Moonlit Sanctum Chapel — October 4, 1894',
    clueTag: 'True Ending Clue',
    body: `Dr. Mercer locked me in the West Guest Room when I tried to expose what happened to the seven guests below.\n\nHe tore my Silver Locket from my neck and buried it beneath a loose stone slab in the northwest corner of the Underground Cellar Tunnels.\n\nIf you place the Blackwood Family Crest upon this Sanctum Altar, the Front Doors will unseal so you may flee. Yet if you first recover my Silver Locket and lay it upon the Altar, my spirit will finally be freed—and this house's curse shall perish forever.`,
  },
  blackwoodPact: {
    id: 'blackwoodPact',
    title: 'The Whispering Ledger of Blackwood',
    date: 'Sanctum Dark Lectern',
    clueTag: 'Dark Secret Ending',
    body: `EVERY HOUSE DEMANDS A KEEPER.\n\nWhen the darkness fractures your sanity below 45%, return to this crimson lectern and sign your name in the Blackwood Ledger.\n\nThe ghosts shall bow to you. The doors shall never open again. You shall remain within Blackwood Manor forever.`,
  },
};

export class EscapePuzzle {
  constructor(inventory, audio, ui, paranormal) {
    this.inventory = inventory;
    this.audio = audio;
    this.ui = ui;
    this.paranormal = paranormal;

    // Bedroom puzzle state
    this.safeCode = '374';
    this.cluesFound = new Set();
    this.portraitRemoved = false;
    this.safeUnlocked = false;
    this.bedroomEscaped = false;

    // Connected Mansion puzzle state
    this.booksPulled = [];
    this.secretPassageOpen = false;
    this.studyShortcutUnbolted = false;
    this.crateOpened = false;
    this.cellarUnboarded = false;
    this.candlesLit = new Set();
    this.diningSecretOpened = false;
    this.cellarPowerRestored = false;
    this.sanctumAltarActivated = false;
    this.cellarSlabOpened = false;
    this.curseBanished = false;
    this.darkPactSigned = false;
    this.manorEscaped = false;
    this.endingTriggered = null; // 'escape' | 'purged' | 'claimed'

    this._onSafeUnlockCallback = null;
    this._onBedroomEscapeCallback = null;
    this._onPowerRestoredCallback = null;
    this._onAltarActivatedCallback = null;
    this._onCurseBanishedCallback = null;
    this._onDarkEndingCallback = null;
  }

  onSafeUnlocked(cb) { this._onSafeUnlockCallback = cb; }
  onBedroomEscaped(cb) { this._onBedroomEscapeCallback = cb; }
  onPowerRestored(cb) { this._onPowerRestoredCallback = cb; }
  onAltarActivated(cb) { this._onAltarActivatedCallback = cb; }
  onCurseBanished(cb) { this._onCurseBanishedCallback = cb; }
  onDarkEnding(cb) { this._onDarkEndingCallback = cb; }

  recordClue(clueId, message) {
    const isNew = !this.cluesFound.has(clueId);
    this.cluesFound.add(clueId);
    if (message) this.ui.showToast(message);
    if (isNew) this._refreshObjective();
  }

  onFlashlightCollected() {
    this.inventory.addItem({
      id: 'flashlight',
      name: 'Vintage Flashlight',
      icon: '🔦',
      description: 'Press [F] to toggle beam. Flickers when paranormal entities draw near.',
    });
    this.ui.showToast('Collected Heavy Vintage Flashlight — Press [F] to toggle');
    this._refreshObjective();
  }

  onScrewdriverCollected() {
    this.inventory.addItem({
      id: 'screwdriver',
      name: 'Rusty Screwdriver',
      icon: '🪛',
      description: 'Sturdy flathead screwdriver. Can loosen rusted brass screws.',
    });
    this.ui.showToast('Collected Rusty Screwdriver');
    this._refreshObjective();
  }

  onPortraitUnscrewed() {
    this.portraitRemoved = true;
    this.ui.showToast("Unscrewed Lady Eleanor's portrait — a recessed brass safe is hidden behind it!");
    this._refreshObjective();
  }

  attemptSafeCode(code) {
    if (code === this.safeCode) {
      this.safeUnlocked = true;
      this.audio.playHeavyUnlock();
      this.ui.showToast('CLICK! The brass wall safe unlocks.');
      if (this._onSafeUnlockCallback) this._onSafeUnlockCallback();
      this._refreshObjective();
      return true;
    }
    this.audio.playLockedRattle();
    return false;
  }

  onSkeletonKeyCollected() {
    this.inventory.addItem({
      id: 'bedroom_key',
      name: 'Bedroom Skeleton Key',
      icon: '🗝️',
      description: 'Ornate iron key that fits the heavy padlock on the bedroom door.',
    });
    this.ui.showToast('Collected Ornate Bedroom Skeleton Key!');
    this._refreshObjective();
    if (this.paranormal) this.paranormal.triggerSafeKeyScare();
  }

  onBedroomDoorUnlocked() {
    if (this.bedroomEscaped) return;
    this.bedroomEscaped = true;
    this.inventory.removeItem('bedroom_key');
    this.ui.showToast('The padlock snaps loose. The heavy door creaks open into Blackwood Manor...');
    this._refreshObjective();
    if (this._onBedroomEscapeCallback) this._onBedroomEscapeCallback();
  }

  // ---- MANSION PUZZLE HANDLERS ----

  onFuseCollected(fuseId, label) {
    this.inventory.addItem({
      id: fuseId,
      name: label,
      icon: '⚡',
      description: 'High-voltage 15A ceramic cartridge fuse for the Underground Cellar Breaker Panel.',
    });
    this.ui.showToast(`Collected ${label}`);
    this._refreshObjective();
  }

  onCrowbarCollected() {
    this.inventory.addItem({
      id: 'crowbar',
      name: 'Heavy Crowbar',
      icon: '🔧',
      description: 'Solid forged iron pry bar. Can rip nailed boards and pry open sealed wooden crates.',
    });
    this.ui.showToast('Collected Heavy Crowbar — Use it to pry nailed crates and barricades.');
    this._refreshObjective();
  }

  onMatchbookCollected() {
    this.inventory.addItem({
      id: 'matchbook',
      name: 'Brass Matchbook',
      icon: '🔥',
      description: 'Tarnished waterproof matchcase containing dry sulfur matches. Lights cold candles.',
    });
    this.ui.showToast('Collected Brass Matchbook');
    this._refreshObjective();
  }

  onCrestHalfCollected(side) {
    const isLeft = side === 'left';
    this.inventory.addItem({
      id: isLeft ? 'crest_left' : 'crest_right',
      name: isLeft ? 'Silver Crest (Left Half)' : 'Silver Crest (Right Half)',
      icon: '🥈',
      description: isLeft
        ? 'Broken left half of the House Blackwood silver sigil. Combine with the right half in Inventory [I].'
        : 'Broken right half of the House Blackwood silver sigil. Combine with the left half in Inventory [I].',
    });
    this.ui.showToast(`Collected Silver Crest (${isLeft ? 'Left' : 'Right'} Half)`);
    if (this.inventory.hasItem('crest_left') && this.inventory.hasItem('crest_right')) {
      setTimeout(() => {
        this.ui.showToast('You have both Crest halves! Press [I] to open Inventory and COMBINE them.');
      }, 1100);
    }
    this._refreshObjective();
  }

  onBookPulled(bookKey) {
    if (this.secretPassageOpen) return { solved: true, reset: false };
    const expected = ['crimson', 'emerald', 'obsidian'];
    const nextIdx = this.booksPulled.length;
    if (bookKey === expected[nextIdx]) {
      this.booksPulled.push(bookKey);
      if (this.booksPulled.length === expected.length) {
        this.secretPassageOpen = true;
        this.ui.showToast('A heavy latch releases! The north bookshelf slides aside, revealing a Secret Passage!');
        this._refreshObjective();
        return { solved: true, reset: false };
      }
      this.ui.showToast(`A mechanical click echoes behind the shelves (${this.booksPulled.length}/3)...`);
      return { solved: false, reset: false };
    } else {
      this.booksPulled = [];
      this.ui.showToast('Wrong volume sequence — the hidden tumblers snap back into place!');
      return { solved: false, reset: true };
    }
  }

  onCandleLit(candleId) {
    this.candlesLit.add(candleId);
    if (this.candlesLit.size >= 3 && !this.diningSecretOpened) {
      this.diningSecretOpened = true;
      this.ui.showToast('All 3 vigil candelabras blaze! A concealed sideboard drawer pops open behind you!');
      this._refreshObjective();
      return true;
    }
    this.ui.showToast(`Ignited banquet candelabra (${this.candlesLit.size}/3)`);
    return false;
  }

  getFuseCount() {
    return (this.inventory.hasItem('fuse_1') ? 1 : 0) + (this.inventory.hasItem('fuse_2') ? 1 : 0);
  }

  onCellarPowerRestored() {
    if (this.cellarPowerRestored) return;
    this.cellarPowerRestored = true;
    this.inventory.removeItem('fuse_1');
    this.inventory.removeItem('fuse_2');
    this.ui.showToast('240V POWER RESTORED! The Sanctum Chapel Gate upstairs has disengaged!');
    if (this._onPowerRestoredCallback) this._onPowerRestoredCallback();
    this._refreshObjective();
  }

  onSanctumAltarActivated() {
    if (this.sanctumAltarActivated) return;
    this.sanctumAltarActivated = true;
    this.inventory.removeItem('family_crest');
    this.ui.showToast('THE MANOR SEAL SHATTERS! Run down the Grand Staircase to the Great Front Doors!');
    if (this._onAltarActivatedCallback) this._onAltarActivatedCallback();
    this._refreshObjective();
  }

  onLocketCollected() {
    this.inventory.addItem({
      id: 'eleanor_locket',
      name: "Lady Eleanor's Silver Locket",
      icon: '📿',
      description: 'A warm tarnished silver keepsake buried in the cellar. Perform the Purifying Rite at the Sanctum Altar for the True Ending.',
    });
    this.ui.showToast("Recovered Lady Eleanor's Silver Locket! Bring it to the Sanctum Altar to banish the curse forever.");
    this._refreshObjective();
  }

  onCurseBanished() {
    if (this.curseBanished) return;
    this.curseBanished = true;
    this.endingTriggered = 'purged';
    this.inventory.removeItem('eleanor_locket');
    this.ui.showToast('BLINDING GOLDEN LIGHT PURGES BLACKWOOD MANOR! The haunting is ended forever!');
    this.inventory.setObjective('True Ending Unlocked — Blackwood Manor has been purified!');
    if (this._onCurseBanishedCallback) this._onCurseBanishedCallback();
  }

  onDarkPactSigned(reason = 'pact') {
    if (this.darkPactSigned || this.endingTriggered) return;
    this.darkPactSigned = true;
    this.endingTriggered = 'claimed';
    this.ui.showToast(
      reason === 'madness'
        ? 'Your shattered mind yields to the chorus in the walls...'
        : 'Crimson ink binds your soul to Blackwood Manor forever...'
    );
    if (this._onDarkEndingCallback) this._onDarkEndingCallback(reason);
  }

  onManorEscaped() {
    if (this.manorEscaped) return;
    this.manorEscaped = true;
    if (!this.endingTriggered) this.endingTriggered = 'escape';
    this.inventory.setObjective('You escaped Blackwood Manor! Free Exploration Mode unlocked.');
  }

  _refreshObjective() {
    if (this.manorEscaped) return;
    if (!this.bedroomEscaped) {
      if (this.inventory.hasItem('bedroom_key')) {
        this.inventory.setObjective('Unlock the chained oak bedroom door with the Skeleton Key.');
      } else if (this.safeUnlocked) {
        this.inventory.setObjective('Take the Skeleton Key from the open brass wall safe.');
      } else if (this.portraitRemoved) {
        const count = ['clock', 'wardrobe', 'calendar'].filter((c) => this.cluesFound.has(c)).length;
        this.inventory.setObjective(
          count >= 3
            ? 'Enter the 3-digit combination (3-7-4) into the recessed wall safe.'
            : `Find the 3 combination clues in the bedroom (${count}/3 found) to open the wall safe.`
        );
      } else if (this.inventory.hasItem('screwdriver')) {
        this.inventory.setObjective("Use the Rusty Screwdriver on Lady Eleanor's portrait on the east wall.");
      } else if (this.inventory.hasItem('flashlight')) {
        this.inventory.setObjective('Search the drawers, wardrobe, clock, and beneath the bed for clues and tools.');
      } else {
        this.inventory.setObjective('Search the bedroom drawers for a flashlight and a way out.');
      }
      return;
    }

    // Connected Mansion Phase Objectives
    if (this.sanctumAltarActivated) {
      this.inventory.setObjective('ESCAPE NOW! Rush downstairs to the unsealed Great Front Doors in the Grand Foyer!');
    } else if (this.cellarPowerRestored && this.inventory.hasItem('family_crest')) {
      this.inventory.setObjective('Enter the unlocked Sanctum Chapel (North Upper Gallery) and place the Family Crest on the Altar.');
    } else if (this.inventory.hasItem('crest_left') && this.inventory.hasItem('crest_right')) {
      this.inventory.setObjective('Press [I] to open Inventory and COMBINE both halves of the Silver Family Crest.');
    } else if (this.cellarPowerRestored) {
      this.inventory.setObjective('Find both halves of the Silver Family Crest (Study & Dining Hall) and combine them [I].');
    } else if (this.getFuseCount() >= 2 && this.inventory.hasItem('crowbar')) {
      this.inventory.setObjective('Descend to the Grand Foyer, pry open the boarded Cellar Door, and restore 240V power.');
    } else {
      this.inventory.setObjective(
        'Explore the connected Mansion wings (Library, Study, Dining Hall, Cellar) to restore 240V power and reassemble the Family Crest.'
      );
    }
  }
}
