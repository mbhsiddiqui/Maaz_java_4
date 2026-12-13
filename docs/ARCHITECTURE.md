# Echoes of Aether architecture

## F00 development baseline

| Tool | Observed on macOS 27.0 arm64 | Migration requirement |
|---|---|---|
| Java | Shell runtime Zulu 8.0.402 via `JAVA_HOME`. Shell `javac` 25.0.1. Explicit Temurin 25.0.1 passed the legacy baseline with `--release 21`. | F01 requires an actual JDK 21 and an explicit `JAVA_HOME` that agrees with the compiler on `PATH`. |
| Maven | 3.9.12. Uses Java 8 by default and Temurin 25.0.1 when `JAVA_HOME` selects it. | Add and pin the Maven wrapper in F01. Confirm `./mvnw -v` and Windows `mvnw.cmd -v` report Java 21 when checking those environments. |
| Node.js | 22.17.0 from nvm | Confirm compatibility when pinning Next.js and its dependencies in F03. |
| npm | 11.19.0 | Commit the lockfile in F03 and use `npm ci` for reproducible installs. |
| Git | 2.52.0 | Local `main` initialized for F00. |
| Baseline helpers | Python 3.10.10, `shasum`, `unzip` | Used for smoke testing and comparing archived originals. |

`/usr/libexec/java_home -F -v 21` found no matching registered installation. The Homebrew path labeled `openjdk@21` resolves to OpenJDK 25.0.2. A successful Java 21 bytecode build under Temurin 25 establishes the F00 legacy baseline. Native Java 21 runtime verification belongs to F01. Tool versions and dependency choices for the application will be confirmed when each feature is implemented.

Commands used to inspect the toolchain from the workspace root.

```sh
sw_vers
uname -m
printf 'JAVA_HOME=%s\n' "$JAVA_HOME"
/usr/libexec/java_home -V
/usr/libexec/java_home -F -v 21
java -version
javac -version
mvn -v
/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home/bin/java -version
env JAVA_HOME="$(/usr/libexec/java_home -F -v 25)" mvn -v
node --version
npm --version
git --version
python3 --version
```

## Intended application boundaries

| Area | Location | Ownership |
|---|---|---|
| Legacy archive | `legacy-java/` | Original source and provenance. Keep it outside the application compilation roots. |
| Java domain | `backend/src/main/java/…/domain/` | Species and equipment profiles, injected randomness, combat state, attack resolution, turn order and outcome. Keep logic independent of Spring, HTTP, terminal I/O and UI. |
| Java application | `backend/src/main/java/…/application/` | Character and battle lifecycles, opponent generation, commands, session ownership, rematch and atomic action processing. |
| Spring Boot API | `backend/src/main/java/…/api/` and `config/` | Validate client input, map to immutable DTOs, return predictable errors and configure the local runtime. |
| Next.js client | `frontend/src/app/` and feature modules | Character input, a typed API client, semantic game controls and presentation of authoritative events. TypeScript owns draft fields, settings and feedback. |

Start with one local Java process and a bounded, expiring in-memory session store. Bind to loopback and prefer a same-origin Next.js proxy. In F02, use server-generated opaque IDs, validate actions and expected revisions, and handle idempotent retries and conflicts atomically. Freeze REST payloads and error contracts in that feature. The frontend renders the Java snapshot and ordered events, including an armour change when an attack misses.

## ADR 001 — Babylon.js for visuals and audio

Accepted in F03, December 13, 2026. The owner requested a technical trial replacing the original Three.js, React Three Fiber and Howler proposal. One engine supplies orthographic rendering, glTF import and Audio V2. Direct modular imports leave DOM ownership with React and avoid a rendering wrapper. This adds a substantial lazy graphics bundle and requires explicit resource teardown. The production Edge checks exercise both sides of that trade-off. WebGPU, physics, character rigs and the soundtrack are outside this decision.

- **App Router.** Server pages provide the shell. The menu owns native dialogs, preferences and one decorative canvas. The creator uses [validated health, catalog and character requests](API.md#same-origin-client-f03). No server credentials or combat formulas enter the UI.
- **Engine.** [Vista](../frontend/src/menu/Vista.tsx) waits for preferences, dynamically imports the engine in an effect and cancels stale mounts. [Lifecycle](../frontend/src/engine/lifecycle.ts) owns one WebGL2 engine, scene, resize observer and render callback per canvas. It stops on hidden documents, redraws on resize, and aborts loads, removes listeners and disposes Babylon resources on exit. Context loss or load failure leaves the local illustration and semantic controls usable. Re-enter the menu to try WebGL again.
- **Presentation.** The [demo](../frontend/src/engine/sanctuary.ts) layers a faceted model over a segmented platform, rings and an illustrated valley. High caps density at 1.6 device pixels per CSS pixel. Low uses 0.75. Reduced motion freezes the scene and disables transitions. The device setting takes precedence. Future combat animation must consume ordered Java events and reconcile against the returned snapshot.
- **Preferences.** Only normalized controls live in local storage under `aether.settings.v1`. Unavailable storage leaves changes in memory. Test sound starts a browser audio context during the click and lazily loads [Audio V2](../frontend/src/settings/audio.ts). Master and effects scale the one-shot bell. Zero gain or mute prevents playback. Changes to gain or closing settings cancel playback and release resources. Music volume is stored for F08.

See [setup](../README.md), [asset licenses](ASSETS.md) and [acceptance evidence](PROGRESS.md).

## F04 character state and preview

[CharacterSession](../frontend/src/character/CharacterSession.tsx) keeps drafts and issued sheets in React memory across same-tab navigation. The editor starts from the first catalog entries. Name validation mirrors Java’s whitespace, forbidden code point and length checks. Generation disables editing and uses a synchronous in-flight guard. A review can be confirmed or reopened for species and equipment changes. Changing a selection never posts. A revised loadout requires a matching sheet before confirmation. A single identity can hold up to 27 issued combinations. Returning to a combination reuses its sheet. Name and palette lock after generation because Java binds both to the issued ID. [Handoff details](API.md#f04-confirmation-and-f05-handoff).

The [portrait scene](../frontend/src/engine/preview.ts) uses the F03 lifecycle, one orthographic camera, directional lighting and a pedestal. [Champion geometry](../frontend/src/engine/champion.ts) groups procedural parts by material. Each option is assembled once. Selections toggle groups, adjust proportions and update materials. UI changes made while the lazy import is pending are applied from the latest selection. Rotation uses 30-degree increments with a front reset. Reduced motion redraws on demand. Scene disposal owns every mesh and material, including disabled variants.

The same native controls drive [static artwork](../frontend/src/character/Emblems.tsx) during initialization or after graphics failure. F06 can reuse the figure factory and refine silhouettes, poses and arena lighting. There is no skeleton, battle animation or combat simulation in the preview.

## Migration requirements

1. **F01 domain.** Use the audited catalog and preserve RNG bounds, draw order, integer division and thresholds. Inject random sources to support scripted draws and keep state isolated to a match. Model the constructor defaults and arena behavior. The legacy inherited setters and concrete fields can diverge, so the application should expose the actual profiles and own equipment initialization. [Legacy audit](LEGACY-AUDIT.md)
2. **F01 resolution.** Preserve the sequence of attacker hit roll, conditional raw damage roll, defender reduction, defender wear, health update and knockout check. Use independent mutable equipment state for each fighter. Retain Windwoven wear on misses, signed protection, a player-first turn and the enemy’s uniform attack selection. Treat invalid selections as validation failures without consuming a turn. Return structured outcomes for the caller to present.
3. **F01 verification.** Compare a migrated domain against the original characterization cases. Add controlled attribute endpoint tests for each production species, all equipment and attacks, threshold edges, negative protection, misses, lethal hits, post-knockout immutability and creation of fresh state on rematch. Keep the console harness runnable against archived sources. [F00 baseline fixture](checks/LegacyBaseline.java)
4. **F02 sessions and events.** Expose dexterity as a static attribute and equipment dexterity ratings as modifiers. Return ordered results with attack, damage, protection and outcome data. A rematch needs new combatant instances, fresh attribute rolls, factory-fresh equipment, a new opponent and a player-first turn. The browser may offer a shortcut using the prior loadout as a later UI decision. Keep the original’s regeneration semantics when evaluating that flow.
5. **F03 and later client.** Show source-backed catalog values and server-issued attributes. Keep animation timing and audio as presentation driven by server events. Validate requests and retries against the public contract and verify the complete play loop with both local services.
