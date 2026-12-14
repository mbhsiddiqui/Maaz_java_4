# Echoes of Aether: The Arena
> Historical planning draft. For v0.1.0 use the [release guide](../README.md) and [accepted scope](PROGRESS.md). F11 covers publication and the Wiki. F12 covers optional hosting.

## Assignment 4 / Warsim Evolved — Product requirements v0.1 (planning draft)

Owner: Maaz Siddiqui. Repository: `Maaz_java_4` (first-name capitalization is a proposed interpretation of the assignment naming pattern). Deadline: Monday, December 14, 2026, before class begins. Goal: a complete, polished, browser-playable character creator and single-player arena duel that extends Assignment 3, demonstrates Java/Spring Boot and Next.js engineering, and becomes a reusable foundation for the future RPG.

## 1. Definition of success
A fresh visitor starts at a branded main menu, creates a named character, chooses a species and equipment, sees a meaningful preview and attributes, enters an animated 2.5D fantasy arena, takes turns fighting a computer-controlled opponent, sees authentic results, and can rematch or return to character creation. Music, distinct effects and visual identity must be present. A new evaluator can clone the GitHub repository, run the game using documented commands, inspect the original Java source separately, and read an actual GitHub Wiki page. Public live hosting and portfolio integration are optional, not requirements. The project should be fully functional locally before any remote publication.

## 2. Prior design and scope
Echoes of Aether is a medieval elemental RPG with a future vision of kingdoms, exploration, branching campaigns, elemental mastery (fire, water, earth, air, light, darkness, lightning, ice), aptitudes, evolving alignment, psychology and specializations (Vanguard, Ranger, Spellblade, Warden, Runeknight, Arcane Archer, Paragon). This release includes character creation, equipment choice, one arena, player-versus-AI duel, combat feedback, results, audiovisual polish and documentation. Do not implement future systems, multiplayer, crafting, open-world movement, quest engines, account registration, cloud persistence, item economy, skill trees or full character modeling. Elemental themes are cosmetic in v0.1 unless a mechanic already exists in the Java original. No paid AI runtime.

## 3. Legacy parity and migration
The finalized Assignment 3 is named Echoes of Aether. The prior verified summary reported 16 Java files and re-themed packages/classes; inspect the actual source because earlier source reviews used different names. Expected display names: species Human, Orc, Elf; weapons Aetherblade, Stormlance, Earthcleaver; wardgear Windwoven, Runemail, Aetherplate; attacks Swift Strike, Crushing Blow, Signature Strike. Preserve source identifiers where sensible and map display names if required. Expected inclusive randomized base ranges from the finalized review:

| Species | Health | Strength | Dexterity |
|---|---:|---:|---:|
| Human | 80–279 | 75–174 | 50–99 |
| Orc | 80–279 | 75–224 | 50–149 |
| Elf | 80–179 | 75–174 | 200–299 |

Preserve independent equipment ownership, armour degradation/protection, damage and hit chance, costs, initiative/turn order, knockout rules and replay/reset semantics exactly as the actual final Java source defines. Earlier reviews suggested some attack options differ in hit likelihood rather than damage; do not introduce a damage multiplier without verification and explicit approval. Do not infer weapon stats or armour thresholds from names. First copy final Assignment 3 source into `legacy-java/` (source only, not compiled files); record source file count, original class names, combat formulas, boundary cases and baseline test results in `docs/LEGACY-AUDIT.md`. Never edit this copy. If no original source is present, stop feature F00 and report the missing input; do not reconstruct Assignment 3 from memory. Extract pure Java domain rules into backend code, remove console I/O from domain, inject a deterministic random source for tests and create characterization tests comparing original behavior against migrated domain. Keep any intentional new mechanics explicitly documented and isolated; no new balance changes in core release. For enemy behavior, prefer original selection policy if available, with a legal-action fallback only if necessary and documented.

## 4. Player journey
1. Landing/main menu: distinctive title, background, short original premise, Create Character, How to Play and settings; accessible audio control, no forced autoplay. Returning players may resume a draft locally, not a fabricated battle.
2. Character creator: name, species, visual variation (palette or hair/crest selection), weapon and wardgear, server-generated attribute roll, review. Provide meaningful species descriptions and ranges, equipment statistics derived from catalog, no invented stats. Display name trimmed, 1–24 characters, no control characters; support normal Unicode names. F04 follows the audit and F02 contract. No reroll endpoint or arbitrary stat submission. Confirmation prepares an in-memory character reference for F05. No required point-buy, classes or gender restrictions. Preview should update with cosmetic choices and equipment; cosmetics never change gameplay.
3. Arena preparation: show selected character, opponent name/species/equipment and a short introduction. Start battle only after character confirmation; backend generates opponent from approved data. Clear loading/error feedback.
4. Arena: fixed isometric/orthographic framing, player and enemy opposite each other, readable health and dexterity/resource indicators, current turn, three attack controls, action costs and meaningful tooltips, combat log, pause/settings overlay (local UI only). Server outcomes are definitive. Animation illustrates each actual hit/miss and degradation. Player can issue only one valid action at a time. Enemy action follows legacy turn rules. Do not allow clicks during resolving/animation; re-enable after authoritative state is ready. No arbitrary cooldowns or additional attacks unless explicitly approved.
5. Results: victory/defeat (and tie only if domain permits), remaining attributes, turns, damage dealt/received, hit/miss count when events support them, rematch and new character options. Rematch reinitializes combat state and equipment according to legacy replay behavior; no stale IDs or reused worn armour. Return to menu is always available with confirmation if leaving an active battle.

## 5. Visual design and 2.5D

The owner’s F05 scope brings the shared model interface, basic arena, DOM fallback and simple combat feedback into the first playable milestone. F04 remains functionally accepted. The current models lack final artistic approval. Professional replacements, detailed environment and owner visual review belong to F06. Distinct full choreography and sound remain F07 and F08 work.
Working aesthetic proposal: weathered stone, deep midnight blue, antique gold, muted teal/aether glow, warm ivory type. Medieval elemental fantasy, not a replica of an existing commercial game. Use restrained decorative borders and readable text. One atmospheric ruined circular arena with rune markings, torch-like light, depth layers, shadows, particles and a fixed camera. Use real depth for terrain and stylized low-poly or sprite-billboard combatants in a constrained plane; no free camera, roaming or fully navigable 3D world. The owner’s F06 request supersedes the prototype preference for primitives. Use local rigged glTF characters, fitted modular equipment and detailed stone scenery with verified public redistribution rights. Show species silhouettes, distinct weapon shapes and gear colors. Use a representative shared character model in creation and arena; visual simplifications must remain legible.

Required animation states: idle, ready/approach, Swift Strike, Crushing Blow, Signature Strike, hit reaction, miss/evasion, return to position, victory and defeat. Use event-driven timing and do not imply damage for misses. Different attack motions/particles/audio are required even if some mechanical damage values match. Camera shake optional and disabled under reduced motion. Provide semantic DOM attack controls and health display, non-WebGL fallback that still presents an arena and all game actions (CSS/SVG silhouettes, not a different engine). Pause or throttle scene when hidden, use limited device pixel ratio and no expensive postprocessing by default. Browser mobile portrait can use stacked HUD/actions and smaller canvas; keyboard navigation and focus must remain usable.

## 6. Audio
Include a menu/creation ambient track, a battle track or distinct battle variation, start-battle cue, movement/footsteps, attack sounds (at least one per attack style), hit, miss, equipment interaction, and victory/defeat cues. Use original procedural/generated audio or bundled redistributable files with recorded attribution, not copyrighted soundtrack downloads. Audio starts after user interaction; separate music/SFX controls, mute, saved preferences, no overlapping duplicate tracks and no unbounded sound instances. Sound failure never prevents gameplay. Text and visuals convey all essential information.

## 7. Architecture and boundaries
Local monorepo, Next.js App Router + TypeScript strict, Spring Boot on Java 21 LTS (Maven wrapper), Tailwind CSS, Babylon.js core and loaders for WebGL2 and glTF 2.0, Babylon.js Audio V2, React presentation state and Playwright. See [the F03 decision](ARCHITECTURE.md#adr-001--babylonjs-for-visuals-and-audio). Stable compatible versions chosen and pinned after inspecting local JDK/Node; lockfile committed. Prefer one backend process with in-memory bounded session store (no database), expiry and concurrency safety. Spring domain independent of framework. REST controllers validate input, map domain to immutable DTOs and return safe error payloads. Frontend never computes combat outcomes; UI-only state owns animations, settings and draft fields. Use server-issued opaque high-entropy session/battle IDs as demo capabilities; they are not accounts or a substitute for production auth. Do not expose the local API to the internet by default. Use local Next rewrite/proxy or explicitly scoped CORS; if hosting separately later, document public API hardening and configured origin. Keep state out of query strings/logs where possible.

Proposed structure (adapt to actual repo conventions):
```
Maaz_java_4/
  AGENTS.md
  README.md
  legacy-java/                 # unchanged original sources
  backend/
    pom.xml, mvnw, mvnw.cmd
    src/main/java/.../aether/
      domain/{combat,character,equipment}/
      application/
      api/{controller,dto,error}/
      config/
    src/test/java/.../
  frontend/
    src/app/{page.tsx,create/,arena/,results/}
    src/features/{character,battle,arena,audio}/
    src/components/{ui,layout}/
    src/lib/{api,types}/
    src/stores/
    public/assets/{audio,art}/
    tests/
  docs/{PRD,FEATURES,PROGRESS,LEGACY-AUDIT,ARCHITECTURE,API,ASSETS,WIKI-HOME}.md
  .github/workflows/ci.yml
  .gitignore
```
Use actual class/package layout rather than forcing empty directories. No generated binaries, node_modules, secrets, build cache or unnecessary zip files committed. Root instructions must cover setup on macOS and Windows (Maven wrapper; npm ci), environment sample, local ports, testing and troubleshooting.

## 8. Original API proposal

The [F02 contract](API.md) supersedes this proposal. In particular, there is no pre-confirmation reroll endpoint or expendable dexterity resource.
Use `/api/v1`, JSON. Exact request/response schemas and examples must be captured in `docs/API.md` after audit. Suggested endpoints:
- `GET /api/v1/catalog`: species, weapons, armour, attacks and source-backed attributes/metadata.
- `POST /api/v1/characters`: create server-generated character draft from validated selections. Returns character ID and authoritative stats. Optional server re-roll endpoint before confirmation; cosmetic changes should not silently re-roll. Confirm/lock selection in start-battle request or explicit confirm endpoint.
- `POST /api/v1/battles`: start from character ID; returns battle snapshot, server-generated opponent and initial turn owner/events.
- `GET /api/v1/battles/{id}`: fetch snapshot for recovery after interrupted requests.
- `POST /api/v1/battles/{id}/actions`: attack ID, expected revision and unique action ID. Validate action, phase, resource, revision; process one player decision and any legal automatic enemy response in server-defined order, return ordered events plus new snapshot. Idempotent duplicate retries within session; stale revision conflict returns current/recoverable state without second attack. If legacy opponent acts first, process its initial turn in start response. No actions after final result.
- `POST /api/v1/battles/{id}/rematch`: new battle and fresh state as defined by original replay behavior. `GET /actuator/health` optional or simple `/api/v1/health`.

Battle state includes opaque ID, monotonically increasing revision, phase (e.g. PLAYER_TURN, ENEMY_TURN internal, FINISHED), combatants with current and starting/max stats, equipped items and condition, permitted actions, ordered events, and nullable winner/outcome. Events contain stable sequence/ID, actor/target, attack, hit/miss, actual damage, resource change, protection/condition change, and outcome as applicable. Include intermediate state or deltas sufficient to animate sequential player and opponent results accurately; reconcile with final snapshot. Guard simultaneous action requests atomically. Provide consistent 400 validation, 404 missing/expired session, 409 stale/conflict and 429 capacity/rate-limited responses as applicable; no internal stack traces. No browser-controlled RNG seeds in production endpoints. Bound sessions, request sizes and cleanup; local-only default. Client request failures preserve state, show retry/recover; no fake successes.

## 9. Quality gates
Backend: source parity tests for inclusive attribute endpoints, all species/equipment/attacks, hit and miss, damage/reduction/degradation and resource boundaries, independent equipment, invalid inputs, initiative, death and replay; deterministic random test doubles; REST request validation and duplicates/stale actions; no mutation after completion. Frontend: TypeScript, lint, production build, no runtime console exceptions; test character validation, equipment preview, API state and request locking, ordered animation and sound preferences. Browser E2E: start game, complete character creation, duel to victory or defeat via deterministic test fixture, rematch, new character; mobile viewport, keyboard, reduced motion, mute, network failure, non-WebGL fallback. Verify both apps in fresh checkout with documented commands. No mandatory coverage percentage that encourages fake tests. Include screenshots captured from the actual working app and a small gameplay manual. CI runs backend tests and frontend lint/typecheck/build; run E2E locally or CI if both services are available. Record exact results.

## 10. Publication and assignment obligations
Must be named `Maaz_java_4` (confirm case convention if necessary). Keep both original Assignment 3 Java source and modern website/backend in same repository; no ZIP-only submission. README with project overview, controls, architecture, prerequisites, commands, screenshots, attribution and limitations. Prepare `docs/WIKI-HOME.md` then after owner approval create the actual GitHub Wiki Home page using Wiki UI or wiki Git repository; a Markdown file in the main repo alone is insufficient. Local Git milestones allowed; remote creation/push only when owner is happy with final form. Owner sends repository link via Teams DM before class. GitHub Pages hosts static output only; it cannot run Spring Boot. Optional hosted version requires a separately deployed Java API with explicit CORS/security and a static export or Next host, or a containerized same-origin deployment. Do not replace Java with a TypeScript engine for hosting. No cloud costs or account changes without explicit owner approval. Optional portfolio link after submission. No claims that public site is live unless actually verified.

## 11. Schedule and scope controls
First obtain a playable end-to-end core; then iterate visuals, sound and polish. Run features F00–F10 individually; F11 optional only after required release is safe. If time or token pressure arises: reduce elaborate models to procedural silhouettes, use one arena and one enemy generator, minimal cosmetic controls, compact settings, short loop tracks, and avoid extra libraries. Never cut core combat parity, music/graphics, original Java source, documentation, Wiki or repository submission. Reserve final review time before the deadline; do not spend all remaining time on rendering polish. Time boxes are owner estimates, not promised completion times.

## 12. Historical planning assumptions
The exact final source and local tooling were not inspected during planning; F00 must verify. Title subtitle, palette, default player-vs-AI, cosmetic selection, one arena, Java 21, in-memory storage, and exact API routes are proposed defaults, not prior user approvals. Preserve original rules before adding any ability mechanics. Public hosting is optional and intentionally deferred. No implementation has been performed by this planning package.
