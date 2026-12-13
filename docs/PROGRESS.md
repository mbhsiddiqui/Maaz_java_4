# Implementation progress

The Assignment 3 source audit and local project preparation are complete. Game implementation begins with F01 when requested.

| ID | Feature | Status |
|---|---|---|
| F00 | Legacy audit | PASS |
| F01 | Java domain | NOT STARTED |
| F02 | REST API | NOT STARTED |
| F03 | Frontend foundation | NOT STARTED |
| F04 | Character creation | NOT STARTED |
| F05 | Playable combat and results | NOT STARTED |
| F06 | 2.5D graphics | NOT STARTED |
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
