# Ant Hill: review and plan

The worst problem, going first and winning nearly every time, is fixed, and turn order now comes out about even with two, three or four players. What holds it back most is the wait between turns with four players. Whether it's fun is for people to say. This merges six reviews from December 26, 2026: two first-time players' sessions, a check of all 18 mini games with scripts that play at human speed, and three code and balance reviews. The first three scored the game 5 out of 10 and the last three scored it 6. Two new ones on December 28, a first-time player's and one from the code, gave it 6.5 and 6. Rows 28 to 39 were built after those, so the scores don't count them.

Codex builds, Claude checks each commit and pushes it. A line moves to Built once it has been measured again.

## What the reviews found, most important first

| | Problem | What changed | Now |
|---|---|---|---|
| 1 | Whoever went first took three crowns before anyone could stop it, and won 93% of matches between good bots | One attack in round 1, two in round 2, three after that, with one on a rival | Built |
| 2 | Sending two ants was as good as sending ten | Against wild ants, one ant is one life. Against a rival, the bigger army gets 5 lives and the smaller one its share | Built |
| 3 | Every bot played the same way, so matches did too | Five bot styles that plan ahead, and an Easy setting | Built |
| 4 | Species only looked different | Each has its own power on the board ([rulebook](RULEBOOK.md)) | Built |
| 5 | Two-player matches were over by half time | The colony that's behind gets up to 3 extra ants a turn | Built |
| 6 | A rival could win without warning | A warning a turn ahead that says how to stop it | Built |
| 7 | Long waits between turns | Shorter pile-ons, briefings and results, and a button to skip each one. With four players the wait is 9 to 22 seconds, down from 10 to 27 | Built |
| 8 | No sound, no real ending, no rematch | Sound and music, a winner's screen, and Play again | Built |
| 9 | Two people on one keyboard couldn't tell whose turn or keys were whose | Names, colors and keys on every shared screen | Built |
| 10 | In 11 of 18 mini games, a person with one life beat a five-life bot more than half the time | Bots react and aim about as well as a person. One life now beats five 7 to 29% of the time in the 16 games rechecked, and Easy bots press late the way a new player does | Built |
| 11 | How many ants survive a win depended on which mini game came up | A win keeps 4 to 7 of every 10 ants in every game, more for a clearer win | Built |
| 12 | The same mini games kept coming back | A shuffled bag, so every game comes up once before any comes back. Tug of Worm is now about answering your rival, so it no longer plays like Leaf Sprint | Built |
| 13 | Troop perks and power-ups sometimes did nothing, or hurt | You see the game before you pick an item, and only the items that help are offered. In the six games that were furthest off, nearly every perk now helps, most by 3 to 15 points | Built |
| 14 | Online, the player with the faster connection won Quick Draw | The room allows for each player's connection delay, up to 0.15 seconds | Built |
| 15 | Three arenas looked unfinished, and all of them had the same background | New arenas, and the hill you're fighting over behind every fight | Built |
| 16 | Taking a crown felt like taking any other spot | A flag on every crown, and a moment when it changes hands | Built |
| 17 | The walking view swung round at 115 degrees a second, tipped sharply down hills and bumped after landing on a hill | It turns itself at 46 degrees a second for a side and 60 for a full turn, tips a third as fast, and a new move starts at the speed of the last one. On foot the words are at the top, clear of your ant | Built |
| 18 | New players couldn't say what an attack would cost them, what the crowns were for or why a mini game ended as it did | Lives, wins and losses shown before you press, a crown over every hill, warnings on spots a rival can take, and each mini game says what decides it | Built, tested on 9 fresh readers (below) |
| 19 | Every fight started and ended with a freeze and a hard cut | From above, the camera moves in on the spot, fades to the mini game and pulls back out. On foot it stays still and only the picture fades | Built |
| 20 | In timing games a much bigger army lost most fights if its player was weaker | Head starts grow with the gap. At 5 lives to 1 the weaker player now wins 61 to 97% in every game | Built |
| 21 | Ants shrank into each other at the edge of two arenas, and two kicks at once depended on player order | Both fixed, and checked in every game by script | Built |
| 22 | The first picture of a fight came late, and the map redrew everything when nothing had changed | On an Apple M5 the first picture of a fight now takes 17 milliseconds, down from 60, and a still map draws nothing. The slowest picture in a tour of every view takes 33 milliseconds, one late frame at 60 a second | Built |
| 23 | Someone who stopped playing held everyone up for two minutes every turn | After one missed turn a bot plays for them until they press a key. If the host leaves, the next person becomes host | Built |
| 24 | A fight went on after nobody could catch up | It ends once it's decided and every throw has landed, and says so. That cuts about 8% of the time spent in fights, and in 18 mini games it never changed a winner | Built |
| 25 | Watching other people's fights left you nothing to do | V shows the board while they fight, and brings you back for the result | Built |
| 26 | The first match always used Easy bots, whatever the setting said | The setting is honored from the first match, and the host can change it in the room | Built |
| 27 | On laptops, notes on neighboring spots ran into each other | A note only shows where it fits, otherwise a line in the rival's color does the job. None touch on 216 mid-match boards at three laptop sizes | Built |

| 28 | When a rival attacked, the mini game just started | A warning first: who, where, how many ants against yours, and that winning the mini game keeps the spot | Built |
| 29 | Fights with wild ants, the least interesting ones, took as long as fights with rivals | Shorter clocks and briefings. From attack to return they take 12 seconds, down from 21, and the odds moved by 7 points at most | Built |
| 30 | The rules of a new mini game were gone before you'd read them | They stay up for 8 seconds the first time you meet it, in bigger type, and Space starts sooner. Your browser remembers the ones you know | Built |
| 31 | The head start shown before an attack didn't match the mini game, and the Cap Toss score read backwards | The briefing ties them together ("8 throws to their 2"), and the score says dead center is 100 | Built |
| 32 | Five things to build showed up at once, with prices only on some | They open over rounds 3 to 5. Each says what it does and costs, and each hill says what it makes in words | Built |
| 33 | Changing views was a hard cut, Quit ended a match at once, and Start was 10 key presses away | A fade, a question first, and 1 press. There's also a How to play page | Built |
| 34 | Three mini games had a trick that worked too well: circling in Berry Fight, pressing at a fixed moment in Long Jump, and knowing which way the cap tips in Sumo | Circling now wins none of 480 fights and the best fixed moment 157 of 360. The cap tips a different way each round | Built |
| 35 | Timing games were unfair on a connection whose delay keeps changing | They sit out while a fighter's connection is unsteady, and come back when it settles | Built, tested with made-up delays only |
| 36 | The last player's final turn went on after it could change anything | It ends after their attacks | Built |
| 37 | An extra ant was worth far more in some mini games than others | In all 18, the bigger army's chance is now within 10 points of the typical game at 5 lives to 1 and at 3 to 1 | Built |
| 38 | With three players, the second seat always started between two rivals and won 25% | That corner is dealt at random, and more wild ants hold the empty corner its rivals used to take for free. The colony in the middle now wins 31%, and a fair share is 33% | Built |
| 39 | Too many mini games were the same test. Seven of the 17 default games were one button on a cue, and only two were about outsmarting anyone | Four new games won by reading your rival: Sap Trails, Hot Seed, Pincer Duel and Scent Slab. Three cue games are off by default, so it's now four of 18. Drain Climb has a choice of route | Built |

## How whole matches come out

From `node docs/audit/matches.ts`, bots only, with every mini game played for real.

| | 2 players | 3 players | 4 players |
|---|---|---|---|
| Matches | 960 | 960 | 1,920 |
| Wins by turn order | 48, 52% | 33, 33, 35% | 28, 24, 21, 27% |
| Wins by species, lowest to highest | 45 to 57% | 29 to 39% | 20 to 30% |
| Wins by bot style, lowest to highest | 36 to 63% | 30 to 36% | 20 to 29% |
| Leader at half time wins | 68% | 64% | 59% |
| Mini games in a match, and different ones | 14 and 14 | 26 and 18 | 37 and 18 |

An even share is 50, 33 and 25%. Rows can add up to 101 after rounding. Turn order is good to about 3 points either way with two or three players and 2 with four. With four, going first is worth about 3 points. Giving the third player, or everyone but the first, one extra ant didn't change that, so only the last player gets one. Species and styles are looser, because each one only plays in some of the matches.

## Still open

1. **People have to play it.** Scripts can't tell if a mini game is fun, if the music is good or if a turn drags.
2. Real controllers, slower laptops and friends on other networks haven't been tested.
3. Matches can't be saved and picked up later.
4. Online play needs a computer on the same network, or a server someone runs.
5. With two players, holding whole hills wins less often than raiding.
6. A beginner beats an Easy bot 53 to 89% of the time in the default games, but only 39% in Acorn Hoops, which is off by default.
7. With four people playing, each one spends about 15 of a match's 26 minutes waiting (an estimate from before fights ended early, allowing 15 seconds of thinking a turn). They can plan on the board during it, but the wait itself is still long.
8. Mini games take about two thirds of a match.

## How clarity is checked

Three fresh readers see screens from the first three rounds, with nothing explained, and answer 11 questions worth 20 points: how you win, what to do now, what an attack costs. The pass mark is an average of 16. Three rounds of fixes took the average from 14 to 16 to 18.5. In a fourth round with three new readers, all three understood the goal, the warning and what an attack costs, but tripped on the Cap Toss score, the head start dots and the build prices. After the fixes a fresh reader got all of those right. The readers are AI, and they read more of the screen than people do, so real players still have to confirm it.

## How the physics is checked

`node docs/audit/physics.ts` plays every mini game and prints a pass or a fail for 74 checks: how fast an ant gets going, stops and turns, how forgiving a jump is, whether a hit keeps its momentum, whether anyone gains from being listed first, whether ants keep their size at an edge, and whether thrown and rolling things slow down naturally. All 74 pass.

## How the camera is checked

`node docs/audit/camera.ts` plays the real controls through the real camera and prints a pass or a fail for 29 checks: how fast it turns and tilts by itself, how sharply it starts and stops, whether your ant stays in sight, whether moves on the map jolt, and whether other frame rates look the same. The limits come from motion sickness studies and from the published code of other games. Where nothing was published, the limit is our own estimate.

## Rules that don't change

1. **Only the player moves the camera.** Nothing may turn, chase, shake or zoom the view by itself, except to move in on a fight and back out. On foot it comes round behind you only while you walk, and never faster than 60 degrees a second. A duel holds one still view of the whole arena.
2. **Every fight with a person in it is a mini game,** wild ants included.
3. **The defender has a slight edge.** With equal lives the defender wins 53 to 55% across all the games.
4. No middle dots or slashes between items, and no two pieces of text may touch.
