# Ant Hill: game spec

Started Dec 24, 2026. Living doc. Mini games are in [MINIGAMES.md](MINIGAMES.md) and the screens to match are in [ui/](ui/), drawn in the real engine. The older drawings in [sketches/](sketches/) only show ideas for the map and mini games: ignore their panels, cards and cartoon ants.

**The game:** two to four ant colonies fight over six big ant hills in one backyard. You play as your colony's champion, a realistic ant you run around the yard in third person, like a 3D Mario game. Your troops follow behind you. Underneath, the yard is a conquest board game, and each hill is a continent with levels to climb and defend. When colonies clash, the camera dives from the yard to ground level and they settle it in a random 25 to 35 second mini game. More troops means more lives or a head start.

**How people play:** friends online with a room link, or friends on one screen, or a mix of both. Bots fill empty seats. Runs in the browser with Three.js, so there's nothing to install.

## Walking the yard

1. **You are an ant in a real 3D place.** Run, jump and dash, with a camera behind your ant that you can turn. Ants grip, so you can run straight up the side of a hill, a stump or a soda can. Grass towers over you.
2. **Marching is walking.** On your turn, stand on a spot you hold and hold the button to gather troops. They fall in behind you in a trail. Lead them along a path or up the slope. Step onto an enemy spot and the battle starts there.
3. **Everyone keeps walking between turns.** While you wait you can roam, watch battles, and pick up crumbs that appear around the yard. 3 crumbs trade for 1 resource of your choice, up to 2 trades a round.
4. **The map view is one key away.** It pulls up and out to show the whole yard. Place troops, build and regroup there. You can also order a march from it, and your champion runs the route on its own.
5. **On one screen,** the camera follows whoever's turn it is. Online, everyone has their own camera.
6. **Your champion can't be lost.** It isn't a troop and doesn't count in battles.

Scale: the world is map.json times 6, so a hill is about 95 units across and an ant is about 2 units long. Running speed is about 14 units a second, so the next hill is roughly 5 seconds away. The ground is one height function in `src/sim`, shared by walking, camera and props.

The rules stay turn based. Walking only sends an action like `march g3 to b3 with 5` when a champion steps onto a spot. Champion positions are shared so friends can see each other, and they never decide a rule.

## Rules

### The hills
There are 6 hills and 38 spots. Every spot is on one of three levels:

| Level | Spots per hill | What it makes on your turn | Defending it |
|---|---|---|---|
| Foot | 3 on corner hills, 4 on middle hills | 1 resource | No bonus |
| Slope | 2 | 1 troop | 1 extra life against attacks from the foot |
| Crown | 1 | 1 troop | 1 extra life against attacks from the slope |

- Paths between hills only join feet. To cross the yard you come down one hill, take a foot of the next, then go around its base or climb it.
- To take a hill you fight up it: foot, then slope, then crown. So you choose between spreading troops over every foot, holding the slopes, or packing the crown.
- Hold a whole hill for bonus troops each turn: 2 for a corner hill, 3 for a middle hill.

| Hill | Where | Resource | Troop | Perk in a duel |
|---|---|---|---|---|
| Garden | Corner | Leaves | Harvester | Starts with a random power-up |
| Picnic | Corner | Sugar | Scout | Moves 12% faster |
| Sandbox | Corner | Grit | Soldier | Pushes and shoots 25% harder |
| Woodpile | Corner | Sap | Engineer | Wears a bark shield that ignores the first hit |
| Compost Heap | Middle | Your pick each turn | The troop that goes with your pick | |
| Birdbath | Middle | Your pick each turn | The troop that goes with your pick | |

The most common troop type in a group sets its perk. A spot holds 12 troops at most.

### Setup
1. 2 to 4 colonies. Each starts with one whole corner hill: 3 troops on the crown, 2 on each slope and 2 on each foot. Two players take opposite corners. Turn order is dealt at random each game.
2. Wild ants hold every other hill: 1 on each foot, 2 on each slope and 4 on the crown.
3. The host picks which mini game categories are on, and a length: quick (5 rounds) or full (8 rounds).

### A turn (75 second timer)
With 3 or 4 players, round 1 is a truce: you can take wild spots, but nobody can attack a rival until round 2.

1. **Harvest.** Resources arrive on their own. You place new troops on any spots you hold on the hill that made them. Everyone gets at least 3 troops a turn. If your hills made fewer, place the rest on any spot you hold.
2. **Build.** Buy any of these. Each resource is used in two of the four builds, so every hill matters.
   - Recruit: 2 of one resource for 1 troop of that type, on a hill that makes that type.
   - Wall: 1 grit and 1 sap. Defenders on that spot get 1 extra life. Lost when the spot changes hands. One per spot.
   - Dig: 1 leaf and 1 grit. Tunnel from a foot you hold to a slope of a hill next door, skipping its feet. It stays for the rest of the game and every colony can use it. 4 tunnels at most on the map.
   - Rush: 1 sap and 1 sugar. Fight one more duel this turn. Once per turn.
   - Power-up: 1 leaf and 1 sugar. Draw a random one-use duel item. Hold 2 at most.
3. **March.** Send troops from one spot along connected spots, leaving at least 1 behind. After you take a spot, leave at least 1 there and keep going with the rest if you like. Every enemy spot on the way has to be beaten:
   - Wild ants: send more than they have and you take the spot, losing 1 troop for every 2 of theirs, rounded down.
   - A weakly held spot: 3 to 1 odds or better is an overrun (below).
   - Anything else is a duel. You get 1 duel per turn, or 2 with a rush. When you've used it, the march stops.
   You can make as many marches as you like until your duels run out.
4. **Regroup.** Move troops once between two spots you hold that connect through your own spots.

### A duel
1. **Pile on.** For 6 seconds, any other colony with a spot connected to the target can send troops in too. So a duel has 2 to 4 armies, and the winner takes the spot whoever they are.
2. **Overrun.** If nobody piles on, 3 to 1 odds or better skips the mini game. The attacker wins and loses 1 troop for every 2 the defender had, rounded down.
3. **Pick a game.** The two ants face off while game names flick past and stop on a random one from the categories that are on. Never the same game twice in a row, unless only one is on.
4. **Lives.** The biggest army gets 5 lives. The others get `max(1, round(5 * troops / biggest))`. Then add 1 for the defender if the attack comes from below, and 1 for a wall. Games without lives use the same number as a head start (see MINIGAMES.md).
5. **Losses.** Losing armies lose every troop they sent, and a losing defender loses the spot. The winner keeps `max(1, ceil(troops * health))`, where health is the share of lives (or lead) left at the end.
6. **Raids.** Taking the crown of a rival's starting hill from that rival steals half of each resource they hold, rounded down.

### Winning
Hold 3 crowns at the start of your turn (4 crowns in a two player game). If the rounds run out first, the most points wins: 1 for each spot and 3 more for each crown. Ties go to total troops.

Nobody is knocked out. A colony with no spots becomes exiles: each turn it gets 4 random troops and can attack any foot.

### Length
Full game with 4 players: 32 turns. At about 1.2 duels a turn, 35 seconds per duel and 45 seconds of walking and planning, that's roughly 45 minutes. Quick mode is about 30.

### Power-ups
You choose whether to use one while the pile on timer runs. It works by itself once the duel starts.

| Item | What it does |
|---|---|
| Honeydew | 1 extra life |
| Sugar rush | 30% faster for the first 8 seconds |
| Growth spurt | Bigger, and pushes 50% harder, for the first 8 seconds |
| Bark shield | Ignores the first hit |

## Map

[map.json](map.json) has every hill, spot, position and connection, and [make-map.py](make-map.py) generates it. Load the JSON in the sim and don't retype it. Positions are `x, y, z` with y as height: feet at 1, slopes at 2.4 and crowns at 3.8. The map view looks down at about 60 degrees, so the feet behind each hill stay in view. No spot may be hidden at its default zoom. The yard is about 52 by 38.

```
 Garden ------ Compost Heap ------ Picnic
    |   \     /      |      \     /   |
    |     \ /        |        \ /     |
    |     / \        |        / \     |
 Woodpile ------- Birdbath ------- Sandbox
```

The layout mirrors left to right and top to bottom, so all four corners are equally good. Where two paths cross there's a twig bridge, and they don't connect. With 3 players, puddles close the two paths that join corner hills (Garden to Woodpile, Picnic to Sandbox). Otherwise the one colony with no neighbor wins about 3 games in 4.

## Look

- A real backyard at ant scale. Grass is a forest, and the props (soda can, bucket, stump) are landmarks. Warm late-afternoon sun, soft shadows, a slight tilt-shift blur on the map view.
- **Clean and sleek, with no boxes.** The world fills the screen and words sit straight on it. No cards, panels, pills, badges, borders, drop-down menus or button shapes, no chunky or slanted lettering, and no small all-caps labels. Menus are plain lists of words: the one you're on is bright and the rest step back. One typeface, Barlow Semi Condensed, in white. Copy [ui/ui.css](ui/ui.css).
- **Show it in the world first.** Troops on a spot are a number floating over the ants. Seats in the lobby are real ants standing on a twig with a name under each. Power-ups are real things lying by your ant (a drop of honeydew, a piece of bark), never cards. On screen you only see what you need right now, 5 things at most.
- **Low camera, behind your own ant.** Walking and mini games both use it, so grass towers over you and rivals look their size. With several players on one screen, one low camera keeps all their ants in frame. Only the map view looks down from above.
- Spots are patches of trampled earth set into the ground with a thin ring in the owner's color, not raised game pieces.
- Hills look like real mounds with ledges spiraling up, so you can read the three levels at a glance. Troops stand on their ledge, and tunnels show as dark holes with a dotted line between them.
- **Ants look real and cool, never cartoonish.** Think macro photography of real ants. They have a big head with working jaws, bent antennae that keep feeling around, a narrow waist, a glossy segmented abdomen, dark compound eyes, fine hairs, and six jointed legs that step three at a time and land on the ground they walk on. The shell is shiny and catches the sun along its edges.
- Colonies are based on kinds of ant: red fire ants, steel blue ants, golden honey ants, and near-black carpenter ants with a purple sheen.
- Troop types are built differently, like real castes. Soldiers have a huge head and jaws. Scouts are slim with long legs. Harvesters carry a cut leaf. Engineers wear bark armor. Champions are 1.5 times bigger, with battle scars and a colony mark.
- Colony colors are red, blue, yellow and purple. Each also has its own abdomen markings (bands, spots, chevrons, plain) so color is never the only cue.
- The signature shot is the sweep from the spot you attacked into the duel arena. It takes about 1.5 seconds and hides the scene change.
- Build models from code first, with instancing for crowds. A downloaded model is fine if its license allows commercial use and the license file is in the repo. No generated images.
- Every hit, fall and capture gets a sound, a small screen shake and particles.

## Controls

Every mini game uses one stick and one button, so anyone can learn it from one line of text.
- Keyboard: WASD + Space, and arrows + Enter, for two people on one keyboard. Gamepads for everyone else.
- Walking adds a second stick or the mouse to turn the camera, and a jump and a dash button.
- In mini games your stick is relative to your camera, and the camera turns gently to keep your nearest rival in view.
- The map works with mouse, keyboard and gamepad.

## Code layout

TypeScript, Vite, Three.js. Add other packages only when they save real work.

```
src/sim/        rules, map, mini game logic, bots. No Three.js, no DOM.
src/client/     rendering, camera, input, UI, sound
src/client/minigames/   one view file per mini game
src/server/     Node WebSocket rooms, runs the same sim
tests/          sim tests and a browser smoke test
```

These rules make online play work, so they apply from the first commit:
1. The sim is pure and deterministic. Fixed 60 Hz step, seeded random numbers passed in, never `Math.random` or `Date.now` in `src/sim`.
2. State is plain JSON. Anything the client draws comes from state.
3. Players change the game only by sending actions (map) or inputs (`{x, y, a}` in a duel). One-screen play uses the same path as online play, with the sim running in the browser.
4. Every mini game implements one interface, so adding a game means one sim file, one view file and one registry line:

```ts
type Category = 'survive' | 'shoot' | 'race' | 'grab' | 'outsmart';
interface Fighter { id: string; lives: number; speed: number; power: number; shield: number; item?: string }
interface MiniGame<S> {
  id: string; name: string; category: Category; seconds: number; howTo: string;
  init(fighters: Fighter[], seed: number): S;
  step(state: S, inputs: Record<string, { x: number; y: number; a: boolean }>, dt: number): void;
  over(state: S): boolean;
  result(state: S): { ranking: string[]; health: Record<string, number> };
  bot(state: S, id: string): { x: number; y: number; a: boolean };
}
```

## Online play

Friends need to be able to play from a link, so this is part of milestone 1.

1. The host makes a room and gets a link like `/?room=FERN`. Friends open it, type a name and pick a color. No accounts.
2. One browser can hold more than one player, so two people on a couch can play two people somewhere else.
3. A small Node server (`src/server`) runs the sim and owns the state. It checks every action, so a changed client can't cheat.
4. Map actions are sent as messages. In a duel, clients send inputs 30 times a second, and the server sends back 20 to 30 snapshots a second. Clients smooth between snapshots and move their own ant right away.
5. If someone drops, a bot takes over, and the same link puts them back in their seat.
6. The server serves the built client too, so one address runs the whole game. Settings come from environment variables, with no account names or keys in the code.
7. Names are the only thing players type. Limit them to 12 characters and escape them. Cap rooms, message sizes and message rates.

## Milestones

0. **Walk the yard.** One realistic ant running around all six hills with a follow camera, jump, dash, and a few troops trailing behind. Plus `/ants.html`, a turntable that shows every colony and troop type up close. This is the first thing Kobe sees, so it comes before everything else.
1. **A full game with friends.** Map, turns, bots, the dive, Bottle Cap Sumo and Cookie Crumble, on one screen and online. Done when two browsers in one room and two bots finish a full game.
2. **Eight mini games and the category filter.** Plus sound, power-ups and the look above.
3. **On a public link.** Hosted, with reconnects tested on two different networks.
4. **30 to 40 mini games,** built and audited in batches of six (see MINIGAMES.md), and balance.

### The two mini games for milestone 1
- **Bottle Cap Sumo (survive).** Ants shove each other off a bottle cap that shrinks. Button is a dash that pushes harder and has a 1 second cooldown. Falling costs a life and you drop back in after 1 second. Last colony with lives wins. At 30 seconds, most lives wins.
- **Cookie Crumble (survive).** Ants run on a cookie made of hex tiles. A tile cracks when stepped on and falls 0.6 seconds later. Button is a short hop. There are two cookie layers, and falling through the lower one costs a life and puts you back on what's left. Last colony with lives wins.

## Duel physics and feel

1. **Real physics.** Every duel runs on the Rapier engine (`@dimforge/rapier3d-deterministic-compat`) at 60 steps a second. Ants have mass, momentum and gravity. Knockback comes from the hit itself: how heavy, how fast and from what angle. No fixed pushes.
2. **Legs do the work.** Ants speed up, brake and turn with leg force. A hard hit loosens their grip for a moment, so they slide. A very hard one bowls them over. Control is back in under a second.
3. **Falling is something you see.** An ant pushed past an edge scrabbles with its legs for up to half a second and can pull itself back. If it can't, it tips over and falls. The life is lost when it lands out of play.
4. **Buttons always work.** A press counts on the next step. Jumps pressed slightly early or late still happen.
5. **Made for two first.** Most duels are one on one, so every game has to be good with two ants, who can get in each other's way the whole time. Three and four have to work too.
6. **Nothing is done until it passes [AUDIT.md](AUDIT.md),** checked by someone who didn't build it.

How to build it, from a quick test of the engine:
- Keep the Rapier world outside the duel's state, in a `WeakMap` keyed by the state. The state stays plain JSON that the server can send as is. A copied state can be drawn but not stepped.
- Hold a walking ant up with a ray and a spring instead of its collider, so seams between tiles don't trip it. Lock tilt while it walks, and unlock it when it's bowled over or falling.
- Move ants by changing velocity toward the stick, with a limit on how fast legs can do it: about 42 units per second squared with grip, 14 in the air and 8 for a moment after a hard hit.
- Read hits from the change in velocity each physics step causes. That works the same for ants, cans, hoses and dominoes.

Still open: how to get three or four armies into more duels. Today that only happens through pile on.

## Checks

1. `npm test` covers the rules: harvest, placing troops, each build, marching through several spots, uphill lives, pile on, overrun, losses, raids, winning and exiles.
2. `npm run sim -- --games 200` plays full bot games with no browser and prints: finished games, average turns, how often each seat wins, and how often the bigger army wins a duel. Targets: every game finishes, no seat wins more than 35% with four equal bots, the bigger army wins 60% to 75% of duels, and there are 1 to 1.5 duels a turn.
3. A browser smoke test starts a game, plays a duel and saves screenshots with no console errors.
4. An online test puts two browsers in one room, plays a duel, drops one, and brings it back to the same seat.
5. 60 frames per second on a laptop.

## Where ideas came from

Digging, special middle hills, X-shaped paths, the 1-for-2 loss rule, the troop names, eight-sided tiles and the dark soil look come from Kobe's two-player Ant Hill board game prototype (v0.4). Its deckbuilding is left out because drawing and buying cards would slow down a party game.
