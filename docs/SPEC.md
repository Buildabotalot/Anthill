# Ant Hill: game spec

Started Dec 24, 2026. Living doc. Mini games are in [MINIGAMES.md](MINIGAMES.md) and screens are in [sketches/](sketches/).

**The game:** two to four ant colonies fight over 16 ant hills in one backyard. The map plays like a conquest board game. When colonies clash over a hill, the camera dives from the yard to ground level and they settle it in a random 25 to 35 second mini game. More troops means more lives or a head start.

**How people play:** friends on one screen, or friends online with a room code. Bots fill empty seats. Runs in the browser with Three.js.

## Rules

### Setup
1. 2 to 4 colonies. Each starts on a corner hill (its queen hill) with 5 troops. Two players take opposite corners.
2. The other hills are held by wild ants: 1 each, or 3 on the four inner hills. Inner hills are special: they make 2 resources a turn, so the middle is worth fighting over.
3. Before the game, the host picks which mini game categories are on, and a length: quick (6 rounds) or full (10 rounds).

### What hills make
On your turn, each hill you hold makes 1 resource (2 on inner hills) and 1 troop. The queen hill makes 1 extra troop. Holding all four hills in an area makes 2 extra troops of its type. A hill holds 12 troops at most.

| Area | Resource | Troop | Perk in a duel |
|---|---|---|---|
| Garden | Leaves | Harvester | Starts with a random power-up |
| Picnic | Sugar | Scout | Moves 12% faster |
| Sandbox | Grit | Soldier | Pushes and shoots 25% harder |
| Woodpile | Sap | Engineer | Wears a bark shield that ignores the first hit |

The most common troop type in your group sets your perk.

### A turn (45 second timer)
1. **Harvest.** Automatic.
2. **Build.** Buy any of these. Each resource is used in two of the four builds, so every area matters.
   - Recruit: 2 of one resource for 1 troop of that type, on a hill you hold in that area.
   - Wall: 1 grit and 1 sap. Defenders on that hill get 1 extra life. Lost when the hill changes hands.
   - Dig: 1 leaf and 1 grit. Dig a tunnel from a hill you hold to any hill two steps away. It stays for the rest of the game and every colony can use it. 6 tunnels at most on the map.
   - Rush: 1 sap and 1 sugar. Make a second attack this turn. Once per turn.
   - Power-up: 1 leaf and 1 sugar. Draw a random one-use duel item. Hold 2 at most.
3. **March.** One attack per turn (two with a rush), into a connected hill. Pick how many troops go. At least 1 stays behind. Marching onto wild ants is not an attack and has no limit: if you send more than they have, you take the hill and lose that many.
4. **Regroup.** Move troops once between two connected hills you hold.

### A duel
1. **Pile on.** For 6 seconds, any other colony with a hill next to the target can send troops in too. So a duel has 2 to 4 armies, and the winner takes the hill whoever they are.
2. **Overrun.** With only two armies, 4 to 1 odds or better skips the mini game. The attacker wins and loses 1 troop for every 2 the defender had, rounded down.
3. **Pick a game.** A wheel lands on a random mini game from the categories that are on. Never the same game twice in a row, unless only one is on.
4. **Lives.** The biggest army gets 5 lives. The others get `max(1, round(5 * troops / biggest))`. A wall adds 1 for the defender. Games without lives use the same number as a head start (see MINIGAMES.md).
5. **Losses.** Losing armies lose every troop they sent, and a losing defender loses the hill. The winner keeps `max(1, ceil(troops * health))`, where health is the share of lives (or lead) left at the end.
6. **Raids.** Taking a rival's queen hill steals half of each resource they hold, rounded down.

### Winning
Hold 9 of the 16 hills at the start of your turn, or hold the most hills when the rounds run out. Ties go to total troops.

Nobody is knocked out. A colony with no hills becomes exiles: each turn it gets 3 random troops and can attack any hill on the edge of the yard.

### Length
Full game with 4 players: 40 turns, before any rushes. At about 35 seconds per duel and 20 seconds of map play per turn, that's roughly 37 minutes. Quick mode is about 22.

### Power-ups
You choose whether to use one while the pile on timer runs. It works by itself once the duel starts.

| Item | What it does |
|---|---|
| Honeydew | 1 extra life |
| Sugar rush | 30% faster for the first 8 seconds |
| Growth spurt | Bigger, and pushes 50% harder, for the first 8 seconds |
| Bark shield | Ignores the first hit |

## Map

Coordinates are on the ground plane (x, z). The yard is about 40 by 40.

| Id | Hill | Area | x, z | Connects to |
|---|---|---|---|---|
| g1 | Rosebush | Garden | -14, -14 | g2, g3 |
| g2 | Tomato Patch | Garden | -5, -15 | g1, g4, p2 |
| g3 | Sprinkler | Garden | -15, -5 | g1, g4, w2 |
| g4 | Mushroom Ring | Garden | -6, -6 | g2, g3, p4, w4 |
| p1 | Cooler | Picnic | 14, -14 | p2, p3 |
| p2 | Blanket | Picnic | 5, -14 | p1, p4, g2 |
| p3 | Pie Tin | Picnic | 15, -5 | p1, p4, s2 |
| p4 | Soda Spill | Picnic | 6, -5 | p2, p3, g4, s4 |
| s1 | Bucket | Sandbox | 14, 14 | s2, s3 |
| s2 | Sandcastle | Sandbox | 15, 5 | s1, s4, p3 |
| s3 | Toy Truck | Sandbox | 5, 15 | s1, s4, w3 |
| s4 | Shovel | Sandbox | 6, 6 | s2, s3, p4, w4 |
| w1 | Old Stump | Woodpile | -14, 14 | w2, w3 |
| w2 | Log Stack | Woodpile | -15, 5 | w1, w4, g3 |
| w3 | Birdhouse | Woodpile | -5, 14 | w1, w4, s3 |
| w4 | Fire Pit | Woodpile | -6, 6 | w2, w3, g4, s4 |

Corner hills (g1, p1, s1, w1) are the queen hills. Inner hills are g4, p4, s4, w4. The Connects to column is the starting set, and digging adds to it. Edge hills are all the others plus the corners.

## Look

- A real backyard at ant scale. Grass is a forest, and the props (soda can, bucket, stump) are landmarks. Warm late-afternoon sun, soft shadows, a slight tilt-shift blur on the map view.
- Panels and cards look like dark, rich soil with cream lettering and big numbers. Each hill sits on an eight-sided dirt pad.
- Ants are chunky and cute: three round body parts, big eyes, stubby legs, a wobbly walk. Gear shows troop type: a leaf on the back, running stripes, a helmet or a bark shield.
- Colony colors are red, blue, yellow and purple. Each also has its own abdomen pattern (stripes, dots, chevrons, solid) so color is never the only cue.
- The signature shot is the dive from the yard down into the duel. It takes about 1.5 seconds and hides the scene change.
- Build models from code (simple shapes, instancing for crowds). No generated images and no downloaded assets without a license file.
- Every hit, fall and capture gets a sound, a small screen shake and particles.

## Controls

Every mini game uses one stick and one button, so anyone can learn it from a 3 second card.
- Keyboard: WASD + Space, and arrows + Enter, for two people on one keyboard. Gamepads for everyone else.
- One shared camera in every mini game. No split screen.
- The map works with mouse, keyboard and gamepad.

## Code layout

TypeScript, Vite, Three.js. Add other packages only when they save real work.

```
src/sim/        rules, map, mini game logic, bots. No Three.js, no DOM.
src/client/     rendering, camera, input, UI, sound
src/client/minigames/   one view file per mini game
src/server/     Node WebSocket rooms, runs the same sim (milestone 3)
tests/          sim tests and a browser smoke test
```

These rules make online play possible later, so they apply from the first commit:
1. The sim is pure and deterministic. Fixed 60 Hz step, seeded random numbers passed in, never `Math.random` or `Date.now` in `src/sim`.
2. State is plain JSON. Anything the client draws comes from state.
3. Players change the game only by sending actions (map) or inputs (`{x, y, a}` in a duel). One-screen play uses the same path as online play.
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

Online play: a Node server runs the sim and owns the state, clients send inputs and draw snapshots, and friends join with a 4-letter room code.

## Milestones

1. **Playable loop on one screen.** Full map rules, bots, the dive, and two mini games: Bottle Cap Sumo and Cookie Crumble (below). Done when one person and three bots can play a full game start to finish.
2. **Six mini games and the category filter.** Plus sound, the wheel, power-ups and the look above.
3. **Online rooms.** Two laptops on different networks finish a full game together.
4. **All mini games, balance and hosting.**

### The two mini games for milestone 1
- **Bottle Cap Sumo (survive).** Ants shove each other off a bottle cap that shrinks. Button is a dash that pushes harder and has a 1 second cooldown. Falling costs a life and you drop back in after 1 second. Last colony with lives wins. At 30 seconds, most lives wins.
- **Cookie Crumble (survive).** Ants run on a cookie made of hex tiles. A tile cracks when stepped on and falls 0.6 seconds later. Button is a short hop. There are two cookie layers, and falling through the lower one costs a life and puts you back on what's left. Last colony with lives wins.

## Checks

1. `npm test` covers the rules: harvest, each build, marching, pile on, overrun, lives, losses, raids, winning and exiles.
2. `npm run sim -- --games 200` plays full bot games with no browser and prints: finished games, average turns, how often each seat wins, and how often the bigger army wins a duel. Targets: every game finishes, no seat wins more than 35% with four equal bots, and the bigger army wins 60% to 75%.
3. A browser smoke test starts a game, plays a duel and saves screenshots with no console errors.
4. 60 frames per second on a laptop.

## Where ideas came from

Digging, special tiles, the 1-for-2 loss rule, the troop names, eight-sided tiles and the dark soil look come from Kobe's two-player Ant Hill board game prototype (v0.4). Its deckbuilding is left out because drawing and buying cards would slow down a party game.
