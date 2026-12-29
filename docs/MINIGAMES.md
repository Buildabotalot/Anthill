# Ant Hill: mini games

Duels for 2 to 4 ants, good with two first. The goal is 30 to 40 finished games. This list has 40, and boring ones get cut and replaced. 22 are playable: 1, 2, 3, 5, 7, 9, 12, 16, 19, 20, 21, 23, 25 to 29, 35 and 37 to 40. Of those, 19, 25, 26 and 35 are off by default, but you can still pick them. The feel to aim for is Fall Guys and Mario Party, with real-looking ants in real-looking places. Each uses one stick and one button. Rules for lives and troops are in [SPEC.md](SPEC.md).

## Rules for every mini game

1. Skill decides it. Random setups are fine, but random results aren't.
2. A new player gets it in 3 seconds from the name, one line on what to do, and what the button does.
3. The camera holds still for the whole game and shows the whole arena, from the side you start on. It never turns, follows or zooms. Every game has to be readable from there, so mark edges, landing spots and danger on the ground. Nothing on screen can be a secret, because friends may be sitting together.
4. The biggest army has an edge the others can overcome. Tune each game so the bigger army wins 60% to 75% of the time with equal bots.
5. The winner's health is `0.35 * (1 + margin)`. In lives games the margin is `lives left / lives at the start`. In score games it is `(winner's score - runner-up's) / winner's score`.
6. Ties go to the defender, then to the smaller army. In games with turns, the defender goes first.

## The list

**Full** games are small arenas you run around in for 25 to 35 seconds. **Quick** games are one simple thing done well, over in 8 to 20 seconds: one flick, one jump, one good moment of timing. Mix them so two heavy ones rarely come back to back.

| # | Game | Category | Size | What you do | Button | What more troops give you |
|---|---|---|---|---|---|---|
| 1 | Bottle Cap Sumo | Survive | Full | Shove rivals off a shrinking cap | Dash | Lives |
| 2 | Cookie Crumble | Survive | Full | Stay on a cookie that falls apart. Last one standing wins the round, then a fresh cookie | Lunge | Lives |
| 3 | Hose Whip | Survive | Quick | Jump a garden hose that keeps changing speed | Jump | Lives |
| 4 | Magnifying Glass | Survive | Full | Outrun a burning spot of sunlight | Dash | Lives |
| 5 | Berry Fight | Shoot | Full | Throw berries across a picnic plate | Hold to aim far, let go to throw | Lives |
| 6 | Acid Bounce | Shoot | Full | Fire shots that bounce off pebble walls | Shoot | Lives |
| 7 | Drain Climb | Race | Full | Climb a drainpipe ahead of rising water, on wide ledges or small leaves that bounce you up two | Jump | Head start |
| 8 | Mower Run | Race | Full | Weave through grass with a mower behind you | Dash | Lives |
| 9 | Crumb Rush | Grab | Full | Carry crumbs home, and bump rivals to spill theirs | Bump | Starting crumbs |
| 10 | Gummy Bear | Grab | Full | Hold the gummy bear longest while everyone chases you | Tackle | Starting seconds |
| 11 | Bird Freeze | Outsmart | Full | Sneak up on the pie, but freeze when the bird looks | Poke a rival so they twitch | Lives |
| 12 | Three Tunnels | Outsmart | Quick | Pick a tunnel nobody else picks | None | Starting points |
| 13 | Domino Wall | Survive | Full | Slip through the gaps in walls of dominoes that sweep the table | Jump | Lives |
| 14 | Picnic Scramble | Race | Full | Run an obstacle course of rolling cans, spinning forks and swinging spoons | Jump | Head start |

| 15 | Lily Pad | Survive | Full | Balance on a floating leaf that tips with everyone's weight | Stomp | Lives |
| 16 | Twig Roll | Survive | Quick | Stay on a rolling twig longer than your rival | Jump | Lives |
| 17 | Spoon Catapult | Shoot | Full | Fling peas to knock down a rival's sugar cube wall | Hold and let go | Extra cubes |
| 18 | Marble Alley | Shoot | Full | Roll marbles to knock rivals off a sloping board | Push | Lives |
| 19 | Acorn Hoops | Shoot | Quick | Flick acorns through a hoop made from a bent twig | Hold and let go | Extra shots |
| 20 | Cap Toss | Shoot | Quick | Throw a bottle cap like a disc and land it nearest the target | Hold and let go | Extra throws |
| 21 | Crumb Curling | Shoot | Quick | Slide crumbs to the middle and knock your rival's away | Hold and let go | Extra crumbs |
| 22 | Gutter Boats | Race | Full | Steer a leaf boat down a gutter and bump rivals into the sides | Paddle | Head start |
| 23 | Long Jump | Race | Quick | Run up, take off at the edge and fly the furthest | Jump | Extra tries |
| 24 | Bark Slide | Race | Full | Slide down a wet slide on a piece of bark | Jump | Head start |
| 25 | Leaf Sprint | Race | Quick | Go on the signal and hit each step in rhythm | Step | Head start |
| 26 | Snail Derby | Race | Quick | Poke your snail along, but not so often that it hides | Poke | Head start |
| 27 | Bubble Pop | Grab | Quick | Pop the most bubbles before they drift away | Jump | Starting points |
| 28 | Tug of Worm | Grab | Quick | Pull a gummy worm until your rival lands in the puddle | Pull in rhythm | Starting pull |
| 29 | Pea Soccer | Grab | Full | Push a pea into your rival's goal | Kick | Starting goals |
| 30 | King of the Lid | Grab | Quick | Hold the middle of a jam jar lid the longest | Shove | Starting seconds |
| 31 | Jam Tracks | Grab | Full | Cover the most toast in your color of jam | Splash | Starting patch |
| 32 | Copycat | Outsmart | Quick | Repeat a pattern of steps that keeps getting longer | None | Lives |
| 33 | Fireflies | Outsmart | Quick | Remember which stones were lit once the lights go out | Hop | Lives |
| 34 | Sugar Tower | Outsmart | Quick | Stack cubes on a shared tower without being the one who topples it | Drop | Lives |
| 35 | Quick Draw | Race | Quick | Strike the moment the leaf drops, but never early | Strike | Lives |
| 36 | Lost in the Crowd | Outsmart | Full | Work out which ant is yours among 30 lookalikes, then tackle your rival | Tackle | Lives |
| 37 | Sap Trails | Outsmart | Full | Leave a sticky trail as you run, and cut your rival off with it | Hop a trail, every 4 seconds | Lives |
| 38 | Hot Seed | Survive | Full | Pass a swelling seed before it pops | Dash | Up to one extra life, faster running and a quicker dash |
| 39 | Pincer Duel | Outsmart | Full | Bait a miss, then bite | Tap to bite, hold to block | Lives |
| 40 | Scent Slab | Grab | Full | Mark the most tiles, and take your rival's | Dash three tiles wide, every 3 seconds | Faster running and dashing |

That's 7 for Shoot, 8 each for Survive, Grab and Outsmart, and 9 for Race.

## How to get to 40

1. **Get two right.** Bottle Cap Sumo and Cookie Crumble pass [AUDIT.md](AUDIT.md), and the owner has played both against someone.
2. **Make a kit.** One game is one file of rules, one file of visuals and one line in the list. Movement, hits, falls, jumps, lives, scores, cameras and bot basics are shared. Test the kit by building 5, 7, 9 and 12, so every category has at least one game, plus 19 and 20. Those two share one control: aim with the stick, hold for power, let go to throw. With a mouse you drag back and flick. The other throwing games reuse it.
3. **Build in batches of six.** One agent builds each full game, or two or three quick ones, in its own copy of the repo, and a different one audits it. Only games that pass get merged.
4. **Cut.** After each batch the owner plays them all and drops the weakest. Better to have 30 good ones than 40 with filler.
5. **Keep it light.** A duel loads only its own game, so the 40th doesn't slow down the first.

## Details for milestone 2

Numbers are starting points to tune by playing.

### Berry Fight
- A round plate 16 units across, with four sugar cubes as cover. Berries fly in an arc.
- Tap for a short throw. Hold up to 0.8 seconds for a long one, with a landing marker everyone can see. You walk at half speed while holding.
- A hit costs a life, knocks you back and makes you untouchable for 1 second. Throws have a 0.5 second cooldown.
- Cubes break after 3 hits, so cover runs out. At 30 seconds, most lives wins.

### Drain Climb
- A side-on climb up a drainpipe about 40 units tall, with ledges, sliding drips and gaps. Everyone climbs the same layout, built from the seed.
- The camera follows the leader. The water starts rising after 2 seconds and speeds up. Touching it washes you back 4 units and stuns you for half a second, so nobody is knocked out.
- Each life above 1 is worth a 0.4 second head start.
- First to the top wins. At 35 seconds, highest wins. Score is height.

### Crumb Rush
- A 20 by 20 blanket with a nest in each corner. 12 crumbs at the start, and a new one every second.
- Carry up to 3. Each one slows you by 12%. Drop them at your nest to score.
- A bump makes the other ant spill what it's carrying. 1 second cooldown.
- One golden crumb worth 3 lands in the middle at 15 seconds, with a 3 second warning.
- Start with 1 crumb banked for each life above 1. Most crumbs at 30 seconds wins.

### Three Tunnels
- Seven rounds of 4 seconds. Three tunnels show their prize: 3, 2 and 1 crumbs, shuffled each round.
- Hold left, up or right as the timer hits zero. Ants stay still until then, so nobody sees your pick.
- Shared picks cancel. If two solo picks remain, 3 beats 2, 2 beats 1, and 1 steals 3. The winner takes the larger prize. Otherwise each solo pick earns its prize.
- Start with 1 point for every 2 lives, rounded down. Most points wins.

## Where ideas came from

In a [Fall Guys player thread](https://steamcommunity.com/app/1097150/discussions/0/2796125475572064959), falling hex tiles are the most named favorite, and the slime climb, the sweeping walls and the obstacle courses are liked too. Those led to Cookie Crumble, Drain Climb, Domino Wall and Picnic Scramble. One player there says "The more random it is, the less I like it." A [Pummel Party thread](https://steamcommunity.com/app/880940/discussions/2/1742229167208142529) says everyone loves the snowball game, which is why Berry Fight is in milestone 2. Hose Whip is a jump rope game like Hot Rope Jump in [Mario Party Superstars](https://www.mariowiki.com/List_of_Mario_Party_Superstars_minigames). Use the ideas only: names, art, levels and code are our own.
