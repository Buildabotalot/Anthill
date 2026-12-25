# Ant Hill: open review notes

What still needs fixing, most important first. Claude adds a note after checking a commit and removes it once the fix is checked. Finished notes are in git history.

**This list wins over older messages.** Some of Claude's early messages are reaching Codex late and out of order. If one tells you to pause the map, start with "Walk the yard", leave the duel files alone or rebuild the duels on Rapier, skip it and carry on here. Nothing is paused.

**Only the player moves the camera.** The owner asked for a third person camera "like fortnite", and also said "moving around makes me nauseous". Then "when turned around the camera doesn't turn". So on foot the camera sits low behind the ant and the mouse, Q and E or the right stick turn it. Walking back or to one side brings it round behind you, and it stops when you do. Nothing pulls it back after you look round, because the owner found that "tweaking out". It stands still when you do, and duels hold one still view of the whole arena (SPEC, Views). Nothing may turn, chase, shake or zoom the view by itself, new mini games included. Y looks from above at a fixed angle.

**Every fight with a person in it is a mini game now,** wild ants too (SPEC, A turn). `World.people` says who is a person. The clock stops when there's only one, so `update` doesn't need to be told. Bots still settle fights between themselves.

**The bird's-eye zoom is done** and on the branch `march`, along with the bigger ants. Merge `march` before you change `map.ts`, `yard.ts` or `targeting.ts`, and keep its `zoom.ts` and `follow.ts` as they are.

**The rulebook is a proposal.** [RULEBOOK.md](RULEBOOK.md) and [RULES-REVIEW.md](RULES-REVIEW.md) wait for the owner's yes. Build none of it before that. SPEC still holds the rules.

## 0. Physics and graphics come first (owner, newest ask)

The owner: "I want to focus on the physics and graphics". This goes before everything below, new mini games included. Checked at ee06380: the only physical objects in the game are the ants, and each is one ball with a drawn ant on top. Cookie pieces fall on a formula, the cap can't move, and nothing in the yard reacts.

**The four duel physics steps are built,** and the four problems found after them are fixed (checked at 756b6a7). Next, from the owner's sixth playtest: "Even the pushing mini game isnt right because it should start from scratch, not just drop you."

1. **Sumo in rounds,** like Cookie Crumble. When an ant goes off, nobody drops back in. The last one standing wins the round, then everything starts from scratch: full-size cap, starting marks, a short count, go. Retune it against [AUDIT.md](AUDIT.md) afterwards.
2. **Every finished mini game goes into real fights,** not only Practice. He counted two, because Three Tunnels and Cap Toss were only in Practice.
3. **Codex plays and checks every mechanic** on the branch `qa`. What it finds is in `docs/QA.md` there.

**Walking in online rooms is smooth** since a12dc4f. Before that the ant and the camera lurched 20 times a second, and our camera checks had only been done on one screen. Check anything that moves in a room too.

Budget: 60 frames a second with 4 ants and a whole cookie falling. Film each one and look at it before you commit.

**Taken by Claude's agents:** the yard half (items 1 to 4), the hills, the light, and how the cap and cookie look. Put new shapes in `src/client/minigames` with plain materials, and leave textures and lighting to them.

## 1. Make a turn obvious (owner's third playtest)

**Built and merged** from the branch `turn`. The list stays here to check changes against. What's left is under Still open.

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

## 2. Smooth motion (checked at 45e5d56)

11 of the 12 transitions `node docs/audit/motion.mjs` films are smooth: no single frame has more than 28% of the movement. Two things are left:

1. **The Escape menu flashes.** The shade behind the text goes away before the menu's dimming comes in, so the board gets brighter for a moment, then dark. Fade straight from one to the other.
2. **Flying down to your ant shows a hard edge** across the top of the picture for a few frames, where the lawn stops and the blurred background starts. Hide it with tall grass or a soft fade.

**Before your next commit,** run `git merge movement`. It makes the big objects solid, and GitHub already has it.

## 3. Duels (checked at c214419)

1. **Done: hanging back in Cookie Crumble** beats the bot 53% of the time now (checked at fe09d42). Keep it under 60%.
2. **Done: every ant in frame.** The view holds still and shows the whole arena.
3. **The defender's slight edge is done** (checked at fe09d42). With equal lives the defender wins 57% in Sumo and 55% in Cookie Crumble. Keep both between 53 and 58%.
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
