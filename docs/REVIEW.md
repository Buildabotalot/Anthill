# Ant Hill: review and plan

The board game now holds up in simulation: every seat, species and bot style can win. Whether it's fun is still for people to say. This merges three separate reviews from December 26, 2026: a first-time player's session, a check of all 18 mini games with scripts that play at human speed, and a code and balance review. Each one scored the game 5 out of 10.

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
| 7 | Long waits between turns | Shorter pile-ons, briefings and results, and a button to skip each one | Built |
| 8 | No sound, no real ending, no rematch | Sound and music, a winner's screen, and Play again | Built |
| 9 | Two people on one keyboard couldn't tell whose turn or keys were whose | Names, colors and keys on every shared screen | Built |
| 10 | One ant beat five in 11 of 18 mini games when a person played, because the bots were weak | Stronger bots in the timing games | In progress |
| 11 | How many ants survive a win depended on which mini game came up | The same range for every game | In progress |
| 12 | The same mini games kept coming back | A shuffled bag, and near copies left out of the default draw | In progress |
| 13 | Troop perks and power-ups sometimes did nothing, or hurt | Each perk worth 3 to 10 points, and useless items never offered | In progress |
| 14 | Online, the player with the faster connection won Quick Draw | The room measures reaction time on each player's own screen | In progress |
| 15 | Three arenas looked unfinished, and all of them had the same background | New arenas, and the hill you're fighting over behind every fight | In progress |
| 16 | Taking a crown felt like taking any other spot | A flag on every crown, and a moment when it changes hands | In progress |

## How whole matches come out

From `node docs/audit/matches.ts`, bots only, with every mini game played for real.

RESULTS

## Still open

1. **People have to play it.** Scripts can't tell if a mini game is fun, if the music is good or if a turn drags.
2. Real controllers, slower laptops and friends on other networks haven't been tested.
3. Matches can't be saved and picked up later.
4. Online play needs a computer on the same network, or a server someone runs.
5. With two players, holding whole hills wins less often than raiding.

## Rules that don't change

1. **Only the player moves the camera.** Nothing may turn, chase, shake or zoom the view by itself. A duel holds one still view of the whole arena.
2. **Every fight with a person in it is a mini game,** wild ants included.
3. **The defender has a slight edge.** With equal lives the defender wins 53 to 58%.
4. No middle dots or slashes between items, and no two pieces of text may touch.
