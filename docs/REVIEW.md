# Ant Hill: review and plan

The worst problem, going first and winning nearly every time, is fixed, and turn order now comes out about even with two, three or four players. The mini games still need work, and whether it's fun is for people to say. This merges three separate reviews from December 26, 2026: a first-time player's session, a check of all 18 mini games with scripts that play at human speed, and a code and balance review. Each one scored the game 5 out of 10.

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
| 10 | In 11 of 18 mini games, a person with one life beat a five-life bot more than half the time | Stronger bots in the timing games | In progress |
| 11 | How many ants survive a win depended on which mini game came up | The same range for every game | In progress |
| 12 | The same mini games kept coming back | A shuffled bag, and near copies left out of the default draw | In progress |
| 13 | Troop perks and power-ups sometimes did nothing, or hurt | Each perk worth 3 to 10 points, and useless items never offered | In progress |
| 14 | Online, the player with the faster connection won Quick Draw | The room allows for each player's connection delay, up to 0.15 seconds | Built |
| 15 | Three arenas looked unfinished, and all of them had the same background | New arenas, and the hill you're fighting over behind every fight | Built |
| 16 | Taking a crown felt like taking any other spot | A flag on every crown, and a moment when it changes hands | Built |

## How whole matches come out

From `node docs/audit/matches.ts`, bots only, with every mini game played for real.

| | 2 players | 3 players | 4 players |
|---|---|---|---|
| Matches | 280 | 160 | 480 |
| Wins by turn order | 48, 53% | 38, 32, 30% | 27, 26, 23, 24% |
| Wins by species, lowest to highest | 35 to 63% | 29 to 36% | 23 to 27% |
| Wins by bot style, lowest to highest | 36 to 65% | 25 to 39% | 21 to 32% |
| Leader at half time wins | 66% | 57% | 57% |
| Mini games in a match, and different ones | 14 and 10 | 24 and 13 | 36 and 16 |

An even share is 50, 33 and 25%. Rows can add up to 101 after rounding. Turn order is good to about 6 points with two players, 7 with three and 4 with four. Species and styles are looser, because each one only plays in some of the matches.

## Still open

1. **People have to play it.** Scripts can't tell if a mini game is fun, if the music is good or if a turn drags.
2. Real controllers, slower laptops and friends on other networks haven't been tested.
3. Matches can't be saved and picked up later.
4. Online play needs a computer on the same network, or a server someone runs.
5. With two players, holding whole hills wins less often than raiding.
6. With two players, species aren't even yet: steel blue won 63% and honeypot 35%.

## Rules that don't change

1. **Only the player moves the camera.** Nothing may turn, chase, shake or zoom the view by itself. On foot it comes round behind you only while you walk. A duel holds one still view of the whole arena.
2. **Every fight with a person in it is a mini game,** wild ants included.
3. **The defender has a slight edge.** With equal lives the defender wins 53 to 58%.
4. No middle dots or slashes between items, and no two pieces of text may touch.
