# Mixed Forests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restrict mixed forests to oak and spruce, and add a mixed deciduous forest containing oak, maple, rowan, aspen, birch and cherry.

**Architecture:** Give each nature biome an explicit tree list. Register `mixed_deciduous_forest` in the existing biome catalog, ordinary generation, temperate climate, forest cave classification and biome transitions; reuse mixed-forest ground decoration.

**Tech Stack:** Browser JavaScript, Node's built-in test runner.

**Spec:** User request in this chat: «Надо изменить смешанный лес. Там может расти только дуб и ель. А ещё должен быть смешанный лиственный лес. Там будет дуб, клён, рябина, осина, берёза, вишня».

## Global Constraints

- `mixed_forest`: `OAK`, `SPRUCE`.
- `mixed_deciduous_forest`: `OAK`, `MAPLE`, `ROWAN`, `ASPEN`, `BIRCH`, `CHERRY`; label «Смешанный лиственный лес».
- Apply tree composition to natural generation; preserve existing saved terrain and player planting behavior.
- Work in the current checkout because it contains the current game and substantial uncommitted changes. Keep this change uncommitted so unrelated work is not included.

## Review Focus

- Both forest types must generate their full allowed species set on suitable terrain and no other tree species.
- The new biome must appear in ordinary worlds and in single-biome selection with a temperate climate.
- Extending old single-biome worlds must populate only new columns with the correct species.
- Biome edges must retain their IDs and use the existing transition behavior.
- The new forest must use forest caves and render its catalog name.

### Task 1: Split mixed forests and integrate the new biome

**Files:**
- Modify: `src/world/natureBiomes.js`, `src/world/world.js`, `src/world/generation.js`, `src/world/biomeTransitions.js`, `src/world/biomeCaves.js`, `docs/wildlands.md`.
- Test: `tests/nature-biomes.test.cjs`, `tests/wildlands-render.test.cjs`.

**Interfaces:**
- Consumes: `Game.farming.SPECIES`, `growTree(state,x,y,id)`, the biome catalog and existing generation/decorate hooks.
- Produces: the selectable and naturally generated `mixed_deciduous_forest` biome; no new public APIs.

- [x] Update the mixed-forest regression to assert exactly oak and spruce; add the six-species deciduous case and generated-world, expansion, cave and transition checks.
- [x] Run `node --test tests/nature-biomes.test.cjs tests/wildlands-render.test.cjs` and confirm failures describe the missing biome and incorrect tree composition (11 expected failures).
- [x] Add explicit biome tree lists and register the new forest in generation, climate, caves and transitions; update biome documentation.
- [x] Run the focused tests. Result: 21/21 pass.
- [x] Run `node --test tests/*.test.cjs`. Result: 390/393 pass; two pre-existing network failures and one environment restriction, detailed below.
- [x] Review only the diff against the captured pre-task files and preserve unrelated local changes. Independent read-only review found no issues in the task delta.

## Verification Results

- Baseline: 40/40 nature, transition, cave-material and renderer tests passed before changes.
- Red phase: 11 expected failures covered incorrect forest composition and missing biome integrations.
- Green phase: 21/21 focused tests passed.
- Full suite: 390 passed, 3 failed. `opening the local carving editor leaves authoritative delta state unchanged` (`tests/network-client.test.cjs`) and `removing an earlier entity does not transfer its interpolation track to a survivor` (`tests/network-sync.test.cjs`) both reproduced in a temporary copy with all task changes reverted to the captured pre-task files.
- `LAN HTTP service lists rooms, protects creation, serves only game files and expires closed rooms` (`tests/lan-server.test.cjs`) failed because the sandbox denies listening on `127.0.0.1` (`EPERM`).
- `git diff --check` passed. Changes remain uncommitted alongside the existing work.

## Density Follow-up

The user found the mixed deciduous forest too sparse. Its placement step is now 5 columns instead of 8, with a 1-column retry after blocked placement instead of 2; the existing crown and obstacle checks still decide whether a tree fits.

Measured on flat 110/160/320-column patches: 12/18/37 trees before, 17/27/55 after. Four seeded ordinary worlds each increased from 12 to 17 trees in their 110-column deciduous forest. The oak/spruce mixed-forest counts stayed unchanged. All 21 focused nature and renderer tests passed, and the independent density review found no issues.
