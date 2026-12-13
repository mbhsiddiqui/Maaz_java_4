package ca.trios.aether.domain;

public record AttackResult(Battle.Side attacker, AttackType attack, int hitRoll, int hitThreshold,
                           int rawDamage, int reducedDamage, int defenderHealthBefore,
                           int defenderProtectionBefore, Battle.Snapshot after) {
    public boolean hit() {
        return reducedDamage > 0;
    }
}
