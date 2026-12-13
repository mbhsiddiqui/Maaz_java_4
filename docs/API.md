# Echoes of Aether REST API

The backend listens on `http://127.0.0.1:8080`. Use Java 21 and the repository's Maven wrapper.

```sh
cd backend
./mvnw spring-boot:run
```

On Windows, run `mvnw.cmd spring-boot:run` from `backend`. Use the same origin through the frontend proxy when integrating. JSON bodies use `Content-Type: application/json`. Field names and enum values are case-sensitive. The API rejects unknown fields and duplicate JSON keys.

## Same-origin client (F03)

The Next.js [handler](../frontend/src/app/api/v1/%5B...path%5D/route.ts) accepts the seven method/path combinations below. It builds the upstream URL from a fixed loopback host, a validated server-only port and the allowed path. It forwards no browser cookies, arbitrary headers, query strings or redirects. Writes reject foreign origins and cap raw JSON at 4096 bytes. Java retains validation, session isolation, throttling and receipt ownership. The handler preserves Retry-After and reports 503 for transport failure, 504 for the five-second deadline and 502 for a non-JSON upstream response.

The [typed client](../frontend/src/lib/api/client.ts) validates incoming JSON with [Zod schemas](../frontend/src/lib/api/contracts.ts) and applies a 6.5-second outer deadline. F03 added health and catalog, F04 character creation and F05 battle creation, reads, actions and rematches. The client requires the documented success status and response shape. The retry control repeats those reads on request. Writes never retry automatically.

## Endpoints

| Method and path | Request body | Success |
|---|---|---|
| GET `/api/v1/health` | — | 200 `{"status":"UP"}` |
| GET `/api/v1/catalog` | — | 200 `Catalog` |
| POST `/api/v1/characters` | `{name, species, weapon, armour, cosmetic?}` | 201 `CharacterSheet` |
| POST `/api/v1/battles` | `{characterId}` | 201 `BattleUpdate` with no events |
| GET `/api/v1/battles/{id}` | — | 200 `BattleUpdate` with the most recent exchange, if any |
| POST `/api/v1/battles/{id}/actions` | `{actionId, expectedRevision, attackId}` | 200 `BattleUpdate` for that action |
| POST `/api/v1/battles/{id}/rematch` | Empty body or `{}` | 200 `BattleUpdate` for the successor battle |

Use species, weapon, armour, cosmetic and attack IDs returned by the catalog. Trimmed names must contain 1–24 Unicode code points and have no control characters or line separators. Omitted or null `cosmetic` uses `ASH`. Create a character when the player requests generated attributes. Cosmetic edits remain local until that request. The subsequent review and confirmation use the returned sheet. Battle starts using the same character ID preserve its issued attributes and create independent fighters and equipment.

Each successful character or battle creation issues a new ID. Retain IDs from successful creation responses for subsequent requests.

### F04 confirmation and F05 handoff

The [creator](../frontend/src/character/Creator.tsx) posts only the normalized name and four catalog IDs. Java returns 201 and the issued sheet. The client checks the UUID, identity, loadout, cosmetic and attribute ranges before enabling confirmation. A failed or uncertain write leaves the choices available and requires an explicit retry. The character endpoint has no idempotency key, so a lost response can leave an unclaimed sheet until expiry.

The [session](../frontend/src/character/CharacterSession.tsx) lives in the root layout. Only `useCharacter().stage.step === "confirmed"` exposes `stage.entry`. Its [ArenaEntry](../frontend/src/character/creation.ts) is a read-only object containing only `characterId` from the issued sheet. The review uses the server values directly. No URL, browser storage or cookie carries the reference.

Confirmation makes no request to create a battle. F05 uses the confirmed entry for an explicit arena start. Reject missing or expired entries and return to the creator. The local one-hour cutoff starts at submission and can expire slightly early. The server remains authoritative. No character lookup endpoint exists to detect early eviction or a JVM restart. On a battle-start `SESSION_NOT_FOUND`, call the session’s `invalidate()` to clear references and keep selections available for generation.

### Catalog

| Field | List entries |
|---|---|
| `species` | `{id, name, maxHealth, strength, dexterity}`. Each attribute is an inclusive integer range `{min, max}`. |
| `weapons` | `{id, name, baseDamage, dexterityRating, baseHitThreshold, maxHitRoll}`. Hit rolls start at 1. |
| `armour` | `{id, name, initialProtection, dexterityRating}` |
| `attacks` | `{id, name, thresholdIncrease}` |
| `cosmetics` | Cosmetic ID strings |

Equipment dexterity ratings are modifiers. The dexterity in an attribute snapshot is the fighter's static base attribute.

### Snapshots

| Type | Fields |
|---|---|
| `CharacterSheet` | `id` (UUID), `name` (string), `cosmetic` (ID), `loadout`, `attributes` |
| `loadout` | `{species, weapon, armour}` as catalog IDs |
| `attributes` | Integer `{maxHealth, strength, dexterity}` |
| `Fighter` | `{name, cosmetic, loadout, attributes, health, protection}`. Health is current HP. Protection is current armour protection and may become negative. |
| `BattleUpdate` | `{battle, events}` |
| `battle` | `id` (UUID), `revision` (integer), `phase`, `turn`, `winner`, `turnsResolved` (integer), `player` and `enemy` (`Fighter`), `availableAttacks` (attack IDs) |

Battle phase is `PLAYER_TURN`, `PLAYER_WON` or `ENEMY_WON` in a returned snapshot. The intermediate `ENEMY_TURN` phase appears in events. `turn` and `winner` are each `PLAYER`, `ENEMY` or null. A battle starts on the player turn at revision 0. Each successful action advances revision once. `turnsResolved` counts attacks, including misses and the automatic enemy response.

### Combat events

Process the `events` array in order, then reconcile with `battle`. The event ID is stable within a battle. Sequence starts at 1 and advances per attack. `damage` is actual HP lost, capped at the target's health before the attack. Protection may decrease on a miss. The last event of a finished battle includes the winner and has a null `nextTurn`. A finishing player attack produces one event.

An opening exchange in which the player misses against Windwoven armour and the enemy hits can return the following `events` array.

```json
[
  {
    "id": "b98d0316-1dd4-432e-8c6e-9feeec50cb7d:1",
    "sequence": 1,
    "actor": "PLAYER",
    "target": "ENEMY",
    "attack": "CRUSHING_BLOW",
    "hit": false,
    "damage": 0,
    "healthBefore": 80,
    "healthAfter": 80,
    "protectionBefore": 50,
    "protectionAfter": 49,
    "phaseAfter": "ENEMY_TURN",
    "nextTurn": "ENEMY",
    "winner": null
  },
  {
    "id": "b98d0316-1dd4-432e-8c6e-9feeec50cb7d:2",
    "sequence": 2,
    "actor": "ENEMY",
    "target": "PLAYER",
    "attack": "SWIFT_STRIKE",
    "hit": true,
    "damage": 51,
    "healthBefore": 80,
    "healthAfter": 29,
    "protectionBefore": 50,
    "protectionAfter": 44,
    "phaseAfter": "PLAYER_TURN",
    "nextTurn": "PLAYER",
    "winner": null
  }
]
```

## Retries and recovery

Treat server-issued character and battle UUIDs as opaque. Generate a new UUID for `actionId` for each new action and send the revision from the last authoritative snapshot. After a timeout, resend the same action ID, revision and attack ID. The last 32 successful commands per battle retain their original snapshots and events for exact retries, even if the battle has since advanced. An exact retry after receipt eviction receives a stale-revision conflict. Compare revisions before applying a retry response and use event IDs to suppress repeat presentation.

A rematch requires a finished battle. It keeps the player's name, cosmetic and loadout, rolls fresh attributes and equipment for both fighters, and selects an opponent using the continuing arena RNG stream. Each finished battle has one successor ID. A retry on the same finished battle returns its successor's current update. Keep the successor ID for subsequent actions.

Errors use `{code, message, battle?}`. Conflicts include the current battle snapshot. After a conflict that leaves the player turn open, reconcile with that snapshot or GET the latest update before submitting a new action. A missing or expired battle requires starting a new one.

| Status | Codes and meaning |
|---|---|
| 400 | `INVALID_REQUEST` for invalid IDs, selections, fields or JSON |
| 404 | `SESSION_NOT_FOUND` for unknown or expired IDs. `NOT_FOUND` for unknown endpoints. |
| 405 | `METHOD_NOT_ALLOWED` for an unsupported method |
| 406 | `NOT_ACCEPTABLE` when the client excludes `application/json` |
| 409 | `STALE_REVISION`, `ACTION_ID_CONFLICT` for changed input on a retained ID, `BATTLE_FINISHED`, or `BATTLE_IN_PROGRESS` when a rematch is premature |
| 413 | `REQUEST_TOO_LARGE` for a body over 4096 bytes |
| 415 | `UNSUPPORTED_MEDIA_TYPE` for a request body sent with the wrong content type |
| 429 | `CAPACITY_REACHED` when the store is full, or `RATE_LIMITED` with `Retry-After` in seconds |
| 500 | `INTERNAL_ERROR` for an unexpected failure |

Defaults are 512 character sessions with a one-hour lifetime and 256 battle sessions with a two-hour lifetime. Lifetimes start at creation. GETs, actions and retries leave expiration unchanged. There is a shared limit of 240 POST requests per one-minute window. Restarting the process clears its sessions.

## F05 client recovery

[BattleSession](../frontend/src/battle/session.ts) stores one current duel in the root layout. The API remains unchanged.

- Only explicit entry posts the confirmed characterId. A timeout, transport error or unverifiable response can leave an unclaimed battle. Starting a separate one requires explicit confirmation. A capacity or rate rejection leaves the issued character available. Expired character IDs return to the draft.
- Only a legal attack on an unlocked player turn creates an action UUID. An uncertain action blocks new attacks. Retry uses the identical payload. On receipt replay, GET checks for a later update. If the read fails, retry only the read. The receipt is retained as the minimum accepted revision.
- Revision, receipt and phase conflicts trigger GET. The returned latest exchange may leave a gap. The chronicle flags missing history and results omit incomplete totals. No polling or client replay of inferred attacks.
- Rematch posts an empty object to the finished battle. Retry addresses the same predecessor, even if its successor has advanced. Successful entry and rematch replace local history. Missing battles require a new character. Local exit clears references without sending an abandonment request.
