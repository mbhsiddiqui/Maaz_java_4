# Implementation progress

| ID | Feature | Status |
|---|---|---|
| F00 | Legacy audit | PASS |
| F01 | Java domain | PASS |
| F02 | REST API | PASS |
| F03 | Frontend foundation and Babylon.js | PASS |
| F04 | Character creation and interactive preview | PASS |
| F05 | Playable combat, basic arena and results | PASS |
| F06 | Professional characters, equipment and detailed arena | NOT STARTED |
| F07 | Animation | NOT STARTED |
| F08 | Audio | NOT STARTED |
| F09 | Iterations and polish | NOT STARTED |
| F10 | Release checks | NOT STARTED |
| F11 | Approved publication | NOT STARTED |
| F12 | Optional deployment | DEFERRED |

## Checkpoint log

### F00 — PASS (December 13, 2026)

- **Delivered.** Verified all 16 Java sources and 16 supplied class files against the sibling Assignment 3 folder and ZIP. Compared a SHA-256 inventory taken before and after the audit and found all 32 files byte-identical. Mapped character stats, equipment, hit and damage formulas, armour wear, enemy action selection, turns, knockout and replay.
- **Changed paths.** Added [.gitignore](../.gitignore), [.gitattributes](../.gitattributes), [LEGACY-AUDIT.md](LEGACY-AUDIT.md), [ARCHITECTURE.md](ARCHITECTURE.md), [legacy-java.sha256](legacy-java.sha256) and [LegacyBaseline.java](checks/LegacyBaseline.java). Updated this checkpoint. The original sources are included in the first local commit.
- **Decisions.** Retain the supplied binaries in place and ignore compiled classes. Preserve Java source bytes in Git. Use the executable Stormlance and Earthcleaver roll bounds, static dexterity ratings, signed armour protection and full replay regeneration as migration requirements.
- **Legacy verification.** `shasum -a 256 -c docs/legacy-java.sha256` passed for all 16 sources. The Java 21-targeted build from 16 sources passed on Temurin 25.0.1 with six existing constructor lint warnings. The harness passed four check groups and the stock console completed a duel and exited 0. See the [exact commands and output](LEGACY-AUDIT.md#verification-evidence).
- **Toolchain and Git.** The [environment commands](ARCHITECTURE.md#f00-development-baseline) confirmed Maven 3.9.12, Node 22.17.0, npm 11.19.0 and Git 2.52.0. `git init -b main` created the local repository. `git check-attr text -- legacy-java/AetherArena.java legacy-java/armament/Aetherblade.java` reported `text: unset` for both. `git check-ignore -v -- .DS_Store legacy-java/AetherArena.class backend/target/check frontend/node_modules/check frontend/.next/check frontend/playwright-report/check .env frontend/.env.local private.pem` matched all listed paths. `git remote -v` returned no remotes.
- **Remaining items.** Resolve the shell’s Java 8 runtime selection and make an actual JDK 21 available for F01. The six legacy compiler warnings and the console’s end-of-input exception are documented. Maven project, REST, frontend and browser checks await their respective features.
- **Local milestone.** `1a9ef9f` (`F00: audit Assignment 3 and prepare the project`). The archived snapshot passed all 16 source hashes and contained zero legacy class files. Repeating the exact audit commands against the archive passed all four characterization groups. The stock console exited 0 after 14 alternating turns with an Adversary win. `git status --short --branch` reported a clean `main` and `git remote -v` remained empty after the milestone.
- **Next feature.** F01 — Java domain migration and deterministic parity tests.

Snapshot verification used the following commands. The [baseline command block](LEGACY-AUDIT.md#verification-evidence) was then rerun from the extracted directory.

```sh
set -e
set -o pipefail
checkout_dir="$(mktemp -d "${TMPDIR:-/tmp}/aether-f00-checkout.XXXXXXXX")"
git archive HEAD | tar -xf - -C "$checkout_dir"
cd "$checkout_dir"
shasum -a 256 -c docs/legacy-java.sha256
test "$(find legacy-java -type f -name '*.class' | wc -l | tr -d ' ')" = 0
```

### F01 — PASS (December 13, 2026)

- **Starting checkpoint.** Clean `main` at `667230c`, the documentation follow-up that recorded verification of the F00 snapshot `1a9ef9f`.
- **Changed paths.** Added the Maven project, wrapper, domain and JUnit suite under [`backend/`](../backend/). Updated [`AGENTS.md`](../AGENTS.md) with feature-session efficiency rules, [`.gitattributes`](../.gitattributes) with wrapper line endings and this log.
- **Decisions.** Spring Boot parent 3.5.16 manages the build and JUnit Jupiter 5.12.2. Wrapper 3.3.4 pins Maven 3.9.12 with a distribution checksum. The domain uses `java.base` and an explicit turn phase, with immutable snapshots and owned equipment state. Each fighter has separate attribute, weapon and armour RNG streams. A rematch rerolls both fighters and equipment, starts on the player turn and retains the arena choice stream.
- **Legacy verification.** All 16 hashes passed `shasum -a 256 -c docs/legacy-java.sha256`. The unchanged F00 harness passed all four groups against the archived sources. The migrated tests reproduce the scripted miss, 82-damage defeat and 55-damage replay strike. They verify player knockout victory separately through generated attributes because the console harness forces the replay opponent to 1 HP.
- **Checks.** The shell selected Temurin 21.0.13.1 for `java`, `javac` and `./mvnw -v`. The targeted run passed 107 tests after Maven fetched the test plugins. The complete suite passed 115 tests with zero failures, errors or skips. Packaging produced `aether-backend-0.1.0-SNAPSHOT.jar`, `jdeps` reported only `java.base` and `javap` reported class-file version 65. Review and `git diff --check` passed.
- **Known defects.** None found in F01. The Unix wrapper was verified on macOS.
- **Next feature.** F02 — Spring Boot REST API and battle lifecycle.

Verification commands from the repository root on macOS, using the temporary Maven cache populated during wrapper setup.

```sh
shasum -a 256 -c docs/legacy-java.sha256
export JAVA_HOME="$(/usr/libexec/java_home -F -v 21)"
export PATH="$JAVA_HOME/bin:$PATH"
export MAVEN_USER_HOME=/tmp/aether-f01-maven.fy0HrfXS
cd backend
java -version
javac -version
./mvnw -v
./mvnw -B -q -Dmaven.repo.local="$MAVEN_USER_HOME/repository" -Dtest=CombatResolutionTest,BattleTest test
./mvnw -B -o -Dmaven.repo.local="$MAVEN_USER_HOME/repository" clean verify
jdeps -s target/aether-backend-0.1.0-SNAPSHOT.jar
javap -verbose -classpath target/aether-backend-0.1.0-SNAPSHOT.jar ca.trios.aether.domain.Battle
```

### F02 — PASS (December 13, 2026)

- **Starting checkpoint.** Clean `main` at `ce1550d7deddec3dfb2ed0404b9ee49b391e79a6`.
- **Delivered.** Implemented all seven versioned JSON endpoints using Spring Boot 3.5.16 and the F01 Java domain. The API returns ordered attack events and authoritative snapshots, handles revision conflicts and concurrent retries, and enforces bounded expiring stores, bounded receipts, request validation, and write-rate and body-size limits.
- **Changed paths.** Updated [backend/pom.xml](../backend/pom.xml) and the domain's initialization and profile accessors. Added the Boot entry point, API, application/session and configuration code under [backend/src/main](../backend/src/main), the [API integration tests](../backend/src/test/java/ca/trios/aether/api/ArenaApiTest.java), the [HTTP smoke check](checks/F02Smoke.py) and the [API contract](API.md).
- **Decisions.** Start battles with the character's issued attributes. A completed battle gets one successor on rematch, preserving name, cosmetic, loadout and the arena RNG stream while rerolling both combatants. Serialize the full player/enemy exchange together with revision and receipt updates. Give characters and battles fixed lifetimes.
- **Checks.** All 16 legacy SHA-256 hashes passed. Java 21.0.13.1 and Maven 3.9.12 ran 25 API cases and all 115 F01 tests with zero failures, errors or skips. Packaging produced an executable Boot JAR. Live HTTP exercised all seven endpoints, duplicate and stale actions, knockout, rematch and the chunked request size limit. The process listened only on `127.0.0.1:8080` and shut down after the smoke check. API integration tests also verified capacity, expiry, write throttling and absence of a permissive CORS header.
- **Known defects.** None found in F02.
- **Next feature.** F03 — Next.js foundation and main menu.

Verification commands from the repository root on macOS. The temporary Maven cache path is specific to this verification environment.

```sh
shasum -a 256 -c docs/legacy-java.sha256
export JAVA_HOME="$(/usr/libexec/java_home -F -v 21)"
export PATH="$JAVA_HOME/bin:$PATH"
export MAVEN_USER_HOME=/tmp/aether-f01-maven.fy0HrfXS
cd backend
./mvnw -v
./mvnw -B -o -Dmaven.repo.local="$MAVEN_USER_HOME/repository" -Dtest=ArenaApiTest test
./mvnw -U -B -Dmaven.repo.local="$MAVEN_USER_HOME/repository" clean verify
./mvnw -B -o -Dmaven.repo.local="$MAVEN_USER_HOME/repository" clean verify
cd ..
"$JAVA_HOME/bin/java" -jar backend/target/aether-backend-0.1.0-SNAPSHOT.jar > /tmp/aether-f02-http.log 2>&1 &
aether_backend_pid=$!
# Wait for the health URL to return 200 before exercising the listener.
curl -fsS --max-time 1 http://127.0.0.1:8080/api/v1/health
lsof -nP -a -p "$aether_backend_pid" -iTCP -sTCP:LISTEN -Fn
python3 docs/checks/F02Smoke.py
kill "$aether_backend_pid"
git diff --check
```

### F03 — PASS (December 13, 2026)

- **Baseline.** Clean main at `e004ce047ed422f7bfd2bb5455cf4dc46a527be6`. Verified the actual F02 DTOs, error mapping, ordered exchange and receipt handling. No changes to Java or the archive.
- **Delivered.** Added the [frontend](../frontend/) with App Router pages, semantic menu, dialogs, settings, Audio V2 chime, lazy WebGL2 scene, static alternative, original art, typed API schemas, loopback route handler, lockfile and automated tests. Updated .gitignore, AGENTS.md, START-HERE.md, README.md and docs/{API,ARCHITECTURE,ASSETS,FEATURES,PRD,PROGRESS}.md plus font licenses. [ADR 001](ARCHITECTURE.md#adr-001--babylonjs-for-visuals-and-audio) records the approved engine change.
- **Backend.** Temurin 21.0.13.1, wrapper Maven 3.9.12 and Boot 3.5.16 passed 115 domain and 25 API tests with no failures, errors or skips. All 16 legacy SHA-256 hashes matched before and after. The live F02 smoke passed all seven endpoints, duplicate actions, stale recovery, knockout, rematch and the chunked limit.
- **Frontend.** Node 24.24.0 and npm 11.21.3. Clean install, ESLint, strict checking, 11 Node tests, production build and 18 Playwright tests passed. Full and production npm audits reported zero known vulnerabilities. The installed React lint plugin still requires ESLint 9 or earlier. ESLint 9.39.5 emits a deprecation warning.
- **Live checks.** Both listeners were loopback-only. Edge loaded health and catalog through Next. With the test JAR stopped, /create showed a 503 recovery message. Restarting the JAR and choosing Retry restored Human, Orc and Elf without a reload. The Node tests cover timeout, malformed JSON and invalid data. The browser suite checks gateway restrictions and malformed catalog recovery.
- **Browser.** Headless Microsoft Edge 159.0.4402.55 on macOS arm64 reported WebGL2 via ANGLE Metal on Apple M3 Pro. A 90-frame sample on an 835 × 835 canvas at 1440 × 900 measured 58.08 FPS using color buffer clears over 1532.3 ms. This is a short local sample. The model loaded and moved. Tests observed one active loop through three return trips, resize and quality changes, visibility events, reduced motion and fallback on missing model, unavailable WebGL or context loss. Audio V2 played a non-silent buffer after a gesture, ended and closed the context. Speaker output was not independently measured.
- **Review and repairs.** Inspected desktop, tablet, mobile, fallback, settings and catalog screenshots. Centered Credits and corrected satellite shard positioning. Fixed focus on the decorative canvas, rapid dialog switching and an SVG rounding difference between Node and Edge. Two development reloads passed after the fix with one ready canvas and no hydration errors. Keyboard, focus restoration and axe WCAG A/AA checks passed on the tested menu, settings and placeholder views. No unexpected console errors in the final menu tests.
- **Evidence.** Local, ignored `frontend/evidence/` holds menu-{1440,768,390,320,1024}.png, settings.png, create.png, fallback.png, offline.png, recovered.png and performance.json. The browser suite regenerates the main captures. The offline and recovered pair came from a separate stop/restart check.
- **Limitations and next step.** No open F03 blocker. Testing covered Edge on one Mac using resized viewports. Music volume awaits F08 content. New Game leads to an explicit preview only. F04 Character Creation and Interactive Preview awaits owner authorization.

Commands from the repository root. The offline cache location is specific to this Mac. Use the [ordinary setup](../README.md) elsewhere.

```sh
shasum -a 256 -c docs/legacy-java.sha256
export JAVA_HOME="$(/usr/libexec/java_home -F -v 21)"
export PATH="$JAVA_HOME/bin:$PATH"
export MAVEN_USER_HOME=/tmp/aether-f01-maven.fy0HrfXS
cd backend
./mvnw -v
./mvnw -B -o -Dmaven.repo.local="$MAVEN_USER_HOME/repository" clean verify
cd ..
java -jar backend/target/aether-backend-0.1.0-SNAPSHOT.jar
# Separate terminal with the JAR running
python3 docs/checks/F02Smoke.py
cd frontend
export PATH="$HOME/.nvm/versions/node/v24.24.0/bin:$PATH" NEXT_TELEMETRY_DISABLED=1
npm ci --no-fund
npm run lint
npm run typecheck
npm test
npm audit
npm audit --omit=dev
npm run build
npm start
# In frontend/ with both services up
npm run test:e2e -- --reporter=list
# Development smoke separately with the production listener stopped
npm run dev
```

The final repeat used `node node_modules/next/dist/bin/next start -H 127.0.0.1` to retain the listener PID for cleanup, `curl -fs http://127.0.0.1:3000/api/v1/health` and `lsof -nP -a -p "$frontend_pid,$backend_pid" -iTCP -sTCP:LISTEN -Fn`. The temporary services were stopped after verification.

### F04 — PASS (December 13, 2026)

- **Baseline and changes.** Clean main at `c6cd2feea433b63aeeecec6ee82490d80f0d6517`. Added the [character modules](../frontend/src/character/), preview and champion in frontend/src/engine, creator styles and unit/browser coverage. Updated frontend/src/app/create, root layout, shared renderer lifecycle, sanctuary loader, menu and response validation. Updated README and docs/{API,ARCHITECTURE,ASSETS,FEATURES,PRD,PROGRESS}.md. No dependency, Java, forwarding or legacy changes.
- **Decisions.** The owner’s F04 scope moves battle start to F05. Health and catalog drive the form. Names follow Java’s Unicode rules. Equipment descriptions explain the audited mechanics because the API supplies names and statistics without descriptive prose. Generation posts only identity and selections. A matching 201 sheet supplies attributes. Name and palette lock on issue. A revised loadout requires review. A previous loadout reuses its issued roll. [Confirmation](API.md#f04-confirmation-and-f05-handoff) retains only an in-memory session and provides a typed characterId for F05. No battle request was made by the creator.
- **Acceptance.** JDK 21 and Maven 3.9.12 passed all 115 domain and 25 API cases. All 16 original SHA-256 checks matched before and after. Node 24.24.0 and npm 11.21.3 passed clean install, lint, strict types, 19 unit tests including 27 loadout combinations, production build and 31 Microsoft Edge tests (18 F03, 13 F04). No skipped tests. Both npm audits found zero known vulnerabilities. The existing ESLint 9 deprecation warning remains.
- **Browser verification.** Real Spring Boot on loopback supplied health, catalog and character sheets. Verified displayed values against live responses. Tests covered keyboard and axe accessibility, session-only IDs, repeated submissions, stale sheets, menu round trips, context loss, completion without WebGL, palette and equipment changes, low quality, rotation and reduced motion. Simulated faults included a 503, a mismatched sheet and advancing the client clock. No unexpected console or hydration errors in the final creator checks.
- **Repairs.** Separated review and submit controls to prevent accidental resubmission, adjusted small-screen review positioning, repainted resized buffers immediately and avoided unnecessary PBR texture processing during menu teardown. Verified 12 fast round trips in development and added a production regression. The F03 navigation test now verifies both canvases stop on exit.
- **Visual evidence.** Reviewed desktop 1440 × 900, tablet 768 × 1024 and mobile 390 × 844 in headless Edge 159.0.4402.55 on macOS arm64. Local ignored captures in `frontend/evidence/character-*.png` include human, orc, elf, tablet, mobile, review, confirmed, fallback, validation and retry. Performance recorded in character-performance.json and performance.json. On WebGL2 via ANGLE Metal on Apple M3 Pro, 90 color-buffer clear timestamps yielded 59.99 FPS on the 546 × 552 creator canvas and 58.00 FPS on the 835 × 835 menu canvas.
- **Limitations.** One Mac with emulated viewport sizes. These short samples measure frame timing, not long-term GPU memory. A reload clears the session. An early server restart can only be detected when Java next consumes the ID. There is no character lookup endpoint or idempotent creation retry. More detailed arena silhouettes, poses and lighting await F06. No open F04 blocker.
- **Next.** F05 Playable Combat, Basic Arena and Results requires explicit approval.

Verification commands from the repository root on this Mac. The Maven cache path is machine-specific. The Edge suite ran with both listeners active and the temporary services stopped afterward.

```sh
shasum -a 256 -c docs/legacy-java.sha256
export JAVA_HOME="$(/usr/libexec/java_home -F -v 21)"
export PATH="$JAVA_HOME/bin:$PATH"
export MAVEN_USER_HOME=/tmp/aether-f01-maven.fy0HrfXS
cd backend
./mvnw -v
./mvnw -B -o -Dmaven.repo.local="$MAVEN_USER_HOME/repository" clean verify
cd ../frontend
export PATH="$HOME/.nvm/versions/node/v24.24.0/bin:$PATH" NEXT_TELEMETRY_DISABLED=1
npm ci --no-fund
npm run lint
npm run typecheck
npm test
npm audit
npm audit --omit=dev
npm run build
mkdir -p evidence
java -jar ../backend/target/aether-backend-0.1.0-SNAPSHOT.jar > evidence/boot.log 2>&1 &
backend_pid=$!
node node_modules/next/dist/bin/next start -H 127.0.0.1 > evidence/next.log 2>&1 &
frontend_pid=$!
# After startup
curl -fs http://127.0.0.1:3000/api/v1/health
lsof -nP -a -p "$frontend_pid,$backend_pid" -iTCP -sTCP:LISTEN -Fn
npm run test:e2e -- --reporter=list
kill "$frontend_pid" "$backend_pid"
cd ..
shasum -a 256 -c docs/legacy-java.sha256
git diff --cached --check
```

### F05 — PASS (December 13, 2026)

- **Starting point.** Clean main at `59ac9b82ba6551ffae6d8244359bd0d4e5dd884b`. The owner expanded F05 to include the basic arena, shared model provider, DOM fallback and restrained feedback. F04 remains functionally accepted.
- **Changed paths.** Added frontend/src/app/arena, frontend/src/battle, engine/{arena,character}.ts, settings/usePreferences.ts, tests/battle.test.ts and tests/browser/arena.spec.ts under frontend. Updated the layout, catalog, creator, character session, preview, API client, menu, README and docs/{API,ARCHITECTURE,ASSETS,FEATURES,PRD,PROGRESS,SESSION-3}.md. No Java, original, dependency, proxy or existing test changes.
- **Gameplay.** Explicit confirmed entry uses characterId. A synchronous lock guards one in-memory duel. The client checks responses, displays server attributes and signed protection, queues actual events, then exposes the next legal action or results. [API recovery](API.md#f05-client-recovery) covers uncertain creation, exact receipts, conflict reads and rematch successors. Java retains all mechanics, opponent generation, fresh rolls, independent equipment and continuous arena RNG. [Architecture](ARCHITECTURE.md#f05-arena) describes the shared preview and arena boundary.
- **Automated checks.** 219 passed with no skips. Maven 3.9.12 on Temurin 21.0.13.1 passed 115 domain and 25 API tests, including deterministic parity, bounded sessions, expiry, atomicity and rematches. All 16 SHA-256 checks passed before and after. Node 24.24.0 and npm 11.21.3 passed clean install, lint, strict types, production build, 35 unit and 44 Edge tests (18 F03, 13 F04, 13 F05). Both npm audits reported zero known vulnerabilities. Existing ESLint 9 deprecation remains. No separate Java advisory scan.
- **Live checks.** Production Next and Spring Boot listened only on loopback. Verified real character handoff, both outcomes, all attacks, repeated rematches, fresh entry after results, menu return and complete non-WebGL play. Exercised a real revision conflict and deliberately dropped real creation and action responses. A separate live outage and JVM restart returned the expected unavailable and expired states. Created a new character and re-entered. Controlled responses covered rate limiting, missing IDs, signed Windwoven wear on misses, missing history and both terminal paths. No production RNG changes.
- **Presentation.** Inspected screenshots at 1440 × 900, 768 × 1024 and 390 × 844. Checked keyboard play, Escape and focus restoration, axe scans of combat and results, reduced motion, context loss during a strike, static rendering and old canvas inactivity. Fixed chronicle semantics, mobile stat wrapping, creator resize behavior and hidden turn labels extending the document. Verified a 21-turn log scrolled internally on desktop and mobile. No unexpected console or hydration errors, stuck queues or duplicate writes observed.
- **Evidence.** Local ignored frontend/evidence/arena-*.png includes introduction, player, retaliation, chronicle, live-victory, live-defeat, rematch, mobile, tablet, fallback, retry, uncertain-entry, offline and restart. In headless Edge 159.0.4402.55 on macOS arm64, WebGL2 via ANGLE Metal on Apple M3 Pro, 90 color-buffer clear timestamps over 1483.3 ms yielded 60.00 FPS at 1440 × 430 on High. The preview measured 59.97 FPS at 546 × 552. See arena-performance.json and character-performance.json.
- **Limitations.** One Mac with emulated viewports, automated accessibility checks and short frame samples. No physical device, manual screen-reader or long-term GPU memory certification. Reload loses the tab’s references. An uncertain entry can leave an unclaimed session until expiry. GET returns only the last exchange. No known F05 blocker.
- **Next.** [Session 3 handoff](SESSION-3.md). Await authorization for F06. Temporary characters require replacement or substantial overhaul, licensing and public redistribution checks, animation compatibility and owner visual approval before F07. The release has no final art approval.

Commands from the repository root. The Maven cache is machine-specific. The sandbox blocked listener sockets and registry access. The stalled sandbox build was stopped and the production build succeeded with local worker sockets available.

```sh
shasum -a 256 -c docs/legacy-java.sha256
export JAVA_HOME="$(/usr/libexec/java_home -F -v 21)" MAVEN_USER_HOME=/tmp/aether-f01-maven.fy0HrfXS
export PATH="$HOME/.nvm/versions/node/v24.24.0/bin:$JAVA_HOME/bin:$PATH" NEXT_TELEMETRY_DISABLED=1
cd backend
./mvnw -v
./mvnw -B -o -Dmaven.repo.local="$MAVEN_USER_HOME/repository" clean verify
cd ../frontend
mkdir -p evidence
npm ci --no-fund
npm audit
npm audit --omit=dev
node --test tests/battle.test.ts
npm run lint
npm run typecheck
npm test
npm run build
# Separate terminals from frontend/ with the same environment
java -jar ../backend/target/aether-backend-0.1.0-SNAPSHOT.jar
node node_modules/next/dist/bin/next start -H 127.0.0.1
# With both listeners active
curl -fsS http://127.0.0.1:3000/api/v1/health
lsof -nP -iTCP:3000 -iTCP:8080 -sTCP:LISTEN
npm run test:e2e -- arena.spec.ts --reporter=list
npm run test:e2e -- character.spec.ts -g 'explicit confirmation' --reporter=list
npm run test:e2e -- --reporter=list
# Additional local-only Edge probe, outside the regression counts
node evidence/f05-inspect.mjs --restart
# Stop the test JAR at the outage prompt and restart it at the next prompt
node evidence/f05-inspect.mjs
# Both temporary listeners stopped with Ctrl+C after verification
cd ..
shasum -a 256 -c docs/legacy-java.sha256
git diff --cached --check
```
