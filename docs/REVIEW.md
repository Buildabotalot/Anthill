# Ant Hill: open review notes

What still needs fixing, most important first. Claude adds a note after checking a commit and removes it once the fix is checked. Finished notes are in git history.

**This list wins over older messages.** Some of Claude's early messages are reaching Codex late and out of order. If one tells you to pause the map, start with "Walk the yard", leave the duel files alone or rebuild the duels on Rapier, skip it and carry on here. Nothing is paused.

**New scenery is in main.** `scenery.ts`, `terrain.ts` and `light.ts` draw the yard now, and `yard.ts` calls them. Keep `warmUp`, which stops the first view change from freezing. Still too plain next to it: the flat-sided yellow crumbs, the thick rings around spots, and the cube confetti in duels.

## From the owner's first playtest

"There should be clear progression and gameplay and toggle between 3rd person vs birds eye view." SPEC.md has it under Knowing how the game is going and Views. In order:

1. **Two views, one key.** V flips between third person and bird's-eye, with a switch at the bottom right that shows which one you're in. Drop the one-hill view from the cycle (it's Z now) and drop Tab: walking and giving orders at the same time shouldn't need a mode. A whole turn works in either view.
2. **Goal, odds and why.** The crowns to win, the odds before you commit, what you're short of, and the announcements.
3. **One way forward.** The Build step shows "March" with an arrow, "End turn" and "N next step" all at once. Keep only the one after the steps.
4. **Tips in the first two turns.**
5. **Map bug: land looks owned when it isn't.** The path from one Compost Heap foot to the other is drawn straight over the crown, so two wild spots and the crown looked like Honeypot's. Draw paths between feet around the base, on every hill.
6. Small things in the same screenshot: "2 Of A Kind" should be "2 of a kind", costs should be icons, and a scroll bar shows at the right edge.

## 1. Nobody can get stuck (checked at c214419)

The owner is playtesting now, so this goes first. Pressing Enter on a bot's turn picked "V Change view" and dropped the camera to the ground. When the player's turn came, the screen gave no instruction, and Enter and N did nothing.
   - Every turn of yours opens in the bird's-eye view.
   - Enter does nothing on someone else's turn.
   - Third person shows the same instruction line as the map, and N works there.

A small patch for this is on the local branch `playtest` (458e96d). Use it or do better, and skip whatever 3d75615 already covers. Done when `node docs/audit/play.mjs` reports no stuck turns.

## 2. Smooth motion everywhere (checked at c214419)

The owner: "the transition here is too fast", about flipping species, and "make sure throughout the game that transitions and interactions are smooth". SPEC.md has a new Motion section with a time for each change.

Filmed with `node docs/audit/motion.mjs`. A smooth change spreads over many frames. These put most of it in one:

| Change | Share in a single frame |
|---|---|
| Next species, next troop type | 99 to 101% |
| Escape menu, setup to a practice duel | 100% |
| Next hill | 89% |
| Start a game | 68% |
| To the bird's-eye view | 66% |
| To the one-hill view | 52% |

   - Start with `src/client/motion.ts` and the species picker, then views, screens, text and the map.
   - `show()` in `arena.ts` replaces all the HTML, so no fade in the CSS can ever play. Update text in place.
   - The end of a duel shows the winner tiny and far away. Swing the camera in close.

Done when no change puts more than a third of itself in one frame, and holding an arrow key in the picker looks like ants walking past.

## 3. Duels (checked at c214419)

1. **Cookie Crumble: hanging back is still the best plan.** Waiting on tiles and stepping off late beat the bot in 67 to 80% of duels at fbc5fef, and two patient players touch just once or twice. Make going after them pay. It's done when no plan in `node docs/audit/probe-plans.ts cookie 60` beats the bot more than 60% of the time.
2. **Keep every ant in frame** in 3 and 4 player duels, in both games.
3. **Give the defender a slight edge** (SPEC, A duel, point 6). Sumo already has it: the defender wins 57% with equal lives, so change nothing there. Cookie Crumble is even at 49%. Making the defender about 15% harder to shove there gave 54%. The same change in Sumo gave 80%, so tune each game on its own. A head start did nothing reliable in either game.
4. **Before a duel, make the armies big enough to read.** The rows at the bottom are tiny. Match [battle.jpg](ui/battle.jpg): a huge number and a name on each side. Write "1 ant", not "1 ants".

## Extra starting troops with 4 players

The owner said yes to this (SPEC, Setup). In 2,000 simulated games with random turn order, seats win 21, 21, 27 and 32%. With 5, 5, 2 and 0 extra troops on the crown they win 26, 25, 27 and 22%, and quick games come out just as even. Go by `order`, not by player id. Export the numbers from `src/sim/world.ts` as `headStart`. Show them when the turn order is dealt, as "Going first: 5 extra ants", so nobody thinks it's a mistake.

## 4. Text (checked at c214419)

1. No middle dots or slashes between items. The line about a picked spot still has them.
2. No two pieces of text may touch at 1280 by 720, 1440 by 900 or 1920 by 1080.
3. The title screen cuts off the ant's legs. Move the camera back to match [title.jpg](ui/title.jpg).

## 5. A clean, documented repo

The owner wants the repo clean and well documented. `docs/` is done. The rest is yours:
1. **README.md:** open with what the game is in two sentences and the picture `docs/ui/map.jpg`. Then how to run it, how to play, the controls table, the checks, and a link to [docs/README.md](README.md). Someone who has never seen the game should be playing in two minutes.
2. **NOTES.md:** organize it by topic (rules, duels, online, camera and input, checks) and say how things work now. Drop the commit by commit history, because git has it.
3. **Every file in `src/`** opens with one or two lines on what it's for. Comment only what the code can't say itself.
4. Delete code, styles and tests nothing uses anymore. Keep `test-results/` and build output out of git.
5. Commit often, one topic at a time. Claude tests each commit and pushes it.

## Known, and fine for now

- In 2-player games, going first wins 61 to 63% of bot games. The owner is fine with that.
- 3-player games are uneven by turn order too. Not worked out yet.
- Real controllers, slower laptops and friends on other networks haven't been tested.
