package ca.trios.aether.application;

public final class ArenaFailure extends RuntimeException {
    public enum Code {
        INVALID_REQUEST, SESSION_NOT_FOUND, CAPACITY_REACHED, STALE_REVISION,
        ACTION_ID_CONFLICT, BATTLE_FINISHED, BATTLE_IN_PROGRESS
    }

    private final Code code;
    private final ArenaViews.BattleState battle;

    ArenaFailure(Code code, String message) {
        this(code, message, null);
    }

    ArenaFailure(Code code, String message, ArenaViews.BattleState battle) {
        super(message);
        this.code = code;
        this.battle = battle;
    }

    public Code code() {
        return code;
    }

    public ArenaViews.BattleState battle() {
        return battle;
    }
}
