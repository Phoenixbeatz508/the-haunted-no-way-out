/**
 * Manages player inventory items, item inspection & crafting/combining,
 * lore notes/journal, discovered rooms, and active objectives.
 */
export const COMBINE_RECIPES = [
  {
    a: 'crest_left',
    b: 'crest_right',
    result: {
      id: 'family_crest',
      name: 'Blackwood Family Crest',
      icon: '🛡️',
      description: 'The restored silver sigil of House Blackwood. Fits the carved stone recess upon the Sanctum Chapel Altar.',
    },
    message: 'Combined both silver halves into the Complete Blackwood Family Crest!',
  },
];

export class InventorySystem {
  constructor() {
    this.items = []; // { id, name, icon, description }
    this.notes = []; // { id, title, date, body, clueTag }
    this.discoveredRooms = new Set(['West Guest Room']);
    this.selectedIndex = 0;
    this.objective = 'Search the locked bedroom for a light source and a way out.';
    this.onChange = null;
  }

  addItem(item) {
    if (this.hasItem(item.id)) return false;
    this.items.push({ ...item });
    this.selectedIndex = this.items.length - 1;
    this._emit();
    return true;
  }

  hasItem(id) {
    return this.items.some((it) => it.id === id);
  }

  getItem(id) {
    return this.items.find((it) => it.id === id) || null;
  }

  getSelectedItem() {
    if (this.items.length === 0) return null;
    return this.items[Math.min(this.selectedIndex, this.items.length - 1)];
  }

  removeItem(id) {
    const idx = this.items.findIndex((it) => it.id === id);
    if (idx === -1) return false;
    this.items.splice(idx, 1);
    if (this.selectedIndex >= this.items.length) {
      this.selectedIndex = Math.max(0, this.items.length - 1);
    }
    this._emit();
    return true;
  }

  selectSlot(index) {
    if (index >= 0 && index < this.items.length) {
      this.selectedIndex = index;
      this._emit();
    }
  }

  cycleSelection(delta) {
    if (this.items.length <= 1) return;
    this.selectedIndex = (this.selectedIndex + delta + this.items.length) % this.items.length;
    this._emit();
  }

  getAvailableRecipeFor(itemId) {
    return COMBINE_RECIPES.find((r) => {
      if (r.a === itemId) return this.hasItem(r.b);
      if (r.b === itemId) return this.hasItem(r.a);
      return false;
    }) || null;
  }

  hasAnyCombineReady() {
    return COMBINE_RECIPES.some((r) => this.hasItem(r.a) && this.hasItem(r.b));
  }

  combineItems(idA, idB) {
    const recipe = COMBINE_RECIPES.find(
      (r) => (r.a === idA && r.b === idB) || (r.a === idB && r.b === idA)
    );
    if (!recipe || !this.hasItem(recipe.a) || !this.hasItem(recipe.b)) return null;
    this.removeItem(recipe.a);
    this.removeItem(recipe.b);
    this.addItem(recipe.result);
    return recipe;
  }

  addNote(note) {
    if (!this.notes.some((n) => n.id === note.id)) {
      this.notes.push({ ...note });
      this._emit();
    }
  }

  discoverRoom(roomName) {
    if (!this.discoveredRooms.has(roomName)) {
      this.discoveredRooms.add(roomName);
      this._emit();
      return true;
    }
    return false;
  }

  setObjective(text) {
    if (this.objective !== text) {
      this.objective = text;
      this._emit();
    }
  }

  reset(keepItems = false) {
    if (!keepItems) {
      this.items = [];
      this.notes = [];
      this.discoveredRooms = new Set(['West Guest Room']);
      this.selectedIndex = 0;
    }
    this._emit();
  }

  _emit() {
    if (this.onChange) this.onChange(this);
  }
}
