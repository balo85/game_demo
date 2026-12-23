# Game Design Document (GDD): D20 Monster-Taming Browser RPG

## 1. Overview & Legal Framework

A lightweight, retro-styled browser RPG combining **D&D-inspired d20 turn-based combat** with the **exploration and monster-taming loop** of classic Game Boy _Pokémon_ titles.

- **Platform:** Web Browser (HTML5 Canvas + Vanilla JS/TS or lightweight framework, client-side with `localStorage`).
- **Legal Basis:** Built using open tabletop mechanics (e.g., D&D 5e SRD / Creative Commons). No proprietary lore, artwork, or trademarked names are used. All content is data-driven.
- **Localization:** All code and schemas use translation keys (`i18n`). **Default in-game language is Italian (`it`)**, easily translatable via external JSON or YAML files (e.g., `en.json`, `it.json`).

---

## 2. Core Gameplay Loop

1. **Overworld Exploration:** Tile-based 2D grid movement (WASD, Arrow keys, or touch/click). Players navigate between a Village Hub (Inn/Rest, Merchant, Sanctuary), roads, and encounter zones (tall grass, ruins).
2. **Encounter Transition:** Stepping on an encounter tile triggers a chance for a random battle with a wild monster.
3. **Turn-Based Combat:** Classic 4-option Game Boy menu: _Attack_, _Skills/Magic_, _Items_, _Tame/Flee_. Behind the scenes, actions resolve via d20 rolls.
4. **Progression & Hub:** Earn XP, gold, and loot. Return to the village Inn for a Long Rest (restores HP & Spell Slots), buy supplies from NPCs, or manage tamed monsters in the Sanctuary.

---

## 3. Minimalist Ruleset (Simplified d20)

To keep the UI clean and readable, the ruleset uses 4 core attributes:

- **STR (`str`):** Melee attack bonus & damage.
- **INT (`int`):** Arcane spell damage & DC.
- **WIS (`wis`):** Healing, divine spells & magic resistance.
- **CON (`con`):** Maximum Hit Points (HP).

### Combat Resolution

- **Attack Roll:** `1d20 + Attack Bonus >= Target AC`
  - **Natural 20:** Critical Hit (double damage dice).
  - **Natural 1:** Automatic Miss.
- **Status Effects:**
  - _Stunned_: Skips 1 turn.
  - _Asleep_: Skips its turns for up to 2 turns. Wakes immediately when it takes damage.
  - _Poisoned_: Takes damage at the end of each turn.
  - _Guarded_: `+2` or `+3` AC for 1 turn.

### Turn Order & Companion

- Each round resolves in this order: hero, active companion, enemy.
- The active companion attacks automatically, whatever action the hero takes.
- The enemy targets the hero or the companion at random (50% each).

### Fleeing & Encounters

- **Flee:** `1d20 + STR modifier >= 10` (`fleeDC`). A failure loses the hero's action.
- **Encounters:** 15% chance per step on an encounter tile (`encounterChance`).

### Progression

- **Level-up:** costs `50 XP x current level`. Leftover XP carries over.
- **Each level:** `+5` maximum and current HP. **Every 2 levels:** `+1` to hit.

### Hero Defeat

- At `0` HP the hero wakes at the village inn, fully rested, and loses half their gold (rounded down).
- Tamed monsters that died in that battle stay dead.

### Saving

- The game saves only when the player chooses _Salva_ in the menu. There is no autosave.

---

## 4. Starter Classes & Expansion

Classes are defined in data files so future classes (Rogue, Ranger, Bard) can be added without modifying the core engine.

| Class                   | Role           | Base HP / AC  | Resource            | Starting Skills               | Tameable Monster Type                                  |
| :---------------------- | :------------- | :------------ | :------------------ | :---------------------------- | :----------------------------------------------------- |
| **Warrior** (`warrior`) | Tank / Melee   | 20 HP / AC 15 | None (Stamina opt.) | _Power Strike_, _Guard_       | **Beasts** (`beast`)                                   |
| **Mage** (`mage`)       | DPS / Control  | 12 HP / AC 11 | 3 Spell Slots       | _Magic Missile_, _Sleep_      | **Elementals / Constructs** (`construct`, `elemental`) |
| **Cleric** (`cleric`)   | Heal / Support | 16 HP / AC 13 | 2 Spell Slots       | _Cure Wounds_, _Sacred Flame_ | **Undead** (`undead`)                                  |

### Warrior Skills

- **Stamina:** 3 points, restored by a Long Rest.
- **Power Strike:** costs 1 Stamina and doubles the weapon dice.
- **Guard:** free, `+2` AC until the hero's next turn.

---

## 5. Monster Taming & Permadeath Logic

### Class-Restricted Taming

Each class can only tame monsters matching its affinity (defined only in the class schema via `tameableTypes`, matched against the monster's `type`). Attempts on incompatible types fail automatically with a localized message.

### Max Tamed Capacity (Level-Scaled)

The maximum number of tamed monsters a player can hold **at the same time** (active party + Sanctuary storage) scales directly with the hero's level:

$$\text{Max Tamed Monsters} = 1 + \lfloor \frac{\text{Hero Level}}{2} \rfloor$$

_(Example: Level 1 = 1 monster, Level 2–3 = 2 monsters, Level 4–5 = 3 monsters, etc.)_
Alternatively, a strict 1:1 scaling (`Max = Hero Level`) can be toggled in the game config.

### Taming Roll Formula

Using a **Binding Rune / Pact Scroll** item during combat:

$$\text{Roll} = 1\text{d}20 + \text{HP Bonus} + \text{Status Bonus}$$

- **Success Condition:** $\text{Roll} \ge \text{Monster } \text{recruitDC}$
- **HP Bonus:**
  - Monster HP $\le 50\%$: `+3`
  - Monster HP $\le 25\%$: `+6`
- **Status Bonus:**
  - Monster is _Stunned_ or _Asleep_: `+5`

### Pact Outcome

- A pact blocked by monster type or full capacity uses neither the rune nor the turn.
- A successful pact ends the battle without XP, gold or loot. The monster keeps its current HP.
- It becomes the active companion if there is none. Otherwise it goes to the Sanctuary.
- The player picks the active companion, or none, at the Sanctuary.

### Bestiary

- A monster enters the Bestiary the first time it is met in battle. Unknown monsters appear as a silhouette with `???`.
- Each entry shows picture, type, stats, pact DC and how many times the monster was seen, defeated and tamed.
- Each entry has three lore pages: habitat, society and a curiosity.

### Permadeath

- Tamed monsters **can permanently die**.
- If a tamed monster's HP reaches `0` during combat, it is defeated and **removed permanently** from the player's roster/Sanctuary (unless revived _only_ if a high-tier, rare item or Cleric spell is introduced in future updates).
- This frees up a slot in the player's max tamed capacity, encouraging strategic switching and careful resource management.

---

## 6. Graphical & UI Guidelines

Inspired by the Nintendo Game Boy / Game Boy Color era, prioritizing high readability on both desktop and mobile browsers.

- **Resolution & Grid:**
  - Tile size: **16×16 px** (scaled up cleanly using `image-rendering: pixelated` by `3x` or `4x`).
  - Viewport: **160×144 px** logical canvas (10×9 visible tiles), centered in the browser window.
- **Color:** Full colour in the bright, outlined style of Game Boy Advance RPGs. All art is original. `data/sprites.json` holds one shared palette and every sprite as rows of palette characters.
- **Characters:** Overworld characters are 16x22 px and stand taller than their tile. The hero also has a battle back view and a full figure for the character sheet.
- **Typography:** Crisp bitmap/pixel font (e.g., _Press Start 2P_ or _VT323_), strictly integer-sized.
- **Battle Screen Layout:**
  - **Top-Left:** Enemy sprite + compact HP bar + Status icon.
  - **Bottom-Right:** Player/Active Monster sprite (back view) + HP/Slot bars.
  - **Bottom Panel (Full Width):** Fixed 2×2 action menu (_Attacca_, _Magia_, _Oggetti_, _Patto/Fuga_) and a 2-line rolling combat log.
- **Character Sheet:** Stats on the left, the hero in the middle with weapon, armor, shield, companion and skill slots around them, and the bag below. The selected slot shows its name and description. Potions can be used from the bag. Equipment is fixed per class and cannot be swapped.
- **Options:** Game speed (`0.5x`, `1x`, `2x`; shortcut `V`), music on/off and sound effects on/off. Options are stored apart from the save. Speed does not change the music tempo.
- **Soundtrack:** Original looping tracks for the title, the village, the field and battles, written as notes in `data/music.json` and played with the Web Audio API. Each map names its track.
- **Feedback & Juice:** Minimal 1-2 frame screen shake on crits, white sprite flash on damage, and 8-bit Web Audio API sound effects.

---

## 7. Data Schemas (JSON Examples)

All human-readable text uses **localization keys** (`nameKey`, `descKey`, `dialogKeys`) instead of hardcoded strings.

### 7.1 Monster Schema (`data/monsters.json`)

```json
{
  "id": "skeleton_warrior",
  "nameKey": "monster.skeleton_warrior.name",
  "type": "undead",
  "spriteId": "spr_skeleton",
  "iconId": "ico_skeleton",
  "habitatId": "bg_ruins",
  "habitatKey": "monster.skeleton_warrior.habitat",
  "societyKey": "monster.skeleton_warrior.society",
  "curiosityKey": "monster.skeleton_warrior.curiosity",
  "stats": {
    "hp": 14,
    "ac": 13,
    "str": 12,
    "int": 6,
    "wis": 8,
    "con": 12
  },
  "combat": {
    "atkBonus": 3,
    "damage": "1d6+1",
    "skills": ["bone_slash"]
  },
  "taming": {
    "tameable": true,
    "recruitDC": 15
  },
  "rewards": {
    "xp": 25,
    "gold": 8,
    "lootTable": [{ "itemId": "potion_minor", "chance": 0.25 }]
  }
}
```

### 7.2 Item Schema (`data/items.json`)

```json
{
  "id": "binding_rune",
  "nameKey": "item.binding_rune.name",
  "descKey": "item.binding_rune.desc",
  "category": "taming",
  "spriteId": "ico_rune",
  "price": 15,
  "consumable": true,
  "usableIn": ["battle"],
  "effect": {
    "type": "attempt_tame",
    "bonus": 0
  }
}
```

### 7.3 NPC / PNG Schema (`data/npcs.json`)

```json
{
  "id": "npc_merchant_bram",
  "nameKey": "npc.merchant_bram.name",
  "role": "merchant",
  "spriteId": "spr_npc_merchant",
  "position": {
    "mapId": "village_hub",
    "x": 6,
    "y": 4
  },
  "dialogKeys": {
    "greeting": "npc.merchant_bram.greeting",
    "farewell": "npc.merchant_bram.farewell"
  },
  "shopInventory": [
    { "itemId": "potion_minor", "stock": -1 },
    { "itemId": "binding_rune", "stock": -1 }
  ]
}
```

---

## 8. Localization Structure (i18n)

Default language is set to **Italian (`it`)** in the game configuration (`config.json`).

### `config.json`

```json
{
  "defaultLanguage": "it",
  "supportedLanguages": ["it", "en"],
  "tamingCapacityFormula": "1 + floor(level / 2)",
  "permadeathEnabled": true
}
```

### `locales/it.json` (Default)

```json
{
  "ui": {
    "menu.attack": "Attacca",
    "menu.magic": "Magia",
    "menu.items": "Oggetti",
    "menu.tame": "Patto",
    "menu.flee": "Fuggi",
    "msg.tame_success": "Patto riuscito! {monster} si unisce al tuo gruppo.",
    "msg.tame_fail": "Il patto è fallito!",
    "msg.tame_wrong_class": "La tua classe non può ammaestrare creature di tipo {type}.",
    "msg.tame_full": "Hai raggiunto il limite massimo di creature ({max}).",
    "msg.monster_died": "{monster} è caduto per sempre!"
  },
  "monster": {
    "skeleton_warrior": {
      "name": "Guerriero Scheletro"
    }
  },
  "item": {
    "binding_rune": {
      "name": "Runa del Patto",
      "desc": "Tenta di vincolare una creatura indebolita compatibile con la tua classe."
    }
  },
  "npc": {
    "merchant_bram": {
      "name": "Bram il Mercante",
      "greeting": "Benvenuto, avventuriero! Pozioni o rune oggi?",
      "farewell": "Che i dadi ti siano favorevoli."
    }
  }
}
```

### `locales/en.json` (Translation Example)

```json
{
  "ui": {
    "menu.attack": "Attack",
    "menu.magic": "Magic",
    "menu.items": "Items",
    "menu.tame": "Tame",
    "menu.flee": "Flee",
    "msg.tame_success": "Pact successful! {monster} joins your party.",
    "msg.tame_fail": "The pact failed!",
    "msg.tame_wrong_class": "Your class cannot tame {type} creatures.",
    "msg.tame_full": "You have reached your maximum tamed capacity ({max}).",
    "msg.monster_died": "{monster} has fallen forever!"
  },
  "monster": {
    "skeleton_warrior": {
      "name": "Skeleton Warrior"
    }
  },
  "item": {
    "binding_rune": {
      "name": "Binding Rune",
      "desc": "Attempts to bind a weakened creature compatible with your class."
    }
  },
  "npc": {
    "merchant_bram": {
      "name": "Bram the Merchant",
      "greeting": "Welcome, adventurer! Potions or runes today?",
      "farewell": "May the dice be in your favor."
    }
  }
}
```

---

## 9. Suggested Project Structure

```text
/project-root
  ├── index.html
  ├── config.json
  ├── /src
  │   ├── engine.js       # Game loop, input & state machine
  │   ├── rules.js        # Dice rolling, combat, taming & permadeath logic
  │   ├── renderer.js     # Pixel-art Canvas renderer & UI
  │   ├── i18n.js         # Translation loader (defaults to 'it')
  │   └── storage.js      # localStorage save/load
  ├── /data
  │   ├── classes.json
  │   ├── monsters.json
  │   ├── items.json
  │   ├── npcs.json
  │   └── maps.json
  └── /locales
      ├── it.json
      └── en.json
```
