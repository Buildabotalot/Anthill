# Ant Hill: mini games

Fourteen duels for 2 to 4 ants. The feel to aim for is Fall Guys and Mario Party, with real-looking ants in real-looking places. Each lasts 25 to 35 seconds and uses one stick and one button. Rules for lives and troops are in [SPEC.md](SPEC.md).

## Rules for every mini game

1. Skill decides it. Random setups are fine, but random results aren't.
2. A new player gets it in 3 seconds from the name, one line on what to do, and what the button does.
3. The camera is low and behind your own ant, or one low shared camera when several people play on one screen. Every game has to be readable from there, so mark edges, landing spots and danger on the ground. Nothing on screen can be a secret, because friends may be sitting together.
4. The biggest army has an edge the others can overcome. Tune each game so the bigger army wins 60% to 75% of the time with equal bots.
5. In lives games, health is `lives left / lives at the start`. In score games, health is `clamp(winner's margin / winner's score, 0.2, 1)`.
6. Ties go to the defender, then to the smaller army.

## The list

| # | Game | Category | What you do | Button | What more troops give you |
|---|---|---|---|---|---|
| 1 | Bottle Cap Sumo | Survive | Shove rivals off a shrinking cap | Dash | Lives |
| 2 | Cookie Crumble | Survive | Stay on a cookie that falls apart | Hop | Lives |
| 3 | Hose Whip | Survive | Jump a garden hose that spins faster and faster | Jump | Lives |
| 4 | Magnifying Glass | Survive | Outrun a burning spot of sunlight | Dash | Lives |
| 5 | Berry Fight | Shoot | Throw berries across a picnic plate | Hold to aim far, let go to throw | Lives |
| 6 | Acid Bounce | Shoot | Fire shots that bounce off pebble walls | Shoot | Lives |
| 7 | Drain Climb | Race | Climb a drainpipe ahead of rising water | Jump | Head start |
| 8 | Mower Run | Race | Weave through grass with a mower behind you | Dash | Lives |
| 9 | Crumb Rush | Grab | Carry crumbs home, and bump rivals to spill theirs | Bump | Starting crumbs |
| 10 | Gummy Bear | Grab | Hold the gummy bear longest while everyone chases you | Tackle | Starting seconds |
| 11 | Bird Freeze | Outsmart | Sneak up on the pie, but freeze when the bird looks | Poke a rival so they twitch | Lives |
| 12 | Three Tunnels | Outsmart | Pick a tunnel nobody else picks | None | Starting points |
| 13 | Domino Wall | Survive | Slip through the gaps in walls of dominoes that sweep the table | Jump | Lives |
| 14 | Picnic Scramble | Race | Run an obstacle course of rolling cans, spinning forks and swinging spoons | Jump | Head start |

Milestone 1 builds 1 and 2. Milestone 2 adds 5, 7, 9 and 12, so every category has at least one. Milestone 4 adds the rest.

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
- Pick a tunnel alone and you get the prize. Pick the same one as someone else and neither of you gets anything.
- Start with 1 point for every 2 lives, rounded down. Most points wins.

## Where ideas came from

In a [Fall Guys player thread](https://steamcommunity.com/app/1097150/discussions/0/2796125475572064959), falling hex tiles are the most named favorite, and the slime climb, the sweeping walls and the obstacle courses are liked too. Those led to Cookie Crumble, Drain Climb, Domino Wall and Picnic Scramble. One player there says "The more random it is, the less I like it." A [Pummel Party thread](https://steamcommunity.com/app/880940/discussions/2/1742229167208142529) says everyone loves the snowball game, which is why Berry Fight is in milestone 2. Hose Whip is a jump rope game like Hot Rope Jump in [Mario Party Superstars](https://www.mariowiki.com/List_of_Mario_Party_Superstars_minigames). Use the ideas only: names, art, levels and code are our own.
