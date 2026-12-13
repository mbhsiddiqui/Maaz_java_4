package ca.trios.aether.application;

import ca.trios.aether.domain.AttackType;
import ca.trios.aether.domain.Battle;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static ca.trios.aether.application.ArenaViews.*;

final class BattleSession {
    private static final int MAX_ACTION_RECEIPTS = 32;
    private static final List<AttackType> ATTACKS = List.of(AttackType.values());

    record Action(UUID id, long expectedRevision, AttackType attack) {}

    private record Receipt(Action command, BattleUpdate result) {}

    private final UUID id = UUID.randomUUID();
    private final String playerName;
    private final Cosmetic cosmetic;
    private final Battle domain;
    private final Map<UUID, Receipt> receipts = new LinkedHashMap<>();
    private BattleUpdate current;
    private UUID successor;

    BattleSession(String playerName, Cosmetic cosmetic, Battle domain) {
        this.playerName = playerName;
        this.cosmetic = cosmetic;
        this.domain = domain;
        this.current = new BattleUpdate(state(0), List.of());
    }

    BattleUpdate current() {
        return current;
    }

    UUID successor() {
        return successor;
    }

    BattleSession rematch() {
        BattleSession fresh = new BattleSession(playerName, cosmetic, domain.startRematch());
        successor = fresh.current().battle().id();
        return fresh;
    }

    BattleUpdate act(Action action) {
        Receipt prior = receipts.get(action.id());
        if (prior != null) {
            if (prior.command().equals(action)) {
                return prior.result();
            }
            throw conflict(ArenaFailure.Code.ACTION_ID_CONFLICT, "Action ID already used with different input.");
        }

        long revision = current.battle().revision();
        if (action.expectedRevision() != revision) {
            throw conflict(ArenaFailure.Code.STALE_REVISION, "Battle revision has changed.");
        }
        if (current.battle().phase().isFinished()) {
            throw conflict(ArenaFailure.Code.BATTLE_FINISHED, "Battle has finished.");
        }

        CombatEvent playerEvent = CombatEvent.from(id, domain.playerAttack(action.attack()));
        List<CombatEvent> events = playerEvent.phaseAfter().isFinished()
                ? List.of(playerEvent)
                : List.of(playerEvent, CombatEvent.from(id, domain.enemyAttack()));
        current = new BattleUpdate(state(revision + 1), events);
        receipts.put(action.id(), new Receipt(action, current));
        if (receipts.size() > MAX_ACTION_RECEIPTS) {
            receipts.remove(receipts.keySet().iterator().next());
        }
        return current;
    }

    private BattleState state(long revision) {
        var snapshot = domain.snapshot();
        var phase = snapshot.phase();
        return new BattleState(id, revision, phase, turn(phase), winner(phase), snapshot.turnsResolved(),
                Fighter.from(playerName, cosmetic, snapshot.player()),
                Fighter.from("Adversary", Cosmetic.ASH, snapshot.enemy()),
                phase == Battle.Phase.PLAYER_TURN ? ATTACKS : List.of());
    }

    private ArenaFailure conflict(ArenaFailure.Code code, String message) {
        return new ArenaFailure(code, message, current.battle());
    }
}
