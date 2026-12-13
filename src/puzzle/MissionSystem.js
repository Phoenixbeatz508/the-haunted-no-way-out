/**
 * Priority 9: Structured 5-Act Mission Progression & 3 Distinct Endings System
 */
export const ENDINGS = {
  escape: {
    id: 'escape',
    code: 'ENDING I OF III',
    badge: 'THE FLESH ESCAPES',
    title: 'YOU ESCAPED BLACKWOOD MANOR',
    theme: 'escape',
    epilogue: `The shattered iron chains clang across the checkered stone as you heave the Great Front Doors wide open. Cold storm rain strikes your face as you sprint down the gravel drive—leaving the Hollow Matron shrieking from the second-floor gallery.\n\nYou survived the night... yet looking back through the lightning, a pale silhouette still stands motionless inside the West Guest Room window. Blackwood Manor waits for its next visitor.`,
  },
  purged: {
    id: 'purged',
    code: 'ENDING II OF III • TRUE ENDING',
    badge: 'THE PURGED SANCTUM',
    title: 'THE CURSE IS BANISHED',
    theme: 'purged',
    epilogue: `You set Lady Eleanor's Silver Locket beside the restored Blackwood Crest upon the Sanctum Altar. Blinding golden-blue dawn pierces the stained-glass rose window, ripping through every corridor and subterranean brick arch.\n\nThe Hollow Matron and Cellar Wraith dissolve into drifting ash as a soft, grateful whisper fades on the wind: "Thank you..." The thunderstorm breaks into quiet silver morning as you step freely beyond the unsealed Great Front Doors—the haunting ended forever.`,
  },
  claimed: {
    id: 'claimed',
    code: 'ENDING III OF III • DARK SECRET ENDING',
    badge: 'CLAIMED BY THE HOUSE',
    title: 'ONE WITH BLACKWOOD MANOR',
    theme: 'claimed',
    epilogue: `Ink darker than storm rain dries across the Blackwood Ledger—or perhaps your fractured mind simply ceased resisting the chorus in the walls.\n\nThe heavy iron chains tighten across the Great Front Doors once more. Footsteps echo softly along the Upper Gallery—only now, they are yours. Somewhere down the hall, a stranger awakens in the dark West Guest Room... and you hear the nightstand drawer slide open.`,
  },
};

export class MissionSystem {
  constructor(puzzle, inventory, ui, audio) {
    this.puzzle = puzzle;
    this.inventory = inventory;
    this.ui = ui;
    this.audio = audio;

    this.completedActs = new Set();
    this.runElapsedSeconds = 0;
  }

  /**
   * Evaluates live mission acts and sub-tasks from current puzzle & inventory state.
   */
  getActs() {
    const p = this.puzzle;
    const inv = this.inventory;
    const cluesCount = ['clock', 'wardrobe', 'calendar'].filter((c) => p.cluesFound.has(c)).length;
    const fusesCount = p.cellarPowerRestored ? 2 : p.getFuseCount();
    const crestReady = p.sanctumAltarActivated || inv.hasItem('family_crest');

    return [
      {
        id: 'act1',
        title: 'ACT I — AWAKENING IN THE DARK',
        done: p.bedroomEscaped,
        tasks: [
          { text: 'Recover the Vintage Flashlight from the writing desk', done: inv.hasItem('flashlight') },
          { text: `Uncover the 3 bedroom safe clues (${cluesCount}/3)`, done: cluesCount >= 3 || p.safeUnlocked },
          { text: 'Unscrew Lady Eleanor\'s portrait & open the wall safe', done: p.safeUnlocked },
          { text: 'Unlock the chained oak bedroom door', done: p.bedroomEscaped },
        ],
      },
      {
        id: 'act2',
        title: 'ACT II — SECRETS OF THE ARCHIVE',
        done: p.secretPassageOpen && inv.hasItem('crowbar'),
        tasks: [
          { text: 'Solve the Three-Tome Bookshelf Puzzle in the Library', done: p.secretPassageOpen },
          { text: 'Traverse the Secret Passage & unbolt Dr. Mercer\'s Study', done: p.studyShortcutUnbolted || inv.hasItem('crowbar') },
          { text: 'Collect the Heavy Crowbar & pry the Study supply crate', done: inv.hasItem('crowbar') && p.crateOpened },
        ],
      },
      {
        id: 'act3',
        title: 'ACT III — POWER & BLOODLINE',
        done: p.cellarPowerRestored && crestReady,
        tasks: [
          { text: `Ignite the 3 Dining Hall candelabras (${p.candlesLit.size}/3)`, done: p.diningSecretOpened },
          { text: 'Combine both Silver Crest halves in Inventory [I]', done: crestReady },
          { text: `Collect both 15A Ceramic Fuses (${fusesCount}/2) & breach Cellar`, done: p.cellarUnboarded && fusesCount >= 2 },
          { text: 'Restore 240V power at the Cellar Breaker Panel', done: p.cellarPowerRestored },
        ],
      },
      {
        id: 'act4',
        title: 'ACT IV — THE SANCTUM RECKONING',
        done: p.sanctumAltarActivated || p.curseBanished,
        tasks: [
          { text: 'Enter the powered Moonlit Sanctum Chapel (North Gallery)', done: inv.discoveredRooms.has('Moonlit Sanctum Chapel') },
          { text: 'Place the Blackwood Family Crest on the Sanctum Altar', done: p.sanctumAltarActivated },
          { text: 'Escape through the unsealed Great Front Doors (Ending I)', done: p.manorEscaped },
        ],
      },
      {
        id: 'bonus',
        title: 'SECRET — THE TRUTH OF LADY ELEANOR (TRUE / DARK ENDINGS)',
        optional: true,
        done: p.curseBanished || p.darkPactSigned,
        tasks: [
          { text: 'Pry the loose cellar floorboard for Lady Eleanor\'s Silver Locket', done: inv.hasItem('eleanor_locket') || p.curseBanished },
          { text: 'Read Lady Eleanor\'s Confession in the Sanctum Chapel', done: inv.notes.some((n) => n.id === 'eleanorConfession') },
          { text: 'Banish the Curse at the Sanctum Altar (True Ending II) OR Sign Dark Pact when Sanity < 45% (Ending III)', done: p.curseBanished || p.darkPactSigned },
        ],
      },
    ];
  }

  getActiveMissionSummary() {
    const acts = this.getActs();
    for (const act of acts) {
      if (act.optional) continue;
      if (!act.done) {
        const nextTask = act.tasks.find((t) => !t.done);
        return {
          actTitle: act.title,
          nextTask: nextTask ? nextTask.text : act.title,
        };
      }
    }
    return {
      actTitle: 'ACT V — THE FINAL THRESHOLD',
      nextTask: this.puzzle.curseBanished
        ? 'Walk freely out the Great Front Doors or explore Blackwood Manor.'
        : 'Rush down to the Great Front Doors (Ending I) — or bring Eleanor\'s Locket to the Altar (True Ending II)!',
    };
  }

  update(dt, isPlaying) {
    if (!isPlaying) return;
    this.runElapsedSeconds += dt;

    // Announce Act completions cleanly once each
    const acts = this.getActs();
    for (const act of acts) {
      if (!act.optional && act.done && !this.completedActs.has(act.id)) {
        this.completedActs.add(act.id);
        this.audio.playCombineChime();
        this.ui.showToast(`MILESTONE COMPLETE: ${act.title}`);
      }
    }
  }
}
