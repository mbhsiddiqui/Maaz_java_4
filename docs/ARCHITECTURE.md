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
"$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home/bin/java" -version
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

The [portrait scene](../frontend/src/engine/preview.ts) uses the F03 lifecycle, one orthographic camera, directional lighting and a pedestal. The F06 provider loads a skinned wardrobe once per scene. Selections toggle groups, adjust proportions and update materials. UI changes made while the lazy import is pending are applied from the latest selection. Rotation uses 30-degree increments with a front reset. Reduced motion redraws on demand. Scene disposal owns every mesh and material, including disabled variants.

The same native controls drive [static artwork](../frontend/src/character/Emblems.tsx) during initialization or after graphics failure. The F06 preview samples a skeletal ready stance and contains no combat simulation.

## Migration requirements

1. **F01 domain.** Use the audited catalog and preserve RNG bounds, draw order, integer division and thresholds. Inject random sources to support scripted draws and keep state isolated to a match. Model the constructor defaults and arena behavior. The legacy inherited setters and concrete fields can diverge, so the application should expose the actual profiles and own equipment initialization. [Legacy audit](LEGACY-AUDIT.md)
2. **F01 resolution.** Preserve the sequence of attacker hit roll, conditional raw damage roll, defender reduction, defender wear, health update and knockout check. Use independent mutable equipment state for each fighter. Retain Windwoven wear on misses, signed protection, a player-first turn and the enemy’s uniform attack selection. Treat invalid selections as validation failures without consuming a turn. Return structured outcomes for the caller to present.
3. **F01 verification.** Compare a migrated domain against the original characterization cases. Add controlled attribute endpoint tests for each production species, all equipment and attacks, threshold edges, negative protection, misses, lethal hits, post-knockout immutability and creation of fresh state on rematch. Keep the console harness runnable against archived sources. [F00 baseline fixture](checks/LegacyBaseline.java)
4. **F02 sessions and events.** Expose dexterity as a static attribute and equipment dexterity ratings as modifiers. Return ordered results with attack, damage, protection and outcome data. A rematch needs new combatant instances, fresh attribute rolls, factory-fresh equipment, a new opponent and a player-first turn. The browser may offer a shortcut using the prior loadout as a later UI decision. Keep the original’s regeneration semantics when evaluating that flow.
5. **F03 and later client.** Show source-backed catalog values and server-issued attributes. Keep animation timing and audio as presentation driven by server events. Validate requests and retries against the public contract and verify the complete play loop with both local services.

## F05 arena

- **Ownership.** The root [provider](../frontend/src/battle/BattleProvider.tsx) owns one in-memory [battle session](../frontend/src/battle/session.ts) per tab. It survives route changes independently of the character sheet’s shorter lifetime. Java alone owns RNG, fighters, equipment, actions, turns and results. The client stores a decoded snapshot, the validated catalog, recorded events and a short presentation queue. No reference enters the URL or persistent settings.
- **Commands.** A synchronous lock covers writes, retries and recovery reads. Responses apply only while their request object is current. [Exchange checks](../frontend/src/battle/exchange.ts) verify identity, fresh equipment, revisions, sequence, turn order, phase and snapshot correspondence. The server’s signed protection and static dexterity pass through unchanged. See [recovery](API.md#f05-client-recovery).
- **Presentation.** The latest accepted snapshot is stored immediately. A strike uses the server’s stable battle-scoped event ID and sequence. While displaying the first of two events, the player HUD uses the second event’s before-values. A finishing player strike has no second event. The F07 clock below replaces the original fixed 900 ms interval. Skip, hidden documents, route changes and reduced motion drain the queue. Effect cleanup removes timers and listeners. No animation callback advances Java. The chronicle follows the newest entry unless the reader scrolled back. Results count recorded hits, misses and actual HP lost only with complete history.
- **Scene.** [Stage](../frontend/src/battle/Stage.tsx) lazily mounts [the arena](../frontend/src/engine/arena.ts) through the F03 lifecycle. Each battle ID owns a distinct scene with an orthographic camera, basalt platform, luminous inlay, contact shadows and two independent characters. [The provider](../frontend/src/engine/character.ts) exposes asynchronous loading, outfit changes, normalized placement, pose and disposal to preview and combat. Its scene abort signal releases the model. Never cache disposable scene objects across scenes.
- **Access.** The HUD, actions, live log, recovery, skip and native results dialog are DOM controls. Local portraits and emblems remain visible until the canvas is ready and return on failure. Settings share the menu’s preferences hook. Back navigation preserves the in-memory duel. Confirmed departure releases local references. Reload loses them. See [controls](../README.md#fight-a-duel).

## F06 rigged presentation

The owner authorized imported rigs for F06, superseding the original PRD preference for primitive characters. No legacy or API rule changed.

- [Assets](../frontend/src/engine/assets.ts) requests same-origin GLB bytes with a ten-second fetch deadline and disables automatic animation playback. Each mount keeps the local portrait visible until the scene paints. A 15-second initialization deadline also covers decoding and shader readiness. Navigation aborts outstanding fetches, rejects stale completions and disposes the scene. Missing files, damaged embedded textures, missing clips and context loss leave the DOM controls and current session intact.
- [Character](../frontend/src/engine/character.ts) caches a promise per Babylon scene in a weak map. Babylon 9.39.0 instantiates independent skeletons, joint targets, paused animation groups and dye materials. Geometry and the fixed skin, hair, leather and metal surfaces can be shared. The detached asset container belongs to the scene. A model releases its instances on abort. No WebGL object is reused in another scene.
- [Manifest](../frontend/src/engine/manifest.ts) selects group prefixes from the outfit. All choices are available after one fetch. Changes while loading apply the latest selection. The pivot faces −Z, scaled from metres at the feet. Each wardgear section is skinned to the Ranger hierarchy. Each prop is an ordinary descendant of Grip under the right hand. [Rig preparation](../tools/art/rig.py) preserves 65 joints, compensates for the rotated root, and writes matching channels for Watch, Press and Yield. Sampling normalized time makes interruptions deterministic and lets reduced motion hold a single pose. Only the F05 queue decides which event is current.
- [Court](../frontend/src/engine/court.ts) loads a preview plinth or the ruined sanctuary. Shared directional key and rim lights, sky fill, local material maps, soft contact planes, baked colour, linear fog and additive firelight keep the orthographic composition readable. Contact shadows approximate footprints. They do not cast from each joint. High and Low retain the F03 render-density caps. The HUD, announcements and results remain HTML.

## F07 combat presentation

[BattleSession](../frontend/src/battle/session.ts) still accepts the entire checked snapshot and ordered exchange together. Only the head of its existing queue gets a [presentation clock](../frontend/src/battle/presentation.ts). The clock uses the actor’s equipped weapon, the event attack ID and one monotonic start time shared with Babylon. Before contact, each pending target shows its event’s exact before-values. At contact the target HUD, impact text and accessible log reveal that event, including any signed protection change on a miss. At the independent deadline the session advances only if the same event is still current. The final snapshot always wins. No render callback sends a request or decides a hit.

- **Cues.** The optional listener receives prepare, signature where applicable, swing, impact or miss, then defeat and victory only for a terminal event. Delivery is deduplicated per queue head across effect subscriptions. The cue source carries the actor, target, weapon and stable event identity. Skip, route cleanup and hidden documents cancel pending playback. Reduced motion drains the exchange without effects. No audio is connected in F07.
- **Pose.** [Stroke keys](../frontend/src/engine/choreography.ts) describe upper arm, forearm and wrist orientations in the GLB’s +Z forward space. The [rig adapter](../frontend/src/engine/rig.ts) samples over Press, converts directions through the animated parent chain and interpolates rotations. A two-link leg solve accounts for changing hip height during the step, impact and Yield. Victory returns to a raised guard. All species use the same rig. Arena spacing accounts for species depth and the prop’s extent, purely for framing. The camera uses absolute orthographic offsets that return to zero, with an impulse only on hits.
- **Effects.** The [effect pass](../frontend/src/engine/effects.ts) samples the socket after posing. A short history of up to 18 edge pairs forms a fading ribbon. The first contact frame anchors the hit burst. Lightning follows the shaft and earth ripples expand on the court. A miss never starts a burst, ripple or recoil. One scene-owned [mesh](../frontend/src/engine/effectMesh.ts) with a fixed 320-quad capacity and two dynamic vertex buffers draws the populated portion. Low limits the trail to eight samples, cuts spark counts and simplifies arcs and rings. Changing heads resets the history. The existing scene lifecycle owns disposal and falls back to portraits on render failure.

## F08 audio and v0.1.0 runtime

The [soundscape](../frontend/src/settings/soundscape.ts) connects the F07 queue to [Audio V2](../frontend/src/settings/audio.ts). User interaction unlocks playback. One player follows menu, creation, battle and result state. [Synthesized cues](../frontend/src/settings/effects.ts) use the current event and weapon. Hidden tabs suspend playback. Storage or audio failure leaves the battle usable. The [release README](../README.md) supersedes historical tooling notes above.
