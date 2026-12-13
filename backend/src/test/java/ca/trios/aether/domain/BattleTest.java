package ca.trios.aether.domain;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.List;

import static ca.trios.aether.domain.ArmourProfile.AETHERPLATE;
import static ca.trios.aether.domain.ArmourProfile.RUNEMAIL;
import static ca.trios.aether.domain.ArmourProfile.WINDWOVEN;
import static ca.trios.aether.domain.AttackType.CRUSHING_BLOW;
import static ca.trios.aether.domain.AttackType.SIGNATURE_STRIKE;
import static ca.trios.aether.domain.AttackType.SWIFT_STRIKE;
import static ca.trios.aether.domain.Battle.Phase.ENEMY_TURN;
import static ca.trios.aether.domain.Battle.Phase.ENEMY_WON;
import static ca.trios.aether.domain.Battle.Phase.PLAYER_TURN;
import static ca.trios.aether.domain.Battle.Phase.PLAYER_WON;
import static ca.trios.aether.domain.Species.ELF;
import static ca.trios.aether.domain.Species.HUMAN;
import static ca.trios.aether.domain.Species.ORC;
import static ca.trios.aether.domain.WeaponProfile.AETHERBLADE;
import static ca.trios.aether.domain.WeaponProfile.EARTHCLEAVER;
import static ca.trios.aether.domain.WeaponProfile.STORMLANCE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BattleTest {
    private static final Loadout F00_PLAYER = new Loadout(HUMAN, AETHERBLADE, WINDWOVEN);
    private static final Loadout F00_ENEMY = new Loadout(ORC, STORMLANCE, WINDWOVEN);

    @Test
    void reproducesTheLegacyMissDefeatAndFirstReplayStrike() {
        ScriptedRandom rolls = new ScriptedRandom(
                200, 0, 100, 45, 50, 20,
                3, 1, 3, 1, 3, 0,
                200, 0, 150, 45, 100, 20,
                100, 0, 1, 0,
                3, 1, 97, 96, 15, 0, 1, 0,
                200, 12, 100, 45, 50, 20,
                3, 1, 3, 1, 3, 0,
                200, 0, 150, 45, 100, 20,
                100, 99, 5, 0, 1, 0);
        Battle battle = Battle.start(F00_PLAYER, () -> rolls);
        assertEquals(PLAYER_TURN, battle.snapshot().phase());
        assertEquals(F00_ENEMY, battle.snapshot().enemy().loadout());

        AttackResult miss = battle.playerAttack(SWIFT_STRIKE);
        assertEquals(Battle.Side.PLAYER, miss.attacker());
        assertFalse(miss.hit());
        assertEquals(1, miss.hitRoll());
        assertEquals(0, miss.reducedDamage());
        assertEquals(49, miss.after().enemy().protection());
        assertEquals(ENEMY_TURN, miss.after().phase());

        AttackResult defeat = battle.enemyAttack();
        assertEquals(Battle.Side.ENEMY, defeat.attacker());
        assertEquals(CRUSHING_BLOW, defeat.attack());
        assertEquals(82, defeat.reducedDamage());
        assertEquals(0, defeat.after().player().health());
        assertEquals(41, defeat.after().player().protection());
        assertEquals(ENEMY_WON, defeat.after().phase());
        assertEquals(2, defeat.after().turnsResolved());
        assertFinishedBattleRejectsAttacks(battle, defeat.after());

        Battle.Snapshot rematch = battle.rematch(F00_PLAYER);
        assertEquals(PLAYER_TURN, rematch.phase());
        assertEquals(0, rematch.turnsResolved());
        assertEquals(92, rematch.player().health());
        assertEquals(50, rematch.player().protection());
        assertEquals(50, rematch.enemy().protection());

        AttackResult replayStrike = battle.playerAttack(SIGNATURE_STRIKE);
        assertTrue(replayStrike.hit());
        assertEquals(55, replayStrike.reducedDamage());
        assertEquals(44, replayStrike.after().enemy().protection());
        // The original console fixture forces health to 1 here. A generated Orc starts at 80 or above.
        assertEquals(25, replayStrike.after().enemy().health());
        assertEquals(ENEMY_WON, defeat.after().phase());
        assertEquals(0, defeat.after().player().health());
        rolls.verifyConsumed();
    }

    @ParameterizedTest
    @CsvSource({"0, SWIFT_STRIKE", "1, CRUSHING_BLOW", "2, SIGNATURE_STRIKE"})
    void selectsEveryEnemyAttackAndAdvancesAfterMisses(int enemyChoice, AttackType expectedAttack) {
        ScriptedRandom rolls = new ScriptedRandom(
                100, 0, 100, 0, 100, 0,
                3, 2, 3, 0, 3, 2,
                100, 0, 100, 0, 100, 0,
                100, 0,
                3, enemyChoice, 100, 0,
                100, 0);
        Battle battle = Battle.start(new Loadout(ELF, AETHERBLADE, RUNEMAIL), () -> rolls);
        Battle.Snapshot start = battle.snapshot();
        battle.playerAttack(SWIFT_STRIKE);
        AttackResult enemyAttack = battle.enemyAttack();

        assertEquals(expectedAttack, enemyAttack.attack());
        assertFalse(enemyAttack.hit());
        assertEquals(PLAYER_TURN, enemyAttack.after().phase());
        assertEquals(2, enemyAttack.after().turnsResolved());
        assertEquals(start.player(), enemyAttack.after().player());
        assertEquals(start.enemy(), enemyAttack.after().enemy());
        assertEquals(ENEMY_TURN, battle.playerAttack(CRUSHING_BLOW).after().phase());
        rolls.verifyConsumed();
    }

    @Test
    void rejectedActionsLeaveTheStateAndRandomDrawsUntouched() {
        ScriptedRandom rolls = new ScriptedRandom(
                200, 0, 100, 0, 50, 0,
                3, 0, 3, 0, 3, 0,
                200, 0, 100, 0, 50, 0,
                100, 0, 1, 0,
                3, 2, 100, 0, 1, 0);
        Battle battle = Battle.start(F00_PLAYER, () -> rolls);
        Battle.Snapshot before = battle.snapshot();
        assertThrows(IllegalArgumentException.class, () -> battle.playerAttack(null));
        assertThrows(IllegalStateException.class, battle::enemyAttack);
        assertThrows(IllegalStateException.class, () -> battle.rematch(F00_PLAYER));
        assertEquals(before, battle.snapshot());

        Battle.Snapshot afterPlayer = battle.playerAttack(SWIFT_STRIKE).after();
        assertThrows(IllegalStateException.class, () -> battle.playerAttack(SWIFT_STRIKE));
        assertEquals(afterPlayer, battle.snapshot());
        assertEquals(PLAYER_TURN, battle.enemyAttack().after().phase());
        rolls.verifyConsumed();
    }

    @Test
    void equipmentUsesSeparateStreamsAndRematchCreatesFreshFighters() {
        Loadout sharedLoadout = new Loadout(HUMAN, EARTHCLEAVER, WINDWOVEN);
        ScriptedRandom arena = new ScriptedRandom(3, 0, 3, 2, 3, 0, 3, 0, 3, 1, 3, 0, 3, 2);
        List<ScriptedRandom> sources = List.of(arena,
                new ScriptedRandom(94, 0), new ScriptedRandom(1, 0), new ScriptedRandom(200, 0, 100, 0, 50, 0),
                new ScriptedRandom(94, 93, 20, 0), new ScriptedRandom(1, 0), new ScriptedRandom(200, 20, 100, 0, 50, 0),
                new ScriptedRandom(), new ScriptedRandom(), new ScriptedRandom(100, 99, 100, 99, 100, 99),
                new ScriptedRandom(), new ScriptedRandom(), new ScriptedRandom(200, 199, 150, 149, 100, 99));
        var nextSource = sources.iterator();
        Battle battle = Battle.start(sharedLoadout, nextSource::next);
        assertEquals(sharedLoadout, battle.snapshot().enemy().loadout());

        Battle.Snapshot afterMiss = battle.playerAttack(SWIFT_STRIKE).after();
        assertEquals(50, afterMiss.player().protection());
        assertEquals(49, afterMiss.enemy().protection());

        Battle.Snapshot defeat = battle.enemyAttack().after();
        assertEquals(ENEMY_WON, defeat.phase());
        assertEquals(35, defeat.player().protection());
        assertEquals(49, defeat.enemy().protection());

        Loadout newPlayer = new Loadout(ELF, STORMLANCE, RUNEMAIL);
        Battle.Snapshot rematch = battle.rematch(newPlayer);
        assertEquals(PLAYER_TURN, rematch.phase());
        assertEquals(0, rematch.turnsResolved());
        assertEquals(new Combatant.Snapshot(newPlayer, new Attributes(179, 174, 299), 179, 75), rematch.player());
        assertEquals(new Combatant.Snapshot(new Loadout(ORC, AETHERBLADE, AETHERPLATE),
                new Attributes(279, 224, 149), 279, 100), rematch.enemy());
        assertEquals(35, defeat.player().protection());
        assertEquals(49, defeat.enemy().protection());
        assertFalse(nextSource.hasNext());
        sources.forEach(ScriptedRandom::verifyConsumed);
    }

    @Test
    void playerWinsOnExactlyZeroHealthAndPreventsRetaliation() {
        ScriptedRandom rolls = new ScriptedRandom(
                200, 0, 100, 0, 50, 0,
                3, 0, 3, 0, 3, 0,
                200, 64, 100, 0, 50, 0,
                94, 93, 20, 0, 1, 0);
        Battle battle = Battle.start(new Loadout(HUMAN, EARTHCLEAVER, WINDWOVEN), () -> rolls);
        AttackResult finishingHit = battle.playerAttack(SIGNATURE_STRIKE);

        assertEquals(144, finishingHit.defenderHealthBefore());
        assertEquals(144, finishingHit.reducedDamage());
        assertEquals(0, finishingHit.after().enemy().health());
        assertEquals(35, finishingHit.after().enemy().protection());
        assertEquals(80, finishingHit.after().player().health());
        assertEquals(PLAYER_WON, finishingHit.after().phase());
        assertEquals(1, finishingHit.after().turnsResolved());
        assertFinishedBattleRejectsAttacks(battle, finishingHit.after());
        assertThrows(NullPointerException.class, () -> battle.rematch(null));
        assertEquals(finishingHit.after(), battle.snapshot());
        rolls.verifyConsumed();
    }

    private static void assertFinishedBattleRejectsAttacks(Battle battle, Battle.Snapshot finished) {
        assertTrue(finished.phase().isFinished());
        assertThrows(IllegalStateException.class, () -> battle.playerAttack(SWIFT_STRIKE));
        assertThrows(IllegalStateException.class, battle::enemyAttack);
        assertEquals(finished, battle.snapshot());
    }
}
