# Ant Hill play checks

Started on qa at b151458. Headless Chrome on 8795 and 8799 with Playwright. The four setups are solo against bots, shared keyboard, solo host and two browsers. A dash means the issue is still open.

| What I did | Expected | What happened | How bad | Fix |
|---|---|---|---|---|
| Tried to play Sumo with only the mouse | Move and dash | Clicks and drags did neither. Only keyboard controls appeared. | stops play | — Mini games |
| Gathered on Picnic in a two-browser room | Pick a count, Esc cancels | The first press skipped the count. Left did nothing and Esc paused. A second Enter reopened it. | feels wrong | d1e00d1 |
| Held W from Picnic to Compost in that room | Steady travel | On flat ground at 16.7 ms per frame, the ant repeatedly moved 0.378, 0.208, 0.114 units. Camera travel along the path swung 3.3× too. | feels wrong | a12dc4f · checked again on foot |
| Watched another player cross Picnic from the full map | Continuous motion | The icon stood still for 58 of 100 frames, then jumped by up to 2.50 units. | feels wrong | — Map |
| Watched the first crown lesson at Picnic | See the crown | The camera centered on a foot. The crown was outside the shot. | feels wrong | 971cb03 |
| Walked on the second keyboard seat | Show the assigned keys | W moved the other ant. Holding Left in the count picker walked me 10.6 units away and closed it. | feels wrong | 64aa250 |
| Placed one, switched to walking and pressed pad Start | Pause without changing orders | The ant went back to the row instead of opening the menu. | feels wrong | 45d5de6 |
| Switched to walking after losing the last spot | Explain the four exiles | “Gather ants” sent me looking for a spot I owned. I had none. The map let me send four. | feels wrong | 070dfe0 |
| Held left on the pad while choosing how many to bring | Stay on the spot | The count went from six to three and the ant walked 12 units away. | feels wrong | 6ba39d3 |
| Clicked Back or pressed B in the count picker | Cancel the order | Clicking left all six following. B jumped and left the picker open. Esc sent them back. | feels wrong | 7fe17e8 |
| Chose Wall on foot and pressed Up | Tell me where the wall will go | The words still said “this spot” while the wall went to a different foot. | feels wrong | 5ba49a5 |
| Climbed the can from the west with Y set to look down | Keep my ant visible | The can hid the ant during the climb. Its position stayed in the camera frame. | feels wrong | — Camera |
| Clicked the right stick after turning at Picnic | A smooth switch to the fixed view | In one 16.7 ms frame the view turned 103° and pitched down 30°. | feels wrong | 1b3ad5f · checked again with Y |
| Matched all seven picks in Three Tunnels | Explain the tie | Both players finished on 2. The first seat won without an explanation. | feels wrong | — Mini games |
| Timed Three Tunnels | Four seconds to pick | The countdown gave two seconds. Seven rounds including reveals took 19.6 s. | feels wrong | — Mini games |
| Waited out a tied Sumo fight | Explain why the defender won | The cap shrank and both had 3 lives at 30 seconds. The result only gave the winner. | small | — Mini games |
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
