# Horror mob recordings

All source recordings are CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/).
Source pages and license labels verified September 27, 2026.

| In-game sound | Original / author | Source file and edits |
| --- | --- | --- |
| Witch | [Evil Cackle Laugh 2 — Nocturnal_Vanguard / AuraVoice](https://opengameart.org/content/evil-cackle-laugh-2) | evil_cackle_laugh_2.ogg; trimmed exterior silence, retained complete performed laugh |
| Zombie | [Zombies Sound Pack — artisticdude](https://opengameart.org/content/zombies-sound-pack) | zombies.zip → zombies/zombie-16.wav; pitch lowered to 80%, low-pass 1800 Hz |
| Skeleton | [Bones rattle — congusbongus, adapted from blukotek](https://opengameart.org/content/bones-rattle) | bones_rattle.zip → 0.ogg, 2.ogg, 5.ogg, 8.ogg; four staggered impacts |
| Spider | [Fabric Rustling — Iochi Glaucus](https://opengameart.org/content/fabric-rustling) | rustling.ogg; 0.75–2.05 sec excerpt, 450–6500 Hz band |

All clips: mono PCM16, 22050 Hz, peak 0.75, short edge fades. WAV files are the auditionable assets; `src/data/horrorSounds.js` embeds the same PCM so no fetch, network, audio codec or file:// CORS access is required during gameplay. AudioBuffers are created lazily and cached; playback shares the existing gesture, pause and visibility lifecycle.

To regenerate, download the original files linked above into a directory, extract both ZIPs into `zombies/` and `bones_rattle/`, then run:

```
python3 scripts/build-horror-sounds.py /path/to/downloads
```

Open `preview.html` to compare the four finished samples without entering a world.
