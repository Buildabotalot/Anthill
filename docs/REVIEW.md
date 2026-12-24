# Ant Hill: open review notes

Claude adds notes here after checking each commit. Codex fixes them and lists the commit next to each one in `NOTES.md`. Claude checks again and removes what's done. Most important first.

**This list wins over older messages.** Some of Claude's early messages are reaching Codex late and out of order. If one tells you to pause the map, start with "Walk the yard", leave the duel files alone or rebuild the duels on Rapier, it's out of date and already settled. Skip it and carry on here. Nothing is paused.

## New from the owner, checked at f6c5ed2

The owner's words: "navigatibility of everything is super important", "you get to choose your ant species", "give different POVS like a bird pov to see who owns what", and "structure turn taking well". All of it is written up in [SPEC.md](SPEC.md) under Controls, How a turn looks, Views and Look, and it goes ahead of new mini games. Build it in this order, one commit each.

**1. Arrow keys everywhere (SPEC, Controls).** Tried on every screen with only the keyboard:
   - Meet the ants ignores every key.
   - Nothing is picked when a screen opens, and after Enter the pick is lost. `onNavigate` finds it again by `outerHTML`, which changes with the label. Use the command instead.
   - Arrows step through a flat list, so on the setup screen the first press lands on Back, and Down moves sideways.
   - Escape does nothing on the setup and room screens. In Walk the yard it drops you out to the title, and Quit leaves a real game with no warning.
   - The picked item is hard to tell from the rest.

   Done when one test goes from the title through a whole first turn and back to the title with only arrows, Enter and Escape, and another does it with a controller.

**2. Turns (SPEC, How a turn looks).** Today the turn is explained in three places at once (top, right and bottom), and none of them says how to move on. The top line reads as one sentence: "Red Harvest 75 S Map M Quit". Match the text in [map.jpg](ui/map.jpg). Take Quit out of the top bar, because it's in the Escape menu now. Call them spots everywhere, never posts.

**3. Views (SPEC, Views).** Match [map.jpg](ui/map.jpg). The land painting and the table are in `docs/ui/screens.ts` under `map`, ready to copy. Then add the one-hill view and V to flip.

**4. Pick your species (SPEC, Look).** Match [pick.jpg](ui/pick.jpg), and use the same screen for Meet the ants.
   - Put the six in `src/sim/species.ts`: `fire`, `bullet`, `blue`, `honeypot`, `weaver` and `silver`, each with a name and color.
   - Give each player a `species` in the world state. Names and colors on every screen come from it instead of the seat number.
   - Pass the species to `ant()` instead of the player's id, and `'wild'` for unowned troops. The new `ant.ts` is in main and takes those names. It also exports its own `species` list: once `src/sim/species.ts` exists, have `ant.ts` read names and colors from there, so there's one list. Those lines are the only ones to change in `ant.ts`.
   - On the full map, troops are only about 15 pixels wide, too small to tell species apart. Draw them about twice as big in the bird's-eye view, and fewer if they crowd the number.
   - Online, the server turns down a species someone else has, and the picker shows who has it. Bots take what's left.

**5. No overlaps.** No two pieces of text may touch at 1280 by 720, 1440 by 900 or 1920 by 1080, on any screen. Claude checks this with a script after each commit.

**Leave the scenery alone for now.** Another of Claude's agents is remaking grass, flowers, props, hills and light. Please don't edit `terrain.ts`, `light.ts`, `meadow` and `sceneBase` in `art.ts`, or `build()` in `yard.ts`. The cameras, `updatePosts` and everything else in `yard.ts` are yours.

## Duels, checked at 4b853d6 and e60edb7

At e60edb7 falls no longer sink through the cap (0 of 1,421, was 39%), Sumo knocks over 4 ants a duel instead of 17, and army odds hold at 61%, 69% and 84%. Notes 1 to 6 look done in the numbers, and Claude still has to watch them on screen. Notes 7 and 8 are what's left.

The letters are blocks in `node docs/audit/probe-physics.ts`.

**Both games**
1. **Show the whole tumble.** A hard hit draws the ant upside down on the first frame, turned around its feet so it goes into the floor, then snaps it upright. Roll it around the middle of its body, one full turn that eases back onto its feet. No frame should turn it more than 0.5 radians. Same for falls (M).
2. **Fall like a real thing.** Ants stand on air for 0.4 s past the rim, and 39% of falls sink through the solid cap. Let them teeter up to 0.6 units past the edge, then drop right away. Once they're falling, the cap and cookie stay solid, so they slide off the side or land back on top (G, O).
3. **Start clean.** A Space or Enter press during the intro still counts when the duel starts, so that ant dashes by itself. Clear old presses on the first tick.
4. **Give ants their weight.** `mass` is never set, so a soldier gets knocked as far as a scout. Start with scout 0.85, harvester and engineer 1, soldier 1.3.
5. **Free the physics world when someone quits** (`home()` in `main.ts`, and when a room closes).

**Bottle Cap Sumo**
6. **Shove, don't bounce.** Two ants pushing each other bounce apart about twice a second (F). Try bounce 0.3 instead of 0.83, dash speed 15, and no stun from knocks slower than 3.5 units a second. That makes the bigger army stronger, so check its odds again after.

**Cookie Crumble, checked again at fbc5fef.** The one-floor version is a real game now. Rivals touch every 3.2 seconds (was 11.8), nobody falls in the first 3.3 seconds, two patient players lose 8.5 lives between them, and army odds are 59%, 73% and 88%. Two things left:
7. **Hanging back is still the best plan.** Someone who only waits on tiles and steps off late beats the bot in 67 to 80% of duels, and two of them touch just once or twice in 17 seconds. Make going after them pay. Try letting a lunge crack the tile it lands on, and have the bot lunge at anyone standing still. It's done when no plan in `node docs/audit/probe-plans.ts cookie 60` beats the bot more than 60% of the time.
8. **Keep every ant in frame.** In a 4-player Sumo duel, two of the ants were half off the left edge of the screen. Pull the camera back or turn it until everyone alive fits, in both games.

**Title screen.** The new ant is bigger than the old one and its legs are cut off at the bottom. Move the camera back until it matches [title.jpg](ui/title.jpg).

## Board rules, checked at 4b853d6

The marching, harvest, 3-player paths and turn order fixes all pass. `docs/audit/rules.test.ts` repeats what's in `tests/rules.test.ts` now, so it's gone.

1. **Add a round 1 truce with 3 or 4 players** (new in SPEC.md under A turn). With bots that guard their crowns, someone gets wiped out in 64% of 4-player games, and the first seat wins 41%. With the truce it's 4%, and the seats win 18%, 17%, 29% and 36%.
2. **Leave 2-player games as they are for now.** Going first wins 61% there, and a truce makes that worse.

Check the board with `node docs/audit/rules.ts` (about 35 seconds).

## Online, checked at c5834f7

Played over a real server in two separate Chrome browsers with 120 ms of added delay. Your own ant starts moving within 2 frames of the key press (12 of 12 presses), and there were no console errors. Server corrections stayed within 0.2 units except for one jump of 8.4, most likely an ant coming back after a fall. Hosting, joining by link, dropping out and coming back all worked too. The move, layout and name fixes are done.

## Walking and menus, checked at e591a0c

The title and menu match the new look. Still to fix:

1. **Lower the walking camera.** It looks down on the ants from high above. Match [walk.jpg](ui/walk.jpg): just behind and above your ant, with the hedge and the next hill in view. Keep the high view for the map.
2. **Clean up the text.** No middle dots or slashes between items; use space. Show the controls only for the first few seconds of a turn, then fade them out.
3. **Keep the view of a duel clear.** In Bottle Cap Sumo a daisy stands between the camera and the cap and hides part of the rim. Keep flowers and tall grass behind the arena, never in front of it.
4. **Use the real ground.** `public/textures` now has soil, path, moss, bark and sand, and `public/light/garden.hdr` is the garden light. Repeat each about every 18, 16, 28, 20 and 12 units. Hills get soil with path on the trails, and the ground between them gets moss. Mix in a second, larger, turned copy of the moss, because its brown patch shows as a grid from above. Sources are in `public/ASSETS.md`.

## Yard and ants, checked at 7abcde6

Good: third person walking works at 60 frames a second, 18 tests pass, and the ants have real anatomy.

1. **Tilt ants to the ground.** On slopes they stay level, so legs sink in on one side and float on the other. Line the body up with the slope and put each foot on the ground.
2. **Make running feel physical.** Ants hit full speed and stop in a single step. Use the same leg limits as the duels: about a fifth of a second to top speed, a short slide to stop, a wider turn at full speed, slower uphill.
3. **Make things solid.** The champion walks through troops, pads and flowers. Push small things aside and stop at big ones.
4. **Real ants.** Done. The new `ant.ts` is in main.
5. **Real ground.** Flat orange and green read as a toy. Soil, sand, moss and bark textures are coming to `public/textures/`. Turn off flat shading on hills, round off the ledges, and make the grass bent, thin blades instead of cones.
6. **Set the spots into the hill.** The eight-sided platforms float off the slope and block the camera. See Look in SPEC.md.
7. **Keep the camera out of things.** It clips into pads and hills. Pull it in when something is between it and the ant.
8. **Replace every menu and the HUD** with the look in [ui/](ui/). Remove the badges and the chunky font. The font is installed: `@fontsource/barlow-semi-condensed`.
