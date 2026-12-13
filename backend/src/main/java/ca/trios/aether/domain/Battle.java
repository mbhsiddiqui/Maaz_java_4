package ca.trios.aether.domain;

import java.util.Objects;
import java.util.Random;
import java.util.function.Supplier;

public final class Battle {
    public enum Side { PLAYER, ENEMY }

    public enum Phase {
        PLAYER_TURN, ENEMY_TURN, PLAYER_WON, ENEMY_WON;

        public boolean isFinished() {
            return this == PLAYER_WON || this == ENEMY_WON;
        }
    }

    public record Snapshot(Combatant.Snapshot player, Combatant.Snapshot enemy, Phase phase, int turnsResolved) {
    }

    private final Supplier<RandomSource> randomSources;
    private final RandomSource arenaRandom;
    private Combatant player;
    private Combatant enemy;
    private Phase phase;
    private int turnsResolved;

    public static Battle start(Loadout playerLoadout) {
        return start(playerLoadout, () -> new Random()::nextInt);
    }

    /** The supplier creates a fresh source for the arena and for each fighter's weapon, armour and attributes. */
    public static Battle start(Loadout playerLoadout, Supplier<RandomSource> randomSources) {
        return startBattle(playerLoadout, null, randomSources);
    }

    public static Battle start(Loadout playerLoadout, Attributes issuedAttributes, Supplier<RandomSource> randomSources) {
        return startBattle(playerLoadout, Objects.requireNonNull(issuedAttributes), randomSources);
    }

    private static Battle startBattle(Loadout loadout, Attributes attributes, Supplier<RandomSource> randomSources) {
        Objects.requireNonNull(loadout, "Player loadout is required");
        Objects.requireNonNull(randomSources, "Random source supplier is required");
        return new Battle(loadout, attributes, randomSources, randomSources.get());
    }

    private Battle(Loadout loadout, Attributes attributes, Supplier<RandomSource> randomSources, RandomSource arenaRandom) {
        this.randomSources = randomSources;
        this.arenaRandom = arenaRandom;
        initialize(loadout, attributes);
    }

    public Snapshot snapshot() {
        return new Snapshot(player.snapshot(), enemy.snapshot(), phase, turnsResolved);
    }

    public AttackResult playerAttack(AttackType attack) {
        requirePhase(Phase.PLAYER_TURN);
        if (attack == null) {
            throw new IllegalArgumentException("Attack is required");
        }
        return resolve(player, enemy, Side.PLAYER, attack, Phase.ENEMY_TURN, Phase.PLAYER_WON);
    }

    public AttackResult enemyAttack() {
        requirePhase(Phase.ENEMY_TURN);
        return resolve(enemy, player, Side.ENEMY, choose(AttackType.values()), Phase.PLAYER_TURN, Phase.ENEMY_WON);
    }

    public Snapshot rematch(Loadout playerLoadout) {
        requireFinished();
        initialize(Objects.requireNonNull(playerLoadout, "Player loadout is required"), null);
        return snapshot();
    }

    public Battle startRematch() {
        requireFinished();
        return new Battle(player.snapshot().loadout(), null, randomSources, arenaRandom);
    }

    private void requireFinished() {
        if (!phase.isFinished()) {
            throw new IllegalStateException("The battle must finish before a rematch");
        }
    }

    private void initialize(Loadout playerLoadout, Attributes issuedAttributes) {
        Combatant freshPlayer = Combatant.create(playerLoadout, issuedAttributes, randomSources);
        // Replay retains the arena's choice stream and creates fresh fighter streams.
        Loadout enemyLoadout = new Loadout(choose(Species.values()), choose(WeaponProfile.values()),
                choose(ArmourProfile.values()));
        Combatant freshEnemy = Combatant.roll(enemyLoadout, randomSources);
        player = freshPlayer;
        enemy = freshEnemy;
        phase = Phase.PLAYER_TURN;
        turnsResolved = 0;
    }

    private <T> T choose(T[] choices) {
        return choices[arenaRandom.nextInt(choices.length)];
    }

    private void requirePhase(Phase required) {
        if (phase != required) {
            throw new IllegalStateException("Cannot act during " + phase);
        }
    }

    private AttackResult resolve(Combatant attacker, Combatant defender, Side side, AttackType attack,
                                 Phase nextTurn, Phase victory) {
        Combatant.Snapshot before = defender.snapshot();
        Combatant.Strike strike = attacker.strike(attack);
        int reducedDamage = defender.defend(strike.rawDamage());
        phase = defender.health() == 0 ? victory : nextTurn;
        turnsResolved++;
        return new AttackResult(side, attack, strike.hitRoll(), strike.hitThreshold(), strike.rawDamage(),
                reducedDamage, before.health(), before.protection(), snapshot());
    }
}
