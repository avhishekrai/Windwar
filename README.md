# Windward — The Alder Range

A local WebGL 2 exploration game. The Vite entry is index.html. The long original HTML filename now contains the self-contained production export. This repository contains the complete playable build, Vite source, optimized game assets and tests. No browser profiles, save games, recovery folders or private raw authoring uploads are published.

## Current build
- Play offline: download `peak_survival_3d_mountain_climbing_survival_game.html` and open it in a WebGL 2 browser.
- Windows Chrome / RTX: run `PLAY_ULTRA_RTX.cmd` from the same folder. The dedicated browser profile and saves stay local.
- Development: `npm ci`, `npm run dev`, `npm test`, and `npm run package` (Node 24 recommended; 32 regression suites).
- Main supplied T-pose character with corrected finger proportions, original hair/face, breathing and expressions, exact retargeted Jumping Up animation, walking/rowing and bow interactions.
- Twelve survival missions, camp construction and upgrades, hunting/cooking, natural wildlife families and pack behavior, rain and wet clothing, natural animal calls, realistic fire/smoke, dynamic lake water and native-resolution Ultra graphics.
- All runtime assets are included. The optimized tree GLB replaces the 124 MB authoring GLB; the raw original FBX files, duplicate source models and local backups remain on the owner's computer. Conversion scripts and original-source hash reports are provided; raw source files can be placed in the project locally for optional re-import and provenance validation.
- Asset licenses: this is a noncommercial game because the deer and boar assets are CC BY-NC 4.0. Bear model by WildMesh 3D, [Realistic Animated Bear 3D Model](https://sketchfab.com/3d-models/realistic-animated-bear-3d-model-bffc3c87d2d148ff8533e1cc8a11c9f1), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); model integrated with game animation. Optimized trees by Nicholas-3D, [More Realistic Trees Free!](https://sketchfab.com/3d-models/more-realistic-trees-free-b5b506fc4f5d4af9b546283bdf0c6a15), CC BY 4.0, geometry/materials simplified. See `public/wildlife-audio/LICENSES.txt` and `src/sierra/LICENSE`, and additional in-game credits. User-supplied assets and third-party assets retain their respective rights; this repo does not grant blanket rights to redistribute them separately.

## Offline file size

Run `npm run package` after editing the game. The exporter prints the resulting size in MiB and warns at 95 MiB. It keeps the previous file if the new build reaches 100 MiB. The GitHub limit applies to each file separately.

The standalone HTML contains a lossless seven-bit UTF-8 encoding of the resources and gzip-compressed game code. The build decodes every block and checks its bytes before writing. The browser creates local blob URLs that remain valid for the life of the page. No local server or network is needed. Edit the sources and rebuild, since text editors can damage the binary payload if they reformat the generated HTML.

Use `node perf-browser.mjs` on Windows with Chrome to test offline startup in a fresh profile.

## Greyhaven and the Old Quarter

Cross Alder Lake or use the pause menu to visit either district. Press G near gold cases inside the Old Quarter shops to collect supplies. The Old Quarter now uses original procedural weathered architecture and PBR textures. All eleven existing shop interiors, doorways, supply cases and save IDs are preserved.

Press F to craft a torch for two wood and F again to throw it. Wind carries fire through vegetation and rain puts it out. Enter water to extinguish burning clothing. Wildlife flees and seeks nearby water when burning.

The build generates the Old Quarter directly from src/originalQuarter.js. To regenerate the supplied torch animation locally, run node prepare-torch.mjs.

## The Alder Expedition

Twelve campaign chapters lead from gathering wood, establishing shelter and hunting to discovering Watch Gate, rowing Alder Lake, reaching Whiteveil Falls and upgrading a cabin. Mission progress saves independently of existing inventory. A HUD shows active objectives, direction and distance; J opens the expedition journal. Cinematic camera sweeps introduce the adventure and celebrate landmarks and milestones. Enter or Esc skips. The existing character rig uses color-corrected PBR textures, rugged trail clothing treatments and unarmed head-glance animations.

## Wolves and bears

Gray wolves now use the supplied skinned model in `public/wolf-game-animated.glb`, with its built-in idle, walk and run animations and procedural bite, hit and collapse accents. Pack AI remains unchanged.

Brown bears use the supplied animated model in `public/bear.glb`. Its original skeleton, color maps and normal maps are embedded in the offline export. The AI selects idle, feeding, walking, trotting, running, warning, swipe, hit and death animations. Movement clips play in place at the navigation speed. Each arrow stays attached to the surface it hit.

Look northwest of Sunrise Ridge for a pack of three gray wolves and southeast for a solitary brown bear. Other groups appear across the lower slopes. Wolves share sightings, flank prey and take turns lunging. Bears forage and warn before charging. Wounding a predator can provoke pursuit. Move sideways during the windup or break line of sight behind a solid obstacle.

A bite costs 19 health and a bear swipe costs 36. Health returns at five points per second once you are out of danger and nine seconds have passed since the last hit. A knockout returns you to Sunrise Ridge with your inventory intact. The six metres around the starting point are protected. Swimming and boarding the boat also break pursuit.

## Wildlife and camp

Wild boars now use the supplied textured model in public/boar.glb, with breathing, rooting idle and fast-walk animations, and procedural hit/collapse accents. Original model by WildMesh 3D: BOAR - Realistic 3D Model (DEMO FREE), https://sketchfab.com/3d-models/boar-realistic-3d-model-demo-free-a432fd38a899498e9a2abcc4d3027d87, CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/). Integration modified for the noncommercial game.

Stags and deer use the supplied animated realistic 3D deer model in `public/deer.glb` (idle and fast walk clips, with faster playback for fleeing, grazing and collapse accents). The female variant hides antlers. Original asset: DEER - Realistic 3D Model (DEMO FREE), by WildMesh 3D, https://sketchfab.com/3d-models/deer-realistic-3d-model-demo-free-3997d669818c4e0d8c8bcafb0a1ae2ee ; licensed CC BY-NC 4.0, https://creativecommons.org/licenses/by-nc/4.0/ . Integration and procedural animation changes for this noncommercial game.

Look for rabbits near the brush northeast of Sunrise Ridge and wild boars southwest of the starting point. Foxes stalk rabbits, track their last visible position, then chase and pounce. After a catch they feed and rest. Rabbits hop away from danger, boars root in the soil, and deer regroup after a scare. Each animal selects its own actions and plans short paths around solid obstacles. Wildlife is simulated within 65 metres of the player.

The animated deer use the supplied portrait in `public/spotted-stag.png` as a texture. The stag has curved 3D antlers and the smaller deer share its spotted coat.

Watch for deer and red foxes near Sunrise Ridge and across the lower slopes. Sprinting alerts animals earlier. Crouch with Ctrl to approach quietly. A full draw with the starter bow can bring down a deer in one shot. Lighter hits make it stagger and flee. Upgrades reduce the draw needed for a one-shot kill. Stand within 2.35 m of a fallen animal. Press R for each arrow or G to harvest meat and one hide. X cancels the action. Arrows stay where they hit as animals move or fall. Fallen animals and embedded arrows remain until their area unloads.

New games start with 14 wood, no bow and no arrows. Press U to craft an Ash bow and quiver for 4 wood, then C to craft six arrows for 2 wood. Kiran carves and strings the bow before stowing it, then trims and fletches six shafts at a time. Press X to cancel before completion and keep the materials. Existing saves keep their equipment. Press G near fallen branches to gather four wood. Branch piles replenish after 90 seconds. The bow rests on the left side of the backpack. Right-click to unsling it and aim over the shoulder, move the mouse to line up the shot, then hold the left mouse button and release to shoot. Right-click again to cancel a draw and return the bow to the pack. The ring shows draw strength. When aiming and after each shot, the character reaches into the back quiver and nocks an arrow. Hold the left button during the reach to draw as soon as the arrow is seated. The quiver shows up to twelve arrows. The HUD includes any extras and the arrow you are holding. Use V to switch to first person if desired. C crafts six arrows for two wood. U upgrades to a hunting bow for six wood and then a recurve bow for twelve. A hide reduces the next cost by two wood.

B previews one shelter on dry, clear terrain. Move or turn to adjust, then press B again to spend ten wood or X to cancel. Press B within ten metres of your home to upgrade to a cabin for twelve wood and a lodge for twenty. Esc opens Return to camp. Home, inventory, and upgrades are saved locally per browser and origin. A file opened directly and a localhost game can have separate saves.

## Alder Lake

Press Esc and choose Visit boat. Press E to board or leave the cedar rowboat. Hold W or S to row and A or D to steer. Look for spotted trout and striped perch around the shallows. While swimming, hold Ctrl to dive and Space to surface.

## Play and build

Use a current desktop browser with WebGL 2 and hardware acceleration. On Windows use npm.cmd in place of npm if PowerShell restricts scripts.

- Run `npm ci` on a fresh checkout, then `npm run dev`. Use the local URL Vite prints.
- Run `npm test` to check asset counts, height samples, worker repeatability, index validity and shared edges.
- Run `npm run build` to rebuild dist/ and `npm run preview` to serve it. Serve dist/ at the web root.
- Run `npm run package` to rebuild dist/ and overwrite the standalone HTML. The packager verifies the 31 original rig/texture assets against legacy-assets.json (derived from the verified original baseline) and embeds the assets, inline terrain worker, CSS and JavaScript. Both the HTTP and standalone browser entry points have been tested.
- The production JavaScript exceeds Vite's 500 kB advisory threshold because Three.js and the worker are bundled for offline use.

## Boat water movement

The rowboat now produces animated hull ripples even when resting, V-shaped stern wakes while gliding, persistent world-space ripple rings from paddle contact, and small physically falling droplets. Near-player water geometry is concentrated for visible waves, with moving reflection distortion and soft foam.

## Graphics rendering

Terrain uses actual procedural heightfield geometry and rock vertex displacement maps. Tree crowns use recursively branched twigs and alpha-masked procedural foliage; scanned and generated textures supply ambient occlusion and normal detail. Water uses planar reflections and a dual-phase RG direction flow map. Soft cascaded PCF shadows adapt to weather; dust, rain, snow, spray and glowing dusk fireflies use particle systems. Medium/High/Ultra add depth-based ambient occlusion, low-resolution screenspace volumetric sunlight, and separable HDR bloom (requires float render targets). Low mode keeps direct rendering for performance.

## Controls

Hold either Alt key in third-person view and move the mouse to orbit freely without changing your travel direction. Release Alt to smoothly return to the gameplay view. You can also free-look while holding the bow; the head and upper torso glance toward the camera while the bow stays ready. Drawing and firing are temporarily disabled until the camera returns. First-person view overrides free look.

Click to capture the mouse and start audio. Drag to orbit if pointer lock is unavailable. Use WASD to move, Shift to run, Ctrl to crouch or dive, Space to jump or surface, F for light, V for first person and the wheel to zoom. Escape pauses. The menu includes volume, sensitivity, graphics, weather, time, fullscreen and the optional performance display. A quality change reloads the page and resets position. The journal survives reloads in browser storage.

H hides the interface. P toggles photo mode. E frames a discovered site. Orbit and zoom, then press Enter to save a PNG without the HUD. The clock stops in photo mode. Animation and camera settling can continue.

## Poly Haven materials

The game ships with 24 local 1K JPEG maps from eight CC0 materials. The source pages are [Pine Bark](https://polyhaven.com/a/pine_bark), [Grass Ground](https://polyhaven.com/a/grass_ground), [Stony Dirt Path](https://polyhaven.com/a/stony_dirt_path) and [Rock 01](https://polyhaven.com/a/rock_01). Village houses and player cabins use [Oak Wood Planks](https://polyhaven.com/a/oak_wood_planks), [Clay Plaster](https://polyhaven.com/a/clay_plaster), [Rustic Stone Wall](https://polyhaven.com/a/rustic_stone_wall) and [Roof Slates 02](https://polyhaven.com/a/roof_slates_02). Each set supplies diffuse color, OpenGL normals and packed ambient occlusion, roughness and metallic channels. The ground shader blends scans with the generated terrain by slope, altitude and distance. Foliage and terrain geometry are still procedural.

The files are in public/polyhaven/. The package script checks them against polyhaven.json, then embeds them in the standalone game. No network connection to Poly Haven is needed to play. The optional import-textures.mjs script downloads missing maps from the official API.

## World and rendering

- src/land.js holds seed 47391, 160 m tiles, climate, mountain ridges, channel carving and water levels. The playable square extends 5,100 m from the origin in each direction. At this scale local precision is sufficient for walking, so there is no floating-origin shift.
- src/terrain.worker.js generates five mesh resolutions with padded erosion passes. src/world.js schedules workers, prioritizes nearby chunks, replaces LODs, samples the visible mesh triangles and disposes of streamed geometry. Adjacent resolutions use skirts. Changes in resolution can still be visible.
- src/flora.js draws species textures on canvas and builds instanced vegetation, roots, forest litter and rocks. src/material.js modifies PBR shaders for terrain, surface detail, wetness, cloud shading and wind. src/water.js extends Three.js Water with displaced waves, reflections, depth tint, transparency, foam and a falling stream. src/sky.js and src/post.js control atmospheric lighting, shadows, exposure and depth-based ambient occlusion.
- src/hero.js uses the original packed mesh, UVs, skeleton, skin weights, textures, material parameters and animation frames. The original code used automatic skinning flags from an older Three.js version. The new renderer detects SkinnedMesh directly. The clips use AnimationMixer crossfades. src/footing.js adjusts existing joints after animation sampling. No pose corrections are written to the source data.
- src/control.js handles movement and camera collision. src/places.js defines 11 discoveries. src/audio.js synthesizes sound locally. src/life.js handles birds, particles, precipitation, lightning and footprints.
- Medium is the default. Low reduces distance, shadow frequency and density. High and Ultra enable multiple shadow cascades, procedural environment lighting and an HDR composite when float render targets are supported. Ultra increases visibility, density, reflection resolution and shadow coverage. Render resolution adapts independently.

## Measurement and scope

Append `?benchmark` to the development URL. Stay at spawn and leave the game unpaused. The benchmark waits for the requested tiles, varies rendering costs, restores the scene and runs fixed-step movement, jump, ground, obstacle query, dive and surface checks. Temporary visibility changes are expected. The benchmark disables adaptive downscaling and updates shadows every frame. The last Medium run measured 27.5 and 29.1 FPS with all layers enabled in the test browser. A preceding run at a 1235 × 763 drawing buffer measured 27.6 and 28.7 FPS. These are short local observations. 60 FPS at 1080p and long-duration memory stability remain unverified.

This is a bounded procedural world with real-time approximations. The two-step sediment and talus model is local. The waterways use carved beds, a sloping stream and shared lake/ocean level. There is no watershed solver. Rock shelters and spans use overlapping rock meshes over a height field. There are no excavated tunnel networks. Nearby trees use curved tapered trunks, individual boughs, roots and layered foliage sprays. Distant trees use lighter crossed silhouettes. The detail radius ranges from 27 to 78 metres depending on quality. Tree and rock collision uses vertical radius and height tests, with approximate contacts at steep edges and overhangs. Swimming blends custom front crawl, treading and underwater clips baked on the existing skeleton. Hold Shift to swim faster. Hand entries trigger surface ripples. Collision still approximates a capsule.

Sky scattering and moving clouds are analytic and layered. Mist uses distance fog. Reflections are planar and can update less frequently than the main view. Water blends against underlying terrain without full refractive ray tracing. The HDR composite uses a compact screen-space depth filter and highlight halo. Full volumetric light transport, screen-space reflections, photo depth of field, motion blur, butterflies and falling leaf simulations are not included. Visual quality, performance, collisions across all sites and every weather transition have not been exhaustively validated.

## Village livestock

The game uses [Cow by Josué Boisvert](https://sketchfab.com/3d-models/cow-99d333e3b4e4470a8d7d38436489c001), [Boer Goat by iRahulRajput](https://sketchfab.com/3d-models/boer-goat-3d-model-free-d9a3eea388624b6cb6455ddee8866104) and [Chickens by 69.ash.lucas.69](https://sketchfab.com/3d-models/chickens-0b9e0fa4f17e4ebcbddbe7ff44cad963), all [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Textures and geometry were repacked with prepare-farm.mjs. The game adds skeletons, movement and behaviour.


## Kirati village shrine

The village has an open stone courtyard and a natural stone altar (Than/Lung), alongside a separate carved Ban Jhakri memorial. Local NPCs visit, join their hands, bow and depart during daylight. This is a fictional village design, not a documented sequence of sacred rites or a claim that all Kirat peoples worship an idol. Rai nature and ancestor traditions and formless deities are described by [NFDIN](https://nfdin.gov.np/pages/rai/); the open Than and stone altar are discussed by [Prakash Rai](https://doi.org/10.3126/litstud.v34i01.39537). The forest teacher sculpture draws on [Uttam Paudel’s research on Banjhakri](https://doi.org/10.3126/nc.v18i1.78281), a figure in the wider Himalayan folklore. Consult local culture-bearers before recreating specific living rituals.


## Bridge balance reactions

When the repaired bridge sways, characters automatically stagger, counterstep toward the nearest rail, reach, grip the actual moving rope, brace and recover. The response uses measured deck motion and two-bone hand IK; the other arm remains free for balance. Existing repair/crossing missions, deck dynamics and user character model are preserved. A held rope reduces movement speed and suppresses jumping until balance returns.


## Opening chapter cinema

First launch now shows a loading screen with verified world-generation progress, then a Begin the story button (or Enter) so browsers can enable sound after a user gesture. The first chapter has a 35-second real-time camera sequence showing the valley, Kiran, the destroyed crossing and village, and a 20-second Homecoming conversation. Recorded Nepali narration/dialogue uses distinct generated Nepali voices for Kiran (SagarNeural) and Aama (HemkalaNeural), with Nepali captions and English translations; voice amplitude drives approximate mouth movement during their conversation. The score is an original 39-second Himalayan-inspired instrumental, not an existing song. Chapters 2 and 3 and the later chapter scenes use recorded Nepali dialogue. Keep recurring voices consistent with chapter-cast.json. The package command runs chapter-voices-test.mjs to verify the cast and timed cues, including both storm outcomes. Enter/Escape skips; the pause menu can replay the opening. All campaign MP3s are local, validated by intro-media.json and embedded once in the standalone package. No live speech service or network connection is needed to play the recordings.


## Title menu and village conversation audio

At launch, New Game, Continue Game and Chapters are available on the title screen. Starting a new game with existing progress asks for confirmation and writes a recoverable archive first; only Windward progress is reset, not settings or other browser data. Continue resumes the current campaign and its last validated ground checkpoint. Chapters display all 15 story chapters with completed/current/locked status and access to the saved chapter and opening replay. An archive can be restored from the title menu. Return to title is in the pause menu. Normal NPC interaction (Y) now plays 38 locally recorded Nepali dialogue variants from a compact Opus sprite, using bilingual subtitles, positional volume/pan and speech-driven mouth motion. Dialogue does not overlap a cutscene or stack on repeated interaction; it stops when leaving the speaker, pausing, or returning to title. The sprite and timing manifest are embedded in the offline game. Voices are generated Nepali speech, not recordings of real NPC performers.

## Visiting village homes

Meet the resident with Y to unlock the front door. In the kitchen, K cooks one egg, milk portion or piece of meat. Lighting a cold chulo costs one wood. Cancelling with X keeps the ingredient. Press N to eat. Z rests on the low stool or sleeps beside the bed in the room on the left. Press X to stand or wake. Sprinting drains stamina. Rest restores stamina and health. The player and residents remove their shoes and unfold their blankets before sleep. They fold the covers and put their shoes back on before standing up. Sleep advances the clock to 06:00 and wakes you automatically. Press X to get up early. Each resident has a private bed. Villagers and livestock settle at night and return to their routines at dawn.

## Local gameplay polish
Press O or click Map to open a north-up topographic field map. It pauses gameplay, shows the current objective, Kiran, the camp, boat and discovered landmarks, and provides player/objective centering and zoom. Imported saves are validated and backed up before replacement. Replaying the opening from safe dry ground restores the previous position and does not advance mission progress.

Mission interaction hints now take priority when a required objective is within reach, and missing meal ingredients guide you to the farm or hearth. Sound, mouse sensitivity and weather preferences survive graphics reloads. Hidden browser tabs pause simulation.

### Story expedition (chapters 13–15)

Complete the original twelve Kirat chapters. Read Baje's journal at the communal hearth, then leave at the marked village trail (Y). The game brings you to Gokyo. Visit Thagnak, Cho La, Dzongla, Lobuche, Gorak Shep and Everest Base Camp in order. Nims Dai appears after the last stop; speak with Y, follow him to the orange fixed rope, clip in with 8, ascend with W, and inspect the blue-thread survey case at the summit with Y. Hold S to descend to the station, unclip with 8, and press 9 to return to Baje. The clue and progress are saved. The title-menu travel shortcuts are for free exploration only after all fifteen chapters are complete. The route, story and survey case are fictionalized gameplay, not real climbing guidance.

### Himalayan terrain credits

- [Lagos de Gokyo, Solukhumbu, Nepal](https://sketchfab.com/3d-models/lagos-de-gokyo-solukhumbu-nepal-f76ad44272964b34b3e321505bebdf61) by [CMPLab](https://sketchfab.com/secad), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Mount Everest and Mountains – Tibet & Nepal](https://sketchfab.com/3d-models/mount-everest-and-mountains-tibet-nepal-e086183da4854416a606dc4f3bbea3ae) by [Nate Loper](https://sketchfab.com/arizonaguide), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The elevation meshes were resampled, quantized and blended into the game terrain; imagery was converted into a compact texture atlas. The playable game includes only the derived runtime data, not the original GLB conversion inputs. The compressed route and all story events are fictional gameplay.

Nims Dai's expedition role is a fictional game portrayal and does not imply endorsement. The supplied Base Camp quotation is the only default recorded speech. All fourteen fictional trail dialogues are caption-only unless authentic recordings are supplied through Settings; the standalone build excludes the previous synthetic voice files. No additional recordings are presented as his real speech.

## Smooth gameplay and rendering
Ultra keeps full-quality materials and textures and starts at native display resolution. Auto gently lowers internal rendering resolution only during persistent slow frames, then recovers clarity; Native / maximum clarity locks native resolution. Balanced allows more scaling. The performance monitor reports the actual scene resolution. Local point lights reuse fixed shader slots; conservatively bounded NPCs outside the camera view are culled while their routines continue. Vegetation streams in small deterministic steps without removing the previous meadow before the next one is ready. Cached shadows/reflections update at a motion-aware cadence, and inactive volumetric lighting skips unnecessary GPU passes.

### Real recorded walking audio
Natural boot contacts use Nox_Sound CC0 mountain-boot and walking recordings (see footsteps-media.json and public/footsteps-CREDITS.txt). Kiran’s planted foot transitions select varied grass, dirt, gravel, rock, wood, mud, snow, shallow water, running and swimming samples. The previous synthesized bass/noise walking loop was removed.

### Natural outdoor soundscape and repair audio
CC0 real recordings replace the former seven continuously looping white-noise filters, synthetic bird chirps, synthetic thunder and tool strikes. Seven seamless short ambience loops respond to actual nearby water, region, weather, time, shelter, and distance; the waterfall is silent outside its location. Repair hammers are isolated, quieter, panned by their source and inaudible beyond 12 game metres. See public/natural-ambience-CREDITS.txt and natural-ambience-media.json.

### Everest summit route (game adaptation)
The upper expedition uses a graded, switchback-heavy route instead of one continuous wall: approximately 2,001 game metres of walking traverses and 60 metres of technical fixed-rope climbing. Follow the marked trail with W/S, use A/D to steer on walking sections, and use the technical rope only where the trail steepens. The trail map distinguishes walking segments from fixed-rope pitches. Kiran and Nims Dai use terrain-aware feet and separate climbing contacts; the directed practice mode does not overwrite story saves. This is a fictional, compressed game route, not real mountaineering navigation.