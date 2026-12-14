import * as THREE from '../vendor/three/three.module.min.js';
import { TextureLibrary } from './engine/Textures.js';
import { HorrorRenderer } from './engine/Renderer.js';
import { AudioEngine } from './engine/AudioEngine.js';
import { LightingSystem } from './engine/LightingSystem.js';
import { AtmosphereFX } from './engine/AtmosphereFX.js';
import { SaveSystem, DIFFICULTY_PRESETS } from './engine/SaveSystem.js';
import { InventorySystem } from './player/Inventory.js';
import { SurvivalSystems } from './player/SurvivalSystems.js';
import { PlayerController } from './player/PlayerController.js';
import { InteractableManager } from './world/Interactables.js';
import { EscapePuzzle } from './puzzle/EscapePuzzle.js';
import { MissionSystem, ENDINGS } from './puzzle/MissionSystem.js';
import { StartingBedroom } from './world/StartingBedroom.js';
import { MansionWing } from './world/MansionWing.js';
import { UpperMansionRooms } from './world/UpperMansionRooms.js';
import { LowerMansionRooms } from './world/LowerMansionRooms.js';
import { ManorLights } from './world/ManorLights.js';
import { SurvivalProps } from './world/SurvivalProps.js';
import { GhostManager } from './paranormal/EntityAI.js';
import { ParanormalEventEngine } from './paranormal/ParanormalEvents.js';
import { ParanormalDirector } from './paranormal/ParanormalDirector.js';

/**
 * UI Controller connecting HUD, survival meters (sanity/battery/stamina/breath),
 * enemy detection indicator, hiding slats overlay, and tactile modals.
 */
class GameUI {
  constructor(inventory, audio) {
    this.inventory = inventory;
    this.audio = audio;

    this.hud = document.getElementById('hud');
    this.titleScreen = document.getElementById('title-screen');
    this.deathScreen = document.getElementById('death-screen');
    this.completeScreen = document.getElementById('complete-screen');
    this.noteModal = document.getElementById('note-modal');
    this.safeModal = document.getElementById('safe-modal');
    this.breakerModal = document.getElementById('breaker-modal');
    this.inventoryModal = document.getElementById('inventory-modal');
    this.journalModal = document.getElementById('journal-modal');
    this.pauseModal = document.getElementById('pause-modal');
    this.howtoModal = document.getElementById('howto-modal');
    this._howtoReturnToPause = false;

    this.objectiveText = document.getElementById('objective-text');
    this.actLabel = document.getElementById('act-label');
    this.roomTag = document.getElementById('room-tag');
    this.roomBanner = document.getElementById('room-banner');
    this.fpsCounter = document.getElementById('fps-counter');
    this.reticle = document.getElementById('reticle');
    this.interactPrompt = document.getElementById('interact-prompt');
    this.toastContainer = document.getElementById('toast-container');
    this.inventoryBar = document.getElementById('inventory-bar');
    this.combineBadge = document.getElementById('combine-badge');
    this.journalCount = document.getElementById('journal-count');
    this.clickToLock = document.getElementById('click-to-lock');

    // Survival HUD refs
    this.pillPosture = document.getElementById('pill-posture');
    this.pillLight = document.getElementById('pill-light');
    this.pillSafeLight = document.getElementById('pill-safelight');
    this.stealthBadge = document.getElementById('stealth-badge');
    this.hidingOverlay = document.getElementById('hiding-overlay');
    this.hidingSpotName = document.getElementById('hiding-spot-name');
    this.hidingBreathTip = document.getElementById('hiding-breath-tip');

    this.detectionIndicator = document.getElementById('detection-indicator');
    this.detLabel = document.getElementById('det-label');
    this.detBarFill = document.getElementById('det-bar-fill');

    this.sanityBar = document.getElementById('sanity-bar');
    this.sanityState = document.getElementById('sanity-state');
    this.tinctureCount = document.getElementById('tincture-count');
    this.batteryRow = document.getElementById('battery-meter-row');
    this.batteryBar = document.getElementById('battery-bar');
    this.batteryPct = document.getElementById('battery-pct');
    this.spareBatCount = document.getElementById('spare-bat-count');
    this.staminaWrap = document.getElementById('stamina-wrap');
    this.staminaLbl = document.getElementById('stamina-lbl');
    this.staminaBar = document.getElementById('stamina-bar');
    this.staminaNote = document.getElementById('stamina-note');

    this.safeDigits = [0, 0, 0];
    this.breakerFusesInstalled = { 1: false, 2: false };
    this.breakerSwitchStates = [false, false, false, false];
    this.breakerSwitchVolts = [120, 80, 60, 40];
    this._activePuzzleRef = null;
    this._missionRef = null;
    this._saveRef = null;
    this._inspectedItemId = null;
    this._currentRoomName = 'West Guest Room';
    this._bannerTimeout = null;

    this.onModalStateChange = null;
    this.onSafeSubmit = null;
    this.onOpenInventoryClick = null;

    this.inventory.onChange = () => {
      this.renderInventory();
      if (!this.inventoryModal.classList.contains('hidden')) {
        this.renderInventoryModal();
      }
    };

    this._bindSafeDials();
    this._bindBreakerPanel();
  }

  isAnyModalOpen() {
    return (
      !this.noteModal.classList.contains('hidden') ||
      !this.safeModal.classList.contains('hidden') ||
      !this.breakerModal.classList.contains('hidden') ||
      !this.inventoryModal.classList.contains('hidden') ||
      !this.journalModal.classList.contains('hidden') ||
      !this.pauseModal.classList.contains('hidden') ||
      !this.howtoModal.classList.contains('hidden')
    );
  }

  _bindSafeDials() {
    document.querySelectorAll('.dial-col').forEach((col) => {
      const idx = Number(col.dataset.dial);
      col.querySelector('.dial-up').addEventListener('click', () => {
        this.safeDigits[idx] = (this.safeDigits[idx] + 1) % 10;
        this._syncDials();
        this.audio.playClick(1350 + idx * 140, 0.22);
      });
      col.querySelector('.dial-down').addEventListener('click', () => {
        this.safeDigits[idx] = (this.safeDigits[idx] + 9) % 10;
        this._syncDials();
        this.audio.playClick(1150 + idx * 140, 0.22);
      });
    });

    document.getElementById('btn-safe-try').addEventListener('click', () => {
      const code = this.safeDigits.join('');
      const ok = this.onSafeSubmit ? this.onSafeSubmit(code) : false;
      const fb = document.getElementById('safe-feedback');
      if (ok) {
        fb.textContent = '';
        this.closeAllModals(true);
      } else {
        fb.textContent = 'The brass bolts refuse to budge. Check the clues in your Journal [J].';
      }
    });

    document.getElementById('btn-safe-close').addEventListener('click', () => this.closeAllModals(true));
  }

  _syncDials() {
    for (let i = 0; i < 3; i++) {
      document.getElementById(`dial-val-${i}`).textContent = String(this.safeDigits[i]);
    }
  }

  _bindBreakerPanel() {
    const insertFuse = (slotNum, itemId) => {
      if (this.breakerFusesInstalled[slotNum]) return;
      if (!this.inventory.hasItem(itemId)) {
        const alt = this.inventory.hasItem('fuse_1') ? 'fuse_1' : this.inventory.hasItem('fuse_2') ? 'fuse_2' : null;
        if (!alt) {
          document.getElementById('breaker-feedback').textContent = 'You need a 15A Ceramic Fuse (search Library desk & Study nailed crate).';
          this.audio.playLockedRattle();
          return;
        }
        itemId = alt;
      }
      this.inventory.removeItem(itemId);
      this.breakerFusesInstalled[slotNum] = true;
      this.audio.playClick(1650, 0.28);
      this._syncBreakerUI();
    };

    document.getElementById('btn-insert-fuse-1').addEventListener('click', () => insertFuse(1, 'fuse_1'));
    document.getElementById('btn-insert-fuse-2').addEventListener('click', () => insertFuse(2, 'fuse_2'));

    document.querySelectorAll('.breaker-sw').forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        this.breakerSwitchStates[idx] = !this.breakerSwitchStates[idx];
        this.audio.playClick(this.breakerSwitchStates[idx] ? 980 : 620, 0.26);
        this._syncBreakerUI();
      });
    });

    document.getElementById('btn-breaker-engage').addEventListener('click', () => {
      const fb = document.getElementById('breaker-feedback');
      if (!this.breakerFusesInstalled[1] || !this.breakerFusesInstalled[2]) {
        fb.textContent = 'Insert both 15A Ceramic Fuses into Sockets A and B first!';
        this.audio.playLockedRattle();
        return;
      }
      const total = this._calcVoltage();
      if (total === 240) {
        fb.textContent = '';
        this.audio.playPowerRestore();
        if (this._activePuzzleRef) this._activePuzzleRef.onCellarPowerRestored();
        this.closeAllModals(true);
      } else {
        fb.textContent = `Current load is ${total}V. Balance the switches to hit EXACTLY 240V (hint: 120 + 80 + 40).`;
        this.audio.playLockedRattle();
      }
    });

    document.getElementById('btn-breaker-close').addEventListener('click', () => this.closeAllModals(true));
  }

  _calcVoltage() {
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      if (this.breakerSwitchStates[i]) sum += this.breakerSwitchVolts[i];
    }
    return sum;
  }

  _syncBreakerUI() {
    for (const n of [1, 2]) {
      const slot = document.getElementById(`fuse-slot-${n}`);
      const status = document.getElementById(`fuse-status-${n}`);
      const btn = document.getElementById(`btn-insert-fuse-${n}`);
      const installed = this.breakerFusesInstalled[n];
      slot.classList.toggle('installed', installed);
      status.textContent = installed ? '15A FUSE SEATED' : 'MISSING FUSE';
      btn.disabled = installed;
      btn.textContent = installed ? 'INSTALLED' : 'INSERT FUSE';
    }

    const total = this._calcVoltage();
    document.getElementById('voltage-readout').textContent = `${total}V / 240V`;
    const fill = document.getElementById('voltage-bar-fill');
    fill.style.width = `${Math.min(100, (total / 300) * 100)}%`;
    fill.style.background = total === 240 ? '#36d67a' : total > 240 ? '#e04848' : '#d99b26';

    document.querySelectorAll('.breaker-sw').forEach((btn, idx) => {
      const on = this.breakerSwitchStates[idx];
      btn.classList.toggle('on', on);
      btn.querySelector('small').textContent = on ? 'ON' : 'OFF';
    });
  }

  openBreakerModal(puzzle) {
    this._activePuzzleRef = puzzle;
    document.getElementById('breaker-feedback').textContent = '';
    this._syncBreakerUI();
    this.breakerModal.classList.remove('hidden');
    if (this.onModalStateChange) this.onModalStateChange(true);
  }

  showToast(text) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    this.toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 4600);
  }

  setRoomLocation(roomName) {
    if (roomName === this._currentRoomName) return;
    this._currentRoomName = roomName;
    this.roomTag.textContent = roomName.toUpperCase();
    this.inventory.discoverRoom(roomName);

    this.roomBanner.textContent = roomName;
    this.roomBanner.classList.add('hidden');
    void this.roomBanner.offsetWidth;
    this.roomBanner.classList.remove('hidden');
    if (this._bannerTimeout) clearTimeout(this._bannerTimeout);
    this._bannerTimeout = setTimeout(() => this.roomBanner.classList.add('hidden'), 3300);
  }

  setHidingOverlay(active, spot = null) {
    this.hidingOverlay.classList.toggle('hidden', !active);
    if (active && spot) {
      this.hidingSpotName.textContent = `HIDDEN INSIDE ${spot.name.toUpperCase()}`;
    }
  }

  renderInventory() {
    this.objectiveText.textContent = this.inventory.objective;
    this.journalCount.textContent = String(this.inventory.notes.length);
    this.combineBadge.classList.toggle('hidden', !this.inventory.hasAnyCombineReady());

    this.inventoryBar.innerHTML = '';
    this.inventory.items.forEach((item, idx) => {
      const slot = document.createElement('div');
      slot.className = `inv-slot${idx === this.inventory.selectedIndex ? ' selected' : ''}`;
      slot.title = `${item.name}: ${item.description}`;
      slot.innerHTML = `<span class="inv-key">${idx + 1}</span><span class="inv-icon">${item.icon}</span><span>${item.name}</span>`;
      slot.addEventListener('click', () => {
        this.inventory.selectSlot(idx);
        this._inspectedItemId = item.id;
        if (this.onOpenInventoryClick) this.onOpenInventoryClick();
      });
      this.inventoryBar.appendChild(slot);
    });
  }

  openInventoryModal() {
    if (!this._inspectedItemId && this.inventory.getSelectedItem()) {
      this._inspectedItemId = this.inventory.getSelectedItem().id;
    }
    this.renderInventoryModal();
    this.inventoryModal.classList.remove('hidden');
    if (this.onModalStateChange) this.onModalStateChange(true);
  }

  renderInventoryModal() {
    const grid = document.getElementById('inv-modal-grid');
    grid.innerHTML = '';

    if (this.inventory.items.length === 0) {
      grid.innerHTML = '<div style="color:#988e7c;font-size:13px;">Your pockets are empty. Search furniture drawers to find items.</div>';
      document.getElementById('inv-inspect-icon').textContent = '🎒';
      document.getElementById('inv-inspect-name').textContent = 'No Items Carried';
      document.getElementById('inv-inspect-desc').textContent = 'Search drawers, wardrobes, crates, and tables throughout Blackwood Manor.';
      document.getElementById('inv-combine-area').classList.add('hidden');
      return;
    }

    let inspected = this.inventory.getItem(this._inspectedItemId) || this.inventory.getSelectedItem();
    this._inspectedItemId = inspected.id;

    this.inventory.items.forEach((item, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `inv-card${item.id === inspected.id ? ' active' : ''}`;
      card.innerHTML = `<span class="big-icon">${item.icon}</span><span>${item.name}</span>`;
      card.addEventListener('click', () => {
        this._inspectedItemId = item.id;
        this.inventory.selectSlot(idx);
        this.audio.playClick(1300, 0.16);
        this.renderInventoryModal();
      });
      grid.appendChild(card);
    });

    document.getElementById('inv-inspect-icon').textContent = inspected.icon;
    document.getElementById('inv-inspect-name').textContent = inspected.name;
    document.getElementById('inv-inspect-desc').textContent = inspected.description;

    const recipe = this.inventory.getAvailableRecipeFor(inspected.id);
    const combArea = document.getElementById('inv-combine-area');
    const combBtn = document.getElementById('btn-combine-items');
    if (recipe) {
      combArea.classList.remove('hidden');
      combBtn.textContent = `COMBINE -> ${recipe.result.name.toUpperCase()}`;
      combBtn.onclick = () => {
        const res = this.inventory.combineItems(recipe.a, recipe.b);
        if (res) {
          this._inspectedItemId = res.result.id;
          this.audio.playCombineChime();
          this.showToast(res.message);
          if (this._activePuzzleRef) this._activePuzzleRef._refreshObjective();
          this.renderInventoryModal();
        }
      };
    } else {
      combArea.classList.add('hidden');
    }
  }

  openNote(note) {
    this.inventory.addNote(note);
    document.getElementById('note-title').textContent = note.title;
    document.getElementById('note-date').textContent = note.date || '';
    document.getElementById('note-tag').textContent = note.clueTag || 'Document';
    document.getElementById('note-body').textContent = note.body;
    this.noteModal.classList.remove('hidden');
    if (this.onModalStateChange) this.onModalStateChange(true);
  }

  openSafeModal() {
    document.getElementById('safe-feedback').textContent = '';
    this._syncDials();
    this.safeModal.classList.remove('hidden');
    if (this.onModalStateChange) this.onModalStateChange(true);
  }

  openJournal(puzzle) {
    // 5-Act Missions Checklist
    const missionsEl = document.getElementById('journal-missions-list');
    if (missionsEl && this._missionRef) {
      missionsEl.innerHTML = '';
      for (const act of this._missionRef.getActs()) {
        const box = document.createElement('div');
        box.className = `mission-act${act.done ? ' done' : ''}${act.optional ? ' optional' : ''}`;
        const tasksHtml = act.tasks
          .map((t) => `<div class="mission-task${t.done ? ' done' : ''}">${t.done ? '✓' : '○'} ${t.text}</div>`)
          .join('');
        box.innerHTML = `<div class="mission-act-title">${act.done ? '✓ ' : ''}${act.title}</div>${tasksHtml}`;
        missionsEl.appendChild(box);
      }
    }

    const prog = document.getElementById('journal-mansion-progress');
    const roomsList = Array.from(this.inventory.discoveredRooms).join(' • ');
    const crestStatus = puzzle.sanctumAltarActivated
      ? 'Placed on Sanctum Altar (Manor Seal Broken!)'
      : this.inventory.hasItem('family_crest')
      ? 'Assembled! Ready for Sanctum Altar'
      : `${(this.inventory.hasItem('crest_left') ? 1 : 0) + (this.inventory.hasItem('crest_right') ? 1 : 0)}/2 Halves Found`;

    prog.innerHTML = `
      <div><b>ROOMS EXPLORED (${this.inventory.discoveredRooms.size}/9):</b> ${roomsList}</div>
      <div><b>LIBRARY SECRET PASSAGE:</b> ${puzzle.secretPassageOpen ? 'Opened' : 'Pull Crimson → Emerald → Obsidian volumes'}</div>
      <div><b>CELLAR 240V POWER:</b> ${puzzle.cellarPowerRestored ? 'RESTORED (Sanctum Gate Open)' : 'Offline (Need 2 Fuses + 240V Balance)'}</div>
      <div><b>BLACKWOOD FAMILY CREST:</b> ${crestStatus}</div>
    `;

    const summary = document.getElementById('journal-clues-summary');
    const c1 = puzzle.cluesFound.has('clock') ? '<b>3</b> (Clock frozen at 3:00)' : '<i>Unknown — inspect the grandfather clock</i>';
    const c2 = puzzle.cluesFound.has('wardrobe') ? '<b>7</b> (VII souls carved inside wardrobe)' : '<i>Unknown — search inside the Gothic wardrobe</i>';
    const c3 = puzzle.cluesFound.has('calendar') ? '<b>4</b> (October 4th circled beneath the bed)' : '<i>Unknown — crouch [C] beneath the four-poster bed</i>';

    summary.innerHTML = `
      <div><b>BEDROOM SAFE COMBINATION CLUES:</b></div>
      <div>&bull; Digit I: ${c1}</div>
      <div>&bull; Digit II: ${c2}</div>
      <div>&bull; Digit III: ${c3}</div>
    `;

    const list = document.getElementById('journal-entries');
    list.innerHTML = '';
    if (this.inventory.notes.length === 0) {
      list.innerHTML = '<div class="journal-entry"><p>No documents collected yet. Search drawers and furniture.</p></div>';
    } else {
      for (const n of this.inventory.notes) {
        const div = document.createElement('div');
        div.className = 'journal-entry';
        div.innerHTML = `<h3>${n.title}</h3><p>${n.body}</p>`;
        list.appendChild(div);
      }
    }

    this.journalModal.classList.remove('hidden');
    if (this.onModalStateChange) this.onModalStateChange(true);
  }

  openPause() {
    this.pauseModal.classList.remove('hidden');
    if (this.onModalStateChange) this.onModalStateChange(true);
  }

  openHowTo(fromPause = false) {
    this._howtoReturnToPause = fromPause;
    if (fromPause) this.pauseModal.classList.add('hidden');
    this.howtoModal.classList.remove('hidden');
    if (this.onModalStateChange) this.onModalStateChange(true);
  }

  closeHowTo(relock = true) {
    this.howtoModal.classList.add('hidden');
    if (this._howtoReturnToPause) {
      this._howtoReturnToPause = false;
      this.pauseModal.classList.remove('hidden');
      return;
    }
    if (this.onModalStateChange) this.onModalStateChange(false, relock);
  }

  closeAllModals(relock = false) {
    this.noteModal.classList.add('hidden');
    this.safeModal.classList.add('hidden');
    this.breakerModal.classList.add('hidden');
    this.inventoryModal.classList.add('hidden');
    this.journalModal.classList.add('hidden');
    this.pauseModal.classList.add('hidden');
    this.howtoModal.classList.add('hidden');
    this._howtoReturnToPause = false;
    if (this.onModalStateChange) this.onModalStateChange(false, relock);
  }

  showDeathScreen(killerName = 'The Hollow Matron') {
    this.closeAllModals(false);
    this.setHidingOverlay(false);
    this.hud.classList.add('hidden');
    const isWraith = killerName.includes('Wraith');
    document.getElementById('death-title').textContent = `CLAIMED BY ${killerName.toUpperCase()}`;
    document.getElementById('death-desc').textContent = isWraith
      ? 'The Cellar Wraith hunted you in the dark arches. Aim your flashlight straight into its eyes to make it recoil, or duck into a locker and hold [SPACE].'
      : 'The Hollow Matron tracked your sound or flashlight beam. Crouch [C], kill your light [F], and slip inside hiding cabinets holding [SPACE] when she glides past.';
    this.deathScreen.classList.remove('hidden');
  }

  renderEndingsGallery(saveSystem) {
    const unlocked = saveSystem.getUnlockedEndings();
    const countEl = document.getElementById('endings-count-label');
    const bestEl = document.getElementById('best-time-label');
    if (countEl) countEl.textContent = `ENDINGS UNLOCKED: ${unlocked.length} / 3`;
    if (bestEl) bestEl.textContent = `BEST ESCAPE: ${saveSystem.formatTime(saveSystem.profile.bestTimeSeconds)}`;

    for (const id of ['escape', 'purged', 'claimed']) {
      const badge = document.getElementById(`badge-end-${id}`);
      if (badge) badge.classList.toggle('unlocked', unlocked.includes(id));
    }
  }

  showEndingScreen(endingId = 'escape') {
    this.closeAllModals(false);
    this.setHidingOverlay(false);
    this.hud.classList.add('hidden');

    const ending = ENDINGS[endingId] || ENDINGS.escape;
    const runSec = this._missionRef ? Math.round(this._missionRef.runElapsedSeconds) : 0;
    let isNew = false;
    let unlockedCount = 1;
    let timeStr = '--:--';
    let diffLabel = 'SURVIVAL';

    if (this._saveRef) {
      isNew = this._saveRef.unlockEnding(ending.id, runSec);
      unlockedCount = this._saveRef.getUnlockedEndings().length;
      timeStr = this._saveRef.formatTime(runSec);
      diffLabel = (this._saveRef.getSettings().difficulty || 'survival').toUpperCase();
      this.renderEndingsGallery(this._saveRef);
    }

    const card = document.getElementById('complete-card');
    if (card) {
      card.className = `title-card theme-${ending.theme}`;
    }
    document.getElementById('complete-eyebrow').textContent = `${ending.code} • ${ending.badge}${isNew ? ' (NEW!)' : ''}`;
    document.getElementById('complete-title').textContent = ending.title;
    document.getElementById('complete-epilogue').textContent = ending.epilogue;

    const stats = document.getElementById('complete-stats');
    stats.innerHTML = `
      Difficulty: <b>${diffLabel}</b> &nbsp;|&nbsp; Time: <b>${timeStr}</b><br/>
      Mansion Wings Explored: <b>${this.inventory.discoveredRooms.size} / 10</b> &nbsp;|&nbsp; Documents: <b>${this.inventory.notes.length}</b><br/>
      Endings Unlocked: <b>${unlockedCount} / 3</b>
    `;
    this.completeScreen.classList.remove('hidden');
    if (this.onModalStateChange) this.onModalStateChange(true, false);
  }

  showChapterComplete() {
    this.showEndingScreen('escape');
  }

  updateHUD(player, survival, promptText) {
    if (player.activeHideSpot) {
      this.reticle.classList.remove('interactive');
      this.interactPrompt.textContent = '';
      const dangerClose = survival.closestEntityDist < 4.5;
      this.hidingBreathTip.classList.toggle('urgent', dangerClose && !survival.isHoldingBreath);
      this.hidingBreathTip.innerHTML = dangerClose
        ? (survival.isHoldingBreath
            ? '<b>HOLDING BREATH...</b> Stay completely still'
            : '<b>ENTITY NEAR! HOLD [SPACE] TO HOLD BREATH!</b>')
        : '<b>[E]</b> Exit Hiding &bull; Hold <b>[SPACE]</b> to Hold Breath';
    } else if (promptText) {
      this.reticle.classList.add('interactive');
      this.interactPrompt.textContent = promptText;
    } else {
      this.reticle.classList.remove('interactive');
      this.interactPrompt.textContent = '';
    }

    // Enemy Detection Eye Indicator
    const showDet = survival.maxAwareness > 8 || survival.threatState === 'CHASE' || survival.threatState === 'INVESTIGATE';
    this.detectionIndicator.classList.toggle('hidden', !showDet);
    if (showDet) {
      const danger = survival.threatState === 'CHASE' || survival.maxAwareness > 72;
      this.detectionIndicator.classList.toggle('danger', danger);
      this.detLabel.textContent = survival.threatState === 'CHASE'
        ? 'SPOTTED!'
        : survival.threatState === 'INVESTIGATE'
        ? 'SEARCHING'
        : 'SENSING';
      this.detBarFill.style.width = `${Math.round(Math.min(100, survival.maxAwareness))}%`;
    }

    // Status pills
    this.pillPosture.textContent = player.activeHideSpot
      ? 'HIDING'
      : player.isCrouching
      ? 'CROUCHING (QUIET)'
      : player.isSprinting
      ? 'SPRINTING (LOUD)'
      : 'STANDING';
    this.pillPosture.classList.toggle('active', player.isCrouching || Boolean(player.activeHideSpot));

    if (!player.hasFlashlight) {
      this.pillLight.textContent = 'FLASHLIGHT: NONE';
      this.pillLight.classList.remove('active');
    } else if (player.flashlightOn) {
      this.pillLight.textContent = survival.battery <= 1 ? 'FLASHLIGHT: DYING [R]' : 'FLASHLIGHT: ON [F]';
      this.pillLight.classList.add('active');
    } else {
      this.pillLight.textContent = 'FLASHLIGHT: OFF [F]';
      this.pillLight.classList.remove('active');
    }

    this.pillSafeLight.classList.toggle('hidden', !survival.inSafeLight);
    this.stealthBadge.classList.toggle('hidden', !player.isHidden || Boolean(player.activeHideSpot));

    // Sanity Meter
    const sanPct = Math.round(survival.sanity);
    this.sanityBar.style.width = `${sanPct}%`;
    this.sanityBar.classList.toggle('low', sanPct < 35);
    this.sanityState.textContent = survival.getSanityLabel();
    this.tinctureCount.textContent = String(survival.tinctures);

    // Battery Meter (shown once flashlight acquired)
    this.batteryRow.classList.toggle('hidden', !player.hasFlashlight);
    if (player.hasFlashlight) {
      const batPct = Math.round(survival.battery);
      this.batteryBar.style.width = `${batPct}%`;
      this.batteryBar.classList.toggle('low', batPct < 22);
      this.batteryPct.textContent = `${batPct}%`;
      this.spareBatCount.textContent = String(survival.spareBatteries);
    }

    // Stamina OR Hold-Breath Meter
    if (player.isHidden && (survival.isHoldingBreath || survival.breath < 99)) {
      this.staminaWrap.classList.remove('hidden');
      this.staminaLbl.textContent = 'BREATH';
      this.staminaBar.style.width = `${Math.round(survival.breath)}%`;
      this.staminaBar.className = `meter-fill ${survival.breathExhausted ? 'exhausted' : 'breath'}`;
      this.staminaNote.textContent = survival.isHoldingBreath ? 'QUIET' : '';
    } else if (player.stamina < 99.5) {
      this.staminaWrap.classList.remove('hidden');
      this.staminaLbl.textContent = 'STAMINA';
      this.staminaBar.style.width = `${Math.round(player.stamina)}%`;
      this.staminaBar.className = `meter-fill ${player.exhausted ? 'exhausted' : 'stamina-fill'}`;
      this.staminaNote.textContent = player.exhausted ? 'WINDED' : '';
    } else {
      this.staminaWrap.classList.add('hidden');
    }
  }
}

/**
 * Main Game Application Bootstrap
 */
class HauntedGame {
  constructor() {
    this.state = 'TITLE'; // TITLE | WAKEUP | PLAYING | MODAL | DEAD | COMPLETE
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.lastKillerFloor = 0;

    const container = document.getElementById('game-container');
    this.save = new SaveSystem();
    this.renderer = new HorrorRenderer(container);
    this.textures = new TextureLibrary();
    this.audio = new AudioEngine();
    this.lighting = new LightingSystem(this.renderer.scene, this.audio);
    this.atmosphere = new AtmosphereFX(this.renderer.scene, this.renderer.camera, this.lighting);
    this.inventory = new InventorySystem();
    this.ui = new GameUI(this.inventory, this.audio);
    this.survival = new SurvivalSystems(this.audio, this.renderer, this.ui);
    this._lastRoomAcoustics = '';
    this._showFps = false;
    this._fpsUiTimer = 0;

    this.player = new PlayerController(
      this.renderer.camera,
      this.renderer.scene,
      this.audio,
      this.textures,
      this.renderer.renderer.domElement
    );
    this.player.survival = this.survival;

    this.interactables = new InteractableManager();

    this.ghosts = new GhostManager(
      this.renderer.scene,
      this.player,
      this.audio,
      this.lighting,
      this.renderer,
      this.survival
    );

    this.puzzle = new EscapePuzzle(this.inventory, this.audio, this.ui, null);
    this.missions = new MissionSystem(this.puzzle, this.inventory, this.ui, this.audio);
    this.ui._activePuzzleRef = this.puzzle;
    this.ui._missionRef = this.missions;
    this.ui._saveRef = this.save;

    // 1. Starting Bedroom
    this.bedroom = new StartingBedroom(
      this.renderer.scene,
      this.textures,
      this.lighting,
      this.player,
      this.interactables,
      this.puzzle,
      this.audio,
      this.ui
    );

    // 2. Central Mansion Hub (Upper Gallery, Alcove, Grand Staircase, Grand Foyer)
    this.mansion = new MansionWing(
      this.renderer.scene,
      this.textures,
      this.lighting,
      this.player,
      this.interactables,
      this.puzzle,
      this.audio,
      this.ui
    );

    // 3. Connected Upper Wings (Library, Secret Passage, Dr. Mercer's Study, Sanctum Chapel)
    this.upperRooms = new UpperMansionRooms(
      this.renderer.scene,
      this.textures,
      this.lighting,
      this.player,
      this.interactables,
      this.puzzle,
      this.audio,
      this.ui,
      this.renderer
    );

    // 4. Connected Ground & Subterranean Wings (Abandoned Dining Hall & Underground Cellar Tunnels)
    this.lowerRooms = new LowerMansionRooms(
      this.renderer.scene,
      this.textures,
      this.lighting,
      this.player,
      this.interactables,
      this.puzzle,
      this.audio,
      this.ui,
      this.renderer
    );

    // 5. Dim Reactive Antique Light Fixtures & Wall Switches across every room
    this.manorLights = new ManorLights(
      this.renderer.scene,
      this.textures,
      this.lighting,
      this.interactables,
      this.ui
    );

    // 6. Hiding Cabinets, Collectible Batteries, Calming Tinctures & Safe Light Zones
    this.survivalProps = new SurvivalProps(
      this.renderer.scene,
      this.textures,
      this.player,
      this.interactables,
      this.survival,
      this.bedroom,
      this.puzzle,
      this.lighting
    );

    // Attach volumetric glow halos to all mansion lamps & candles
    this.atmosphere.attachHalosToRegisteredLights();

    // 6. Randomized 3D Paranormal Event Engine + Dynamic Tension Director
    this.events = new ParanormalEventEngine(
      this.renderer.scene,
      this.player,
      this.audio,
      this.lighting,
      this.renderer,
      this.atmosphere,
      this.survival,
      this.bedroom,
      this.mansion,
      this.interactables
    );

    this.paranormal = new ParanormalDirector(
      this.bedroom,
      this.mansion,
      this.ghosts,
      this.events,
      this.audio,
      this.lighting,
      this.renderer,
      this.player,
      this.ui,
      this.survival
    );
    this.puzzle.paranormal = this.paranormal;

    const origAltarCb = this.puzzle._onAltarActivatedCallback;
    this.puzzle.onAltarActivated(() => {
      if (origAltarCb) origAltarCb();
      this.paranormal.onSanctumCurseBroken();
    });

    // True Ending II: Purify & Banish the Curse at the Sanctum Altar!
    this.puzzle.onCurseBanished(() => {
      this.ghosts.setAllDormant();
      this.survival.sanity = 100;
      this.lighting.triggerLightning(1.0);
      setTimeout(() => this.ui.showEndingScreen('purged'), 1400);
    });

    // Dark Secret Ending III: Sign Blackwood Pact OR Total Madness Collapse!
    this.puzzle.onDarkEnding(() => {
      this.ghosts.setAllDormant();
      setTimeout(() => this.ui.showEndingScreen('claimed'), 1200);
    });
    this.survival.onMadnessCollapse = () => {
      if (this.state === 'PLAYING' && !this.puzzle.endingTriggered) {
        this.audio.playStinger(1.0);
        this.renderer.triggerGlitch(1.0);
        this.puzzle.onDarkPactSigned('madness');
      }
    };

    // Wire player acoustic noise events (sprinting, gasps) to subtly shudder nearby manor lights too!
    const origNoiseCb = this.player.onEmitNoise;
    this.player.onEmitNoise = (worldPos, radius) => {
      if (origNoiseCb) origNoiseCb(worldPos, radius);
      if (radius >= 7.0) {
        this.lighting.triggerLocalDisturbance(worldPos, radius * 0.65, radius >= 12 ? 0.52 : 0.34, 1.15);
      }
    };

    // Register ALL interactable 3D objects across every connected room & survival prop!
    this.player.setInteractables(this.interactables.items);

    this._applySavedSettings();
    this._wireCallbacks();
    this.ui.renderInventory();
    this.ui.renderEndingsGallery(this.save);
    this._animate();
  }

  _applySavedSettings() {
    const s = this.save.getSettings();
    this.player.mouseSensitivity = (s.sensitivity || 2.1) * 0.001;
    this.audio.setMasterVolume((s.volume ?? 85) / 100);
    this.renderer.setQualityPreset(s.quality || 'balanced');
    this._showFps = Boolean(s.showFps);
    this.ui.fpsCounter.classList.toggle('hidden', !this._showFps);

    const sensEl = document.getElementById('sens-slider');
    const volEl = document.getElementById('volume-slider');
    const qualEl = document.getElementById('quality-select');
    const fpsEl = document.getElementById('fps-toggle');
    if (sensEl) sensEl.value = String(s.sensitivity || 2.1);
    if (volEl) volEl.value = String(s.volume ?? 85);
    if (qualEl) qualEl.value = s.quality || 'balanced';
    if (fpsEl) fpsEl.checked = this._showFps;

    this._setDifficulty(s.difficulty || 'survival', false);
  }

  _setDifficulty(diffId, persist = true) {
    const preset = DIFFICULTY_PRESETS[diffId] || DIFFICULTY_PRESETS.survival;
    this.survival.applyDifficulty(preset);
    this.ghosts.applyDifficulty(preset);
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === preset.id);
    });
    const desc = document.getElementById('diff-desc');
    if (desc) desc.textContent = preset.description;
    if (persist) this.save.updateSetting('difficulty', preset.id);
  }

  _wireCallbacks() {
    this.player.onHint = (msg) => this.ui.showToast(msg);

    this.player.onHideStateChange = (hidden, spot) => {
      this.ui.setHidingOverlay(hidden, spot);
    };

    this.player.onLockChange = (locked) => {
      if (this.state === 'PLAYING') {
        this.ui.clickToLock.classList.toggle('hidden', locked);
      }
    };

    this.ui.onModalStateChange = (open, relock = false) => {
      if (open) {
        if (this.state === 'PLAYING') this.state = 'MODAL';
        this.player.enabled = false;
        this.player.exitPointerLock();
        this.ui.clickToLock.classList.add('hidden');
      } else {
        if (this.state === 'MODAL' || this.state === 'COMPLETE') {
          this.state = 'PLAYING';
          this.player.enabled = true;
          if (relock) this.player.requestPointerLock();
          this.ui.clickToLock.classList.toggle('hidden', this.player.isLocked);
        }
      }
    };

    this.ui.onSafeSubmit = (code) => this.puzzle.attemptSafeCode(code);
    this.ui.onOpenInventoryClick = () => {
      if (this.state === 'PLAYING') this.ui.openInventoryModal();
    };

    this.ghosts.onPlayerCaught = (killerName) => {
      this.state = 'DEAD';
      this.lastKillerFloor = killerName.includes('Wraith') ? -3.6 : 0;
      this.player.enabled = false;
      this.player.exitPointerLock();
      this.ui.showDeathScreen(killerName);
    };

    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => this._setDifficulty(btn.dataset.diff, true));
    });

    document.getElementById('btn-start').addEventListener('click', () => {
      this.audio.init();
      this.audio.setMasterVolume((this.save.getSettings().volume ?? 85) / 100);
      this.save.recordPlayStart();
      this.ui.titleScreen.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');
      this.state = 'WAKEUP';
      this.player.requestPointerLock();
      this.player.startWakeUpSequence(() => {
        this.state = 'PLAYING';
        this.player.enabled = true;
        this.ui.clickToLock.classList.toggle('hidden', this.player.isLocked);
        this.ui.showToast('Where am I...? The door is chained shut. Search the drawers for a light.');
      });
    });

    this.renderer.renderer.domElement.addEventListener('mousedown', (e) => {
      if (this.state !== 'PLAYING' || e.button !== 0) return;
      if (!this.player.isLocked) {
        this.player.requestPointerLock();
      } else {
        this._triggerInteract();
      }
    });

    window.addEventListener('wheel', (e) => {
      if (this.state !== 'PLAYING') return;
      if (Math.abs(e.deltaY) > 4) {
        this.inventory.cycleSelection(e.deltaY > 0 ? 1 : -1);
      }
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      // Allow closing How To Play cleanly from Title Screen too!
      if (!this.ui.howtoModal.classList.contains('hidden')) {
        if (e.code === 'Escape' || e.code === 'KeyH') {
          e.preventDefault();
          this.ui.closeHowTo(this.state === 'MODAL');
        }
        return;
      }

      if (this.state === 'TITLE' || this.state === 'WAKEUP' || this.state === 'DEAD') return;

      if (!this.ui.safeModal.classList.contains('hidden')) {
        if (e.code === 'Escape') this.ui.closeAllModals(true);
        else if (e.code === 'Enter') document.getElementById('btn-safe-try').click();
        return;
      }
      if (!this.ui.breakerModal.classList.contains('hidden')) {
        if (e.code === 'Escape') this.ui.closeAllModals(true);
        return;
      }
      if (!this.ui.noteModal.classList.contains('hidden')) {
        if (e.code === 'Escape' || e.code === 'KeyE') {
          e.preventDefault();
          this.ui.closeAllModals(true);
        }
        return;
      }
      if (!this.ui.inventoryModal.classList.contains('hidden')) {
        if (e.code === 'Escape' || e.code === 'KeyI') {
          e.preventDefault();
          this.ui.closeAllModals(true);
        }
        return;
      }
      if (!this.ui.journalModal.classList.contains('hidden')) {
        if (e.code === 'Escape' || e.code === 'KeyJ' || e.code === 'Tab') {
          e.preventDefault();
          this.ui.closeAllModals(true);
        }
        return;
      }
      if (!this.ui.pauseModal.classList.contains('hidden')) {
        if (e.code === 'Escape') this.ui.closeAllModals(true);
        return;
      }

      if (this.state === 'PLAYING') {
        if (e.code === 'KeyE' && !e.repeat) {
          this._triggerInteract();
        } else if (e.code === 'KeyR' && !e.repeat) {
          this.survival.reloadBattery(this.player);
        } else if (e.code === 'KeyQ' && !e.repeat) {
          this.survival.useTincture();
        } else if (e.code === 'KeyI' && !e.repeat) {
          e.preventDefault();
          this.ui.openInventoryModal();
        } else if ((e.code === 'KeyJ' || e.code === 'Tab') && !e.repeat) {
          e.preventDefault();
          this.ui.openJournal(this.puzzle);
        } else if (e.code === 'KeyH' && !e.repeat) {
          e.preventDefault();
          this.ui.openHowTo(false);
        } else if (e.code === 'Escape' && !e.repeat) {
          this.ui.openPause();
        } else if (e.code.startsWith('Digit') && !e.repeat) {
          const num = Number(e.code.replace('Digit', ''));
          if (num >= 1 && num <= 9) this.inventory.selectSlot(num - 1);
        }
      }
    });

    // Modal & Menu Buttons
    document.getElementById('btn-title-howto').addEventListener('click', () => this.ui.openHowTo(false));
    document.getElementById('btn-pause-howto').addEventListener('click', () => this.ui.openHowTo(true));
    document.getElementById('btn-close-howto').addEventListener('click', () => {
      this.ui.closeHowTo(this.state === 'MODAL');
    });
    document.getElementById('btn-close-note').addEventListener('click', () => this.ui.closeAllModals(true));
    document.getElementById('btn-close-inventory').addEventListener('click', () => this.ui.closeAllModals(true));
    document.getElementById('btn-close-journal').addEventListener('click', () => this.ui.closeAllModals(true));
    document.getElementById('inventory-btn').addEventListener('click', () => {
      if (this.state === 'PLAYING') this.ui.openInventoryModal();
    });
    document.getElementById('journal-btn').addEventListener('click', () => {
      if (this.state === 'PLAYING') this.ui.openJournal(this.puzzle);
    });
    document.getElementById('btn-resume').addEventListener('click', () => this.ui.closeAllModals(true));
    document.getElementById('btn-restart').addEventListener('click', () => window.location.reload());
    document.getElementById('btn-retry-full').addEventListener('click', () => window.location.reload());
    document.getElementById('btn-play-again').addEventListener('click', () => window.location.reload());

    document.getElementById('btn-retry-hall').addEventListener('click', () => {
      this.ui.deathScreen.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');
      this.survival.resetForCheckpoint();
      if (this.lastKillerFloor < -1) {
        // Restore cleanly at the Grand Foyer pedestal!
        this.player.teleport(8.2, -10.2, 0, -3.6);
        this.ghosts.wraith.resetToPatrol(new THREE.Vector3(11.0, -3.6, -23.6));
        this.ui.showToast('Checkpoint restored in the Grand Foyer.');
      } else {
        this.player.teleport(0, -3.8, 0, 0);
        this.ghosts.matron.resetToPatrol(new THREE.Vector3(0, 0, -20.2));
        this.ui.showToast('Checkpoint restored at the Upper Gallery entrance.');
      }
      this.player.grantFlashlight(true);
      this.state = 'PLAYING';
      this.player.enabled = true;
      this.player.requestPointerLock();
    });

    document.getElementById('btn-keep-exploring').addEventListener('click', () => {
      this.ui.completeScreen.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');
      this.ghosts.setAllDormant();
      this.survival.sanity = 100;
      this.state = 'PLAYING';
      this.player.enabled = true;
      this.player.requestPointerLock();
      this.ui.showToast('Free Exploration Mode: The entities have retreated into the walls.');
    });

    document.getElementById('sens-slider').addEventListener('input', (e) => {
      const val = Number(e.target.value);
      this.player.mouseSensitivity = val * 0.001;
      this.save.updateSetting('sensitivity', val);
    });

    document.getElementById('volume-slider').addEventListener('input', (e) => {
      const val = Number(e.target.value);
      this.audio.setMasterVolume(val / 100);
      this.save.updateSetting('volume', val);
    });

    document.getElementById('quality-select').addEventListener('change', (e) => {
      const preset = e.target.value;
      this.renderer.setQualityPreset(preset);
      this.save.updateSetting('quality', preset);
    });

    document.getElementById('fps-toggle').addEventListener('change', (e) => {
      this._showFps = e.target.checked;
      this.ui.fpsCounter.classList.toggle('hidden', !this._showFps);
      this.save.updateSetting('showFps', this._showFps);
    });
  }

  /**
   * Automated runtime diagnostics (Priority 10) verifying interactables, LOS math,
   * missions, 3 endings, and performance metrics inside the browser.
   */
  runDiagnostics() {
    const results = [];
    const assert = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

    assert('Interactables registered', this.interactables.items.length >= 35, `count=${this.interactables.items.length}`);
    assert('Colliders active', this.player.colliders.length >= 45, `count=${this.player.colliders.length}`);
    assert('Safe light sanctuaries', this.survival.safeLights.length >= 5, `count=${this.survival.safeLights.length}`);
    assert('Dual ghosts initialized', this.ghosts.entities.length === 2, 'Matron + Wraith');
    assert('Wall LOS blocks solid wall', !this.player.hasLineOfSight(-1.0, -6.0, -5.0, -6.0, 0), 'Gallery->Library wall');
    assert('Wall LOS clear down corridor', this.player.hasLineOfSight(0, -5.0, 0, -14.0, 0), 'Upper Gallery clear');
    assert('Stair elevation interpolates', Math.abs(this.player.heightResolver(4.25, -14.8) - (-1.8)) < 0.05, 'mid-stair=-1.8m');
    assert('All 3 endings defined', Object.keys(ENDINGS).length === 3, Object.keys(ENDINGS).join(','));
    assert('5 Mission acts tracked', this.missions.getActs().length === 5, 'Acts I-IV + Secret');

    const passed = results.filter((r) => r.ok).length;
    return { passed, total: results.length, fps: this.renderer.fps, frameMs: this.renderer.frameMs, results };
  }

  _triggerInteract() {
    // If actively locked inside a hiding cabinet, [E] cleanly exits hiding!
    if (this.player.activeHideSpot) {
      this.player.exitHidingSpot();
      return;
    }
    const target = this.player.hoveredInteractable;
    if (target && target.enabled && target.onInteract) {
      // Loud interactions (doors, crowbar breaks) emit acoustic cues to nearby ghosts & vibrate dim lights!
      if (target.id && (target.id.includes('door') || target.id.includes('crate') || target.id.includes('barricade'))) {
        this.ghosts.broadcastNoise(this.player.position.clone(), 9.5);
        this.lighting.triggerLocalDisturbance(this.player.position, 8.5, 0.58, 1.5);
      }
      target.onInteract();
    }
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    if (this.state === 'TITLE') {
      const cam = this.renderer.camera;
      cam.position.set(
        Math.sin(this.elapsed * 0.22) * 0.65 - 0.3,
        1.55 + Math.sin(this.elapsed * 0.4) * 0.06,
        0.95 + Math.cos(this.elapsed * 0.18) * 0.35
      );
      cam.lookAt(0.4, 1.35, -2.5);
    } else {
      this.player.update(dt, this.elapsed);
      this.audio.updateListener(this.renderer.camera);
    }

    this.interactables.update(dt);
    this.bedroom.update(dt, this.elapsed);
    this.mansion.update(dt, this.elapsed);
    this.upperRooms.update(dt, this.elapsed);
    this.lighting.update(
      dt,
      this.elapsed,
      this.player.position,
      this.ghosts.entities,
      this.survival.sanity
    );
    if (this.lighting.flickerLights.length > this.atmosphere.lightHalos.length) {
      this.atmosphere.attachHalosToRegisteredLights();
    }
    this.audio.update(dt);
    this.renderer.update(dt, this.elapsed);

    if (this._showFps) {
      this._fpsUiTimer += dt;
      if (this._fpsUiTimer >= 0.4) {
        this._fpsUiTimer = 0;
        this.ui.fpsCounter.textContent = `${this.renderer.fps} FPS • ${this.renderer.frameMs}ms (${this.renderer.quality.toUpperCase()})`;
      }
    }

    if (this.state === 'PLAYING') {
      const roomName = this.mansion.getRoomName(
        this.player.position.x,
        this.player.position.z,
        this.player.position.y
      );
      this.ui.setRoomLocation(roomName);
      this.renderer.setRoomAtmosphere(roomName);
      const acousticKey = `${roomName}:${this.puzzle.cellarPowerRestored}`;
      if (acousticKey !== this._lastRoomAcoustics) {
        this._lastRoomAcoustics = acousticKey;
        this.audio.setRoomAcoustics(roomName, this.puzzle.cellarPowerRestored);
      }

      this.missions.update(dt, true);
      const actSummary = this.missions.getActiveMissionSummary();
      if (this.ui.actLabel.textContent !== actSummary.actTitle) {
        this.ui.actLabel.textContent = actSummary.actTitle;
      }

      this.atmosphere.update(dt, this.elapsed, roomName);
      this.paranormal.update(dt, this.elapsed, true, roomName);
      this.ghosts.update(dt, this.elapsed);
      this.survival.update(dt, this.elapsed, this.player, true);
      const prompt = this.interactables.getPrompt(this.player.hoveredInteractable);
      this.ui.updateHUD(this.player, this.survival, prompt);
    } else {
      this.atmosphere.update(dt, this.elapsed, 'West Guest Room');
      if (this.ghosts.isAnyCatching()) {
        this.ghosts.update(dt, this.elapsed);
      }
    }

    this.renderer.render();
  }
}

window.__HAUNTED__ = new HauntedGame();
