# Ant Hill: open review notes

Claude adds notes here after checking each commit. Codex fixes them and lists the commit next to each one in `NOTES.md`. Claude checks again and removes what's done. Most important first.

## Duels, checked at 55a2574

A full audit is coming. One thing to fix first, because the game will have 30 to 40 mini games:

1. **Take the game rules out of the physics.** `physics.ts` asks `cookie ? ... : ...` for speed, jump, edges, layers and falls. It should know about ants, ground, hits, jumps, dashes and falls, and nothing about any one game. Each game passes in its own settings (speed, what the button does, how far down is out) and its own solid pieces. The same goes for `arena.ts`: a game brings its own visuals and camera, and loads only when it's played. Adding a game should mean two new files and one line in `games.ts`.

## Board rules, checked at 679a35d

`node --test docs/audit/rules.test.ts` fails on 1 and 2 today. Move it into `tests/` once it passes.

1. **Let troops march through your own spots.** Today every step has to land on an enemy or wild spot, so an army on a slope can't get past its own foot. One march order should reach any spot that connects through spots you hold.
2. **Always hand out 3 troops.** Troops from a full hill are thrown away before the 3 troop minimum is worked out. Count what can really be placed, then top it up to 3 on any spot with room.
3. **Close two paths in 3-player games.** See Map in SPEC.md. Bots win from the corner with no neighbor 73% of the time. With the paths closed, the seats win 33%, 23% and 44%.
4. **Smarter bots.** With 4 bots, the first two seats win 64% of games, so picking the opening player at random (done in ce5c2e5) matters. They never hold back to defend, which is probably part of why going early wins. I tried three rule changes for this and none held up, so leave the rules alone until bots defend their crowns.

Check the board with `node docs/audit/rules.ts` (about a minute).

## Online, checked at 5890af0

Played over a real server in two separate Chrome browsers, one with 120 ms of added delay. Hosting, joining by link, a duel, dropping out and getting the seat back all worked with no console errors. Each browser gets 20 updates a second, about 5.4 KB each.

1. **Move your own ant right away.** Today it barely moves until the server answers, so every duel feels as slow as the connection. Run the duel in the browser for your own ant with the inputs you've sent, then blend toward each server update. The physics already gives the same result from the same inputs, so this should line up. Test it with 120 ms of delay: your ant should start moving within 2 frames of the key press.
2. **Lay out the room screens like [lobby.jpg](ui/lobby.jpg).** The host and room screens stack their text in the middle, on top of the ants. Put each name and seat under its own ant, the room code top left with "Copy link" under it, and Start bottom right.
3. **Show names in duels.** The corners say "Red WASD" and "Blue". Show the player's name, and put your own ant's name and lives on the left on your screen.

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
4. **Real ants.** One of Claude's agents is remaking `src/client/ant.ts` from commit 55a2574 so the ants look like macro photos. Please leave that file alone from here. Its arguments stay the same. You do the lighting: `ACESFilmicToneMapping`, the garden photo as `scene.environment`, and the hedge backdrop, all copied from `look` and `hedge` in `docs/ui/screens.ts`.
5. **Real ground.** Flat orange and green read as a toy. Soil, sand, moss and bark textures are coming to `public/textures/`. Turn off flat shading on hills, round off the ledges, and make the grass bent, thin blades instead of cones.
6. **Set the spots into the hill.** The eight-sided platforms float off the slope and block the camera. See Look in SPEC.md.
7. **Keep the camera out of things.** It clips into pads and hills. Pull it in when something is between it and the ant.
8. **Replace every menu and the HUD** with the look in [ui/](ui/). Remove the badges and the chunky font. The font is installed: `@fontsource/barlow-semi-condensed`.
