# Assets, Data Formats & Localization Specification

To maximize extensibility and make the project easy for developers and agent skills to expand without rewriting engine code, **all content is data-driven via JSON**, **all visual assets are full-color individual PNG files**, and **audio is dynamically loaded per environment and game state**.

---

## 1. Directory Structure
```text
/public
  /assets
    /sprites
      /characters
        villager.png
        warrior.png
        wizard.png
        cleric.png
      /monsters
        goblin_scavenger.png
        wolf.png
        skeleton.png
        ... (1 PNG per monster)
      /npcs
        elder_aldous.png
        blacksmith.png
        innkeeper.png
        merchant.png
    /tiles
      /oakhaven
      /forest
      /meadows
      /swamp
      /graveyard
      /desert
      /frostpeak
      /cavern
      /ashen_wastes
      /castle
      /village
    /audio
      /music
        theme_village.ogg
        theme_forest.ogg
        theme_swamp.ogg
        theme_desert.ogg
        theme_battle.ogg
        theme_boss.ogg
        theme_victory.ogg
      /sfx
        dice_roll.wav
        sword_hit.wav
        spell_cast.wav
        level_up.wav
        ui_click.wav
    /ui
      dice_d20.png
      dice_d6.png
      heart_full.png
      heart_empty.png
      backpack_icon.png
      /frames
        dialog_box.png
        menu_panel.png
        desktop_backdrop_frame.png
      /controls
        dpad_idle.png
        dpad_pressed.png
        btn_a.png
        btn_b.png
        icon_menu.png
        icon_speed_1x.png
        icon_speed_2x.png
        icon_sound_on.png
        icon_sound_off.png
      /keys
        key_wasd.png
        key_space.png
        key_esc.png
  /data
    classes.json
    monsters.json
    items.json
    recipes.json
    biomes.json
    dialogue.json
  /locales
    it.json
    en.json
```

---

## 2. Visual Asset Standards (Full-Color PNG)
* **Color Palette:** **Full color** (vibrant 32-bit RGBA PNG pixel art, not monochrome GameBoy palettes). Crisp scaling with `image-rendering: pixelated;`.
* **Grid / Tile Resolution:**
  * Environment tiles: `32x32` px (or `16x16` px scaled up cleanly).
  * Character & NPC sprites: `32x32` px single PNG per character (optional horizontal sprite strip for walk cycle: 4 frames x 4 directions).
  * Monster sprites: `64x64` px individual PNG per monster (1 PNG per monster for clear battle/bestiary display).
* **No Hardcoded Spritesheets for Content:** Adding a new monster must only require dropping `new_monster.png` into `/assets/sprites/monsters/` and adding its entry to `monsters.json`.

---

## 3. Responsive UI & Control Assets
To maintain crisp full-color pixel art across mobile and desktop screens without distortion:
* **UI Frame & Borders (`/assets/ui/frames/`):** 9-slice compatible PNGs (`dialog_box.png`, `menu_panel.png`, `desktop_backdrop_frame.png`) to stretch cleanly across any screen resolution.
* **Virtual Controls (`/assets/ui/controls/`):**
  * `dpad_idle.png`, `dpad_pressed.png`
  * `btn_a.png`, `btn_b.png` (minimum logical size `64x64px` with transparent padding for easy thumb accuracy).
  * `icon_menu.png`, `icon_speed_1x.png`, `icon_speed_2x.png`, `icon_sound_on.png`, `icon_sound_off.png`.
* **Desktop Key Badges (`/assets/ui/keys/`):** Small pixel-art icons (`key_wasd.png`, `key_space.png`, `key_esc.png`) shown as non-intrusive hints in desktop mode.
* **Device Detection:** Use CSS media queries (`@media (pointer: coarse)` vs `@media (pointer: fine)`) combined with viewport aspect ratio checks to toggle virtual controls and adjust font scaling (`clamp()`).

---

## 4. Audio & Soundtrack Standards
* **Dynamic Soundtrack (BGM):** Loopable `.ogg` or `.mp3` tracks mapped in `biomes.json` and game states (`overworld`, `village`, `battle`, `boss`, `crafting`, `title`). Music crossfades smoothly when transitioning between environments or entering combat.
* **Sound Effects (SFX):** Lightweight `.wav` or `.ogg` clips for UI interactions, dice rolls, attacks, spells, healing, gathering, and crafting feedback.

---

## 5. Data Configuration Standards (JSON)
All game configuration must be decoupled from logic:
* **`classes.json`:** Base stats, hit die, starting equipment IDs, tamable monster types, and level-up ability trees.
* **`monsters.json`:** Stats, attacks, weaknesses, loot tables, sprite path, and bestiary i18n keys.
* **`items.json`:** Equipment slot (`weapon`, `head`, `chest`, `boots`, `ring`, `backpack`), stat modifiers, consumables, crafting materials, and quest items.
* **`recipes.json`:** Required materials, crafting minigame type, difficulty, and output item ID.
* **`biomes.json`:** Definitions for all **10 biomes** (map size, tile probabilities, monster spawn pool, quest item ID, safe hub ID, **BGM track path**).

---

## 6. Localization (i18n) Architecture
* **Never hardcode visible text in JS/TS or JSON data files.**
* Use dot-notation translation keys (`"ui.menu.save"`, `"monster.wolf.name"`).
* Launch default locale is `it.json` (Italian).
* Switching languages loads the corresponding `/locales/{lang}.json` dictionary dynamically.