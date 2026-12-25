# Ant Hill play checks

Started on qa at b151458. Headless Chrome, real controls, local server on 8795 and 8799. Open rows have no fix yet.

| What I did | Expected | What happened | How bad | Fix |
|---|---|---|---|---|
| Tried to play Sumo with only the mouse | Move and dash | Clicks and drags did neither. Only keyboard controls appeared. | stops play | Mini games |
| Gathered on Picnic in a two-browser room | Pick a count, Esc cancels | The first press skipped the count. Left did nothing and Esc paused. A second Enter reopened it. | feels wrong | d1e00d1 |
| Held W from Picnic to Compost in that room | Steady travel | On flat ground at 16.7 ms per frame, the ant repeatedly moved 0.378, 0.208, 0.114 units. Camera travel along the path swung 3.3× too. | feels wrong | Claude, room motion |
| Watched the first crown lesson at Picnic | See the crown | The camera centered on a foot. The crown was outside the shot. | feels wrong | 971cb03 |
| Walked on the second keyboard seat | Show the assigned keys | W moved the other ant. Holding Left in the count picker walked me 10.6 units away and closed it. | feels wrong | 64aa250 |
| Placed one, switched to walking and pressed pad Start | Pause without changing orders | The ant went back to the row instead of opening the menu. | feels wrong | 45d5de6 |
| Switched to walking after losing the last spot | Explain the four exiles | “Gather ants” sent me looking for a spot I owned. I had none. The map let me send four. | feels wrong | This commit |
| Clicked the right stick after turning at Picnic | A smooth switch to the fixed view | In one 16.7 ms frame the view turned 103° and pitched down 30°. | feels wrong | Claude, camera |
| Matched all seven picks in Three Tunnels | Explain the tie | Both players finished on 2. The first seat won without an explanation. | feels wrong | Mini games |
| Timed Three Tunnels | Four seconds to pick | The countdown gave two seconds. Seven rounds including reveals took 19.6 s. | feels wrong | Mini games |
| Pointed at my Picnic crown in Place | Show owner and production | Got the general placement tip. Wild and rival crowns gave details. | small | Open |
| Stood still on the glowing Picnic foot at the start of Attack | No direction needed yet | A left arrow sent me away from the spot where Enter already worked. | small | Open |
| Skipped the three room lesson lines with Enter | Start placing | The opening announcement stayed up for the unused lesson time. | small | Open |
| Chose Back to lobby after winning | Return to setup | Returned to the title. | small | Open |

## Played

- Round 1, two browsers at 1280×720 and 1440×900, four colonies. Hosted Quick, typed names, picked Silver and Bullet, followed the room link, left and returned, refreshed the host and later the guest. The host kept Start and the guest regained their seat.
- Held Enter to place five. Gathered, walked to Compost, pressed Enter there and fought wild ants in Sumo. Saw the five lives fall to zero, the lost ant reported and the foot stay wild.

- Round 2, solo local, shared keyboard, solo room and two browsers. Dragged one ant to Picnic and back, clicked, undid, used Place all and placed the last ant on foot. Changed six to five, cancelled, gathered again and led five to Compost. The five died in Sumo and the wild ant kept the foot.
- The local ant and camera moved 0.232–0.234 units per 60 Hz frame along the same flat stretch. Both room setups jerked. The solo host clock stayed at 120. Holding Space sped through the bot to round two. The room guest got the next turn.

- Repeated the lesson with the fix. The Sandbox crown filled the middle of the picture.

### Round 3

Repeated in all four setups from prepared late-turn boards and used normal controls throughout.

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

## Still to check

More time limit and tie checks. Only Sumo and Cookie are in the draw here. Three Tunnels is Practice only.
