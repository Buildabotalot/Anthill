# Ant Hill

Lead a colony of ants up six backyard hills and fight for their crowns. Play with two to four colonies on one screen or in an online room, with bots filling the empty seats.

![The six hills and their connecting paths](docs/ui/map.jpg)

## Run it

You need [Git](https://git-scm.com/downloads), [Node 24 or newer](https://nodejs.org/en/download) and a browser such as Chrome. Then paste this into a terminal:

```sh
git clone https://github.com/Buildabotalot/Anthill.git
cd Anthill
npm ci
npm run build
npm start
```

`npm ci` may print a few warnings about install scripts. You can ignore them.

Open <http://127.0.0.1:8787/> and pick **Play on this screen**. Leave the terminal open while you play, and press Ctrl+C in it to stop.

To get the newest version later, stop the game and run this in the same folder:

```sh
git pull
npm ci
npm run build
npm start
```

## Change it

1. Run `npm start` in one terminal and `npm run dev` in another. Open the address `npm run dev` prints. The page reloads when you save a file.
2. Work on your own branch: `git switch -c my-change`.
3. Run `npm test` before you commit.
4. Push the branch to your fork and open a pull request.

The rules live in `src/sim`, the screens and graphics in `src/client`, and the mini games in the `minigames` folder of each. Start with [docs/SPEC.md](docs/SPEC.md), and [docs/MINIGAMES.md](docs/MINIGAMES.md) if you want to add a mini game.

## Play

- **Play on this screen** starts your first game with one rival.
  A single local player can take as long as they like.
  Select the colony count, choose a species by selecting its name, then
  select the control name under each ant to cycle devices. Pick a length
  and select **Start**. Use **Practice a mini game** to skip the map. Every practice game
  can appear in battles. Choose categories under **Fights** on this screen
  or in the host's room before starting.
- **Play with friends** creates a room. Enter names, assign controls on this
  device and leave remaining seats open. Copy the link for the second
  browser. Leave unfilled seats for bots. On a trusted LAN, set `HOST` to
  the computer's LAN address and open the game at that address first.
  Room links only work where the server is reachable. No public hosting
  is configured.
- [Walk the yard](http://127.0.0.1:8787/?walk) starts a free run with three followers.
  [Meet the ants](http://127.0.0.1:8787/ants.html) opens the turntable.
  Drag to rotate, scroll to zoom and press Space to pause or resume rotation.
  Left and right change species and up and down change caste.

## Controls

| Screen | Keyboard | Controller |
|---|---|---|
| Map and menus | Click, or arrows and Enter | Left stick or D-pad, A |
| Duel | WASD and Space, or arrows and Enter | Left stick and A |
| Walk | WASD or arrows, mouse or Q and E to look, F to jump, left Shift to dash, Y to look from above | Left stick, right stick to look, B to jump, X to dash, right stick click to look from above |
| Choose ants on your own spot | Space or Enter, then left and right | A, then left and right |

In **Bottle Cap Sumo** and **Cookie Crumble**, the first local player can hold the mouse button
to run toward the pointer, drag to steer and click to dash or lunge. If the last
ants fall together, the round repeats and everyone keeps their lives.

In **Three Tunnels**, watch the picks under each score. Hold left, up
or right through zero. Shared picks score nothing. When two picks face
off, 3 beats 2, 2 beats 1 and 1 steals 3. The winner takes the larger
prize. You get five rounds. Each pick lasts four seconds, or 2.5 seconds
after a clash where nobody scored.

In **Berry Fight**, your ant aims at a rival while you move. Hold to
throw farther. Release when the ring covers the rival.

In **Pea Soccer**, a tie for first at the whistle gives you up to five
more seconds. The first player to take the lead wins.

In **Drain Climb**, jump from ledge to ledge to reach the rim first.
If nobody can reach another dry ledge, whoever climbed highest wins.

In **Cap Toss**, aim left or right and hold
the button to move the landing marker. Release to throw. The first local
player can also drag down and release, pulling away from the target.
Your closest throw counts.

V switches between third person and bird’s-eye, and Y does it on a controller. Z zooms in on the
selected hill and back out. Use left and right to switch hills or adjust
a selected army. N or the right bumper advances a step. Hold Space on
the map to speed up bot turns. While walking, press Space on a spot to
place ants or finish a build. During Attack or Move, press Space on your
own spot, choose how many ants come with you, lead them to a glowing
spot and press Space again.
Escape or B backs out of a choice, then opens Resume, Controls and Quit.
While walking, use Start on the controller to open that menu.
An online game keeps running while that menu is open.

Win by holding three crowns at the start of your turn, or four in a
two-player game. If the rounds run out first, the most points wins: one for
each spot and three more for each crown. With four players, the second to
play starts with one extra ant and the third and fourth with two. With two
players, the first gets one.

Each species has its own power, shown when you pick your ant and under your
goal while you hold Tab.

You get one attack in round one, two in round two and three from then on. One
of them can be on a rival. When a fight is lost, half the attackers run home.
The [rulebook](docs/RULEBOOK.md) has all of it on one page.

Place troops on a highlighted spot. Enter follows the suggested move and
Tab shows the full board while held. Save resources for the first two rounds.
Recruit and Wall open in round three, and the other builds in round four.
Use left and right to compare affordable builds and up and down to preview
where they go. Enter buys the one shown.

For Attack and Move, pick a target with left and right. The arrow shows
where the ants come from. Adjust the count with up and down, then press
Enter to send them. Compare the two life counts before you do. Every
fight you’re in is a mini game, wild ants included. Extra colonies or
power-ups can change the result.

With three or four colonies, only wild spots can be attacked in round one.
In three-player games puddles block the direct
paths from Garden to Woodpile and from Picnic to Sandbox.
An attacking army leaves at least one ant at home. Move once or end
the turn. Other colonies can join a contested spot for six seconds.

## Checks

- `npm test` runs deterministic rules, control and room tests.
- `npm run sim -- --games 200` runs seeded full matches on the same rules.
- Install the browser once with `npx playwright install chromium`.
  `npm run smoke` saves screenshots to `test-results/`.
- `npm run walk` checks the free run and all 30 turntable combinations.
- `node tests/practice.ts` checks two keyboards, gamepad input and mouse
  steering, dashes and throws in the arenas. `node tests/score-audit.ts` reports wins,
  score ties and comebacks over 1,000 matches per game.
- `node tests/enter.ts` plays a turn with Enter alone and starts a practice duel.
- `node tests/playthrough.ts` advances three quick games in Chromium with
  drawing disabled. It checks full turns, interruptions and switching views.
- `npm run navigation` plays a first turn using only the keyboard and
  repeats with simulated controller input.
- `npm run layout` checks the title, setup, species picker and both overhead
  views for overlapping text at 1280×720, 1440×900 and 1920×1080.
- `npm run online` runs two Chromium clients against the room authority using
  Playwright's WebSocket transport. After the rejoin it scripts legal orders
  to finish the match. For a live check, start
  the server with `TEST_SEED=0 npm start` so the host gets the first turn.
  Run `GAME_URL=http://127.0.0.1:8787 npm run online` in another terminal.
- `npm run perf` reports the renderer, frame rate and 95th percentile frame
  time. Use `HEADED=1 npm run perf` on the target laptop.

See the [design notes and rules](docs/README.md).
