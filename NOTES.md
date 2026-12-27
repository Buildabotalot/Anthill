# Implementation notes

## Rules

- `docs/map.json` supplies six hills, 38 spots and the connections. Seeded
  setup rotates the home corners and shuffles turn order separately. Two
  colonies start diagonally opposite. Three colonies flood the two direct
  corner crossings. With three players `headStart` adds one
  ant to the second player's starting crown and two to the third's. With four,
  the last gets one.
- `src/sim/content.ts` defines resources, castes, buildings and power-ups.
  Each foot pays once. The first placement locks the resource and caste
  choice on a central hill. The three-ant minimum counts placeable troops.
  A timeout automatically places any outstanding grants.
- March uses a shortest route through friendly spots. The last edge sets
  the uphill bonus, including in the forecast. The forecast assumes two
  armies before items and reinforcements. Each reinforcement brings all
  available ants from one adjoining spot. Exiles commit all four together.
- A mixed army sends its newest ants first. The first caste in the ordered
  army breaks a tie for its perk. Taking a home crown from its original
  owner raids half of each resource, rounded down.

## Duels

- The simulation runs at 60 ticks per second. Both games use deterministic
  Rapier physics and share the fighter, movement, hit and fall logic. The
  game supplies its floor, action, bot, timer and result. The view module
  loads by game ID. A held intro button has to be released before use.
- Cookie defenders get 9% extra mass and one extra tick to catch a ledge. Sumo uses
  the normal caste mass. A grounded Sumo defender moving at half speed
  or slower absorbs 4% of a shove unless dashing, stunned or on the rim.
  Both games favor the defender on tied lives. In the last five seconds of
  Sumo, a bot tied with the defender attacks as if behind. For turn-based games,
  set `turnBased: true` and use the roster order supplied by `initDuel`.
  The defender acts first and everyone else keeps their relative order.
  In simultaneous map duels, the seed rotates the starting seats separately
  from the spawn angle. Look up fighters by colony ID, not array position.
- Rapier integrates the tilt and spin of a tumbling ant. Snapshots store
  those values separately from the walking heading. A falling ant stays
  visible in its colony color behind the far edge.
- When Cookie Crumble runs out of fresh tiles, a returning ant brings
  back a small patch in the inner ring. This gives it somewhere to land
  and a path off the tile. Each tile breaks on the normal timer.
- Bottle Cap Sumo and Cookie Crumble are survival games. The opening duel
  is random. With two games the no-repeat rule alternates them. The winner
  retains the fraction of its initial lives remaining, rounded up to whole
  troops. A tied finish favors the defender and then the smaller army.
- For future score games, pass initial scores to `arena` and keep extra
  state in JSON fields. The winning margin over second place sets the
  surviving fraction, with a 20% floor even at zero. Games can read held
  ticks, release and stick direction for charging or timed decisions.

## Online

- One Node process serves the built files and runs every room. Clients
  send orders and controls. The server validates seats, turn and phase,
  advances the simulation and decides outcomes. A private physics world
  replays unacknowledged input to predict the local duel ant.
- A room token belongs to a browser profile. A bot takes a disconnected
  seat until that browser returns. Use separate profiles to play as two
  people on one computer. Restarting the server clears in-memory rooms.

## Camera and input

- Map coordinates are multiplied by six in the walking simulation. Ground
  sampling drives the camera, shell tilt and feet. Foot placement is
  approximate at abrupt changes in slope. Followers sample the recent
  route by distance, including corners.
- The game opens each human turn overhead. Walking and map orders use the
  same legal actions. Overhead orders send the champion along the route
  automatically. During a battle the turn clock stops.
- The turntable, yard and duels use the same ant model. Species names
  and colony colors come from `src/sim/species.ts`.

## Checks

See [the run instructions](README.md#checks). Screenshots and browser
test builds go under `test-results/`. The default two-browser check uses
Playwright WebSocket routing to the room authority, adds 120 ms to one
client’s inputs and scripts orders after reconnect. Set `GAME_URL` for
a live socket check. Physical controllers, 60 fps on a laptop and
different networks still need hardware testing.

## Three Tunnels playtest

Five picks take 14–20 seconds. A scoreless clash cuts the next pick to
2.5 seconds. The tunnels shuffle once at the start so
you can follow a rival’s choices. Hold a direction for the last 0.3 seconds
of the countdown. Room snapshots hide picks until the bell. Bots can
counter repeated picks using the same history players see.

Shared picks cancel. If two solo picks remain, 3 beats 2, 2 beats 1 and
1 steals 3. The winner takes the larger prize. With one or three solo
picks, each takes its own prize. Each life above one adds a starting point.
In 1,000 duels against a bot, picking 3 every time won four.

## Duel review

1. Quick Draw ends at 20 seconds even if everyone keeps striking early. Hose and Twig stop at 35 seconds, Sumo and Cookie at 60. The usual ranking breaks ties.
   The deadline tests cover idle, held, mashed and alternating inputs. Use `FULL_DEADLINES=1 node --test tests/deadlines.test.ts` to check every roster, shield and seed combination from the review.
2. Rooms keep upcoming cues and pending strikes private. The server measures round trips with WebSocket pings and allows up to 150 ms for a response to travel.
3. The draw appears before you pick an item. You keep anything that can’t help. Harvesters draw from the useful items, and the intro explains each active perk. Run `PERKS=1 node tests/balance.ts 640` to compare wins.
4. Berry bots circle while waiting and sometimes sidestep a visible lob after 12–15 ticks. The longer flight gives either player time to dodge.
5. Snail, Sprint and Jump vary their cues. The hose changes speed, and the twig kicks back on red. In Tug, your rival’s pull starts your chance to answer.
6. Each enabled game comes up once per bag. A fresh bag avoids the previous game when there’s a choice.
7. Rapier resolves the dash once. The center slows a sliding ant less, and the hit effect follows the final change in velocity.
8. Curling checks the whole path of each stone and separates overlaps. Soccer resolves wall and player contact together, even when a heavier ant presses against the edge.
9. A two-life lead can buy extra attempts or a longer head start. The balance check runs five against three both ways and compares each perk with the same unboosted attacker.

## Second duel review

1. Bots vary their timing and aim around each cue. Collectors need a fifth of a second to spot a target and can head home as soon as their bags fill.
2. The winner brings home 35–70% of the army. The share rises with the score margin or the fraction of lives left, and the board rounds up.
3. Drain Climb delays the next jump by 40 ticks after a midair tap. Bots time takeoffs from landings, and each extra life buys a three-tick head start.
4. Scouts weigh the same as Harvesters. Soldiers weigh 10% more, with most of their Sumo advantage coming from grip. Central ledges, jumps and timed bonus windows limit how often perks help.
5. Equal leaders in Sprint, Tug and Snail earn a deciding point for better timing. Quick Draw replays a simultaneous strike once before the defender takes a second tie.
6. A berry takes 32 ticks to land. The ring and the hit both use a radius of 1.75 for everyone. A smaller team can move faster while aiming and throw again sooner.
7. Berry and Crumb bots vary tied choices. Carriers have equal runs and smaller speed bonuses. Hose and Curling rotate marks. Three or four Soccer goals share a circle.
8. The twig accelerates more slowly. Jumping near a reversal clears it, and landing too early leaves less time to brace.
9. Pulling sets the target power in Hoops and Toss. A quick flick launches a short shot, and holding the pull builds power up to the target.
10. The default bag keeps Cap Toss. Hoops stays in Practice and filtered draws. Sprint follows a changing beat, while Tug asks players to answer each other, so both stay.
11. The Three Tunnels guide now explains how shared picks cancel and how 1 steals 3.

## Duel balance follow-up

- In Tug of Worm, an Engineer or a bark shield can save a weak reply on any exchange. The first miss or reply eight or more ticks off the beat uses the shield.
- Pea Soccer lasts 20 seconds plus up to five for a tie. With two players, up and down aim across the rival’s goal. The closer ant touches the pea first on a contested kick.
- Sprint and Tug give full credit within six ticks, with one more on recovery steps and replies. Ties go to the most taps exactly on the beat, then the smallest total timing error.
- In Crumb Rush a steady direction builds speed over 12 ticks. Small corrections keep the speed. Ants can collect crumbs and bank them from a little farther away.
- Hose Whip needs at most 1.40 units of clearance on a jump that peaks at 1.52. Defenders get 0.006 units of leeway.
- Bubble Pop lasts 12 seconds. Ants run up to one length per quarter second and can pop bubbles within 1.5 lengths. Full speed takes 80% stick tilt.

## Frame pacing

- The yard counts late frames against the display cadence. Two bad samples lock 120 Hz to 60. Continued misses reduce resolution in steps down to 1.25 once the camera stops.
- The map reuses scenery color, depth and shadows while the camera and casters stay put. Selection highlights pulse once, then the yard stops drawing until something changes.
- Startup prepares the map buffer, ant castes and gear behind the title. Idle menus load Sumo and Cookie Crumble. Other fights upload textures once the arena is known.
- Run `node docs/audit/pace.mjs` for late frames, transition stalls and pictures. Run again with `UNLOCKED=1` to measure raw throughput at a fixed pixel ratio.
