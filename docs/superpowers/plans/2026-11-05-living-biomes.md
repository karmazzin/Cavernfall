# Living biomes implementation plan

> **For agentic workers:** Use superpowers:executing-plans; execute inline as requested by the user.

**Goal:** Double world width without doubling biome spans; add blended biome edges, forest birds, meadow flowers and butterflies.
**Architecture:** Keep existing generation and save format. Add focused transition and ambient-life modules; ambient entities use the saved wildlife array. Append block IDs for flowers.
**Tech Stack:** Browser JavaScript, Canvas 2D, node:test VM integration tests.
**Spec:** User-approved discussion in this chat, consolidated below.

## Global constraints / approved design
- WORLD_W 1680 → 3360; WORLD_H stays 128. Existing biome span ranges remain unchanged.
- No squirrels, rabbits, fishing or taming in this update.
- Three flower silhouettes (daisy, poppy, cornflower), transparent and non-solid, mineable/placeable; butterflies visit flowers, including player-planted ones.
- Birds perch in ordinary forest trees and flee nearby players; both species remain peaceful.
- Boundary influence stays within a band's edge and cannot consume small biomes; preserve biome IDs and special landmarks.
- Existing saved cells/layers and pets survive expansion. New terrain is appended to the right in ordinary-sized bands.
- User explicitly requested implementation now; continue without another approval round. Work in current checkout, preserving pre-existing edits.

## Review focus
- Old 1680-wide active and inactive dimensions: preserve cells, layers, animals and reload stability.
- Short biome strips and special dimensions: no overlapping transitions or decoration in wrong dimensions.
- Removed flowers and player-made gardens: no butterflies over empty ground; bounded repopulation.
- Hidden layers/night and obstacles: birds must not flee hidden players or fly into stone.
- Wider worlds: avoid per-frame full-grid scans; render only visible ambient entities.

### Task 1: Width and biome transitions
- [x] Add failing coverage for 3360-wide worlds, bounded border sampling, mixed natural ground and stable biome IDs.
- [x] Implement transition sampling, surface smoothing, ground mixing and tree density taper; keep original band lengths.
- [x] Replace old-save four giant expansion strips with ordinary-sized bands; preserve saved wildlife.
- [x] Run generation/save regression tests.

### Task 2: Flowers and ambient wildlife
- [x] Add failing integration coverage for transparent/non-solid flower sprites, generation, flower-dependent butterflies, perched/fleeing birds, layers, night, save roundtrip and bounded counts.
- [x] Append flower IDs and metadata; render silhouettes before generic tile fill. Keep grass alive underneath.
- [x] Add ambientNature population/update/draw integrated with wildlife initialize/update/draw; persist entities through existing wildlife format.
- [x] Verify focused tests and visual preview.

### Task 3: Verification
- [x] Run full node --test tests/*.test.cjs suite, syntax checks and diff review.
- [x] Review final implementation for regressions, fix material issues, record results below.

## Execution notes
- Baseline contains unrelated user edits in pauseRenderer, gameAssistant, interaction, layers, styles and a liquid-placement test. Preserve them.

- Focused generation/save/ambient checks: 34/34 passing after protecting snowy summits from cave entrances.
- Final review: fresh reviewer found western population bias at the global butterfly cap. Fixed with local population streaming; eastern garden/forest regression reproduced RED then passed GREEN.
- Hidden-player simulation regression reproduced RED; skip population streaming when the layer simulator masks the player, while continuing existing animal behavior.
- Storage tests now allocate twice the former save budget for twice the world area, and bound backdrop memory per column. Browser storage implementation is unchanged.
- Browser QA: created a creative plains world; verified transparent flowers and butterflies in the real game, no console errors. No changes to user saves through the browser.
- No commits or unrelated-file rewrites; changes remain reviewable in the current checkout as requested.

- Final verification: `node --test --test-concurrency=2 tests/*.test.cjs` — 353 passed, 0 failed, 0 cancelled. `git diff --check` clean.
