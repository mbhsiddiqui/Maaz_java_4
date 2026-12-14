# Testing and Quality Assurance

The v0.1.0 regression suite contains 244 cases. Run from a checkout with the prerequisites in [Getting Started](Getting-Started.md).

| Area | Cases | What the checks establish |
|---|---:|---|
| Java domain | 115 | Deterministic draws, inclusive endpoints, damage, wear, knockout and replay |
| Java REST API | 25 | Contract, validation, concurrent retries, stale revisions, limits and expiry |
| Frontend unit | 46 | Typed responses, character state, presentation order and preferences |
| Edge | 58 | Production flows, accessibility, recovery, WebGL2, fallback and audio |

The wrapper’s `clean verify` runs both Java groups. In `frontend` run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. With both servers running on the default ports and Microsoft Edge installed, run `npm run test:e2e -- --reporter=list`. Real rendering tests require WebGL2.

Live games exercise the Java service. Controlled browser responses isolate particular contact frames and knockout cases without exposing a seed endpoint. From the root, `shasum -a 256 -c docs/legacy-java.sha256` checks all 16 originals. See `docs/PROGRESS.md` for outcomes and scope.

[Wiki home](Home.md)
