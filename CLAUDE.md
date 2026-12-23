# D20 Monster-Taming Browser RPG

For any game-development task, load the `router` skill first and follow the skill it points to.

`game_design.md` is the source of truth for rules, schemas, UI and project structure. Read the relevant section before implementing a feature. If a rule is missing or contradictory there, ask instead of inventing one.

## Stack

- Browser game: HTML5 Canvas and vanilla JavaScript (ES modules). No game engine, no backend.
- Do not add a framework, bundler or dependency without asking.
- Saves go to `localStorage`.
- Serve the folder over HTTP to run it (`python3 -m http.server 8000`). ES modules and JSON loading do not work from `file://`.

## Skills for this project

- Whole game or a large milestone: `game-loop`
- Combat, classes, progression, taming: `rpg`
- Saves: `save-systems`
- Menus, HUD, battle screen: `game-ui-ux`
- Sprites and tiles: `create-game-assets`
- Testing in the browser: `web-game-playtest`

The installed Godot, Unity, Unreal, Roblox and other engine skills do not apply.

## Rules

- Keep dice, combat, taming and permadeath logic in `src/rules.js`, free of DOM and Canvas code. Pass the random source in so tests can fix the rolls.
- Define classes, monsters, items, NPCs and maps in `data/*.json`. Adding one must not require engine changes.
- Never hardcode text shown to the player. Use translation keys and add each key to both `locales/it.json` and `locales/en.json`. Italian is the default language.
- Draw on a 160×144 logical canvas with 16×16 tiles, integer scaling and `image-rendering: pixelated`.
- Support keyboard and touch.
- Use only original or openly licensed content. No Pokémon or proprietary D&D names, lore or artwork.

## Verification

- Test changes to `src/rules.js` with Node's built-in runner (`node --test`).
- Play changes to gameplay or UI in a browser and check the console for errors before calling them done.
