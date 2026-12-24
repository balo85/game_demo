# Step-by-Step Development Roadmap & Agent Guidelines

This document defines the mandatory implementation sequence for building the game with `awesome-gamedev-agent-skills`.

---

## Mandatory Execution Rule (Stop-for-Testing Gate)
* **One Step at a Time:** Development **must** proceed strictly one step at a time (Steps 1 through 12). Do **not** batch multiple steps or preemptively build later milestones.
* **Mandatory Halt:** Immediately after completing a single step, the agent **must stop**, summarize what was implemented and changed, list how to test/verify the step (mobile portrait + desktop browser), and **wait for explicit user approval** before starting the next step.
* **Regression Discipline:** Before marking a step complete, verify that all previously completed steps still compile, load, and remain playable without breaking JSON schemas, i18n keys, or dual-device input handling.

---

## Development Steps

### Step 1: Intro Story, Settings, Start Menu & Guest-Only Entry
* Implement the full-color intro cutscene/prologue sequence.
* Build the Start Menu and Settings screen (audio toggles/volumes, `1x` / `2x` game speed setting).
* Enable **Play as Guest** mode only; keep **Sign-In / Sign-Up disabled** (placeholder/locked UI if shown).
* Set up responsive viewport framing, unified `InputManager`, and initial `it.json` localization keys.

### Step 2: First Level in the Village (Commoner & Basic Combat)
* Implement the starting village playable area (Biome 1: Oakhaven Outskirts) with the player starting as a commoner (Level 0).
* Implement turn-based combat against basic straggler monsters with on-screen dice simulation and AC resolution.
* Support XP gain up to Level 1 and basic HUD/audio hooks.

### Step 3: Class Selection & Core Menu Activation
* Trigger the Elder's summons at Level 1 and implement Class Selection (`Warrior`, `Wizard`, `Cleric`) with D&D SRD 5.2.1 base stats and starting abilities.
* Activate the in-game menu entries: **Character Sheet** (stats, equipment, ability tree), **Map**, and **Bestiary** (unlocked encounters + monk notes).

### Step 4: First Procedural Biome (No Crafting)
* Implement procedural generation for Biome 2 (The Whispering Woods) with biome-specific monsters and full-color tiles.
* Support collecting the biome's **Key Quest Item** and reaching the **Exit**.
* Enforce re-entry rules (regenerated map/monsters, no duplicate quest item). Keep crafting disabled.

### Step 5: First Safe Hub (Simple Rest)
* Implement the first intermediate Shrine/Safe Point.
* Support resting (HP/ability restoration), respawn anchor updates, and basic map fast-travel back to visited locations.

### Step 6: Second Biome (Complete)
* Implement procedural generation, enemy pool, quest item, exit logic, and dynamic soundtrack/BGM transition for Biome 3 (The Sunlit Meadows).
* Verify cross-biome travel and persistence of completed-biome flags.

### Step 7: Village Safe Hub (Merchant & Tavern)
* Implement full Village hub services: **Tavern/Inn** (rest & respawn point) and **Merchant** (buy/sell consumables, gear, and backpacks with slot expansion).
* Ensure death/defeat returns the player to the last visited Inn/Safe Hub.

### Step 8: Crafting Foundation & First Minigame (First Two Biomes)
* Add monster loot drops, ground foraging, and destructible environment nodes (rocks/trees) in the first two biomes.
* Implement the crafting workstation flow and the **first touch minigame** (with desktop fallback controls) plus item quality tiers.

### Step 9: Remaining Crafting Minigames
* Implement all remaining touch/sensor crafting minigames (and their desktop equivalents) plus full recipe categories (potions, armor, weapons, focus items, backpacks).

### Step 10: Remaining Biomes & Final Boss Castle
* Implement Biomes 4 through 10 (including the Mire, Graveyard, Desert, Frostpeak, Caverns, Ashen Wastes, and Malakor's Citadel).
* Add biome-specific BGM tracks, monster pools, pet taming rules (including class affinities and pet permadeath), and the multi-phase final boss encounter.

### Step 11: Release Environment & Auth (Sign-In / Sign-Up)
* Define and configure the browser/mobile release environment (build pipeline, PWA manifest, hosting, error handling).
* Enable **Sign-In / Sign-Up** and persistent cloud/backend save & load flows while preserving Guest mode.

### Step 12: Finalization & Polish
* Complete any remaining edge cases, balance passes, translation/i18n checks, audio polish, UI responsiveness audits on mobile and desktop, and final QA sign-off.