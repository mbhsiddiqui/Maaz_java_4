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

The PRD’s rendering proposal uses a fixed 2.5D camera, Three.js and React Three Fiber with a playable non-WebGL fallback. Use procedural local assets, Howler for audio and UI animation where it conveys a game event. Keep controls operable with keyboard, reduced motion and audio disabled. Choose and lock dependencies when their features need them. [Product requirements](PRD.md)

## Migration requirements

1. **F01 domain.** Use the audited catalog and preserve RNG bounds, draw order, integer division and thresholds. Inject random sources to support scripted draws and keep state isolated to a match. Model the constructor defaults and arena behavior. The legacy inherited setters and concrete fields can diverge, so the application should expose the actual profiles and own equipment initialization. [Legacy audit](LEGACY-AUDIT.md)
2. **F01 resolution.** Preserve the sequence of attacker hit roll, conditional raw damage roll, defender reduction, defender wear, health update and knockout check. Use independent mutable equipment state for each fighter. Retain Windwoven wear on misses, signed protection, a player-first turn and the enemy’s uniform attack selection. Treat invalid selections as validation failures without consuming a turn. Return structured outcomes for the caller to present.
3. **F01 verification.** Compare a migrated domain against the original characterization cases. Add controlled attribute endpoint tests for each production species, all equipment and attacks, threshold edges, negative protection, misses, lethal hits, post-knockout immutability and creation of fresh state on rematch. Keep the console harness runnable against archived sources. [F00 baseline fixture](checks/LegacyBaseline.java)
4. **F02 sessions and events.** Expose dexterity as a static attribute and equipment dexterity ratings as modifiers. Return ordered results with attack, damage, protection and outcome data. A rematch needs new combatant instances, fresh attribute rolls, factory-fresh equipment, a new opponent and a player-first turn. The browser may offer a shortcut using the prior loadout as a later UI decision. Keep the original’s regeneration semantics when evaluating that flow.
5. **F03 and later client.** Show source-backed catalog values and server-issued attributes. Keep animation timing and audio as presentation driven by server events. Validate requests and retries against the public contract and verify the complete play loop with both local services.
