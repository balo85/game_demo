# Core Gameplay Logic & Technical Architecture

This document outlines the technical systems required to implement the browser-based mobile RPG, designed for clean consumption by web game development agent skills.

---

## 1. Authentication, Persistence & Guest Mode
* **Startup Menu:** Presents two clear entry options:
  1. **Login / Register (Persistent Save):** Uses a backend/cloud save API (or Firebase/Supabase) storing serialized player state JSON (`level`, `xp`, `class`, `inventory`, `equipped`, `pet`, `unlocked_bestiary`, `completed_biomes`, `last_safe_hub`, `position`, `settings`).
  2. **Play as Guest (*Gioca come Ospite*):** Launches immediately with **no save persistence** (in-memory state only; displays a subtle warning before closing/reloading).
* **Auto-Save (Logged-in only):** Triggered upon entering a village/shrine, winning a combat, finishing a crafting minigame, or leveling up.

---

## 2. Procedural Biome Generation & Persistence Rules
* **Total Biomes:** The game supports **10 main biomes** defined in `biomes.json` (excluding intermediate villages and shrines).
* **When Entering a Biome:**
  * Generate a new random 2D tile grid (e.g., `24x24` or `30x30` tiles) using a seeded or randomized walker/room algorithm guaranteed to connect **Entrance -> Key Quest Item -> Exit**.
  * Populate gathering nodes (grass, flowers, breakable rocks/trees) and monster encounters based on `biomes.json`.
* **Re-entering a Completed Biome:**
  * A brand new random map is generated.
  * All monsters and gathering nodes **respawn**.
  * **Crucial Rule:** If `biome.id` is already in `player.completed_biomes`, the **Key Quest Item** does **not** spawn again.

---

## 3. Turn-Based Combat Engine (D&D d20 + Pokémon Red Loop)
Combat runs on a dedicated state machine: `INIT -> PLAYER_TURN -> RESOLVE_ACTION -> PET_TURN -> ENEMY_TURN -> CHECK_OUTCOME`.

### 3.1 On-Screen Dice Simulation
* Every attack roll visually animates a **d20** die rolling on screen before showing the math:
  $$\text{Attack Total} = \text{d20} + \text{Ability Mod} + \text{Proficiency Bonus}$$
* **Hit Resolution:**
  * If $\text{d20} = 20$: **Critical Hit** (double damage dice).
  * If $\text{d20} = 1$: **Critical Miss** (auto-fail).
  * If $\text{Attack Total} \ge \text{Target AC}$: Hit! Roll damage dice (e.g., `1d6 + mod`) on screen.
  * If target has a **weakness** to the damage type, multiply final damage by `1.5x` or `2x`.

### 3.2 Player Actions
1. **Attack (*Attacca*):** Uses equipped weapon.
2. **Class Ability (*Capacità di Classe*):** Consumes cooldown or mana/uses per battle.
3. **Item (*Oggetto*):** Uses a consumable from inventory (e.g., healing potion) or attempts **Capture/Tame**.
4. **Flee (*Scappa*):** Dexterity check (`d20 + DEX mod >= DC`). Failure lets the monster take a free turn.

---

## 4. Pet / Ally Taming System
* **Eligibility:**
  * All classes can tame monsters tagged `"type": "beast"`.
  * Classes can also tame specific bonus types listed in `classes.json` (e.g., Cleric can tame `"undead"`).
* **Capture Mechanic:**
  * Works like *Pokémon Red*: lowering the monster's HP increases the tame chance.
  * Roll `d20 + WIS/CHA mod` against target DC scaled by remaining HP%.
* **Active Pet Constraint:**
  * Player can keep **only 1 active pet at a time**.
  * Taming a new monster prompts confirmation to **release** the previous pet.
* **Combat Behavior:** The pet automatically takes a turn right after the player, attacking the enemy or using its basic move.
* **Permadeath for Pets:** If a pet's HP drops to `0`, it is **permanently removed** from the player's party.

---

## 5. Death & Respawn Logic
* **Player Defeat (`HP <= 0`):**
  * The screen fades out with a brief defeat message.
  * Player is transported back to the **Inn/Shrine** of the last visited safe hub (`player.last_safe_hub`).
  * Player HP and spell slots are restored to 100%.
  * No permanent loss of character progression (equipped gear and XP remain intact).

---

## 6. Character Sheet, Inventory & Backpacks
Accessible anytime from the mobile HUD menu:
* **Character Sheet (*Scheda*):** Displays Level, XP bar, 6 D&D Ability Scores + Modifiers, AC, HP, and equipped gear.
* **Inventory (*Inventario*):**
  * **Slot Limit:** Starts with a fixed base capacity (e.g., 12 slots).
  * **Backpacks (*Zaini*):** Player can equip **max 1 backpack** at a time. Different backpack tiers expand total inventory slots (e.g., *Small Pouch*: +6, *Adventurer's Pack*: +12, *Bag of Holding*: +24).
  * **Equipment Slots:** Weapon, Head, Chest, Boots, Ring, Backpack.
* **Ability Tree (*Albero delle Capacità*):** Visualizes unlocked and upcoming class powers with descriptions and level requirements.

---

## 7. Settings & Audio/Speed Controls
Accessible from both the main menu and the in-game pause menu:
* **Audio Settings:**
  * **Music Volume / Toggle:** Enable/disable or adjust dynamic soundtrack (BGM) volume.
  * **SFX Volume / Toggle:** Enable/disable or adjust sound effects volume.
* **Game Speed:**
  * Toggle between **`1x` (Normal)** and **`2x` (Fast)** speed.
  * Scales animation durations, dice roll animations, text scrolling, and movement speed across the engine.

---

## 8. UI, Responsive Layout & Dual-Device Controls

The game is designed **Mobile-First** (portrait orientation provides the optimal experience, reminiscent of a Game Boy) while remaining fully playable and comfortable on **Desktop Browsers** (landscape view).

### 8.1 Viewport & Layout Strategy
* **Canvas & Aspect Ratio:** The core game canvas maintains a retro vertical-friendly ratio (e.g., `9:16` or a centered `360x640` / `480x854` logical grid scaled up with `image-rendering: pixelated`).
* **Mobile Portrait (Primary Experience):**
  * **Top 55–60%:** Active Game Viewport (exploration map, turn-based combat arena, or crafting minigame stage).
  * **Bottom 40–45%:** Fixed Touch Control Deck (Virtual D-Pad on the left, `A` / `B` action buttons on the right, and compact `Menu` / `Bag` / `Map` icon bar along the bottom edge).
* **Desktop Browser (Secondary Experience):**
  * The game canvas is centered on screen inside a clean, dark-themed atmospheric frame (or blurred biome background) so it never stretches awkwardly on widescreens.
  * Virtual touch controls are **automatically hidden** by default on non-touch devices (can be toggled on in `Settings`), freeing the viewport or displaying a subtle keybinding hint panel on the side margins.

### 8.2 Dual-Device Input Mapping
All interactions route through a unified `InputManager` abstraction so game logic stays device-agnostic:

| Action | Mobile (Touch / Sensors) | Desktop (Keyboard / Mouse) |
| :--- | :--- | :--- |
| **Move / Navigate Menus** | Virtual D-Pad / Swipe | `WASD` or `Arrow Keys` |
| **Interact / Confirm (A)** | Touch `A` Button / Tap target | `Enter`, `Space`, or `Z` / Left Click |
| **Cancel / Back (B)** | Touch `B` Button | `Escape`, `Backspace`, or `X` / Right Click |
| **Open Menu / Pause** | Top/Bottom `Menu` Icon | `M` or `Tab` |
| **Quick Speed Toggle (1x/2x)** | Tap Speed Badge (`1x`/`2x`) | `F` key (or click badge) |

### 8.3 Adaptive Minigame Controls (Crafting)
Since the Cooking Mama-style crafting minigames rely on mobile actions, the `CraftingInputAdapter` must automatically translate hardware-dependent gestures for desktop browsers:
* **Shake (Potion Mixing):**
  * *Mobile:* Device Accelerometer (`devicemotion`) OR rapid swipe left/right.
  * *Desktop:* Rapidly alternating `A` / `D` (or `Left` / `Right`) keys, OR fast horizontal mouse shake inside the pot area.
* **Rotate / Stir (Alchemy & Forging):**
  * *Mobile:* Circular touch drag on screen.
  * *Desktop:* Circular mouse drag (holding left click).
* **Tap / Strike (Hammering & Chopping):**
  * *Mobile:* Rhythm tap on target zones.
  * *Desktop:* `Space` bar or Left Click on target zones.

### 8.4 Combat & Menu UI Adaptation
* **Combat Screen:** Action buttons (`Attack`, `Ability`, `Item`, `Flee`) use large, thumb-friendly touch targets (minimum `48x48px`) in a clean `2x2` grid matching classic *Pokémon Red* layout on mobile, and support both direct mouse clicking and keyboard selection on desktop.
* **Dice Roll Overlay:** Centered semi-transparent modal displaying the animated D20/damage dice over the battlefield, scaled proportionally to the viewport without clipping.
* **PWA Support (Recommended):** Include a `manifest.json` so mobile browser users can "Add to Home Screen" for a full-screen, address-bar-free experience.