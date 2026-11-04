# Пещеры и горы

User authorized implementation on 2026-11-04 after discussion.

Four strata: biome caves in the upper half of the existing upper cave band, ordinary caves beneath, unchanged dwarf caves and depths. Forest caves are overgrown; swamp/jungle caves have vegetation and bottom pools; mountain caves are karst with pointed formations; snow plains have ice caves and icicles; deserts have sand-covered caves. Plains/fields stay ordinary, volcano systems stay intact; lakes/clearings inherit surrounding terrain.

Mountains become temperate. Small snowy peak sub-biomes are cold and snow-covered. Valleys remain mountains; at least one valley per normal world. Mountain villages must fit wholly within valleys. Decision: caves beneath snowy peaks remain karst; snow plains alone host ice caves.

Add a half-flooded shrine room with an unexplained altar and no rewards in swamp/jungle caves. Add buried sandstone tombs with suspicious sand, no special chest loot. No frozen camps, pots, shards, goats, crystals, elevators or other unapproved ideas.

A dropped suspicious-sand item touching water immediately washes once per item. Loot: sand 50%, coal 15%, wheat 10%, carrot 10%, iron ingot 6%, gold ingot 3%, small diamond 4%, big diamond 1%, coin 1%. Coal/wheat/carrot yield 1–2, others 1. No washing placed blocks or in lava.

Reuse existing ice. Append new block IDs; preserve old saves and other dimensions. New terrain is generated only in new worlds; don't overwrite player builds in saves. Save feature metadata with dimension state. Use existing canvas pixel art and plain JavaScript.

## Approved correction: full biome strata
User approved coding after clarifying that ALL natural host rock inside the biome cave stratum must use its biome material, including enclosed blocks behind walls. Keep tunnels open, ore identities/drops, structures and protected quest regions. Desert: sandstone plus sand deposits. Ice: NEW packed ice plus normal ice patches and icicles. Karst: limestone throughout. Forest: NEW mossy stone, mostly dry with plants. Swamp/jungle: NEW dark silty stone, mud-lined pools and denser/longer vegetation, visibly distinct from forest. Background rock and ore host appearance should match. Below the biome band ordinary stone remains. Apply to newly generated worlds only; old builds are not reconstructed. Keep material boundaries under their surface biomes, including tiny bands; no underground expansion was approved.
