# Implementation notes

The live milestone 1 spec superseded the first 16-hill description. The game
loads six hills, 38 spots and their paths from `docs/map.json`, including
heights for terrain, and supports room links. Nothing was hosted.

## Rules and decisions

- Home corners rotate by seed. A separate shuffle sets the turn order. Two
  colonies always face each other diagonally. The simulator reports first
  mover wins separately from color seats.
- A mixed army sends the most recently added ants first. In a tie the first
  type in the ordered army supplies the perk. A middle hill uses one choice
  for its income and new troops. The three-troop minimum counts placeable troops.
- A march takes the shortest friendly route and uses the final edge for
  uphill lives. After a capture, select the new spot to continue.
  Each pile-on sends the available troops from the chosen neighboring post.
  Exiles commit their four ants together. A timeout places outstanding troops
  automatically and passes the turn. Tactical timers pause the turn clock.
- The two milestone games both use Survive. The first game is drawn at
  random, then the no-repeat rule alternates them. Cookie Crumble allows
  tied leaders up to five extra seconds after 30. Remaining ties favor the
  defender, then the smaller army.
- A room token belongs to one browser and is kept in local storage. Use a
  separate browser profile when testing another player on the same machine.
  Sessions live in memory and are discarded on server restart.

## Review follow-up

- `55a2574` moved both duels to Rapier and added mass, glancing contact,
  acceleration and stopping tests. `ce5c2e5` moved floor, speed, button,
  layers and fall settings to the games. View modules load by game ID and
  supply the camera configuration.
- `e591a0c` added acceleration, uphill speed limits, ground alignment,
  camera clearance, inset spots, rounded hills and the type/layout changes.
  `ce5c2e5` added terrain materials, garden lighting, shorter follow distance,
  rear-only arena foliage, timed hints, solid stems and troop displacement.
  Body tilt follows a sampled terrain normal. Foot contacts at sharp changes
  of grade still approximate the slope. The ant model is reserved for the
  separate art pass described in `docs/REVIEW.md`.
- `4b853d6` fixed both board audit failures, closed corner crossings in
  three-player games and added crown defense. All 200 four-bot games
  finished. Before the opening truce, first movers won 76 of 200.
- `ca79edc` added server-owned rooms and the two-browser check. The sandbox
  denies TCP listeners, so the test bridges real browser WebSocket messages
  to the room authority using Playwright. The earlier two-browser
  TCP check is recorded in `docs/REVIEW.md`. The latest client still needs
  a live check with hardware graphics and real controllers.
- `44b63fc` added player names and seat layouts. Room clients replay unacknowledged movement and buttons in a private
  physics world. Only the local ant's pose is predicted. The host decides
  all outcomes. The room test delays the first client's controls by 120 ms.
- Smoke screenshots and performance measurements go under `test-results/`.
  SwiftShader is the software renderer available here. The 60 fps laptop
  target and independent play review remain open.

## Content and mini games

The two-resource inner hills belonged to the 16-hill board in `5a57845`.
The six-hill map in `6e5e589` replaced them with Compost Heap and Birdbath.
Following the current harvest table, each held foot pays one resource, so
two feet pay two. The first placement locks the resource and caste for
that hill. Taking a home crown from its original owner raids their stock.

Only games 1 and 2 are registered. The next ten fit the same stick and
button input. A game can extend `Arena` with its own JSON fields. Pass a
fourth argument to `arena` to initialize each player's score. The shared
result uses the margin above second place and gives a tied winner 20%
health, including at zero. The server still owns troop losses.

| Games | What their rules supply |
|---|---|
| Hose Whip, Magnifying Glass, Mower Run, Bird Freeze | Hazard movement, button action, life loss and timer |
| Berry Fight, Acid Bounce | Shot state and collisions. Track held ticks and release for charged throws |
| Drain Climb | Height as score, 24 ticks of head start per additional life |
| Crumb Rush, Gummy Bear | Banked crumbs or held seconds as score. Gummy Bear's starting seconds still need tuning |
| Three Tunnels | Start with half the life count rounded down. Sample stick direction on the decision tick and set the view's button verb to an empty string |

## Duel review

- `f6c5ed2` assigned caste masses. The subsequent duel changes reduce Sumo
  bounce and ignore small knocks, limit rim recovery to 0.6 units, prevent
  sideways re-entry beneath a solid surface and separate stacked ants after
  a landing. Sumo bots circle for the first two seconds.
- `rollPose` uses a 22-tick rotation about the thorax. Probe M in the review
  script reconstructs the earlier angle from stun and height. The regression
  test in `tests/duels.test.ts` checks the current pose directly.
- Intro inputs are cleared in practice, local matches and online duels.
  Leaving practice releases the physics world. Empty rooms keep theirs for
  the reconnect window and release them on expiry. The memory probe that
  drops a state reference without calling the exit handler skips cleanup.
- The new spec at d61d280 replaces the original two cookie layers. The
  first tile falls at 3.5 seconds, the rim starts cracking at 4 seconds,
  then another ring cracks every 5 seconds. Each crack lasts 20 ticks.
  Lunges launch at 8.5 units per second. A trailing bot conserves tiles.
  In the 150-seed sample, exchanges averaged 3.3 seconds apart. Further
  tuning is needed for large life gaps.
- The dive lasts 90 ticks. Load both arena modules during pile-on so the
  camera can switch scenes at the peak of the flash on a slow connection.

## Controls and turns
- `fbc5fef` implements the revised Cookie Crumble and dive preloading.
- `npm run navigation` plays an opening turn with arrows, Enter and
  Escape, then repeats with a simulated controller. The pause menu
  freezes a local match only. Online play continues for the room.
- `40fcab7` added directional navigation, persistent command focus,
  controller controls and the pause menu. Turn introductions use the
  first second before the 75-second clock. Automatic placement shares
  the timeout rule. A middle hill with no chosen type defaults to leaves.
- `f12d33a` added the turn indicators, bot pacing, action prompts,
  confirmation, timers and automatic placement. Tiny workers use a
  simplified body at full-yard zoom. The one-hill view shows the army.
- `49f7143` added the painted territory, production icons, live table,
  gliding camera and one-hill view. The browser test checks all 38 hit
  targets and visits the hill view. Select the name above the device in
  setup to change species. Bots take remaining species. Guests inspect
  the room before joining and the server validates the final choice.
- `c214419` added the shared picker, species assignment and lobby checks.
  The map uses the colony's species while its keyboard or controller
  remains attached to its seat. The room test picks Silver and verifies
  that it remains reserved across a reconnect.
- Tab or the right bumper changes control mode without changing the view.
  In the low camera, the orders list can target spots beyond the field
  of view. The room authority only speeds up bot planning. The turn timer
  and duel clock for human players still use normal speed.
- Cookie bots now conserve tiles against distant rivals when tied, and
  intercept incoming attackers. In 60 runs per plan the two waiting
  strategies won 60% and 53%. The 1,000-seed army sample was 60%,
  70%, 86% for 5 against 4, 3, 2 lives. The last is above the 85% goal.
