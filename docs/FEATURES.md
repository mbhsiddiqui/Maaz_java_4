# Feature execution sequence

Run one feature prompt per Codex session/turn. Every feature inherits AGENTS.md and PRD.md. A feature is complete only after its acceptance checks pass and PROGRESS.md is updated. Do not proceed automatically. If a feature fails, use its ID to request a targeted repair before moving on. Keep the previous working state runnable. Local commits are allowed; no remote publication until approved.

## F00 — Source audit and project preparation (P0)
Inspect the project directory and installed JDK, Maven, Node, npm and Git. Locate the verified final Assignment 3 Java source and preserve a copy under `legacy-java/` without editing it; inventory and checksum it. Compile/run the original in a temporary build directory. Document actual identifiers, species ranges, equipment stats and degradation, attack selection, random bounds, damage and turn/replay rules in LEGACY-AUDIT.md. Identify gaps between historical summaries and actual source. Set up local Git if needed, ignore build outputs and secrets, and document baseline tooling. Do not implement game features. **Acceptance:** original source is unchanged, baseline compile/run recorded, actual mechanics mapped, no remote exists or is changed. Stop if source missing.

Prompt: `Execute F00 from docs/FEATURES.md. Read AGENTS.md and relevant PRD sections. Audit the real Assignment 3 sources and local tooling, preserve the originals, and record the findings. Do not scaffold or implement the game. Stop at the feature gate.`

## F01 — Java domain migration and tests (P0)
Scaffold Maven backend with compatible stable Spring Boot and Java 21; extract pure Java combat/character/equipment domain from the legacy implementation. Decouple console interactions; retain names, inheritance/composition where appropriate, and exact game behavior. Make RNG injectable; write characterization tests and migration parity tests including endpoints, all three attacks and armour conditions, legal turns, death and reset. Document any unavoidable compatibility adaptation. **Acceptance:** Maven tests pass, pure domain has no Spring or console dependencies, legacy checksums unchanged, mechanics verified against audit. No REST/frontend work yet.

Prompt: `Execute F01 only. Migrate the audited Java rules into a framework-independent domain and implement deterministic parity tests. Keep the legacy sources untouched. Do not alter balance or add gameplay. Verify with Maven and stop.`

## F02 — Spring Boot REST API and battle lifecycle (P0)
Implement catalog, character creation, battle start, turn actions, state retrieval, rematch and health endpoint. Use validated immutable DTOs and error handling; bounded in-memory sessions, atomic revision checks and idempotent action IDs; preserve legacy turn/AI behavior. Document API schema, ordered event examples and status codes. Add integration tests for normal battle, duplicate/stale actions, malformed input, missing sessions, final state and rematch. **Acceptance:** endpoints usable with HTTP, Java controls all game outcomes, contract documented, integration and parity tests pass, local API not exposed publicly.

Prompt: `Execute F02 only. Implement and test the Spring Boot REST API using the PRD contract and F01 domain. Freeze the actual API schemas in docs/API.md. No frontend or additional mechanics. Stop when backend gates pass.`

## F03 — Next.js foundation, main menu and Babylon.js (P0)

The owner expanded F03 to validate the WebGL2 lifecycle, an original animated glTF demo, static fallback, Audio V2 test chime, persistent preferences and Edge checks. New Game opens a labeled development placeholder with live health and catalog. Character creation requires separate F04 approval.
Scaffold Next.js App Router with strict TypeScript, styling and compatible dependencies; root theme, responsive shell, main menu, how-to-play, routes and API client, typed contracts, loading/error states. Configure same-origin local rewrite or tightly scoped dev CORS. Main menu includes actual navigable destinations; disable unimplemented actions explicitly. Establish shared design tokens, semantic controls and basic settings. **Acceptance:** frontend runs, connects to real health/catalog endpoints, lint/typecheck/build pass, no secrets or hardcoded deployment URL, mobile and desktop navigation usable. No elaborate art yet.

Prompt: `Execute F03 only. Build the Next.js foundation, main menu and typed backend API client. Match the approved architecture and use the actual API contract. Keep visual effects lightweight. Run frontend checks and stop.`

## F04 — Functional character creator (P0)
Implement name/species/cosmetic/equipment choices, dynamic source-backed attributes and catalog previews, server-issued character draft, optional re-roll if consistent with audit, summary and start battle. Use simple visual preview initially. Maintain clear labels, validation, keyboard controls, mobile layout and error recovery. Save non-sensitive draft/preferences locally only. **Acceptance:** every species and equipment selectable, values originate from backend, invalid data blocked server-side, confirm starts a valid battle, no arbitrary stat submission. Test core flows.

Prompt: `Execute F04 only. Build the complete character creator using the real catalog and character API. Ensure server-owned attributes and equipment, responsive preview and working battle initiation. Verify and stop.`

## F05 — End-to-end playable battle and results (P0)
Build accessible battle HUD, combat log, resource indicators, three attack buttons, state transitions, actual server event rendering, duplicate-input prevention and network recovery. Use lightweight static silhouettes initially. Implement results, rematch, return to menu/new character, and loss/victory paths. Reconcile state from server. **Acceptance:** a complete duel can be played from main menu through results; all attacks work when permitted, invalid turns rejected, no duplicate processing, rematch fresh, no client-side calculations. Verify with both running services. This is the first playable milestone.

Prompt: `Execute F05 only. Make the entire gameplay loop work with the real Spring Boot backend before implementing advanced rendering. Add battle HUD, actions, log, result and rematch; verify a complete duel and state recovery. Stop.`

## F06 — 2.5D arena and character graphics (P0)
Build one fixed-camera isometric/orthographic arena with depth, stone/runes, lighting, readable silhouettes, distinct species/equipment and reusable character preview. Reuse the F03 Babylon.js lifecycle; prefer procedural geometry to asset hunting. Add a CSS/SVG fallback if WebGL unavailable. Do not introduce new combat mechanics or navigation. **Acceptance:** coherent visual identity, both characters clearly visible, selected gear represented, arena integrates without breaking F05, mobile layout readable, fallback playable, no unsupported external assets.

Prompt: `Execute F06 only. Upgrade the static arena and creator preview to a constrained 2.5D experience with distinct species and equipment. Preserve the functional backend-driven gameplay. Verify normal and fallback rendering, then stop.`

## F07 — Combat animation and effects (P0)
Implement reusable event-driven animation queue with three distinct attack styles, anticipation, impact/miss, reactions, return to position and outcome animations. Play ordered server events; update HUD at appropriate event milestones and reconcile with final state. Add particles, subtle camera motion if desired, reduced-motion path, animation timeout/cancellation and no repeated event replay. **Acceptance:** animations correspond to actual hits/misses and damage, inputs lock and recover, all attacks visually distinguishable, reduced motion and rematch function without stuck states. Test ordering and cleanup.

Prompt: `Execute F07 only. Implement event-driven combat animation and effects for all three attacks and outcomes. Never let animation generate gameplay results. Verify order, input locking, recovery and reduced motion. Stop.`

## F08 — Music and sound design (P0)
Create or bundle licensed audio assets, menu ambience, battle track/variation, footsteps, attacks, hit/miss, equipment, battle-start and result cues. Use Babylon.js Audio V2; separate music/SFX volume and mute, interaction-gated playback, transitions and cleanup. Record asset credits. **Acceptance:** music audible after user interaction, sound cues match events, mute/settings persist, no overlapping track leak, browser sound failure does not block gameplay, assets redistributable.

Prompt: `Execute F08 only. Add original or verified redistributable music and event-driven SFX to the existing game. Implement independent audio settings and verify playback lifecycle. Document attribution. Stop.`

## F09 — Playtesting and iterative polish (P0)
Play the real game on desktop and mobile; capture actual screenshots. Make targeted improvements based on observations: legibility, onboarding, contrast, tooltips, spacing, battle feedback, visual consistency and atmosphere. Record at least two meaningful iteration passes with before/after observations; do not fabricate user tests or add unrelated systems. **Acceptance:** all screens usable, no major layout/interaction issues, keyboard/reduced motion/mute function, screenshots genuine, feature history shows meaningful iterations and actual test outcomes. Preserve F01–F08 behavior.

Prompt: `Execute F09 only. Playtest the actual working game, identify concrete problems, make at least two targeted improvement passes, and document their evidence. Check desktop/mobile and accessibility. Stop after regression checks.`

## F10 — Submission readiness and documentation (P0)
Clean checkout/reproducibility check, Java unit/integration tests, frontend lint/typecheck/build, Playwright E2E with both services (use deterministic test setup, not public RNG controls). Verify original source checksums, no secrets/generated files, asset rights and repo organization. Write README, architecture, gameplay controls, setup, API references and wiki Home draft. Add GitHub Actions CI; verify locally and report remote CI as unrun until actually run. Create final local release commit if permitted. **Acceptance:** a clean clone or local temporary copy runs per README, test outcomes honest, wiki content ready, original Java source and site both present. Stop for owner final approval; no publish/push yet.

Prompt: `Execute F10 only. Perform full release verification, clean-checkout setup, tests, documentation, GitHub Actions and wiki draft. Report failures honestly. Do not create a remote repository, push or deploy. Stop for my approval.`

## F11 — Owner-approved publication (P0 submission action, not automatic)
Only after explicit owner approval, publish to a repository named `Maaz_java_4` (visibility confirmed; public enables a Wiki on GitHub Free). Ensure default branch contains original Java and modern frontend/backend; push final code, verify remote files, create actual Wiki Home and verify link. Confirm any CI result observed, not merely configured. Return repo and Wiki URLs. Owner sends repository link via Teams. Do not send messages or deploy to cloud unless separately authorized. **Acceptance:** remote repository accessible to instructor, wiki exists, owner has link; any failures reported.

Prompt (use only after reviewing F10): `I approve publication of the verified final assignment. Execute F11, using the repository name Maaz_java_4 and the visibility I specify. Create the actual GitHub Wiki, verify the remote content and return the links. Do not deploy or message anyone.`

## F12 — Optional hosting and portfolio (P2, after required submission)
Investigate affordable hosting for Java API and Next.js or one combined deployment. Compare limits and costs before any activation. GitHub Pages alone cannot run Java. No duplication of Java logic in TypeScript. Obtain owner approval for hosting, account changes, security model and cost. Verify public gameplay end to end before adding portfolio link. **Acceptance:** optional, no claims before actual deployment and verification.

## Repair prompt
`Repair only the failed acceptance checks for FXX. Read PROGRESS.md and inspect the specific failure. Do not begin the next feature, expand scope or suppress tests. Re-run the affected checks, record evidence and stop.`

## Resume prompt
`Read AGENTS.md, docs/PROGRESS.md and the requested feature in docs/FEATURES.md. Inspect only the relevant code and current Git diff. Resume FXX from its last verified checkpoint. Stop at that feature's acceptance gate.`
