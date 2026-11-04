# Caves and Mountains Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ship the agreed cave/mountain terrain and suspicious-sand exploration loop.
**Architecture:** Separate modules for mountain profiles, biome cave generation, and cave item/formation behavior. Integrate with existing generator, location labels, canvas renderer and dimension saves.
**Tech Stack:** Browser JavaScript, canvas, Node test runner.
**Spec:** docs/superpowers/specs/2026-11-04-caves-mountains.md

## Global Constraints
Append IDs; no destructive save retrofit. Four strata. Guaranteed normal-world valley. No rewards in shrines. Washing probabilities total 100, sand 50 and coin 1.

## Review Focus
- Whole dropped stacks must roll independently without duplication, including across saves/layers.
- Valleys and village fields must fit between surviving peaks across random seeds.
- Cave decoration must preserve elemental quest structures and deep strata.
- New feature metadata must survive save/load and dimension changes.
- Formation support removal, orientation and collision must work after mining/placement.

### Task 1: Mountains and biome cave generation
Files: new src/world/mountains.js, src/world/biomeCaves.js; modify generation.js, world.js, blocks.js, state.js, save.js, index.html; tests/caves-mountains.test.cjs.
Interfaces: mountains.shape(state), mountains.valleys(state); biomeCaves.generate(state), biomeCaves.at(state,x,y). Store state.cavesMountains={version,valleys,structures,baseBiomes}.
- [x] Write tests for deterministic generated valleys, climate, cave strata, materials, shrines and save roundtrip. Run node --test tests/caves-mountains.test.cjs; expect missing feature failures.
- [x] Implement profile carving before terrain fill, restrict villages to valley footprints; decorate upper cave walls after structures, with protected quest bounds. Keep base biomes for caves below local zones and snowy peaks.
- [x] Run tests and fix observed failures.

### Task 2: Formations and washing
Files: new src/systems/caveFeatures.js, src/render/caveRenderer.js; modify food.js, worldRenderer.js, renderer.js, interaction.js/main.js; tests/cave-features.test.cjs.
Interfaces: caveFeatures.wash(state,food), caveFeatures.rollLoot(random), caveFeatures.update(state,dt); caveRenderer.drawBlock(ctx,id,x,y,time,growth), drawFormation(ctx,state,id,tx,ty,sx,sy).
- [x] Write tests for exact weighted intervals, item stacks, water/lava and layer separation, formation support. Run tests, expect failures.
- [x] Append collectible material/formation blocks, implement segmented rendering, support loss and hazards; wire washed drops through existing food update. Add item descriptions.
- [x] Run feature tests.

### Task 3: Integration and verification
Files: docs/caves-mountains.md and regression tests as needed.
- [x] Run node --test tests/*.test.cjs and git diff --check. Expected all passing and no whitespace errors.
- [x] Inspect visual output and get an independent code review; address material findings.
- [x] Document controls, new-world terrain behavior, final verified results.

## Execution ledger
- Work in the user's current clean checkout, as explicitly authorized; avoid moving the user's project or changing git history. No dependency installation necessary.
- Ruling: use immediate washing with existing right-click item dropping; no new station or timed mechanic.
- Ruling: no new frozen camp, since only shrine and tomb were discussed further and approved.

- Tasks 1–2 complete: new failing tests observed before implementation; terrain/feature suites passed.
- Review fixes verified with red/green regressions: mountain crop biome and lethal falling-spike drops.
- Ruling: include baseBiomes in existing column compression after storage quota regression; existing 900000-character quota test passes.
- Additional boundary regression: mountain bands shorter than 280 columns must not receive a 280-column valley profile.
- Independent review: 60 full worlds, 3000 terrain profiles, 12 protected-region/deep-strata probes; no remaining important findings.
- Visual QA: offline canvas render of actual generated mountain valley, karst, ice, shrine and tomb inspected. Browser local-file access unavailable; no browser playtest claimed.
- Updated the pre-existing farming biome assertion for mountain villages: crops/channels remain checked, but the biome now intentionally stays mountains.
- Additional red/green loot regression: partial inventory pickups now retain only the uncollected amount; this prevents duplicating washed loot with a nearly full bag.
- Final verification: `node --test tests/*.test.cjs` — 309 passed, 0 failed (2026-11-04); `git diff --check` clean. Independent follow-up review approved the pickup remainder fix.
- Implementation remains in the current working directory, ready for user review; no push or publication performed.

## Full-stratum correction execution
- [x] Add failing behavioral tests for enclosed rock (all five styles), a narrow desert band, open air preserved, protected structures/ores/deeper strata, wet-vs-dry content and background material.
- [x] Append PACKED_ICE/MOSSY_STONE/SILTY_STONE block IDs and pixel textures. Refactor biomeCaves generation to replace the whole host-rock volume, with separate surface dressing and wet pools. Use the same top/bottom bounds for foreground and backdrop; keep ore drops while drawing biome host stone.
- [x] Verify roundtrip of new blocks/backgrounds and no regeneration of previously decorated worlds. Render actual generated caves to PNG with production drawing functions; inspect them.
- [x] Run full Node suite, check diff, obtain independent review and report concrete results.

- Full-stratum verification: 325 tests passed, 0 failed; git diff --check clean. Independent review boundary and protection-margin findings fixed and regressions passed.
- Inspected production-rendered samples of all five styles. Five generated single-biome worlds contained zero ordinary STONE blocks in eligible biome host rock. Older decorated worlds remain unchanged.
