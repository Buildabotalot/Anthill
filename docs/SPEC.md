# Ant Hill: game spec

Started Dec 24, 2026. Living doc. Mini games are in [MINIGAMES.md](MINIGAMES.md) and the screens to match are in [ui/](ui/), drawn in the real engine.

**The game:** two to four ant colonies fight over six big ant hills in one backyard. You play as your colony's champion, a realistic ant you run around the yard in third person, like a 3D Mario game. Your troops follow behind you. Underneath, the yard is a conquest board game, and each hill is a continent with levels to climb and defend. When colonies clash, the camera dives from the yard to ground level and they settle it in a random mini game of 10 to 20 seconds. More troops means more lives.

**How people play:** friends online with a room link, or friends on one screen, or a mix of both. Bots fill empty seats. Runs in the browser with Three.js, so there's nothing to install.

## Walking the yard

1. **You are an ant in a real 3D place.** Run, jump and dash with the camera low behind your ant, like a third person shooter. Ants grip, so you can run straight up the side of a hill, a stump or a soda can. Grass towers over you.
2. **Attacking is walking.** Stand on a spot you hold, press the button and choose how many ants come with you. They fall in behind you. Lead them along a path or up the slope to a glowing spot, press the button again, and you fight for it in a mini game.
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
1. 2 to 4 colonies. Each starts with one whole corner hill: 3 troops on the crown, 2 on each slope and 2 on each foot. Two players take opposite corners. Turn order is dealt at random each game. To even out who wins, some start with extra troops on their crown: with 3 colonies the second to play gets 1 and the third gets 2, and with 4 the last gets 1. Two colonies come out even without any.
2. Wild ants hold every other hill: 1 on each foot, 2 on each slope and 4 on the crown. With three players, the empty corner has 2 more on every spot. Without them it's a free hill for its two neighbors, and the colony between two rivals wins 27% of matches instead of 31%. The seat that starts there is dealt at random.
3. The host picks which mini game categories are on, and a length: quick (5 rounds) or full (8 rounds).

### A turn (2 minute timer, and none when you're the only person playing)
With 3 or 4 players, round 1 is a truce: you can take wild spots, but nobody can attack a rival until round 2.

The game opens up as it goes. Rounds 1 and 2 have three steps: Place, Attack and Move. Resources pile up from the start, and Build joins the row in round 3.

1. **Place.** Resources arrive on their own. You place new troops on any spots you hold on the hill that made them. Everyone gets at least 3 troops a turn. If your hills made fewer, place the rest on any spot you hold. With two colonies, the one behind gets 1 extra troop for every 4 points it trails by, up to 3, because nobody else can hold the leader back.
2. **Build,** from round 3, and only when you can afford something. Buy any of these. Each resource is used in two of the four builds, so every hill matters.
   - Recruit: 2 of one resource for 1 troop of that type, on a hill that makes that type.
   - Wall: 1 grit and 1 sap. Defenders on that spot get 1 extra life. Lost when the spot changes hands. One per spot.
   - Dig: 1 leaf and 1 grit. Tunnel from a foot you hold to a slope of a hill next door, skipping its feet. It stays for the rest of the game and every colony can use it. 4 tunnels at most on the map.
   - Rush: 1 sap and 1 sugar. Fight one more duel this turn. Once per turn.
   - Power-up: 1 leaf and 1 sugar. Draw a random one-use duel item. Hold 2 at most.
3. **Attack.** Send troops from one spot along connected spots, leaving at least 1 behind. After you take a spot, leave at least 1 there and keep going with the rest if you like. Every enemy spot on the way has to be beaten:
   - **Every fight with a person in it is a mini game** (the owner asked for this), wild ants included. Winning is the only way to take a spot.
   - You get 1 attack in round 1, 2 in round 2 and 3 from round 3. One of them can be on a rival. A rush adds one more, on anyone. Without a limit, whoever plays first can take three crowns before anyone may attack them, and wins 93% of games.
   - Against wild ants, one ant is one life on both sides, up to 5. Wild ants have no perk.
   - Bots fight wild ants without the mini game, so nobody waits for them. They win as often as the mini game would let them, and lose ants by the same rules.
4. **Move.** Move troops once between two spots you hold that connect through your own spots.

### How a turn looks

Someone who has never played should get through a whole turn without asking what to do. [turn-screens.jpg](turn-screens.jpg) shows all six screens. The colors and numbers in it are examples.

1. **One place to look: bottom center.** Four lines, always in this order: the steps, the instruction (about 46 px on a 1440 px window), one short reason, and the keys with what each does right now. The board sits a little higher to make room. Nothing else on screen tells you what to do.
2. **Enter always does the next sensible thing, and says what that is:** "Enter Send 6 ants", never "Enter Select". **N always ends the step, and says so:** "N Done attacking", "N End turn", never "N Next". When there's nothing sensible left to do, Enter ends the step.
3. **You drag your ants onto the board** (the owner asked for this).
   - Place: your new ants stand in a row above the instruction. They're the real 3D models of your species in your color, about 90 px long on a 1440 px window, idling. Five new ants means five ants standing there.
   - Pick one up and it lifts, dangles its legs and follows the pointer. The spots it can go to glow and the rest dim. The spot under it grows a ring and shows "2 +1". Let go and it drops in, the ground puffs, the number ticks up and the row closes the gap. Let go anywhere else and it runs back to the row.
   - Clicking a spot sends the next ant there. Drag an ant from a spot back to the row, or press Escape, to undo. Nothing is final until you go on to the next step.
   - Attack and Move are the same drag: pull from one of your spots to a glowing spot. All the ants that can go come along, the arrow follows the pointer, and the result shows as you hover. Letting go sends them.
   - Keyboard and controller do the same: arrows pick the spot, Enter drops one ant, holding Enter drops the rest. Touch works like the mouse.
   - When the row is empty: "All placed", and "Enter Start attacking".
4. **With keys, you pick the target and the game picks who goes.** On Attack, every spot you can reach glows and the arrows move between those only. The strongest spot next to the target sends its ants. One arrow on the ground runs from it to the target. Up and down change how many go, and Tab is still for details.
5. **You see the result before you press.** The instruction names the target: "Attack Bullet ant's 4 ants with 6?" Under it are whether you're ahead, even or behind, both head starts as dots, and what a win and a loss cost. Nothing covers the spots around the target, and the arrow comes down on it from above. On foot it's the same forecast, from the moment you choose how many ants to bring. The spot you're sending from shows how many stay.
6. **You see what happened after.** The ants run along the arrow, the spot changes color, and the instruction becomes the result for 2.6 seconds or until you press a key: "You took it, and lost no ants". Then it asks "Attack again?" with the next good target picked.
7. **A press or two for each thing.** Place is one drag per ant or one long Enter, each attack is one drag or 1 Enter, and so is Move. A first turn is about 6 actions.
8. **Build is a row of words where the instruction goes,** listing only what you can afford. The picked one is bright, with what it does and then what it costs under it, and it shows on the board before you buy: "+1" on the spot, a wall going up, a tunnel opening. What you can't afford is one dim line that says where to get it: "Wall needs 1 more sap, from the Woodpile". On this step every hill shows its name and what it makes.
   - Recruit: 1 more ant.
   - Wall: a bigger head start if this spot is attacked.
   - Tunnel: a shortcut into the hill next door.
   - Rush: 1 more attack this turn.
   - Power-up: a random power-up for a later fight.
   Recruit and Wall open in round 3, Rush and Power-up in round 4, and Tunnel in round 5. The line that starts the round names what's new.
9. **Going back.** Escape undoes your last pick. Ask first if you end a turn with a duel or ants still to use.
10. **No clock when you're the only person playing.** With more people it's 2 minutes, and it shows only for the last 20 seconds.
11. **An attack on you is announced.** For 1.7 seconds the board shows the arrow, "Steel blue ant is attacking you at the Garden foot" and how many ants each side has, and then the fight comes up. After it the board holds for a moment longer before the next move.
12. **The first time you meet a mini game, its rules stay up for 8 seconds.** After that it's 3, or 1 against wild ants. Playing alone, your browser remembers which ones you've met. In a room or with a friend beside you, each match starts fresh. Space starts it sooner once everyone in the fight has pressed it.
13. **Other colonies' turns are quick.** The board shows each move with one line about it: "Honeypot took the Birdbath crown and lost 2". About 0.8 seconds a move and 8 seconds a turn at most. A duel with no person in it is settled in about 3 seconds on the board. Hold Space to go faster.

| Step | Instruction | Reason | Keys |
|---|---|---|---|
| Place | Drag your 5 new ants onto your spots | More ants on a spot make it harder to take, and stronger when it attacks. | Arrows Pick a spot, Enter Place 1, Hold Enter Place all |
| Build | Wall, Recruit, Tunnel | Recruit: 1 more ant. Costs 2 of your 3 leaves. | Arrows Compare, Enter Buy, N Done building |
| Attack, wild | Drag ants onto a glowing spot to attack | Every spot you hold gets you more each turn. | Arrows Pick a target, Enter Send 6 ants, N Done attacking |
| Attack, rival | Drag ants onto a glowing spot to attack | Rivals fight back, so you'll play a mini game for it. | The same |
| After an attack | You took it, and lost no ants | Attack again, or press N to move on. | The same |
| Move | Drag ants to guard a spot, or end your turn | Guard the spots a rival can reach. | Arrows Pick a spot, Enter Move 1 ant, N End turn |

### What's on screen in the bird's-eye view

Four things: your goal at the top left ("Hold 3 crowns until your next turn to win."), your rivals and their crowns at the top right, your spots, and the instruction. The view switch joins the keys line. Everything else waits until you ask.

Under the goal: "Or have the most points after round 8", what a spot and a crown are worth, and the round. A crown stands over every hill in its holder's color. Your spots that a rival could take next turn say so: "4 can attack". While you place and move ants, rivals' spots next to yours show their numbers too. If a rival already holds enough crowns, the goal line says so on every turn until they lose one: "Bullet ant holds 3 crowns and wins next turn. Take one back."

1. **Numbers only where you can act.** Place: your spots. Attack: your spots that can attack, then the ones the picked spot can reach. Move: your spots. Every other spot keeps its owner's color and has no number.
2. **Color, not lines.** Each owned spot is a soft patch of its owner's color. Paths aren't painted. Only the picked spot shows where it leads.
3. **Who's winning** is one short line per colony at the top right: its color, its name and its crowns, as in "Fire ant" and two crowns out of three. Yours is bright.
4. **Pointing at a hill or spot** shows one line about it above the instruction: its name, who holds it and what it makes.
5. **Hold Tab to see everything:** every number, every hill name with what it makes, and the full table of spots, crowns, ants and resources. Let go and it fades.
6. **Resources** show from round 3, next to Build, and only yours.
7. **Keys:** show Enter and N, and Tab in your first two turns. The rest are under Controls in the Escape menu.

### Learning the game

1. **Three short screens explain it,** in your first game, each a title and one line: hold 4 crowns to win, what your species does, and that every attack is a mini game where more ants means a bigger head start. Each waits for Enter. Online, where others are waiting, it moves on after 3 seconds.
2. **Your first game has one rival,** and you go first, so there's wild land to grab. Going last, the wild spots next to you can be gone before your first turn, and Attack gets skipped.
3. **Each round adds one idea,** announced in one line as it starts. Round 1: "Grab wild spots. Nobody can attack you yet." Round 2: "The truce is over. Attack a rival and you fight it out in a mini game." Round 3: "Your stores are open. Build with what you've gathered."
4. **Close to the end,** say so: "Honeypot needs 1 more crown", then "Last 2 rounds".
5. **Every turn ends with one line:** "You took 3 spots and lost 2 ants".
6. **Things you can't afford say what's missing.** Costs are resource icons, and the ones you're short of are red.

### A duel
1. **Pick a game.** A random one from the categories that are on, shown before anyone piles on or picks a power-up. Every game comes up once before any comes back, and never the same one twice in a row unless only one is on.
2. **Pile on.** For 6 seconds, any other colony with a spot connected to the target can send troops in too. So a duel has 2 to 4 armies, and the winner takes the spot whoever they are. Stay out ends your part of the wait, and the clock stops once nobody is left to ask.
3. **Lives.** Between rivals, the biggest army gets 5 lives. The others get `max(1, round(5 * troops / biggest))`. Then add 1 for the defender if the attack comes from below, and 1 for a wall. Games without lives use the same number as a head start (see MINIGAMES.md), which grows faster than the gap: with 5 lives to 1, the bigger army still wins most of the time when its player is the weaker one. The title screen says what your ants got you ("You brought more ants, so you get 6 jumps to their 1") and what decides the game.
4. **Losses.** Half of a beaten attack, rounded down, runs home, and the rest fall. A losing defender loses the spot and every troop on it. The winner keeps 4 to 7 of every 10 troops, more for a clearer win and the same range in every mini game, and never loses more troops than the other side had.
5. **The defender has a slight edge,** as in Risk, because defenders often have fewer troops. Three things give it: ties go to the defender, the defender goes first in games with turns, and in games where ants push each other the defender is dug in and gets shoved a little less. With equal lives the defender should win 53 to 58% of duels. A much bigger army should still usually win.
6. **Raids.** Taking the crown of a rival's starting hill from that rival steals half of each resource they hold, rounded down.

### Winning
Hold 3 crowns at the start of your turn (4 crowns in a two player game). If the rounds run out first, the most points wins: 1 for each spot and 3 more for each crown. Ties go to total troops, and if those match too, the win is shared.

Your points show under your goal, and everyone's show next to their crowns.

Nobody is knocked out. A colony with no spots becomes exiles: each turn it gets 4 random troops and can attack any foot.

### The end
The board holds for two seconds so everyone sees the last move. Then the view cuts to the winning ant, close up, with the others behind it and petals coming down. The final table shows points, spots, crowns and ants. **Play again** starts a new match with the same colonies. Online, only the host can press it.

### Length
Full game with 4 players: 32 turns. At about 1.2 duels a turn, 35 seconds per duel and 45 seconds of walking and planning, that's roughly 45 minutes with four people. One person and three bots take about 14. Quick mode is about 30.

Nobody has to sit through a clock. A press from everyone in the fight starts a mini game early, and another moves the result along after a second.

### Bots
**Smart** bots each get one of five ways to play. **Easy** ones have no plan, never bring more than 3 lives to a fight, and press or let go a little late about half the time. In an Easy match wild ants slip the same way, and a beginner's first rival is always easy. The setup screen and the room both have the choice.

Each bot colony plays one of five styles, dealt fresh each match, so rivals want different things: the crown hunter goes for crowns, the wanderer spreads out, the hill keeper wants whole hills, the giant killer goes after the leader and the raider picks fights. They weigh every attack they can make by its odds and by what they could lose next turn. `node docs/audit/matches.ts` checks that each style wins about its fair share. The first rival a beginner meets has no style and plays gently.

### Power-ups
You choose whether to use one while the pile on timer runs. It works by itself once the duel starts. You're only offered the ones that help in the game that's coming, and you keep the rest.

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

## Views

**V flips between two views,** third person and bird's-eye. On a controller it's Y. The switch is always at the bottom right, with the view you're in bright: "Third person  Bird's-eye". The picture fades from one to the other, because a flight between them crosses empty grass, and you keep whatever you had picked. You can play a whole turn in either one, and there are no other modes to learn.

1. **Third person.** Close above your ant. You play by walking.
   - Place: stand on a spot you hold and press the button to drop new ants there.
   - Build: stand where you want it, then choose from what you can afford.
   - Attack starts here by itself: the camera drops in behind your ant, which is already standing with your biggest group next to a fight. It only walks when you do. Press the button: "Bring 5 ants with you?", with left and right to change it. They fall in behind you and the count on the spot drops. Lead them to a glowing spot: "Attack 2 wild ants? Mini game. Your 5 lives against their 2." Press again and the fight starts.
   - Move: the same, between your own spots.
   - Spots you can use glow, and a scent trail on the ground leads to the best one. When it's off to the side or behind you, an arrow at the edge of the screen says which way to turn.
   - **The camera is a third person shooter camera, like Fortnite** (the owner asked for this): low behind your ant and a little to one side, so you look past it at what's ahead. Forward is where you look.
   - **The mouse, Q and E or the right stick turn it, and nothing pulls it back afterwards.** Walking back or to one side turns the ant that way and it keeps going straight, while the view comes round behind it in about a second. Walking forward and to one side bends the view gently, 34 degrees a second at most. When you let go, the view stops with you. A camera that swings on its own makes people feel sick, and a faster version of this was too much, so it stands still when you do, and never rolls, bobs, shakes or zooms. Mouse speed is in the Escape menu, 1 to 9. It tips gently with the slope so your ant stays in view, 43 degrees a second at most.
   - **WASD or the arrows walk.** Escape gives the mouse back.
   - **Y looks from above instead,** at one fixed angle that never turns, for anyone who gets queasy. A thin ring marks your ant there. On a controller, click the right stick.
2. **Bird's-eye.** The whole yard. It answers two questions at a glance: who owns what, by color, and what you can do now. What's on screen is under What's on screen in the bird's-eye view.

   **You can zoom all the way in** (the owner asked for this, because the visuals are a big part of the fun). It's one smooth move with no steps, from the whole yard down to a single ant filling half the screen, close enough to see its hairs and eyes.
   - Scroll or pinch to zoom toward whatever is under the pointer. Drag empty ground to slide around. Plus and minus zoom on the spot you've picked, and the triggers do it on a controller.
   - The view starts looking down and tips over as you get close, so the last stretch is a low macro shot with the garden blurred behind it. It never goes through the ground or an object.
   - Z flies in to the spot you've picked, and Z again flies back out.
   - Color patches fade to a thin ring as you get close, so you see the sand, soil or cloth. Numbers stay small and step aside for the ants.
   - It gets sharper as you get closer: full screen resolution, real ants instead of dots, tight shadows, and grain you can make out on every surface. Up close the ants idle, clean their antennae and look around.
   - You can still play while zoomed in. When the turn needs you to see something off screen, an arrow at the edge points to it. The view zooms only when you do it.

## Look

- A real backyard at ant scale. Grass is a forest, and the props (soda can, bucket, stump) are landmarks. Warm late-afternoon sun, soft shadows, a slight tilt-shift blur on the map view.
- **Clean and sleek, with no boxes.** The world fills the screen and words sit straight on it. No cards, panels, pills, badges, borders, drop-down menus or button shapes, no chunky or slanted lettering, and no small all-caps labels. Menus are plain lists of words: the one you're on is bright and the rest step back. One typeface, Barlow Semi Condensed, in white. Copy [ui/ui.css](ui/ui.css).
- **Show it in the world first.** Troops on a spot are a number floating over the ants. Seats in the lobby are real ants standing on a twig with a name under each. Power-ups are real things lying by your ant (a drop of honeydew, a piece of bark), never cards. On screen you only see what you need right now, 5 things at most, in every view. Words never touch other words, and they sit over a soft shade so scenery never makes them hard to read.
- **Nothing moves the view but you.** Walking slides it along with your ant, and a duel holds one still view of the whole arena, from the side you start on. No turning, chasing, tilting or zooming, because it makes people feel sick.
- Spots are patches of trampled earth set into the ground with a thin ring in the owner's color, not raised game pieces.
- A duel is set at the hill it's about: lettuces at the Garden, the picnic cloth, sand towers, firewood, compost scraps or the birdbath behind the arena. Practice has the open lawn. Drain Climb is inside a downspout, so it always looks the same.
- Every held crown flies a petal flag in its owner's color. When a crown changes hands, the old flag is knocked down and the new one goes in with dust and petals, in 1.5 seconds. The view doesn't move. Each species' ring also has its own pattern (solid, double, dashes, dots, dash and dot, long arcs), so nobody has to tell colonies apart by color.
- Hills keep three ledges, so you can read the levels at a glance, but each one is built from what it's named after (What each hill is made of, below). Troops stand on their ledge, and tunnels show as dark holes with a dotted line between them.
- **Ants look real and cool, never cartoonish.** Think macro photography of real ants. They have a big head with working jaws, bent antennae that keep feeling around, a narrow waist, a glossy segmented abdomen, dark compound eyes, fine hairs, and six jointed legs that step three at a time and land on the ground they walk on. The shell is shiny and catches the sun along its edges.
- **Every colony is a different species, and you pick yours.** No two players can have the same one, so its color is also your color on the map. Each has its own body, so you'd know it from the outline alone. Each has one power on the board, listed in [RULEBOOK.md](RULEBOOK.md). In a mini game they all play the same, so the only edges there are troop perks and power-ups.

| Species | Color | Body |
|---|---|---|
| Fire ant | Red | Compact and bristly, stinger up |
| Bullet ant | Violet | The biggest. Near-black armor with a violet sheen, thick legs, long stinger |
| Steel blue ant | Blue | Long and sleek, slim waist, metallic, almost no hair |
| Honeypot ant | Gold | Pale body, short legs, a huge see-through amber abdomen |
| Weaver ant | Green | Slender, very long legs and antennae, pale green abdomen held high |
| Silver ant | Silver | Covered in short bright hairs, on long stilt legs |

- Wild ants are plain brown.
- Troop types are built differently, like real castes. Soldiers have a huge head and jaws. Scouts are slim with long legs. Harvesters carry a cut leaf. Engineers wear bark armor. Champions are 1.5 times bigger, with battle scars and a colony mark.
- The signature shot is the sweep from the spot you attacked into the duel arena. It takes about 1.8 seconds and hides the scene change.
- Build models from code first, with instancing for crowds. A downloaded model is fine if its license allows commercial use and the license file is in the repo. No generated images.
- Every hit, fall and capture gets a sound and particles. The screen never shakes.

### What each hill is made of

**Cover the names and anyone can still say which hill is which,** from the bird's-eye view and from the ground. The ground, the edge and the big things on it all change. Only the ants' digging is the same everywhere.

Sizes are real: 1 map unit is about 4 cm, so a hill is half a meter wide, a strawberry comes up to your ant's head several times over, and a sugar cube is a boulder.

| Hill | Ground | What's on it | From above |
|---|---|---|---|
| Garden | Dark, damp, freshly dug soil raked into furrows | Rows of lettuce and radish seedlings, a tipped terracotta pot, a wooden plant label, a trowel stuck in the side | Dark brown with bright green rows |
| Compost Heap | Rotting layers: brown leaves, coffee grounds, straw | Banana peel, eggshell halves, an apple core, orange rind, carrot tops, a few mushrooms, a little steam | Patchy orange, yellow and near-black |
| Picnic | A checked cloth draped over the mound, creased and grass stained at the hem | A sandwich with a bite out of it, strawberries, spilled sugar cubes, a cookie, a paper plate, a fork | Cream and faded red checks |
| Woodpile | Bark chips and sawdust | Split logs and branches stacked up the ledges with the cut ends showing, moss, bracket fungus, beads of amber sap | Pale log ends and dark bark |
| Birdbath | Worn gray stone in round tiers, mossy in the joints | Shallow water in the rings and a damp rim, a feather, a floating leaf, pebbles | A gray stone ring with bright water |
| Sandbox | Pale raked sand, damp and darker low down | Sandcastle towers with a shell and a twig flag, a plastic spade, a wooden frame along one side | Pale sand with towers |

1. **Spots and paths stay clear.** Nothing taller than an ant within 1.4 units of a spot or 0.8 of a path, and nothing hides a spot from the bird's-eye view.
2. **Big things are solid** or sit where nobody walks.
3. Owner colors have to read on every hill, so nothing on a hill is as strong a color as a colony.
4. It still runs at 60 frames a second and loads in under 2 seconds.

## Motion

**Nothing in this game ever jumps.** Cameras, ants, land, numbers and words all move from where they are to where they're going.

| What changes | How it moves | Time |
|---|---|---|
| Your pick | The bright word or the ring slides to the next one | 0.15 s |
| Flipping species | The whole line of ants walks along on its own legs until the next one stands in front. The name cross-fades | 0.7 s |
| Flipping troop type | The ant walks off as the next one walks in | 0.7 s |
| Changing view or hill | The camera flies there in one curve | 0.9 s |
| Going to another screen | The camera moves if it's the same place. Otherwise a soft cross-fade. The shade behind the words fades too | 0.6 s |
| Opening the Escape menu | The world dims and the words fade in | 0.25 s |
| Next step, new instruction, any text | Old words fade out as new ones fade in, in the same spot | 0.25 s |
| Resources and troop counts | Count up or down | 0.3 s |
| A spot changing hands | The new color spreads out from the spot and along its paths | 0.6 s |
| Into a duel | From above, the camera moves in on the spot, then the picture fades to the mini game with its title already up. On foot the camera stays put and the picture fades | 1 s, then 0.45 s. On foot 0.4 s, then 0.45 s |
| End of a duel | The result holds and the picture fades back to the spot. From above, the camera pulls out from it | 2 s, then 1.2 s |

1. Start and stop gently. No bounce and no constant speed.
2. **Never make anyone wait.** A new press takes over from wherever things are, at the speed they're moving. Holding an arrow keeps the line walking. Presses never pile up.
3. The clock stops while the camera is flying to your turn.
4. It takes the same time at 60 and 120 frames a second.
5. If the computer asks for reduced motion, use short fades.
6. Mini games stay instant. Your ant reacts to a press right away, as in Duel physics and feel.

One small helper, `src/client/motion.ts`, does all of it, so times live in one place. Text has to change in place: replacing the whole screen's HTML restarts every fade.

## Sound

All of it is made in code (`src/client/sound.ts`), so there are no files to load or license.

1. **`cues.ts` decides what to play** by comparing each frame with the last, so an order, a hit or a point is heard once, online too. `sound.ts` plays it.
2. **You hear what matters to you.** Your captures, losses, points and jumps are louder than everyone else's. The harder a hit, the heavier it sounds.
3. **Two tunes.** A slow thumb piano with birds on the board, and drums with a bass line in a mini game. Each makes up a new melody about every minute. The music dips for a win, a loss and the start of a game.
4. **Sound and Music have their own levels,** 0 to 9, in the Escape menu. Browsers stay silent until the first key or click.

## Controls

Every mini game uses one stick and one button, so anyone can learn it from one line of text.
- Keyboard: WASD + Space, and arrows + Enter, for two people on one keyboard. Gamepads for everyone else.
- Walking adds the mouse, Q and E, or a second stick to turn the camera, and a jump and a dash button.
- In mini games the camera holds still, and your stick is relative to it.
- **Everything works with only arrow keys, Enter and Escape,** and the same on a controller with the stick, A and B. WASD works like the arrows in menus. The mouse works everywhere too.
  1. Arrows go to the nearest thing in that direction on screen, not the next one in a list.
  2. Every screen opens with its main choice already picked, and your pick stays put after you press Enter.
  3. There's one pick at a time and it's obvious: bright and slightly bigger in menus, a white ring on the ground. Pointing with the mouse moves the same pick.
  4. Left and right flip through choices with several values, like species, length or number of colonies.
  5. On the map, arrows go from spot to spot. After you pick a target, left and right change how many ants you send.
  6. Escape goes back one step. In a game with nothing picked it opens Resume, Controls and Quit. It never drops you out of a game by itself.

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
5. If someone drops or misses a whole turn, a bot takes over. The same link, or any key if they're still connected, puts them back in their seat. If the host leaves, the next person becomes host.
6. The server serves the built client too, so one address runs the whole game. Settings come from environment variables, with no account names or keys in the code.
7. Names are the only thing players type. Limit them to 12 characters and escape them. Cap rooms, message sizes and message rates.

## Milestones

0. **Walk the yard.** One realistic ant running around all six hills with a follow camera, jump, dash, and a few troops trailing behind. Plus `/ants.html`, a turntable that shows every colony and troop type up close. This is the first thing the owner sees, so it comes before everything else.
1. **A full game with friends.** Map, turns, bots, the dive, Bottle Cap Sumo and Cookie Crumble, on one screen and online. Done when two browsers in one room and two bots finish a full game.
2. **Eight mini games and the category filter.** Plus sound, power-ups and the look above.
3. **On a public link.** Hosted, with reconnects tested on two different networks.
4. **30 to 40 mini games,** built and audited in batches of six (see MINIGAMES.md), and balance.

### The two mini games for milestone 1
- **Bottle Cap Sumo (survive).** Ants shove each other off a bottle cap that shrinks. Button is a dash that pushes harder and has a 1 second cooldown. Falling costs a life and you drop back in after 1 second. Last colony with lives wins. At 30 seconds, most lives wins.
- **Cookie Crumble (survive).** Ants fight on one cookie made of hex tiles. Nothing breaks for the first 3.5 seconds. Then a tile falls about 0.33 seconds after someone steps on it, and from 4 seconds the rim crumbles inward. Button is a lunge that knocks rivals back. It's played in rounds (the owner asked for this): fall off and you're out until the round ends. The last ant standing keeps its lives and everyone else loses one. Then everyone starts again on a fresh cookie that crumbles sooner and faster, until only one colony has lives left. If the last two fall together, only the attacker loses a life. A round takes about 5 seconds and an even fight about 45.

## Everything reacts

The owner wants physics and graphics to carry the game. If an ant touches it, it should move the way the real thing would at that size. Judge each one by watching it, not by reading the code.

**In the yard** (for looks only, on each player's own screen, so it never changes a turn or needs syncing)

1. **Grass and flowers bend** away from ants as they push through, then spring back with a little overshoot.
2. **Small things get pushed:** crumbs, pebbles, dry leaves, sugar cubes, berries and twigs roll, slide and tumble with their own weight. A leaf flutters and a sugar cube thuds. They slowly find their way back once nobody's near, so spots and paths stay clear.
3. **The ground answers:** running kicks up grains, a dash throws a spray, and a landing leaves a puff. Sand sprays, soil crumbles, cloth dents and water ripples.
4. **Ants have weight:** the abdomen lags and swings, the antennae whip, the legs give when they land, and an ant leans into a turn. Dropping an ant onto a spot makes it bounce and settle.

**In duels** (part of the rules, the same for everyone)

5. **The cookie really breaks.** Each piece cracks into 5 to 8 uneven chunks that tumble, knock into each other and into ants, and land on the soil below. Ants that fall land down there too, instead of vanishing.
6. **The bottle cap rocks.** It sits on a pebble and tips toward the weight, up to about 6 degrees, so where you stand matters and a pile-up at one edge is dangerous. Ants slide a little downhill. The camera stays still.
7. **Ants are shaped like ants.** Head, middle and abdomen each have their own collider, so a hit on the side spins you and a hit to the head stops you. Bodies never sink into each other.
8. **Hits read at a glance:** the harder the hit, the more it shows in the tumble, the debris and the sound, and never by moving the camera.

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

1. `npm test` covers the rules: harvest, placing troops, each build, marching through several spots, uphill lives, pile on, losses, raids, winning and exiles.
2. `npm run sim -- --games 200` plays full bot games with no browser and prints: finished games, average turns, how often each seat wins, and how often the bigger army wins a duel. Targets: every game finishes, no seat wins more than 35% with four equal bots, the bigger army wins 60% to 75% of duels, and there are 1 to 1.5 duels a turn.
3. A browser smoke test starts a game, plays a duel and saves screenshots with no console errors.
4. An online test puts two browsers in one room, plays a duel, drops one, and brings it back to the same seat.
5. 60 frames per second on a laptop.

## Where ideas came from

Digging, special middle hills, X-shaped paths, the 1-for-2 loss rule, the troop names, eight-sided tiles and the dark soil look come from the owner's two-player Ant Hill board game prototype (v0.4). Its deckbuilding is left out because drawing and buying cards would slow down a party game.
