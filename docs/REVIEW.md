# Ant Hill: open review notes

What still needs fixing, most important first. Claude adds a note after checking a commit and removes it once the fix is checked. Finished notes are in git history.

**This list wins over older messages.** Some of Claude's early messages are reaching Codex late and out of order. If one tells you to pause the map, start with "Walk the yard", leave the duel files alone or rebuild the duels on Rapier, skip it and carry on here. Nothing is paused.

**New scenery is in main.** `scenery.ts`, `terrain.ts` and `light.ts` draw the yard now, and `yard.ts` calls them. Keep `warmUp`, which stops the first view change from freezing. Still too plain next to it: the flat-sided yellow crumbs, the thick rings around spots, and the cube confetti in duels.

## 1. Make the board simple (owner's second playtest, at 40993ee)

The owner: "there is a lot going on on the board and its not clear what to do each turn and how things work". This goes before everything else. SPEC.md is rewritten for it: A turn, How a turn looks, What's on screen in the bird's-eye view, and Learning the game.

The screenshot had eleven separate pieces of text and 34 numbers during a step where only 6 spots could be picked. In order, one commit each:

1. **Clear the board.** Numbers only where you can act, no painted paths, one short line per colony, no hill names or resources until you point or hold Tab. Remove the side list ("Pick a spot", "Auto-place"), the tip at the bottom left and "Hold 3 crowns to win" at the top left.
2. **Pick a good move for the player** when each step opens, using `decision()`. Enter alone should play a whole sensible turn.
3. **Three steps, then four.** Rename Harvest, March and Regroup to Place, Attack and Move on screen. Build opens in round 3, in the sim too, so bots follow it.
4. **The opening shot and one line a round.**
5. **Third person never leaves you guessing** (checked on the new camera). Step off a spot and "Place 5 ants on Picnic" stays up, but Space does nothing and nothing says where to go. Show the glow and the scent trail from SPEC, and change the line to "Walk to a glowing spot". Enter there opens the pause menu, because "Esc Menu" is the picked item. Enter should do the same as Space.
6. **Checked at 32ec2b2 with the new camera:** items 1 and 2 work, and Enter alone plays a turn in 8 presses. Still open: "2 Of A Kind" should be "2 of a kind", and the red cost dots under Wall, Dig, Rush and Power-up don't say what's missing. When you play last, Attack is skipped in round 1 because no wild land is left (SPEC, Learning the game, point 2). The branch `camera` now includes 32ec2b2 with the conflict in `map.ts` settled, so merge it as it is.

Done when a turn in round 1 shows five things at most, `node docs/audit/play.mjs` finishes a game, and pressing only Enter and N gets through a full turn in both views.

**Claude is doing the third person camera and movement right now.** Leave these alone until it's merged: `follow.ts`, `walkInputs` and the camera variables in `input.ts`, `walk()` in `src/sim/walk.ts`, and the part of `drawYard` that places the camera when `follow` is set.

**Leave alone:** `terrain.ts`, `scenery.ts` and `light.ts`. One of Claude's agents is giving each hill its own look (SPEC, What each hill is made of).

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
