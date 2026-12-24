# Ant Hill: open review notes

What still needs fixing, most important first. Claude adds a note after checking a commit and removes it once the fix is checked. Finished notes are in git history.

**This list wins over older messages.** Some of Claude's early messages are reaching Codex late and out of order. If one tells you to pause the map, start with "Walk the yard", leave the duel files alone or rebuild the duels on Rapier, skip it and carry on here. Nothing is paused.

**New scenery is in main.** `scenery.ts`, `terrain.ts` and `light.ts` draw the yard now, and `yard.ts` calls them. Keep `warmUp`, which stops the first view change from freezing. Still too plain next to it: the flat-sided yellow crumbs, the thick rings around spots, and the cube confetti in duels.

## 1. Make a turn obvious (owner's third playtest)

**Codex: skip this section.** One of Claude's agents is building all of it on the branch `turn`, so `map.ts`, `territory.ts`, `markers.ts`, `style.css` and the input code in `main.ts` are taken until it's merged. Older messages in your queue that ask for this are covered too. Carry on with the mini games (section 3), and commit after each piece that works.

The owner, after trying the simpler board: "turn progression and actions are super unclear". This goes before everything else. Build SPEC, How a turn looks, to match [turn-screens.jpg](turn-screens.jpg), one commit each:

1. **Merge the branch `camera` first,** so `map.ts` only has to be sorted out once.
2. **One place to look.** Move the steps down above the instruction, make the instruction big, and add the reason and the named keys. Use the words in the table as they are. The goal goes back to the top left.
3. **Drag ants onto the board** (the owner: "show the 5 ants big that I need to place and let me drag them onto squares"). A row of big 3D ants to place, dropped one at a time, then the same drag for Attack and Move. Placing stays undoable until the next step, so hold the placements in the client and send them together.
4. **Pick the target, not the sender,** for keys and controllers. One Enter per attack, with the arrow and the result next to the target, then the result line.
5. **Build as a row of words,** only what you can afford, shown on the board before you buy.
6. **Shorter waits and an easier first game.** One rival, no clock when only one person is playing, and duels with no person in them settled in about 3 seconds. Measured with four colonies, you wait about 3 minutes between turns from round 3.

What's wrong at 8c79eb3: the instruction is small and far from the action, an attack takes 3 picks, no arrow shows who attacks what, the same prompt comes back after an attack without saying what you won, "N Next" doesn't say what it ends, and the goal isn't on screen. Taking every suggestion is about 15 presses in round 1 and 26 in round 3.

Done when a first turn takes about 6 presses, `node docs/audit/play.mjs` finishes a game, and Enter and N alone get through a turn in both views.

### Still open from the second playtest

1. **Third person never leaves you guessing** (checked on the new camera). Step off a spot and "Place 5 ants on Picnic" stays up, but Space does nothing and nothing says where to go. Show the glow and the scent trail from SPEC, and change the line to "Walk to a glowing spot". Enter there opens the pause menu, because "Esc Menu" is the picked item. Enter should do the same as Space.
2. **Checked at 32ec2b2 with the new camera:** items 1 and 2 work, and Enter alone plays a turn in 8 presses. Still open: "2 Of A Kind" should be "2 of a kind", and the red cost dots under Wall, Dig, Rush and Power-up don't say what's missing. When you play last, Attack is skipped in round 1 because no wild land is left (SPEC, Learning the game, point 2). The branch `camera` now includes 32ec2b2 with the conflict in `map.ts` settled, so merge it as it is.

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
