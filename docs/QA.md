# Ant Hill play checks

Started on qa at b151458. Headless Chrome on 8795 and 8799 with Playwright. The four setups are solo against bots, shared keyboard, solo host and two browsers. A dash means the issue is still open.

| What I did | Expected | What happened | How bad | Fix |
|---|---|---|---|---|
| Tried to play Sumo with only the mouse | Move and dash | Clicks and drags did neither. Only keyboard controls appeared. | stops play | 4ce624b · checked again |
| Fought all 18 bots in hosted games | Smooth motion | At 60 Hz, objects often held still twice then jumped. The hose skipped 0.249 radians. See round 12. | feels wrong | — Room |
| Reacted to Step! and Pull! after 250 ms | Time to hit the strongest move | Both signals disappeared in 183 ms. I lost 16–25 and 18–34 online. | feels wrong | d1227fd · checked again |
| Tapped Enter six times for five ants | Leave time to undo | The sixth press jumped to Attack, even with a spot still highlighted. | feels wrong | 4299dc8 · checked again |
| Gathered on Picnic in a two-browser room | Pick a count, Esc cancels | The first press skipped the count. Left did nothing and Esc paused. A second Enter reopened it. | feels wrong | d1e00d1 |
| Held W from Picnic to Compost in that room | Steady travel | On flat ground at 16.7 ms per frame, the ant repeatedly moved 0.378, 0.208, 0.114 units. Camera travel along the path swung 3.3× too. | feels wrong | a12dc4f · checked again on foot |
| Watched another player cross Picnic from the full map | Continuous motion | The icon stood still for 58 of 100 frames, then jumped by up to 2.50 units. | feels wrong | ad6705d · checked again |
| Watched the first crown lesson at Picnic | See the crown | The camera centered on a foot. The crown was outside the shot. | feels wrong | 971cb03 |
| Walked on the second keyboard seat | Show the assigned keys | W moved the other ant. Holding Left in the count picker walked me 10.6 units away and closed it. | feels wrong | 64aa250 |
| Placed one, switched to walking and pressed pad Start | Pause without changing orders | The ant went back to the row instead of opening the menu. | feels wrong | 45d5de6 |
| Switched to walking after losing the last spot | Explain the four exiles | “Gather ants” sent me looking for a spot I owned. I had none. The map let me send four. | feels wrong | 070dfe0 |
| Held left on the pad while choosing how many to bring | Stay on the spot | The count went from six to three and the ant walked 12 units away. | feels wrong | 6ba39d3 |
| Clicked Back or pressed B in the count picker | Cancel the order | Clicking left all six following. B jumped and left the picker open. Esc sent them back. | feels wrong | 7fe17e8 |
| Chose Wall on foot and pressed Up | Tell me where the wall will go | The words still said “this spot” while the wall went to a different foot. | feels wrong | 5ba49a5 |
| Climbed the can from the west with Y set to look down | Keep my ant visible | The can hid the ant during the climb. Its position stayed in the camera frame. | feels wrong | — Camera |
| Clicked the right stick after turning at Picnic | A smooth switch to the fixed view | In one 16.7 ms frame the view turned 103° and pitched down 30°. | feels wrong | 1b3ad5f · checked again with Y |
| Both missed in Acorn Hoops in two browsers | Explain 0–0 | Both screens just named the winner. | feels wrong | 202bc16 · checked again |
| Matched all seven picks in Three Tunnels | Explain the tie | Both players finished on 2. The first seat won without an explanation. | feels wrong | 202bc16 · checked again at 4–4 |
| Timed Three Tunnels | Four seconds to pick | The countdown still gave two seconds. Seven rounds including reveals took 19.6 s. | feels wrong | — Builder · checked again |
| Missed every throw in Acorn Hoops | Tell me how to adjust | Only the number left changed. I couldn’t tell short from wide. | feels wrong | 457aa81 · checked again |
| Read the tips for Cookie, Cap Toss, Berry and Curling | Explain the key move | Missing floor warning, best throw, who’s protected and how to charge. | small | Round 19 · checked again |
| Waited out a tied Sumo fight | Explain why the defender won | The cap shrank and both had 3 lives at 30 seconds. The result only gave the winner. | small | 202bc16 · screen only |
| Pointed at my Picnic crown in Place | Show owner and production | Got the general placement tip. Wild and rival crowns gave details. | small | ab7a0c8 |
| Stood still on the glowing Picnic foot at the start of Attack | No direction needed yet | A left arrow sent me away from the spot where Enter already worked. | small | 70cd4cf |
| Watched a human take a room turn | Show whose turn it is | Correct name, but “Hold Space Go faster” only works on bots. | small | 0feefea |
| Skipped the three room lesson lines with Enter | Start placing | The opening announcement stayed up for the unused lesson time. | small | — Room timing |
| Chose Back to lobby after winning | Return to setup | Returned to the title. | small | 3e04627 |

## Second pass on 0280615

### Round 11 · Room walking

- Hosted alone and with a second Chrome browser. Used prepared Attack turns, gathered five through the picker and logged the drawn leader, followers and camera each frame. The second browser also watched on foot. The solo opponent had a prepared route with five followers.
- At 60 Hz on flat ground between Picnic and Compost the leader and camera moved 14.00 units/s in both runs. The guest saw 13.90–14.19. The bot ran at 13.53–14.23. In the guest view the fifth follower ranged from 4.35 to 21.42 through the out-and-back turn. The column stretched and caught up. The full map skipped frames even though the nearby view was smooth.
- Held D, A and S for about 1.7 s each. The resting mouse gave 88°, 88° and 165° turns. Dragging 168 pixels during each hold turned the view 7–8°. Y and back peaked at 4.31° per frame. No single-frame cut.
- Tried a click during D, W+D, letting S go before A, Left in the count picker, Escape and resume, V away and back, switching tabs and releasing D there, and D across End turn into the other turn. Both windows reported focus loss in their respective runs. On D release I coasted 1.17 units with a guest and 1.22 alone. After 400 ms the largest remaining shift was 0.23 after Left. After 700 ms it was below 0.001 in those trials.
- Also pressed D just after clicking to send, released during the dive and tried it again during Sumo. After the fight the existing map order walked the ant about 33 units to Compost. The route ended. I did not reproduce endless movement.
- Tried 120 Hz with the frame cap removed. The forward runs delivered 66–83 fps with intervals from 2.9 to 22.4 ms. No steady 120 Hz result.

### Round 12 · All 18 fights

I started a local game and hosted alone against a bot for each game. I set up the same Attack turn with a single game in the draw, sent three from Picnic against three at Compost, played with keys, watched the result and checked the post on return. W and L are my attempts, with about a quarter second between steering decisions or after a cue. A loss does not establish that a game is unwinnable.

| Game | Solo / room | Uneven steps, solo → room | Verdict | First three seconds and play |
|---|---|---|---|---|
| Bottle Cap Sumo | L / L | bot 1 → 98% | needs work | Easy to read the rim, shove and fall. The mouse did nothing. |
| Cookie Crumble | L / L | bot 0 → 100% | needs work | The ant blends into the biscuit. Nothing in the tip warns that the floor breaks. |
| Three Tunnels | W / W | bot 23 → 86% | good | Clear prizes and directions. I could pick in time, but got 2 s instead of 4. |
| Cap Toss | L / L | cap 9 → 100% | needs work | Clear target. The tip missed that only the closest throw counts. |
| Hose Whip | L / L | arm 3 → 100% | needs work | Easy to spot the arm. Hard to see if I cleared it when it skipped past my feet. |
| Berry Fight | L / L | berry 1 → 79% | needs work | Visible sugar cover. “Protected 2” left me guessing whether I could hit blue. |
| Crumb Rush | L / L | bot 2 → 96% | needs work | Clear goal, hard to see my red ant in the pile. I lost with three still in hand. |
| Drain Climb | W / W | water 0 → 100% | good | Clear ledges and rising water. Brief overlap at the bottom, then easy to track. |
| Acorn Hoops | L / L | hoop 0 → 100% | needs work | The hoop is clear. After seven misses I still couldn’t tell short from wide. |
| Quick Draw | W / W | leaf 7 → 100% | good | The leaf and Strike! agreed. Waiting worked and the lost lives were clear. |
| Twig Roll | W / L | log 1 → 100% | needs work | Clear roll and end bands. I lost sight of red against the bark near the edge. |
| Pea Soccer | W / L | pea 2 → 100% | needs work | Goal colors make sense. The pea skips so far I lost the instant of the kick. |
| Crumb Curling | L / L | stone 0 → 100% | needs work | Clear rings. The tip left out charging. Piled stones hid whose was closer. |
| Long Jump | W / W | bot 4 → 89% | good | Unmistakable line and landing marks. “Missed the line” explained a bad jump. |
| Leaf Sprint | L / L | bot 22 → 75% | needs work | Clear lanes. By the time I reacted to Step! the best window had closed. |
| Snail Derby | W / W | bot 5 → 71% | good | Glow and Poke! made sense. I could see the lead change and won 60–58 online. |
| Bubble Pop | L / L | bubble 0 → 100% | good | Shadows told me where to jump. Easy to see a pop even when the ants crossed. |
| Tug of Worm | L / L | bot 15 → 70% | needs work | The worm and puddle are clear. Waiting for Pull! cost me the strongest pulls. |

- All 36 cameras held position, direction and field of view during play. The room arena tick repeated on 11,008 of 16,495 adjacent frames. Only two gaps exceeded 25 ms. In three consecutive frames the hose moved 0, 0, 0.249 radians, the cap 0, 0, 0.65 units and the pea 0, 1.37, 0 units.
- The percentages count three-step stretches at 16.7 ± 0.55 ms per frame where the largest movement was over three times the smallest. I tracked the bot or first listed moving object, skipped rests, round changes, tiny moves, sharp turns and jumps over 1.5 units. Starts and stops can count too. I compared every recorded image by computer and looked at selected runs frame by frame.
- Quick Draw strikes came 252–301 ms after the signal in the room. Leaf Sprint taps came 250–270 ms after Step! and scored 16–25. The Step! and Pull! labels last 11 ticks (183 ms). Other games used timed holds and repeated decisions, not a measured reaction to every hazard. Snail Derby could trigger on either player's cue.
- I won seven locally and five in rooms. The winner held Compost in 36/36. A tied Twig round said to go again. In a separate two-browser Acorn Hoops fight both saw 0–0 and Bee wins. No reason appeared. The defending colony kept one ant. I did not force a tie in each game.

### Round 13 · Accidental advance

Six separate Enter taps 120 ms apart committed five placements and started Attack. At 4× CPU slowdown, 90 ms and no delay both did it. In the fastest burst the last tap still saw a spot highlighted. After the fix the same three bursts stopped on All placed. A deliberate sixth press after 300 ms advanced. Keyboard and pad navigation both reached the next turn.

### Round 14 · Mouse controls

In a hosted Sumo fight I dragged right, moved 2.96 units, released to dash and played through to the result and Move. I also checked a click between frames and losing focus during a drag on one screen. The second seat stayed still. Cookie uses the same drag with a lunge on release.

### Round 15 · Watching the other player

Repeated the hosted walk with five following while the guest watched from the full map. In 100 moving frames there were no stops. The drawn ant moved 0.224–0.344 units per frame and the underlying position moved 0.224–0.239. The icon still eased out of its parked position at the start.

### Round 16 · Result screens

Repeated 0–0 in two Acorn Hoops browsers. Both said “Defender holds the spot” and Bee kept one. Matched seven Three Tunnels picks in Practice and saw “4–4 tie · First in play order wins”. I checked the tied lives line with a 5–5 Sumo screen fixture. Current Sumo plays to elimination so I couldn’t repeat the old timeout.

### Round 17 · Timing cues

Replayed both fights with the new “Get set” lead. Space came 251–273 ms later. Leaf Sprint went from 17–25 to 43–25 locally and 16–25 to 43–25 online. Tug of Worm went from 19–34 to 49–34 locally and 18–34 to 39–34 online. The scoring windows stayed the same.

### Round 18 · Missed shots

In hosted Acorn Hoops a 150 ms hold showed Short and 850 ms showed Long. Aiming left and holding for 550 ms showed Wide left. The bot missed wide right. I could still read the miss after the hoop moved on.

### Round 19 · First instructions

Read all four revised lines on one screen at 1100×680. Cookie warns that the floor breaks, Cap Toss says the closest throw counts, Curling explains holding and releasing, and Berry names everyone protected. The lines fit with both sets of keys.

## First pass · Played

I used keys, clicks, drags, mouse movement and a simulated pad. I also loaded late turns with specific boards, then played from there through the normal controls.

- **Rounds 1–2** — Hosted Quick, named seats, picked Silver and Bullet, joined via the link, left, returned and refreshed each browser. The host kept Start and the guest recovered their seat. Replayed the lesson and saw the crown centered.
- **Place** — In all four setups I got five ants on the full home hill, dragged one out and back, clicked, undid, poured the rest and placed on foot. With six seconds remaining the two-person games kept my placement and passed. Solo games kept waiting.
- **Rounds 3–4** — Bought a Wall, Scout, tunnel to Compost, Rush and Power-up. Saw Honeydew, the charges and the Recruit shortfall. Skipped offers. The second keyboard seat stayed put with Left held in the count picker after the fix.
- **Attack** — In each setup I changed six to five, cancelled and gathered again. I walked from Picnic to Compost and pressed Enter against wild ants and later a rival. Wild ants kept the foot. Three armies entered Sumo after a player or bot joined. Honeydew gave six starting lives.
- **Cookie** — Fought five against five in each setup. Saw controls, tiles break, lost lives, fresh rounds and results. The defenders kept 4, 5, 4 and 5 ants in the setup order above.
- **Round 5** — Played seven Three Tunnels rounds against a bot (10–12) and on one keyboard (2–2). Matching picks scored nothing.
- **Views** — Held Tab at 1280×720, 1440×900 and 1920×1080, counted 38 spots, read resources and visited all six hills. Scrolled, panned and used Z and +/−. Tried Q/E, reverse, jump, dash, Y, V, pause, Controls and resume. At speeds 1–9 a 240-pixel drag turned 7.3° to 43.6°.
- **Round 6** — Let both players stand still on one keyboard and in a room. Both lost lives near 14 and 29 seconds. Sumo ended tied after 1,800 ticks. The defender kept three. Against a bot it kept four locally and in a room.
- **Move** — In all four setups I led five uphill, leaving two at the foot and seven on the slope. Climbed and came down the can, collected crumbs, traded six for two grit and stopped at the edge at x = 167. Space sped through a bot turn. The room guest got their turn.
- **Endings** — Saw exiles return after losing every spot. Started an exile fight on foot. Played through prepared four-crown and last-turn wins in all four setups, returned through the title and started again.
- **Round 7** — Standing still in Cookie on a shared keyboard and in a room gave four defenders left after 1,028 ticks. With the mouse I placed ants, skipped Build, dragged six into Sumo and moved two to a foot after the loss.
- **Rounds 8–9** — The Wall preview changed from “here” to “Picnic south foot” and the wall landed there. Used pad A, Y, both sticks, jump, dash, right-stick click and Start. Held D-pad Left, then used B and clicked Back. All four setups ended with zero following and no jump. Hovering the home crown gave its production.
- **Round 10** — The guest saw the host’s name without the bot shortcut. A second browser left during a duel and rejoined its seat after a bot took over. Scripted orders finished two games on turns 27 and 32. In the second I clicked Back to title and reached the title screen.

## First pass · Frame checks

On the same flat path, local travel was 0.232–0.234 units per frame. Five consecutive room frames moved 0.207, 0.429, 0.236, 0.130 and 0.071 units at 16.6–16.8 ms each. Both room setups jerked.

I compared recorded frames by computer and inspected selected sequences and screenshots by eye. Across saved traces, the camera held still in 26,858 adjacent duel frame comparisons. Some traces overlap.

## First pass · Could not check

- Only Sumo and Cookie are in the draw at b151458. Three Tunnels is local Practice only. The other 33 listed games are unavailable.
- I did not reach Cookie’s 120-second cutoff, verify an exact simultaneous fall or get a Sumo timeout against a bot.
- Chrome did not lock the pointer. Mouse-only play stopped at Sumo. I did not finish a fresh match using each input alone at every size, or inspect every frame of every action by eye.
