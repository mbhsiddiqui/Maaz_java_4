# Java Backend and REST API

The client uses the same-origin `/api/v1` prefix. The complete JSON contract lives in `docs/API.md`.

| Request | Purpose |
|---|---|
| GET `/health` or `/catalog` | Check service or read available profiles |
| POST `/characters` | Validate choices and issue a rolled sheet |
| POST `/battles` | Start from a character ID |
| GET `/battles/{id}` | Read the latest snapshot and exchange |
| POST `/battles/{id}/actions` | Submit `actionId`, `expectedRevision` and `attackId` |
| POST `/battles/{id}/rematch` | Obtain the finished battle’s successor |

Revision starts at zero and advances once per accepted command. A player miss and enemy reply produce two ordered events but advance revision only once. Event sequence counts individual attacks.

Retry an uncertain strike with the identical action UUID, revision and attack. The server retains the last 32 successful receipts per battle. Stale commands and changed payloads on retained IDs conflict. Read the current snapshot to recover. Repeating a rematch request returns the same successor.

Default limits include 512 character slots for one hour, 256 battle slots for two hours, 4 KiB JSON requests and 240 POSTs per minute. Keep IDs private. Sessions are temporary and local.

[Wiki home](Home.md)
