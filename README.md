# Echoes of Aether · The Arena

Warsim Evolved, Java Development Assignment 4 by Maaz Siddiqui.

F07 is playable locally from **New Game** through a complete duel, results and rematches. The creator and arena share the approved F06 characters. F07 adds nine weapon-specific animations and cosmetic elemental effects. Owner review of the motion and effects is pending. All [models, textures and portraits](docs/ASSETS.md) ship locally. No modelling tools or asset accounts are needed to play. Java owns all rules, rolls and session state. The [Assignment 3 archive](legacy-java/) remains separate.

## Run locally

Use JDK 21, Node.js 24 and npm 11. Tested with Temurin 21.0.13.1, Node 24.24.0 and npm 11.21.3. The wrapper provides Maven 3.9.12. Check that JAVA_HOME and PATH select the same JDK. The first installation requires network access to the package registries.

In one terminal from the repository root, build and start Spring Boot 3.5.16.

```sh
cd backend
./mvnw -B clean verify
java -jar target/aether-backend-0.1.0-SNAPSHOT.jar
```

On Windows PowerShell, use `.\mvnw.cmd -B clean verify` in place of the Unix wrapper command. On macOS with multiple JDKs, select Java 21 before building.

```sh
export JAVA_HOME="$(/usr/libexec/java_home -F -v 21)"
export PATH="$JAVA_HOME/bin:$PATH"
```

In a second terminal from the root, start Next.js. With nvm, run `nvm use` after entering the frontend directory.

```sh
cd frontend
npm ci
npm run dev
```

Open [the menu](http://127.0.0.1:3000). Both listeners bind to loopback. If the catalog is unavailable, check [Spring health](http://127.0.0.1:8080/api/v1/health), restart the JAR and select **Retry**. For a custom port, use the JAR argument `--server.port=8081` and set `AETHER_API_PORT=8081` in `frontend/.env.local` before starting Next. See [.env.example](frontend/.env.example). No secrets are required.

Tab and Shift+Tab move focus. Enter activates a control, Escape closes a dialog and arrow keys adjust sliders. **Settings** offers a one-second test bell, mute, master, music and effects levels, graphics quality and reduced motion. Music is deferred to F08. The menu works with a static illustration if WebGL2 fails. Reload or return to the menu to retry rendering.

## Create a champion

1. Enter a name of 1–24 Unicode code points. Choose Human, Orc or Elf and a palette. Arrow keys move between choices in a group.
2. Select a weapon and wardgear. Compare the catalog ranges and equipment details. Rotate the preview with the two arrows or use **Reset view**. Without WebGL, the portrait, palette and equipment emblems still follow the selections.
3. **Generate attributes** asks Java to issue a character. The server fixes the name and palette. Check the returned health, strength and dexterity. **Change loadout** lets you revise species or gear. Reopening a previously issued combination restores the same roll.
4. **Confirm character** keeps the reference in this tab for **Enter Arena**. No battle starts. **Create another character** releases the local selection after confirmation. Reloading clears it. The default server lifetime is one hour.

If creation fails, check the connection before trying again. Each successful creation uses a fresh ID. An interrupted request can still have reached the server.

## Fight a duel

1. Choose **Enter Arena** on the confirmed sheet. Java creates the opponent. Compare health, strength, dexterity, weapon and current wardgear protection. You strike first.
2. Choose **Swift Strike**, **Crushing Blow** or **Signature Strike**. Tab to an attack and press Enter or Space, or press 1, 2 or 3 in the arena. Shortcuts stay off while using settings, navigation or the chronicle. A higher threshold makes hitting harder. All three strikes use the same weapon damage formula. Dexterity stays fixed. Windwoven can wear even on misses and protection can become negative.
3. The opponent answers automatically if still standing. One turn counts one attack, including a miss. The HUD and chronicle show the server result at contact. A trail alone can accompany a miss. **Skip** finishes the presentation. Scroll the battle chronicle or focus it and use arrow keys. Reduced motion shows results immediately. The portrait fallback uses the same controls and events if WebGL fails.
4. After victory or defeat, review the final figures. Escape closes the dialog to inspect the arena. **View results** reopens it. **Rematch** keeps the champion’s identity and loadout and rolls both fighters anew. **Create New Character** and **Return to Main Menu** clear the local selection.

Browser Back can leave this tab’s duel available under **Resume duel**. Leaving an active duel through the menu asks for confirmation. Reload, closing the tab and server expiry can lose access. Local exit does not delete the server session. After an interrupted entry, starting a separate duel can leave the first one unclaimed. For an interrupted strike use **Retry same strike**. For a lost rematch use **Retry rematch**. Both preserve the original request. A server restart requires a new character.

## Verify

With the backend running, stop the dev server and run these commands from `frontend/`.

```sh
npm run lint
npm run typecheck
npm test
npm audit
npm audit --omit=dev
npm run build
npm start
```

Run `npm run test:e2e -- --reporter=list` in another terminal from `frontend/` with Microsoft Edge installed. Playwright uses the [msedge channel](https://playwright.dev/docs/browsers). The real renderer checks require WebGL2. The suite saves local captures and timing in `frontend/evidence/` and failure details in `frontend/test-results/`. Both directories are ignored. From the root, run `shasum -a 256 -c docs/legacy-java.sha256` to check the 16 originals.

## Implementation notes

- [Architecture and Babylon.js decision](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Assets](docs/ASSETS.md) · [Checkpoints](docs/PROGRESS.md)
- [Pinned packages](frontend/package.json) and [lockfile](frontend/package-lock.json). The current Next ESLint preset requires TypeScript below 6.1. The React plugin declares compatibility through ESLint 9. ESLint 9 is deprecated. Revisit the lint pin when the supported peer range advances.
- Setup references include [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Tailwind with Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs), [Babylon.js model loading](https://doc.babylonjs.com/features/introductionToFeatures/chap1/first_import/) and [Audio V2](https://doc.babylonjs.com/features/featuresDeepDive/audio/playingSoundsMusic/).
