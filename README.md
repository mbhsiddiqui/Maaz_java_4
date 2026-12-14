# Echoes of Aether v0.1.0 · The Arena

**Warsim Evolved · Java Development Assignment 4**

By Maaz Siddiqui

Build a champion, face a computer-controlled opponent in the Court of Tides and follow every strike in the battle chronicle. The Arena brings the Assignment 3 Java console duel to the browser with interactive 3D previews, nine weapon and attack animations, elemental effects and an original score.

![A duel in the Court of Tides with both fighters, turn controls and battle chronicle](docs/screenshots/arena.webp)

[Player guide](docs/wiki/Home.md) · [Combat rules](docs/wiki/Combat-Mechanics.md) · [REST API](docs/API.md) · [Verification log](docs/PROGRESS.md)

[GitHub repository](https://github.com/mbhsiddiqui/Maaz_java_4) · [GitHub Wiki](https://github.com/mbhsiddiqui/Maaz_java_4/wiki) · [Release v0.1.0](https://github.com/mbhsiddiqui/Maaz_java_4/releases/tag/v0.1.0) · [![Arena verification](https://github.com/mbhsiddiqui/Maaz_java_4/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/mbhsiddiqui/Maaz_java_4/actions/workflows/ci.yml)

## Run locally

```sh
git clone https://github.com/mbhsiddiqui/Maaz_java_4.git
cd Maaz_java_4
```

Start from a checkout of `Maaz_java_4`. Install **JDK 21**, **Node.js 24.x** and **npm 11.x**. The verified versions are Temurin 21.0.13.1, Node 24.24.0 and npm 11.21.3. The first build needs internet access for dependencies. Both Maven wrappers and the npm lockfile are included. No database, account, paid service, API key or environment file is required.

Check `java -version`, `javac -version`, `node -v` and `npm -v`. Point `JAVA_HOME` and your path at the same JDK. On macOS with several JDKs, run these first in the backend terminal.

```sh
export JAVA_HOME="$(/usr/libexec/java_home -F -v 21)"
export PATH="$JAVA_HOME/bin:$PATH"
```

### Terminal 1 · Java server

From the repository root, build with the Maven 3.9.12 wrapper and keep the server running. In Windows PowerShell substitute `.\mvnw.cmd -B clean verify` for the second line.

```sh
cd backend
./mvnw -B clean verify
java -jar target/aether-backend-0.1.0.jar
```

Check [server health](http://127.0.0.1:8080/api/v1/health) for `{"status":"UP"}`.

### Terminal 2 · Browser application

From the root in a new terminal, run the following. With nvm, use `nvm use` after entering `frontend`.

```sh
cd frontend
npm ci
npm run build
npm start
```

Open **[The Arena](http://127.0.0.1:3000)**. Keep both terminals open while playing. Stop each with Ctrl+C. For development, `npm run dev` starts Next.js on the same port.

Both servers bind to loopback. If the catalog fails, check server health and select **Retry**. If port 8080 is occupied, append `--server.port=8081` to the Java command and put `AETHER_API_PORT=8081` in `frontend/.env.local` before starting Next.js. See the [optional configuration](frontend/.env.example). Browser checks use the default ports.

## Play a match

1. Choose **New Game**. Enter a name, choose Human, Orc or Elf and pick a palette. Rotate the preview as you compare Aetherblade, Stormlance and Earthcleaver with Windwoven, Runemail and Aetherplate.
2. Select **Generate attributes**. Java rolls health, strength and dexterity. Review the sheet, **Confirm character**, then **Enter Arena**.
3. You go first. Choose a strike and watch the opponent answer if still standing. Swift Strike has the best hit odds. All three attacks share the equipped weapon’s damage formula. Dexterity stays fixed. Windwoven can wear on a miss.
4. Review victory or defeat. **Rematch** keeps your identity and loadout, rerolls both fighters and restores equipment. **Create New Character** starts over.

![Character creation with an Elf preview and equipment choices](docs/screenshots/creator.webp)

| Control | Action |
|---|---|
| Tab / Shift+Tab, Enter or Space | Move focus and activate controls |
| Arrow keys | Change grouped choices or adjust sliders |
| 1 / 2 / 3 during your turn | Swift Strike / Crushing Blow / Signature Strike |
| Skip | Finish presentation of a resolved exchange |
| Escape | Close a dialog. Use View results to reopen the summary |
| Settings | Mute, master, music and effects levels, test sound, graphics quality and reduced motion |

Audio starts after interaction. Preferences persist when browser storage is available. The HTML controls and portrait view keep combat playable without WebGL2. For an interrupted command, use **Retry same strike** or **Retry rematch**. Avoid reloading during play. Characters and battles are temporary.

## How it works

The [Next.js App Router client](frontend/src/) uses strict TypeScript, React, Tailwind CSS and Babylon.js for WebGL2, glTF and Audio V2. A same-origin route forwards allowed JSON requests to [Spring Boot 3.5.16](backend/src/main/java/ca/trios/aether/). Java validates each command, owns random rolls, wear, turns and outcomes, and returns ordered events with a versioned snapshot. The browser animates those events. See [architecture](docs/ARCHITECTURE.md) and [Java design](docs/wiki/Software-Architecture.md).

The [16 original Java sources](legacy-java/) are preserved separately. The [legacy audit](docs/LEGACY-AUDIT.md) explains inheritance, inclusive ranges, turn order and signed protection. The backend tests compare migrated behavior against that baseline.

## Verify the release

The backend build runs 115 domain and 25 API tests. From the repository root, check original bytes with `shasum -a 256 -c docs/legacy-java.sha256` or `sha256sum -c docs/legacy-java.sha256` on Linux.

In `frontend` after `npm ci`, run these checks before starting Next.js.

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

With both production servers running, Microsoft Edge installed and WebGL2 available, run `npm run test:e2e -- --reporter=list` in a third terminal in `frontend`. The suite includes 46 Node tests and 58 browser tests across live sessions and controlled fixtures, for **244 tests** with Java. Playwright writes ignored captures under `evidence/` and failure details under `test-results/`. [CI](.github/workflows/ci.yml) checks hashes, Java, lint, types, unit tests and the build. Edge runs locally.

## Credits and limitations

Quaternius supplied CC0 base characters, fantasy outfits and animation material. Cinzel and EB Garamond use the SIL Open Font License 1.1. The arena, score and synthesized effects were created for this project. See [asset sources, modifications and license notices](docs/ASSETS.md).

Local sessions expire and restarting Java clears them. Contact shadows and weapon placement are approximate. Physical phones and prolonged GPU memory use still need testing. See [known limitations](docs/wiki/Known-Limitations-and-Roadmap.md) for the earlier WebGL warnings and local recording helpers. Further balance and visual work is deferred until after submission. Hosting is optional.
