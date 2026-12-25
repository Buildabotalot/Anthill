# Ant Hill play checks

Started on qa at b151458. Headless Chrome, real controls, local server on 8795 and 8799. Open rows have no fix yet.

| What I did | Expected | What happened | How bad | Fix |
|---|---|---|---|---|
| Gathered on Picnic in a two-browser room | Pick a count, Esc cancels | The first press skipped the count. Left did nothing and Esc paused. A second Enter reopened it. | feels wrong | d1e00d1 |
| Held W from Picnic to Compost in that room | Steady travel | On flat ground at 16.7 ms per frame, the ant repeatedly moved 0.378, 0.208, 0.114 units. Camera travel along the path swung 3.3× too. | feels wrong | Claude, room motion |
| Watched the first crown lesson at Picnic | See the crown | The camera centered on a foot. The crown was outside the shot. | feels wrong | This commit |
| Walked on the second keyboard seat | Show the assigned keys | Arrows moved Steel blue, but its hint said WASD. | feels wrong | Open |
| Stood still on the glowing Picnic foot at the start of Attack | No direction needed yet | A left arrow sent me away from the spot where Enter already worked. | small | Open |
| Skipped the three room lesson lines with Enter | Start placing | The opening announcement stayed up for the unused lesson time. | small | Open |

## Played

- Round 1, two browsers at 1280×720 and 1440×900, four colonies. Hosted Quick, typed names, picked Silver and Bullet, followed the room link, left and returned, refreshed the host and later the guest. The host kept Start and the guest regained their seat.
- Held Enter to place five. Gathered, walked to Compost, pressed Enter there and fought wild ants in Sumo. Saw the five lives fall to zero, the lost ant reported and the foot stay wild.

- Round 2, solo local, shared keyboard, solo room and two browsers. Dragged one ant to Picnic and back, clicked, undid, used Place all and placed the last ant on foot. Changed six to five, cancelled, gathered again and led five to Compost. The five died in Sumo and the wild ant kept the foot.
- The local ant and camera moved 0.232–0.234 units per 60 Hz frame along the same flat stretch. Both room setups jerked. The solo host clock stayed at 120. Holding Space sped through the bot to round two. The room guest got the next turn.

- Repeated the lesson with the fix. The Sandbox crown filled the middle of the picture.

## Still to check

Other controls, more turns, builds, fights and endings. Only Sumo and Cookie are in the draw here. Three Tunnels is Practice only.
