# Ant Hill: what a mini game has to pass

Whoever checks a game didn't build it. Run `node docs/audit/duels.ts <game>`, then play it in the browser with two players. Numbers are for two ants with equal bots unless it says otherwise.

## Physics
1. Heavier ants get knocked less far, and faster hits knock further. A glancing hit turns or deflects the other ant.
2. An ant reaches 90% of top speed in 0.1 to 0.35 seconds and stops within one body length.
3. No teleporting, sinking, jittering or getting stuck. Falls and tumbles are visible from start to finish.
4. Control comes back within 0.9 seconds of any hit.

## A good duel for two
5. Rivals affect each other (a bump, a shot, a steal, a block) at least once every 4 seconds on average.
6. It lasts 12 to 35 seconds, and nobody loses a life in the first 3 seconds just by standing still.
7. Seats are fair: over 1,000 duels each seat wins 46% to 54%.
8. The bigger army has an edge, not a lock: 5 lives beat 4 in 55% to 65% of duels, beat 3 in 60% to 75%, and beat 2 in 70% to 85%. With equal lives the defender wins 53% to 58%.
9. Skill wins. Doing nothing, sitting still in the best spot and mashing buttons each beat the bot under 10% of the time. A bot that reacts 0.25 seconds late wins 15% to 35%, because that's about how fast a person reacts and people have to be able to win.
10. Comebacks happen: the winner was behind at some point in at least 25% of duels.
11. No boring winning plan. Try to find one: camping, running away, spamming the button.

Quick games (see MINIGAMES.md) swap 5 and 6 for these: it lasts 8 to 20 seconds, you can always see how your rival is doing, and either player can still win until the last throw, jump or beat.

## In the browser
12. You can always tell which ant is yours, where the danger is, and why you lost a life.
13. 60 frames a second and no console errors, with keyboard and controller.
14. Works on one screen for two people.
15. Matches [ui/](ui/): no boxes, one still view of the whole arena, and nothing ever hides the edge you're about to fall off.

## Last word
Bots and scripts can't tell if it's fun. A game is finished when the owner has played it against someone and wants another go.

## Results

| Game | Date | Passed | Failed |
|---|---|---|---|
| Bottle Cap Sumo, first version | 2026-12-24 | 5, 6, 7, 9, 10 | 1 and 3: fixed pushes, and ants vanish at the rim with no fall. 8: 5 beats 4 in 56% and 2 in 70%, at the low end |
| Cookie Crumble, first version | 2026-12-24 | 6, 7, 9, 10 | 5: ants pass through each other. 1 and 2: full speed in one step, no slide. 8: 5 beats 3 in 88% and 2 in 96% |
| Bottle Cap Sumo at 4b853d6 | 2026-12-24 | 2, 4, 5, 7, 8 (62%, 69%, 84%), 9, 10 | 1: every ant weighs the same. 3 and 12: tumbles snap, ants stand on air, and 39% of falls sink through the cap. 6: standing still can cost a life in 2.1 s |
| Cookie Crumble at 4b853d6 | 2026-12-24 | 2, 4, 7, 8 (58%, 73%, 85%), 9, 10 | 5: a touch every 11.5 s. 6: standing still costs a life in 2.3 s. 11: waiting on each tile always wins. 12: someone is hidden 39% of the time. 1 and 3 as in Sumo |
| Bottle Cap Sumo at e60edb7 | 2026-12-24 | 4 to 10 (61%, 69%, 84%) | 3: ants still walk up to 0.6 units past the edge before they drop. 15: some ants leave the frame with 4 players |
| Cookie Crumble at fbc5fef | 2026-12-24 | 5 (every 3.2 s), 6, 7, 10 | 8: 5 beats 2 in 88%, just over. 11: hanging back beats the bot in 67 to 80% |

Point 13 passes for speed and errors on every screen at c214419. A real controller hasn't been tried.
