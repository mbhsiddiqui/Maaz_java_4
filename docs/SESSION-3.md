# Session 3 handoff

F06 follows the verified F05 checkpoint. Read [progress](PROGRESS.md) and [the art inventory](ASSETS.md) before continuing. The owner subsequently approved F06 at `ed8b1ea` and authorized F07. See the progress log for the current gate.

- The F04 creator and F05 combat loop now use the F06 rigged [character library](../frontend/public/art/arena/). Retired prototypes remain in F05 history.
- The [shared provider](../frontend/src/engine/character.ts) accepts the same outfit and normalized pose. The [manifest](../frontend/src/engine/manifest.ts) and [offline pipeline](../tools/art/) own model details. Keep combat independent of clip durations, rig names and sockets.
- Preserve the F03 [lifecycle](../frontend/src/engine/lifecycle.ts), quality controls, hidden-tab pause and reduced-motion redraw. Keep [DOM fallback](../frontend/src/battle/Stage.tsx), preview rotation and all equipment combinations. Current assets include local valley art, a Heartstone glTF, original scenery, WebP portraits, equipment and attack emblems, and a test bell. See [inventory](ASSETS.md).
- [BattleSession](../frontend/src/battle/session.ts) owns presentation requests and history. Java owns combat. Consume ordered events and immutable snapshots, including miss wear, signed protection and single-event knockouts. Preserve idempotency, in-memory recovery and fresh rematches. Do not change Java rules or original sources.
- F07 requires separate visual review. F08 audio remains deferred. No publication or deployment is authorized.
