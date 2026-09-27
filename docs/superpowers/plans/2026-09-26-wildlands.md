# Wildlands Implementation Plan

> Use executing-plans for integration and dispatching-parallel-agents for independent owned modules.

**Goal:** Implement the user-approved biomes, companions, farming and carving update.
**Architecture:** Extend the existing browser IIFE modules; separate nature generation, wildlife and carving. Append numeric block IDs, persist per-dimension state and preserve old coordinates.
**Tech Stack:** JavaScript canvas/DOM, node:test VM fixtures.
**Spec:** docs/superpowers/specs/2026-09-26-wildlands.md

## Global Constraints
No dependencies; no external publication; no replacement of user saves. Width1680 height128. No great trees in mixed forest. No pet boss damage.

## Review Focus
- Legacy dimensions: rectangular expanded grids, existing construction unchanged.
- Inventory full: no lost carving inputs or returned stick.
- Layers: companions and block decoration retain their layer.
- Plant growth blocked by a building: no overwriting player blocks.
- Repeated clicks: harvest cannot destroy bush in the same held click.

### Task1 Nature and plants (root)
- [x] Add failing generation/growth tests in tests/nature-biomes.test.cjs.
- [x] Extend blocks.js, farming.js and add world/natureBiomes.js. Integrate generation, labels, rendering, collision and interaction.
- [x] Test four biome generation, all tree species, berries60/40s, pumpkin fourth stage, blocked growth.

### Task2 Wildlife (wildlife worker)
- [x] Test and implement entities/wildlife.js, retaliation, taming, commands, gifts and fireflies/spirits.
- [x] Update mob spawn filters and boss pursuit without changing vulnerability.
- [x] Verify tests/wildlife.test.cjs.

### Task3 Food and carving (food_carving worker)
- [x] Test and implement item definitions, recipes, furnace results and returned stick.
- [x] Implement carving editor and persistent encoded design item IDs.
- [x] Verify tests/food-carving.test.cjs.

### Task4 Save compatibility (save_compat worker)
- [x] Test and implement legacy width migration and dimension persistence.
- [x] Verify tests/biome-save.test.cjs.

### Task5 Integration (root)
- [x] Wire scripts, updates, interactions, rendering and saved per-dimension fields.
- [x] Run node --test tests/*.test.cjs and syntax checks; resolve failures.
- [x] Inspect browser or rendered artifact for nature and carving UI; report limits.

## Validation
Software-rendered block and biome art visually checked. Browser server permission was declined; no interactive browser check claimed. User refinements: five spawn eggs; 24/16 HP with bars; sparse natural population; HUD names use shared biome catalog.

Final verification: `node --test tests/*.test.cjs` — 212 passed, 0 failed. `node --check` passed for all 81 JavaScript files. `git diff --check` passed. HUD regression test checks the rendered label of each new biome. Reduced wildlife density applies to newly initialized populations; existing saved animals are preserved.
