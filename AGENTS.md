# Ant Hill

Three.js party strategy game. Read `docs/SPEC.md` first. It's the source of truth for rules, map, code layout and milestones. Mini game details are in `docs/MINIGAMES.md`.

- Claude owns `docs/` and audits everything against `docs/AUDIT.md`. Codex owns everything else, the duels and their physics included. If the spec is wrong or unclear, write the question or change in `NOTES.md` and pick the sensible option. Don't edit `docs/`.
- Keep `src/sim` pure and deterministic: no Three.js, DOM, `Math.random` or `Date.now`.
- Run `npm test` and the browser smoke test before each commit. Commit small and often, only the paths you changed, never `git add -A`.
- Commit to `main` locally. Claude pushes to the private GitHub repo.
- This is a personal project. Use only the git identity already set in this repo, and no work accounts, tools, code or data. No personal details in code, commits or requests to outside services.
