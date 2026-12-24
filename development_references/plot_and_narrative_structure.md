# Game Narrative & Plot Design

## 1. High-Level Concept
**Working Title:** *Relic of the Shattered Hearth* (placeholder)  
**Genre:** Full-Color Mobile Web Turn-Based RPG (Pokémon Red exploration/battle loop meets D&D SRD 5.2.1 mechanics)  
**Tone:** Classic high-fantasy adventure with lighthearted, witty undertones (especially in bestiary entries).  
**Localization:** Primary launch language is **Italian** (`it`), engineered from day one with i18n keys for easy translation into other languages.

---

## 2. Opening Sequence (Prologue)
* **Visual Cutscene (Full-Color Pixel Art Slides/Engine Scripted):** Night falls over **Oakhaven** (Italian: *Poggioquercia*), a peaceful frontier village. A dark portal tears open near the central temple. Led by **Malakor the Ash-Binder** (a fallen warlord/necromancer), a horde of monsters storms the village.
* **The Inciting Incident:** Malakor enters the temple and steals the **Heart of Aethel** (*Cuore di Aethel*), a sacred relic that wards off the encroaching blight and keeps the wilds at bay. He retreats into the shadows, leaving behind stragglers (goblins, giant rats, stray wolves) to raze the village.
* **First Gameplay Loop (Level 0 - The Villager):** The player awakens as an ordinary villager amidst the chaos.
  * **Objective:** Explore the burning streets and outskirts of Oakhaven, defeat the remaining scattered monsters using basic improvised attacks (e.g., wooden pitchfork/club), and reach **Level 1**.
  * **Tutorialization:** Teaches grid movement, random/visible encounters, turn-based d20 combat, and loot drops.

---

## 3. The Call to Adventure (Class Selection)
* Upon reaching **Level 1**, the player is summoned to the damaged temple by **Elder Brother Aldous**, the village priest and leader.
* **Dialogue & Class Choice:** Recognizing the player's bravery, Aldous asks *where their true strength lies*. The player selects one of three core classes based on the D&D SRD 5.2.1:
  1. **Warrior** (*Guerriero*): "Through steel and unyielding resolve."
  2. **Wizard** (*Mago*): "Through arcane lore and the weave of magic."
  3. **Cleric** (*Chierico*): "Through faith and the light of the temple."
* Aldous grants the player starting gear, a basic **Adventurer's Satchel**, and marks the next biome on their **World Map**.

---

## 4. Act Structure & 10-Biome Progression
The world consists of **10 distinct playable biomes** (including the starting village and the final castle, **excluding** intermediate safe hubs/villages and shrines). Except for the scripted prologue village, every biome is a **procedurally generated map** each time the player enters. To progress, the player must locate a **Key Quest Item** (*Oggetto Chiave*) hidden inside the biome and reach the **Exit Portal/Path**. Once a biome's quest item is collected, it will not respawn on subsequent visits, though monsters and gathering nodes always regenerate.

1. **Biome 1: Oakhaven Outskirts (*Dintorni di Poggioquercia*)** — Starting village under siege (Prologue / Level 0–1).
2. **Biome 2: The Whispering Woods (*Bosco dei Sussurri*)** — Dense canopy, tall grass, wolves, goblins, wild boars. *Quest Item:* **Sunwood Emblem**.
3. **Biome 3: The Sunlit Meadows (*Prati Soleggiati*)** — Rolling green hills, ruins, bandits, giant insects. *Quest Item:* **Brass Astrolabe**.
4. **Biome 4: The Mire of Sighs (*Palude dei Sospiri*)** — Murky water, boggy mud, skeletons, zombies, giant toads. *Quest Item:* **Vial of Pure Dew**.
5. **Biome 5: The Cursed Graveyard (*Cimitero Maledetto*)** — Misty tombs, ghouls, specters, animated bones. *Quest Item:* **Silver Censer**.
6. **Biome 6: The Dune Sea (*Deserto delle Sabbie Arse*)** — Shifting sands, buried ruins, giant scorpions, mummies. *Quest Item:* **Compass of Stars**.
7. **Biome 7: The Frostpeak Pass (*Passo del Picco Gelido*)** — Snow-covered cliffs, ice caves, yetis, winter wolves. *Quest Item:* **Ember Hearthstone**.
8. **Biome 8: The Echoing Caverns (*Grotte dell'Eco*)** — Stalagmites, glowing crystals, kobolds, oozes, cave trolls. *Quest Item:* **Obsidian Key**.
9. **Biome 9: The Ashen Wastes (*Lande Cineree*)** — Volcanic ash, lava cracks, fire elementals, hell hounds, elite cultists. *Quest Item:* **Sigil of Ash**.
10. **Biome 10 (Finale): Malakor's Citadel (*Castello di Malakor*)** — Obsidian battlements, cursed tapestries, throne room.
    * **Climax:** Multi-phase turn-based boss battle against **Malakor the Ash-Binder**.
    * **Resolution:** Reclaim the **Heart of Aethel**, return to Oakhaven, and unlock **Post-Game Free Roam**.

---

## 5. Safe Havens (Villages & Shrines)
Intermediate villages and shrines do **not** count toward the 10 biome total.
* **Shrines (*Santuari*):** Found between or inside deep routes. Allow the player to rest (restore HP/spell slots) and act as fast-travel checkpoints and respawn anchors upon death.
* **Villages (*Villaggi*):** Full safe zones containing:
  * **Inn (*Locanda*):** Restore HP/MP and set respawn point.
  * **Merchant (*Mercante*):** Buy/sell equipment, consumables, and larger backpacks.
  * **Crafting Station (*Banco da Lavoro / Fucina*):** Access touch-based crafting minigames.
  * **World Map Fast Travel:** Players can return to any discovered village, shrine, or previous biome at any time.