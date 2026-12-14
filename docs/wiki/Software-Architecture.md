# Software Architecture

Follow a strike from the [battle controls](../../frontend/src/battle/) to the [Java domain](../../backend/src/main/java/ca/trios/aether/domain/).

```mermaid
flowchart LR
    A[React controls] --> B[Next.js route]
    B --> C[Spring REST API]
    C --> D[Java battle]
    D -->|Snapshot and events| C
    C --> B
    B --> E[Accessible UI and Babylon.js]
```

1. The React controls in `frontend/src/battle` submit a choice. The Next.js route under `frontend/src/app/api/v1` checks the request and forwards it to loopback.
2. Spring maps JSON to request objects, validates session and revision, then invokes the framework-independent Java domain under `backend/src/main/java/ca/trios/aether/domain`.
3. `Battle` sequences actions. `Combatant` encapsulates mutable health and owns an `Armour` instance. An immutable `Loadout` selects profiles. Two combatants can share a weapon profile while keeping separate random sources and armour condition.
4. The API returns data transfer objects with events and a final snapshot. React updates the accessible interface and Babylon.js presents the exchange.

### From inheritance to composition

In `legacy-java`, Human, Orc and Elf extend the abstract Species class. Concrete weapon classes extend Armament and each armour class extends Wardgear. Combatant composes the selected objects. The browser backend expresses the variants through Species, WeaponProfile and ArmourProfile enums. It keeps changing state private to each fighter. The injected RandomSource lets tests supply exact draws without a public seed parameter.

[Wiki home](Home.md)
