# Ant Hill: review and plan

The worst problem, going first and winning nearly every time, is fixed, and turn order now comes out about even with two, three or four players. Three mini games still need work, and whether it's fun is for people to say. This merges three separate reviews from December 26, 2026: a first-time player's session, a check of all 18 mini games with scripts that play at human speed, and a code and balance review. Each one scored the game 5 out of 10.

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
| 10 | In 11 of 18 mini games, a person with one life beat a five-life bot more than half the time | Bots react and aim about as well as a person. One life now beats five 7 to 38% of the time in 13 of the 16 games rechecked. In Bubble Pop, Crumb Rush and Soccer it's about half with smooth steering and 1 to 13% with arrow keys, and closing that gap is next | Partly built |
| 11 | How many ants survive a win depended on which mini game came up | A win keeps 4 to 7 of every 10 ants in every game, more for a clearer win | Built |
| 12 | The same mini games kept coming back | A shuffled bag, so every game comes up once before any comes back. Tug of Worm is now about answering your rival, so it no longer plays like Leaf Sprint | Built |
| 13 | Troop perks and power-ups sometimes did nothing, or hurt | You see the game before you pick an item, and only the items that help are offered. In the six games that were furthest off, nearly every perk now helps, most by 3 to 15 points | Built |
| 14 | Online, the player with the faster connection won Quick Draw | The room allows for each player's connection delay, up to 0.15 seconds | Built |
| 15 | Three arenas looked unfinished, and all of them had the same background | New arenas, and the hill you're fighting over behind every fight | Built |
| 16 | Taking a crown felt like taking any other spot | A flag on every crown, and a moment when it changes hands | Built |

## How whole matches come out

From `node docs/audit/matches.ts`, bots only, with every mini game played for real.

| | 2 players | 3 players | 4 players |
|---|---|---|---|
| Matches | 480 | 480 | 480 |
| Wins by turn order | 46, 54% | 37, 34, 29% | 28, 25, 22, 25% |
| Wins by species, lowest to highest | 44 to 58% | 31 to 38% | 23 to 28% |
| Wins by bot style, lowest to highest | 40 to 58% | 29 to 40% | 22 to 29% |
| Leader at half time wins | 66% | 64% | 59% |
| Mini games in a match, and different ones | 14 and 13 | 22 and 16 | 37 and 17 |

An even share is 50, 33 and 25%. Rows can add up to 101 after rounding. Turn order is good to about 4 points either way. Species and styles are looser, because each one only plays in some of the matches.

## Still open

1. **People have to play it.** Scripts can't tell if a mini game is fun, if the music is good or if a turn drags.
2. Real controllers, slower laptops and friends on other networks haven't been tested.
3. Matches can't be saved and picked up later.
4. Online play needs a computer on the same network, or a server someone runs.
5. With two players, holding whole hills wins less often than raiding.
6. Easy bots bring at most 3 lives to a fight, but a beginner still loses most aiming games to them.

## Rules that don't change

1. **Only the player moves the camera.** Nothing may turn, chase, shake or zoom the view by itself. On foot it comes round behind you only while you walk. A duel holds one still view of the whole arena.
2. **Every fight with a person in it is a mini game,** wild ants included.
3. **The defender has a slight edge.** With equal lives the defender wins 53 to 55% across all the games.
4. No middle dots or slashes between items, and no two pieces of text may touch.
