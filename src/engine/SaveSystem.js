/**
 * Priority 9: Persistent Progress, Endings Gallery, Settings & Auto-Checkpoint Save System
 * Uses browser localStorage cleanly with safe fallbacks.
 */
const STORAGE_KEY = 'the_haunted_no_way_out_v1';

const DEFAULT_PROFILE = {
  endingsUnlocked: [], // ['escape', 'purged', 'claimed']
  bestTimeSeconds: null,
  totalPlays: 0,
  settings: {
    sensitivity: 2.1,
    volume: 85,
    quality: 'balanced', // 'high' | 'balanced' | 'performance'
    showFps: false,
    difficulty: 'survival', // 'story' | 'survival' | 'nightmare'
  },
};

export const DIFFICULTY_PRESETS = {
  story: {
    id: 'story',
    label: 'STORY',
    description: 'Slower entities, gentler battery & sanity drain, ideal for exploring lore & puzzles.',
    ghostSpeedMult: 0.72,
    awarenessMult: 0.65,
    batteryDrainMult: 0.55,
    sanityDrainMult: 0.55,
  },
  survival: {
    id: 'survival',
    label: 'SURVIVAL',
    description: 'Balanced classic survival horror — tense chases, stealth hiding, and resource management.',
    ghostSpeedMult: 1.0,
    awarenessMult: 1.0,
    batteryDrainMult: 1.0,
    sanityDrainMult: 1.0,
  },
  nightmare: {
    id: 'nightmare',
    label: 'NIGHTMARE',
    description: 'Relentless entities, sharper hearing, faster battery & sanity drain, intense hauntings.',
    ghostSpeedMult: 1.22,
    awarenessMult: 1.38,
    batteryDrainMult: 1.4,
    sanityDrainMult: 1.45,
  },
};

export class SaveSystem {
  constructor() {
    this.profile = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_PROFILE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_PROFILE),
        ...parsed,
        settings: {
          ...DEFAULT_PROFILE.settings,
          ...(parsed.settings || {}),
        },
        endingsUnlocked: Array.isArray(parsed.endingsUnlocked) ? parsed.endingsUnlocked : [],
      };
    } catch (_) {
      return structuredClone(DEFAULT_PROFILE);
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
    } catch (_) {
      // Ignore storage quota / private mode failures
    }
  }

  getSettings() {
    return this.profile.settings;
  }

  updateSetting(key, value) {
    this.profile.settings[key] = value;
    this.save();
  }

  recordPlayStart() {
    this.profile.totalPlays = (this.profile.totalPlays || 0) + 1;
    this.save();
  }

  unlockEnding(endingId, runSeconds = null) {
    const isNew = !this.profile.endingsUnlocked.includes(endingId);
    if (isNew) {
      this.profile.endingsUnlocked.push(endingId);
    }
    if (
      runSeconds != null &&
      (endingId === 'escape' || endingId === 'purged') &&
      (this.profile.bestTimeSeconds == null || runSeconds < this.profile.bestTimeSeconds)
    ) {
      this.profile.bestTimeSeconds = Math.round(runSeconds);
    }
    this.save();
    return isNew;
  }

  getUnlockedEndings() {
    return this.profile.endingsUnlocked;
  }

  formatTime(seconds) {
    if (seconds == null || !Number.isFinite(seconds)) return '--:--';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}
