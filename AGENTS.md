# Ant Hill

Three.js party strategy game. Read `docs/SPEC.md` first. It's the source of truth for rules, map, code layout and milestones. Mini game details are in `docs/MINIGAMES.md`.

- Claude owns `docs/`. Codex owns everything else. If the spec is wrong or unclear, write the question or change in `NOTES.md` and pick the sensible option. Don't edit `docs/`.
- Keep `src/sim` pure and deterministic: no Three.js, DOM, `Math.random` or `Date.now`.
- Run `npm test` and the browser smoke test before each commit. Commit small and often, only the paths you changed, never `git add -A`.
- Commit locally only. Don't create a GitHub repo, add a remote or push. Kobe and Claude handle that.
- Use the git identity already set in this repo. No personal details in code, commits or requests to outside services.
