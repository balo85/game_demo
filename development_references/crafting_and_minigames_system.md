# Crafting, Material Gathering & Touch Minigames

Crafting is exclusively available at **Villages** (*Villaggi*) via dedicated workstations. Inspired by *Cooking Mama* (Nintendo DS), crafting is resolved through short, tactile **mobile touch/sensor minigames** that determine the quality of the final item.

---

## 1. Material Gathering
Players obtain crafting materials through three primary loops during biome exploration:
1. **Monster Drops:** Defeating monsters rolls their `loot_table` (e.g., Wolves drop *Wolf Pelt / Pelliccia di Lupo*; Boars drop *Boar Hide / Pelle di Cinghiale*).
2. **Ground Foraging (Overworld):** Walking into or tapping tall grass, sparkling flowers, or water tiles yields herbs, flowers, berries, and *Spring Water / Acqua Pura*.
3. **Destructible Nodes (Tools/Stats):** Tapping rocks, dead trees, or crates breaks them (optionally enhanced by STR or equipped tools like a *Pickaxe/Axe*) to drop *Iron Ore*, *Wood*, and *Flint*.

---

## 2. Craftable Item Categories
1. **Potions & Consumables (*Pozioni e Consumabili*):**
   * Example: *Minor Healing Potion* (`1x Red Herb + 1x Pure Water`).
   * Example: *Antidote* (`1x Marsh Moss + 1x Pure Water`).
2. **Armor & Apparel (*Armature e Vesti*):**
   * Example: *Leather Armor* (`4x Wolf Pelt + 1x Boar Hide`).
   * Example: *Traveler's Backpack* (expands inventory slots; max 1 backpack equipped at a time).
3. **Weapons (*Armi*):**
   * Example: *Iron Shortsword* (`3x Iron Ore + 1x Wood + 1x Leather Strip`).
4. **Arcane / Clerical Tools (*Focus e Talismani*):**
   * Example: *Oak Wand* (`2x Whispering Wood + 1x Arcane Dust`).

---

## 3. Touch-Based Minigames (Mobile Browser APIs)
All minigames must support **Pointer/Touch events** (`touchstart`, `touchmove`, `touchend`) and fallback gracefully for desktop mouse testing. Optional **DeviceMotion** (accelerometer shake) must always include an on-screen tap/drag fallback.

### 3.1 Alchemy / Potion Brewing (*Alchimia*)
* **Action:** **Shake & Swirl**
* **Mechanic:**
  1. Player drops ingredients into the cauldron by dragging them.
  2. Player moves their finger in circles on the screen (swirling the spoon) OR shakes the phone (using `DeviceMotionEvent` with a fallback shake button) to keep the temperature bar in the green zone for 5 seconds.

### 3.2 Tailoring / Leatherworking (*Sartoria / Concia*)
* **Action:** **Trace & Stitch**
* **Mechanic:**
  1. Dotted outline of a sewing pattern appears across the pelt.
  2. Player traces along the dots with a continuous finger swipe to stitch the pieces together before the timer runs out. Accuracy controls the item quality.

### 3.3 Blacksmithing / Forging (*Forgiatura*)
* **Action:** **Rhythm Hammering**
* **Mechanic:**
  1. Glowing spots appear on the anvil with shrinking timing rings.
  2. Player taps the glowing spot right as the ring aligns with the target circle to hammer the ingot into shape.

### 3.4 Quality Tiers
Based on minigame score (0–100%):
* **< 50% (Flawed / *Scadente*):** Item is still crafted (materials are not unfairly lost unless user cancels), but gives `-1` penalty or reduced healing.
* **50–84% (Standard / *Standard*):** Base stats as defined in `items.json`.
* **85–100% (Masterwork / *Capolavoro*):** Grants `+1` bonus to AC/Attack/Damage or `+25%` healing potency, tagged with a gold star icon.

---

## 4. Recipe JSON Schema (`recipes.json`)
```json
{
  "id": "recipe_leather_armor",
  "result_item_id": "leather_armor",
  "category": "armor",
  "minigame_type": "tailoring",
  "ingredients": [
    { "item_id": "wolf_pelt", "qty": 4 },
    { "item_id": "boar_hide", "qty": 1 }
  ],
  "difficulty": 2,
  "time_limit_sec": 12
}
```