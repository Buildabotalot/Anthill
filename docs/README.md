# Ant Hill docs

| File | What it's for |
|---|---|
| [SPEC.md](SPEC.md) | The game: rules, map, views, look, motion, controls, code layout and milestones. Start here |
| [RULEBOOK.md](RULEBOOK.md) | How to play, on one page |
| [MINIGAMES.md](MINIGAMES.md) | All 40 mini games, planned and playable, and how they get built |
| [ui/](ui/) | Pictures of each screen to match, and the code that draws them |
| [AUDIT.md](AUDIT.md) | What a mini game has to pass, with results |
| [REVIEW.md](REVIEW.md) | What still needs fixing, in order |
| [map.json](map.json) | Every hill, spot and path. The game loads it. [make-map.py](make-map.py) generates it |

[turn-screens.jpg](turn-screens.jpg) is the picture that goes with How a turn looks in SPEC.md.

## Checks in audit/

Run these from the main folder. The ones marked browser need Chrome and the game running.

| Command | What it tells you |
|---|---|
| `node docs/audit/play.mjs` | Browser. Plays full games by keyboard and reports errors and stuck turns |
| `node docs/audit/motion.mjs` | Browser. Films each transition and finds the ones that jump |
| `node docs/audit/camera.ts` | Whether the camera turns, tilts and flies gently enough, with a pass or a fail for each limit |
| `node docs/audit/walk.ts` | What the walking camera shows over every hill, and how fast an ant starts, stops and turns |
| `node docs/audit/duels.ts` | Whether a mini game is fair, lively and long enough |
| `node docs/audit/physics.ts` | Whether running, jumping, hits, edges and rolling things feel right in every mini game, with a pass or a fail for each limit |
| `node docs/audit/probe-plans.ts` | Whether one boring plan always wins a mini game |
| `node docs/audit/probe-physics.ts` | How hits, falls and stops behave, frame by frame |
| `node docs/audit/probe-memory.ts` | Whether duels leak memory |
| `node docs/audit/matches.ts` | Whether whole matches are fair and close, and whether every bot style can win |

## Who does what

Codex writes the game. Claude writes these docs, checks each commit and pushes it. The rules for both are in [AGENTS.md](../AGENTS.md).
