# Ant Hill

Three.js party strategy game. Read `docs/SPEC.md` first. It's the source of truth for rules, map, code layout and milestones. Mini game details are in `docs/MINIGAMES.md`.

- Claude owns `docs/`. Codex owns everything else, except the duel files below.
- **Right now Claude's agents are building the duels** in separate worktrees: `src/sim/physics.ts`, `src/sim/mini.ts`, `src/sim/games.ts`, `src/sim/minigames/`, `src/client/arena.ts`, `src/client/minigames/`, `tests/duels.test.ts`. Codex: please leave those alone and keep going with the yard, the ants, playing on the map, and online rooms.
- Claude merges finished duel work into `main`. The parts the map uses stay the same: `games[id].init`, `stepDuel`, `over` and `result`. A duel's state stays plain JSON, so the server can send it as is. The physics world is kept outside it, so a copied state can be drawn but not stepped.
- Codex: if the spec is wrong or unclear, write the question or change in `NOTES.md` and pick the sensible option. Don't edit `docs/`.
- Keep `src/sim` pure and deterministic: no Three.js, DOM, `Math.random` or `Date.now`.
- Run `npm test` and the browser smoke test before each commit. Commit small and often, only the paths you changed, never `git add -A`.
- Commit to `main` locally. Claude pushes to the private GitHub repo.
- This is a personal project. Use only the git identity already set in this repo, and no work accounts, tools, code or data. No personal details in code, commits or requests to outside services.
