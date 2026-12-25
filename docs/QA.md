# Ant Hill play checks

Started on qa at b151458. Headless Chrome on 8795 and 8799 with Playwright. The four setups are solo against bots, shared keyboard, solo host and two browsers. A dash means the issue is still open.

| What I did | Expected | What happened | How bad | Fix |
|---|---|---|---|---|
| Tried to play Sumo with only the mouse | Move and dash | Clicks and drags did neither. Only keyboard controls appeared. | stops play | 8c4fb0c / f482116 · checked again |
| Played all 18 fights against a bot in hosted games | Smooth motion | At 60 Hz, objects often held still twice then jumped. The hose skipped 0.249 radians. See round 12. | feels wrong | b33714a · checked again in pairs, see round 21 |
| Steered my own ant in Sumo | Smooth motion on both screens | About half my samples still varied by over 3×. Red had 51% on host, blue 53% on guest. | feels wrong | — Room |
| Watched Sumo and Cookie restart | Reset once | The other ant slid one way and back by up to 1.60 units per frame. | feels wrong | — Room |
| Watched red after a soccer goal | One clean kickoff | Red froze halfway back and jumped 3.22 units. | feels wrong | — Room |
| Lost a life on Twig and ended Sumo | Follow the fall | One frame moved the ant 1.51 units on Twig and 1.06 on Sumo. | feels wrong | — Room |
| Pressed N after fighting wild ants | Explain the remaining fight | “One duel every turn” sounded like I had already used it. Only rival fights count. | feels wrong | c0a763b · checked again |
| Defended twice on the bot’s turn | See which spot changed hands | In the room, Tug ended and Crumb Rush started without a map prompt in between. | feels wrong | fed04ed · checked again |
| Won the last sprint and lost the match | Explain the winner | The game went from “Hold 4 crowns” to 33–5 in points. | feels wrong | cefdd4d · checked again |
| Reacted to Step! and Pull! after 250 ms | Time to hit the strongest move | Both signals disappeared in 183 ms. I lost 16–25 and 18–34 online. | feels wrong | d1227fd · checked again |
| Tapped Enter six times for five ants | Leave time to undo | The sixth press jumped to Attack, even with a spot still highlighted. | feels wrong | 4299dc8 · checked again |
| Tracked red in Cookie, Twig Roll and Crumb Rush | Find my ant quickly | Red disappeared against the bark, biscuit and crumb pile. | feels wrong | 3908b97 · checked again |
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
| Clicked the right stick after turning at Picnic | A smooth switch to the fixed view | In one 16.7 ms frame the view turned 103° and pitched down 30°. | feels wrong | 1b3ad5f · checked again with Y |
| Both missed in Acorn Hoops in two browsers | Explain 0–0 | Both screens just named the winner. | feels wrong | 202bc16 · checked again |
| Matched all seven picks in Three Tunnels | Explain the tie | Both players finished on 2. The first seat won without an explanation. | feels wrong | 202bc16 · checked again at 4–4 |
| Timed Three Tunnels | Four seconds to pick | The countdown still gave two seconds. Seven rounds including reveals took 19.6 s. | feels wrong | 91cffa6 · checked again at 4 s |
| Reached 35 s in Drain Climb in two browsers | Keep the rim above water | Water passed the rim at 24.7 s, then reached 30.2 against a rim at 16. Both finished on 0. | feels wrong | — Builder · checked again, still floods |
| Watched a close Cap Toss in two browsers | See the lead | Both corners showed 44. The result gave the host 44.1–44. | feels wrong | b4410f6 · checked again |
| Missed every throw in Acorn Hoops | Tell me how to adjust | Only the number left changed. I couldn’t tell short from wide. | feels wrong | 457aa81 · checked again |
| Sent six ants into my first fight | Explain the five lives | I couldn’t tell why the extras mattered or why Soccer started 4–0. | small | 4b3a6ee · checked again |
| Missed my last hoop shot | Tell me where it went | “Aim left” appeared beside “0 left” on the result. | small | 14bb994 · checked again |
| Finished Snail Derby | Show the final score | Both players were told to poke after the race ended. | small | 14bb994 · checked again |
| Read the tips for Cookie, Cap Toss, Berry and Curling | Explain the key move | Missing floor warning, best throw, who’s protected and how to charge. | small | 9819a77 · checked again |
| Waited out a tied Sumo fight | Explain why the defender won | The cap shrank and both had 3 lives at 30 seconds. The result only gave the winner. | small | 202bc16 · screen only |
| Pointed at my Picnic crown in Place | Show owner and production | Got the general placement tip. Wild and rival crowns gave details. | small | ab7a0c8 |
| Stood still on the glowing Picnic foot at the start of Attack | No direction needed yet | A left arrow sent me away from the spot where Enter already worked. | small | 70cd4cf |
| Watched a human take a room turn | Show whose turn it is | Correct name, but “Hold Space Go faster” only works on bots. | small | 0feefea |
| Climbed the can from the west with Y set to look down | Keep my ant visible | I mistook the ant at the label edge for a hidden ant. The replay showed it throughout. | small | Checked again · no fix needed |
| Skipped the three room lesson lines with Enter | Start placing | After the last Enter it still took 9.62 s to get a placement target. | small | d6710b0 · checked again, countdown only |
| Chose Back to lobby after winning | Return to setup | Returned to the title. | small | 3e04627 |

## Third pass on 4991a85

### Round 21 · Two live browsers

I hosted on 8795, joined as Bee in a second Chrome and played both seats in real time. Each prepared attack sent three from Picnic against three at Compost. I used the same three-step test as round 12 on the positions handed to the renderer. Each pair below is the percent of uneven samples before and after b33714a. Lower is better. The wins come from round 23. Blue is the guest’s ant on **both** screens. The old pair is from round 20, printed in the round 12 table.

| Game and target | Host % | Guest % | My wins vs bot | Verdict | What stood out |
|---|---|---|---|---|---|
| Bottle Cap Sumo · blue | 89 → 5 | 58 → 53 | 1/3 | needs work | After a shove off the rim the other ant slid back and forth during the restart. |
| Cookie Crumble · blue | 91 → 4 | 53 → 50 | 0/3 | needs work | I could follow my marker as the floor broke. My rival zigzagged across the new biscuit. |
| Three Tunnels · blue | 85 → 16 | 67 → 66 | 3/3 | good | Four seconds gave me time to compare prizes. Both screens explained the 4–4 tie. |
| Cap Toss · cap | 100 → 14 | 100 → 14 | 1/3 | good | I could see my best mark and tell 41.82 from 40.99. |
| Hose Whip · arm | 100 → 2 | 100 → 2 | 1/3 | good | I could watch the hose pass under my feet and time the next jump. |
| Berry Fight · berry | 82 → 24 | 90 → 18 | 3/3 | needs work | I knew when protection ended. After 30 seconds of throws we both still had five lives. |
| Crumb Rush · blue | 96 → 3 | 50 → 50 | 0/3 | good | I could find my ant in the pile and see which three crumbs never made it home. |
| Drain Climb · water | 100 → 0 | 100 → 0 | 3/3 | drop it | Water hid the last ledge with ten seconds still to play. |
| Acorn Hoops · hoop | 100 → 1 | 100 → 1 | 0/3 | good | The moving hoop was easy to follow. “Wide right · Aim left” gave me my next shot. |
| Quick Draw · leaf | 100 → 6 | 100 → 5 | 2/3 | good | An early tap cost a life. Waiting for the drop made the choice clear. |
| Twig Roll · log | 100 → 1 | 100 → 4 | 0/3 | needs work | The arrows helped. Blue jumped 1.51 units in the frame it lost a life. |
| Pea Soccer · pea | 100 → 13 | 100 → 13 | 0/3 | needs work | The ball reset cleanly. Red stopped halfway back to kickoff on the guest screen. |
| Crumb Curling · stone | 100 → 5 | 100 → 5 | 1/3 | good | I saw why Bee won by one. The closest stone and the charge instructions helped. |
| Long Jump · blue | 85 → 8 | 52 → 58 | 3/3 | good | The line and best mark made the goal clear. Both screens explained 120–120. |
| Leaf Sprint · blue | 75 → 16 | 53 → 64 | 3/3 | good | I had time to react to Step! and saw the gap open with each tap. |
| Snail Derby · blue | 68 → 8 | 47 → 46 | 2/3 | good | The glow told me when to poke. The prompt now clears when the race ends. |
| Bubble Pop · bubble | 100 → 0 | 100 → 0 | 0/3 | good | The shadow gave me a place to aim even when the ants crossed. |
| Tug of Worm · blue | 68 → 14 | 59 → 64 | 3/3 | good | The pull cue and tight rope made it easy to judge a hit. |

**Most fun** were Hose Whip for the close calls, Cookie Crumble for the split-second choice of where to land and Crumb Rush for the risk of running home with a full load.

**Least fun** were Drain Climb for the submerged finish, Berry Fight for a long stretch without a hit and Three Tunnels for the wait when we kept picking the same lane.

- Cameras held still through briefing, play and result on both screens. Both browsers agreed on the winner and who held Compost in 18/18. Quick Draw took a second fight for a measurable drop because the guest kept striking early.
- The displayed tick repeated 90 times in 20,594 adjacent frames on the host and 82 in 20,593 on the guest. Round 20 had 12,624 of 18,919 and 12,623 of 18,918. Only four new frame gaps exceeded 25 ms. Sumo red on its own screen went from 49% uneven to 51%, but on the guest’s from 91% to 4%. The change helped most when watching someone else. The pea had only 32 qualifying samples per side. Switching from one throw to another can inflate the berry figure.
- I compared consecutive images by computer, then stepped through selected losses, restarts, the goal and results. I checked 32 life losses, 27 round resets, one kickoff and 18 endings on each screen, including the jumps the table excludes. At Sumo tick 718 blue’s distance from center went 1.17, 2.39, 2.99, 1.88 while the players were waiting. On Cookie’s new floor red moved 1.60 units, reversed 0.80 and reversed again.
- The soccer goal moved the ball 0.28 units, then put it back at midfield in one frame after the pause. On the guest screen red moved 3.36 units, froze for three frames and jumped 3.22 more. When Sumo ended on that screen red fell 1.06 units in one frame after steps of about 0.21. The result poses then held still. The Cap Toss position changed by 6.35 at the result, but that cap was hidden.

### Round 22 · Mouse only

Played a full Sumo and Cookie fight on one screen and again as a solo host. From the attack through the return to the map I used only left holds, drags and short clicks. All four recordings had zero key presses during the fight. I typed the room name before starting.

| First hold and release | Local travel | Room travel | First separate click |
|---|---|---|---|
| Sumo | 3.52 units | 3.27 units | Dash on the next frame in both |
| Cookie | 1.56 units | 1.94 units | Lunge on the next frame in both |

The tips explained both gestures. Letting go after the drag didn’t fire a move. I lost all four attacks and the map reported three ants lost each time.

### Round 23 · A quarter second to react

I won **26 of 54**, drew 2 and lost 26. I beat the bot at least once in **12 of 18** games. The table in round 21 gives the wins for each.

- Played three live Practice games apiece, Fire ant versus Steel blue, five lives each, seeds 17, 41 and 83. A Playwright script read positions and cues from the displayed game and used real keys. It chose inputs from observations 250–269 ms old. Holds and releases used planned timings. Exact positions help aiming, so these runs tell us what was possible with the delay. They can’t predict a new player’s odds.
- Quick Draw strikes came 250–267 ms after the cue. All 39 Step! and 45 Pull! reactions fell between 250 and 269 ms. I scored 43 on all three sprints and 49 on all three pulls. Snail Derby used only my own Poke! prompt.
- No wins on Cookie or Twig, including two 0–5 losses on each. I lost Crumb Rush by 4–6 and Bubble Pop by 2–8. The two draws were Hoops 10–10 and Soccer 7–7. Three tries leave plenty of room for better steering.
- Taking the biggest prize won all three tunnel games. Aiming at the rival’s last position beat the Berry bot three times. Following the next ledge got me to the rim in 8.6–11.8 seconds, well before the water problem in the longer room fight.

### Round 24 · First matches

I started from the title with the lesson enabled and chose Quick, two colonies, one bot. I followed the highlighted choices with Enter, used V to get back to the map, recruited when offered, stopped attacking with N and held Space to speed up bot turns. These were complete matches without prepared positions. I’m describing my own first-time reading of the screens.

- Local, 10 turns and 11 fights. I won the last sprint 41–32 and immediately lost the match 5–33. I’d been watching the crowns and had no idea how the points were calculated. Back to title worked.
- Room, 10 turns and 11 fights as host. After the lesson I pressed Enter again on “Your turn”. It still took 7.1 seconds from the first turn banner to placing. A 7–7 curling tie went to the wild defenders with a reason. Steel blue won the match 35–0. I got back to the title.
- The first Attack dropped me behind my ant. For a moment I thought I’d sent it. “0 following” and the V hint got me back to the highlighted target. Why did sending six give me five lives? Later I started Soccer 4–0 before kicking the ball. I had to look up the head start.
- After winning Soccer against wild ants I pressed N. “You get one duel every turn” sounded like I’d missed a fight. The unused fight was against a rival. On the bot’s turn I sometimes went straight from one defense into another with no chance to see which post had changed hands.
- Hoops told me to aim left when I had no shots left. In separate Snail Derby trials the corners still offered another poke. Both prompts came too late.

### Round 25 · Checked again

- Fresh room, skipped the three lessons. I saw “Placing starts in 9 s”, then 7, then the five ants. Skipping leaves the shared start time unchanged. I read the countdown in screenshots because the raw canvas recording omitted the text and went black between redraws on this static view.
- On the first local target, Send 6 now came with “up to 5 lives or a head start”. I used prepared turns to check the one- and two-fight warnings, the final round, a points win and a crown win. The last two showed different reasons. I didn’t force a points tie.
- Hosted two more attacks with a bot. Snail Derby ended 60–58 with no instruction to poke. The result said “Compost Heap east foot · 1 ant”. Hoops ended 0–14 with “Short” and three ants at that foot. The aim advice disappeared. I saw the spot and survivor count in the results before returning to the map.
- Chrome smoke, Practice, four keyboard playthroughs and 242 automated tests passed. The separate online regression printed success after reconnect and turn 27. The Node runner stayed open after both browsers exited, so I stopped that process. The live room checks used the local server.

## Second pass on 0280615

The builder fixed some of the same rows at the same time. Where both did, the merged game keeps the builder's version: hold the mouse to move and click to dash in Sumo, one marker over your own ant, “Step!” and “Pull!” shown a quarter second early, and one line that explains a tie. Cookie Crumble has the same mouse control.

### Round 11 · Room walking

- Hosted alone and with a second Chrome browser. Used prepared Attack turns, gathered five through the picker and logged the drawn leader, followers and camera each frame. The second browser also watched on foot. The solo opponent had a prepared route with five followers.
- At 60 Hz on flat ground between Picnic and Compost the leader and camera moved 14.00 units/s in both runs. The guest saw 13.90–14.19. The bot ran at 13.53–14.23. In the guest view the fifth follower ranged from 4.35 to 21.42 through the out-and-back turn. The column stretched and caught up. The full map skipped frames even though the nearby view was smooth.
- Held D, A and S for about 1.7 s each. The resting mouse gave 88°, 88° and 165° turns. Dragging 168 pixels during each hold turned the view 7–8°. Y and back peaked at 4.31° per frame. No single-frame cut.
- Tried a click during D, W+D, letting S go before A, Left in the count picker, Escape and resume, V away and back, switching tabs and releasing D there, and D across End turn into the other turn. Both windows reported focus loss in their respective runs. On D release I coasted 1.17 units with a guest and 1.22 alone. After 400 ms the largest remaining shift was 0.23 after Left. After 700 ms it was below 0.001 in those trials.
- Also pressed D just after clicking to send, released during the dive and tried it again during Sumo. After the fight the existing map order walked the ant about 33 units to Compost. The route ended. I did not reproduce endless movement.
- Tried 120 Hz with the frame cap removed. The forward runs delivered 66–83 fps with intervals from 2.9 to 22.4 ms. No steady 120 Hz result.

### Round 12 · All 18 fights

I started a local game and hosted alone against a bot for each game. I set up the same Attack turn with a single game in the draw, sent three from Picnic against three at Compost, played with keys, watched the result and checked the post on return. W and L are my attempts, with about a quarter second between steering decisions or after a cue. A loss does not establish that a game is unwinnable. The two-player columns come from round 20.

| Game | Solo / room | Uneven %, solo → room | Two players %, shared / host / guest | Verdict | First three seconds and play |
|---|---|---|---|---|---|
| Bottle Cap Sumo | L / L | blue 1 → 98 | 3 / 89 / 58 | needs work | Easy to read the rim, shove and fall. The mouse did nothing. |
| Cookie Crumble | L / L | blue 0 → 100 | 3 / 91 / 53 | needs work | The ant blends into the biscuit. Nothing in the tip warns that the floor breaks. |
| Three Tunnels | W / W | blue 23 → 86 | 20 / 85 / 67 | good | Clear prizes and directions. I could pick in time, but got 2 s instead of 4. |
| Cap Toss | L / L | cap 9 → 100 | 4 / 100 / 100 | needs work | Clear target. The tip missed that only the closest throw counts. |
| Hose Whip | L / L | arm 3 → 100 | 3 / 100 / 100 | needs work | Easy to spot the arm. Hard to see if I cleared it when it skipped past my feet. |
| Berry Fight | L / L | berry 1 → 79 | 1 / 82 / 90 | needs work | Visible sugar cover. “Protected 2” left me guessing whether I could hit blue. |
| Crumb Rush | L / L | blue 2 → 96 | 5 / 96 / 50 | needs work | Clear goal, hard to see my red ant in the pile. I lost with three still in hand. |
| Drain Climb | W / W | water 0 → 100 | 0 / 100 / 100 | needs work | Easy ledges to see, but the water covered the rim 10 s before time in a pair. |
| Acorn Hoops | L / L | hoop 0 → 100 | 1 / 100 / 100 | needs work | The hoop is clear. After seven misses I still couldn’t tell short from wide. |
| Quick Draw | W / W | leaf 7 → 100 | 6 / 100 / 100 | good | The leaf and Strike! agreed. Waiting worked and the lost lives were clear. |
| Twig Roll | W / L | log 1 → 100 | 0 / 100 / 100 | needs work | Clear roll and end bands. I lost sight of red against the bark near the edge. |
| Pea Soccer | W / L | pea 2 → 100 | 13 / 100 / 100 | needs work | Goal colors make sense. The pea skips so far I lost the instant of the kick. |
| Crumb Curling | L / L | stone 0 → 100 | 0 / 100 / 100 | needs work | Clear rings. The tip left out charging. Piled stones hid whose was closer. |
| Long Jump | W / W | blue 4 → 89 | 3 / 85 / 52 | good | Unmistakable line and landing marks. “Missed the line” explained a bad jump. |
| Leaf Sprint | L / L | blue 22 → 75 | 18 / 75 / 53 | needs work | Clear lanes. By the time I reacted to Step! the best window had closed. |
| Snail Derby | W / W | blue 5 → 71 | 10 / 68 / 47 | good | Glow and Poke! made sense. I could see the lead change and won 60–58 online. |
| Bubble Pop | L / L | bubble 0 → 100 | 5 / 100 / 100 | good | Shadows told me where to jump. Easy to see a pop even when the ants crossed. |
| Tug of Worm | L / L | blue 15 → 70 | 12 / 68 / 59 | needs work | The worm and puddle are clear. Waiting for Pull! cost me the strongest pulls. |

- In all 36 bot fights the camera held position, direction and field of view during play. The room arena tick repeated on 11,008 of 16,495 adjacent frames. Only two gaps exceeded 25 ms. In three consecutive steps the hose moved 0, 0, 0.249 radians, the cap 0, 0, 0.65 units and the pea 0, 1.37, 0 units.
- Verdicts describe play before the fixes below. The percentages count three-step stretches at 16.7 ± 0.55 ms per frame where the largest movement was over three times the smallest. I tracked the blue ant or the first drawn object of the kind named, skipped rests, round changes, tiny moves, sharp turns and jumps over 1.5 units. Starts and stops can count too. I compared every recorded image by computer and looked at selected runs frame by frame.
- Quick Draw strikes came 252–301 ms after the signal in the room. Leaf Sprint taps came 250–270 ms after Step! and scored 16–25. The Step! and Pull! labels last 11 ticks (183 ms). Other games used timed holds and repeated decisions, not a measured reaction to every hazard. Snail Derby could trigger on either player's cue.
- I won seven locally and five in rooms before the fixes. The winner held Compost in 36/36. A tied Twig round said to go again. In a separate two-browser Acorn Hoops fight both saw 0–0 and Bee wins. No reason appeared. The defending colony kept one ant. I did not force a tie in each game.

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

### Round 20 · Two players and final checks

- Played each fight with a host and guest in separate browsers and again on WASD and arrows. I operated both seats. Both browsers agreed on the winner and post count in 18/18. The shared screen also gave the post to the winner in 18/18. The cameras held still.
- The arena tick repeated in 0 of 18,590 adjacent frames on one keyboard, 12,624 of 18,919 on the host and 12,623 of 18,918 on the guest. Both room players saw the other ant move unevenly. In Sumo, red varied by over 3× in 49% of samples on its own screen and 91% on the guest’s. Blue did so in 58% on its own screen and 89% on the host’s.
- Both setups explained the 4–4 tunnel tie and 5–5 Berry timeout. Water rose past the Drain rim with 10.3 s still to play. We could still jump underwater. The room ended 0–0, the shared game 6–4. Both Cap Toss browsers showed the exact 42.75–40.57 after the fix.
- Replayed the west climb with Y on. The ant stayed in frame and the can wall and lid blocked the line to its center in 0 of 398 frames. Skipping the room tour still left a wait. Keyboard and pad navigation passed with Chrome slowed 4×.
- In Practice the new markers followed my ant on the log, cookie and picnic cloth. Both keyboard seats got a marker. Replayed all three in rooms against a bot. I could see the marker in the crumb pile and on the cookie. On the log it cleared when I fell.

### Limits of this pass

One operator drove both seats on this computer. I used local rooms and prepared turns. I did not test internet latency, a steady 120 Hz display, every tie or every combination of input and screen size. The win column records attempts, not balance odds. I used real key events with scripted timing and position readings, so these are not independent first-time player trials.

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
