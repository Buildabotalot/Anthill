# Ant Hill play checks

Started on qa at b151458. Headless Chrome on 8795 and 8799 with Playwright. The four setups are solo against bots, shared keyboard, solo host and two browsers. A dash means the issue is still open.

| What I did | Expected | What happened | How bad | Fix |
|---|---|---|---|---|
| Tried to play Sumo with only the mouse | Move and dash | Clicks and drags did neither. Only keyboard controls appeared. | stops play | — Mini games |
| Gathered on Picnic in a two-browser room | Pick a count, Esc cancels | The first press skipped the count. Left did nothing and Esc paused. A second Enter reopened it. | feels wrong | d1e00d1 |
| Held W from Picnic to Compost in that room | Steady travel | On flat ground at 16.7 ms per frame, the ant repeatedly moved 0.378, 0.208, 0.114 units. Camera travel along the path swung 3.3× too. | feels wrong | — Claude, room motion |
| Watched the first crown lesson at Picnic | See the crown | The camera centered on a foot. The crown was outside the shot. | feels wrong | 971cb03 |
| Walked on the second keyboard seat | Show the assigned keys | W moved the other ant. Holding Left in the count picker walked me 10.6 units away and closed it. | feels wrong | 64aa250 |
| Placed one, switched to walking and pressed pad Start | Pause without changing orders | The ant went back to the row instead of opening the menu. | feels wrong | 45d5de6 |
| Switched to walking after losing the last spot | Explain the four exiles | “Gather ants” sent me looking for a spot I owned. I had none. The map let me send four. | feels wrong | 070dfe0 |
| Held left on the pad while choosing how many to bring | Stay on the spot | The count went from six to three and the ant walked 12 units away. | feels wrong | 6ba39d3 |
| Clicked Back or pressed B in the count picker | Cancel the order | Clicking left all six following. B jumped and left the picker open. Esc sent them back. | feels wrong | 7fe17e8 |
| Chose Wall on foot and pressed Up | Tell me where the wall will go | The words still said “this spot” while the wall went to a different foot. | feels wrong | 5ba49a5 |
| Climbed the can from the west with Y set to look down | Keep my ant visible | The can hid the ant during the climb. Its position stayed in the camera frame. | feels wrong | — Camera |
| Clicked the right stick after turning at Picnic | A smooth switch to the fixed view | In one 16.7 ms frame the view turned 103° and pitched down 30°. | feels wrong | — Claude, camera |
| Matched all seven picks in Three Tunnels | Explain the tie | Both players finished on 2. The first seat won without an explanation. | feels wrong | — Mini games |
| Timed Three Tunnels | Four seconds to pick | The countdown gave two seconds. Seven rounds including reveals took 19.6 s. | feels wrong | — Mini games |
| Waited out a tied Sumo fight | Explain why the defender won | The cap shrank and both had 3 lives at 30 seconds. The result only gave the winner. | small | — Mini games |
| Pointed at my Picnic crown in Place | Show owner and production | Got the general placement tip. Wild and rival crowns gave details. | small | This commit |
| Stood still on the glowing Picnic foot at the start of Attack | No direction needed yet | A left arrow sent me away from the spot where Enter already worked. | small | 70cd4cf |
| Watched a human take a room turn | Show whose turn it is | Correct name, but “Hold Space Go faster” only works on bots. | small | — |
| Skipped the three room lesson lines with Enter | Start placing | The opening announcement stayed up for the unused lesson time. | small | — |
| Chose Back to lobby after winning | Return to setup | Returned to the title. | small | — |

## Played

Used real keys, mouse input and a simulated pad. After the opening games I also loaded prepared boards for late turns, then played them through the UI.

- Round 1, two browsers at 1280×720 and 1440×900, four colonies. Hosted Quick, typed names, picked Silver and Bullet, followed the room link, left and returned, refreshed the host and later the guest. The host kept Start and the guest regained their seat.
- Held Enter to place five. Gathered, walked to Compost, pressed Enter there and fought wild ants in Sumo. Saw the five lives fall to zero, the lost ant reported and the foot stay wild.

- Round 2, solo local, shared keyboard, solo room and two browsers. Dragged one ant to Picnic and back, clicked, undid, used Place all and placed the last ant on foot. Changed six to five, cancelled, gathered again and led five to Compost. The five died in Sumo and the wild ant kept the foot.
- The local ant and camera moved 0.232–0.234 units per 60 Hz frame along the same flat stretch. Both room setups jerked. The solo host clock stayed at 120. Holding Space sped through the bot to round two. The room guest got the next turn.

- Repeated the lesson with the fix. The Sandbox crown filled the middle of the picture.

### Round 3

- Bought Wall on the second Picnic foot, a Scout and a tunnel to Compost. The previews and charges matched. Using the last sugar removed Rush and Power-up, and the game named the Recruit shortfall.
- With six seconds left, placed one on Picnic. The two-person setups kept it and passed the turn. Both solo games kept waiting.
- Ended Move with the next colony holding four crowns and saw that colony win. Also reached the points screen at the last turn. Returned through the title and started again.
- On a simulated pad used A to place, Y to switch, both sticks, jump, dash and right-stick click. Climbed the can and traded six crumbs for two grit using the keyboard and mouse.

### Round 4

- Before the shared keyboard fix, I stood on Woodpile, gathered and held Left for one second. The ant moved from (−72, 66) to (−80, 73). After the fix the same hold left the ant at (−72, 66) with the picker open.
- With enough sugar I bought Rush and Power-up, got Honeydew, skipped the remaining offers and regrouped with arrows and Enter.
- In all four setups, attacked the Compost foot from Picnic with five against five. Cookie showed the controls, fallen tiles, lost lives, fresh rounds and the winner. The defenders kept 4, 5, 4 and 5 ants respectively in local solo, shared, solo host and two browsers. No camera movement in 3,581 duel frames.
- Selected Honeydew in the pile-on window. Saw six starting lives and three armies in Sumo. Joined from the shared keyboard’s second seat and a separate browser. A bot joined in solo games.

### Round 5

- Played all seven Three Tunnels rounds against a bot (10–12) and on one keyboard (2–2). Shared picks paid nothing. The camera held still.
- On all four setups, a 240-pixel drag turned the view 7.3° to 43.6° across the nine speeds. Headless Chrome did not lock the pointer.
- Used Tab at 1280×720, 1440×900 and 1920×1080. Counted 38 spots, read the resources and visited all six hills. Scrolled, panned, used Z and held plus and minus. Tried Q, E, back, jump, dash, Y, V, pause, Controls and resume.
- Placed and skipped Build by clicking. Switched back to the map, dragged six into a fight and two from crown to foot in Move. The foot went from one to three.

### Round 6

- Led five from Picnic to a rival at Compost in all four setups. Enter opened the promised five-on-five fight. The bot kept four ants both locally and in a room.
- Let both players stand still on a shared keyboard and in a room. Both lost lives near 14 and 29 seconds. Both fights lasted 1,800 ticks and the defender kept three.
- Watched a bot attack as exiles. On the second keyboard seat and as a guest I saw the new four-exile prompt and attacked. In a separate browser check I started the fight from the foot.
- In the two-browser walk, five consecutive frames on flat ground moved the ant 0.207, 0.429, 0.236, 0.130 and 0.071 units. No missed frame explained the swing.
- On foot in all four setups I picked the second Picnic foot for Wall. I moved five uphill, leaving two at the foot and seven on the slope. I climbed and came down the can, picked up crumbs and stopped at the edge at x = 167.

### Round 7

- Tried for simultaneous falls in Cookie with both people standing still, locally and in a room. Both matches ended at tick 1,028 with four defenders left. I could not confirm an exact tie.
- Repeated the solo room mouse run through the end of Move. A six-ant drag started Sumo, the wild ants kept the spot, and a two-ant drag moved the Picnic foot from one to three.

### Round 8

- Saw “Wall (here)” change to “Wall (Picnic south foot)” before buying. The wall landed on the second foot.
- Held the D-pad left again locally and in a room. The count dropped to one, the picker stayed open and the ant stayed at (72, −66). Pressing B jumped from height 6 to 8 in both.

### Round 9

- In each setup I clicked Back with six following, then pressed B with one. Both returned the followers and left the ant on the foot at height 6.
- Hovered the home crown during Place and read its production. All five ants were still available.

## Still to check

Only Sumo and Cookie are in the draw at b151458. Three Tunnels is Practice only. The other 33 listed games are unavailable. I have not reached Cookie’s 120-second limit.
