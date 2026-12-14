import { ApiError, createClient } from "../lib/api/client.ts";
import type { ActionRequest, BattleUpdate, Catalog } from "../lib/api/contracts.ts";
import type { ArenaEntry, Issued } from "../character/creation.ts";
import { verifyEntry, verifyChange, type Attack, type Battle, type Strike } from "./exchange.ts";
import { begin, type Beat } from "./presentation.ts";

type Command = { kind: "attack"; body: ActionRequest }
  | { kind: "refresh"; receipt?: BattleUpdate }
  | { kind: "rematch" };
type Duel = {
  battle: Battle;
  catalog: Catalog;
  log: Strike[];
  queue: Strike[];
  beat?: Beat;
  contacted?: boolean;
};
function presentation(battle: Battle, queue: Strike[]) {
  return queue.length ? { queue, beat: begin(battle, queue[0]) } : { queue };
}

type State = {
  duel?: Duel;
  pending?: "entry" | Command["kind"];
  error?: string;
  uncertain?: boolean;
  expired?: boolean;
  retry?: Command;
  notice?: string;
};

function problem(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "CAPACITY_REACHED": return "The arena is full. Try again later.";
      case "RATE_LIMITED": return error.retryAfter
        ? `Too many requests. Wait ${error.retryAfter} seconds.` : "Too many requests. Wait a minute.";
      case "TIMEOUT": return "The request timed out.";
      case "OFFLINE": return "Arena unreachable. Check the connection.";
      case "INVALID_REQUEST": return "Request rejected. Check the current battle.";
    }
  }
  return "Could not verify the server response.";
}

const conflicts = new Set(["STALE_REVISION", "ACTION_ID_CONFLICT", "BATTLE_FINISHED", "BATTLE_IN_PROGRESS"]);

// One synchronous request lock for the lifetime of the tab's layout, including route remounts.
export class BattleSession {
  private state: State = {};
  private readonly listeners = new Set<() => void>();
  private readonly api: ReturnType<typeof createClient>;

  constructor(api = createClient()) { this.api = api; }

  snapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private publish(next: State) {
    this.state = next;
    this.listeners.forEach(listener => listener());
  }

  leave = () => this.publish({});

  async enter(entry: ArenaEntry, issued: Issued, catalog: Catalog) {
    if (this.state.pending || this.state.duel) return;
    if (issued.expiresAt <= Date.now() || issued.sheet.id !== entry.characterId) return "expired";
    const request = { pending: "entry" } as const;
    this.publish(request);
    try {
      const update = await this.api.createBattle(entry.characterId);
      if (this.state !== request) return;
      verifyEntry(update, catalog, issued.sheet);
      this.publish({ duel: { battle: update.battle, catalog, log: [], queue: [] } });
      return "entered";
    } catch (error) {
      if (this.state !== request) return;
      if (error instanceof ApiError && ["SESSION_NOT_FOUND", "INVALID_REQUEST"].includes(error.code)) {
        this.leave();
        return "expired";
      }
      const uncertain = !(error instanceof ApiError && ["RATE_LIMITED", "CAPACITY_REACHED"].includes(error.code));
      this.publish({ uncertain, error: problem(error) + (uncertain
        ? " A duel may already exist. Starting again creates a separate duel." : "") });
    }
  }

  strike(attackId: Attack) {
    const { duel, pending, retry, expired } = this.state;
    if (!duel || pending || retry || expired || duel.queue.length || duel.battle.turn !== "PLAYER" ||
        !duel.battle.availableAttacks.includes(attackId)) return;
    return this.run(duel, { kind: "attack", body: {
      actionId: crypto.randomUUID(), expectedRevision: duel.battle.revision, attackId,
    } });
  }

  rematch() {
    const { duel, pending, retry, expired } = this.state;
    if (!duel?.battle.winner || pending || retry || expired || duel.queue.length) return;
    return this.run(duel, { kind: "rematch" });
  }

  retry() {
    const { duel, pending, retry } = this.state;
    if (duel && retry && !pending) return this.run(duel, retry, true);
  }

  private async run(duel: Duel, command: Command, retrying = false): Promise<void> {
    const { battle, catalog } = duel;
    const request = { duel, pending: command.kind };
    this.publish(request);
    const rematch = command.kind === "rematch";
    const receipt = command.kind === "refresh" ? command.receipt : undefined;
    try {
      const update = command.kind === "attack" ? await this.api.act(battle.id, command.body)
        : rematch ? await this.api.rematch(battle.id) : await this.api.battle(battle.id);
      if (this.state !== request) return;
      verifyChange(update, catalog, receipt?.battle ?? battle, rematch,
        command.kind === "attack" ? command.body.attackId : undefined);
      if (command.kind === "attack" && retrying) {
        // A retained receipt can predate later commands. Keep it across failed reads.
        return this.run(duel, { kind: "refresh", receipt: update });
      }
      const previous = rematch ? [] : [...duel.log];
      if (receipt && receipt.battle.revision < update.battle.revision) previous.push(...receipt.events);
      const fresh = update.events.filter(e => e.sequence > (previous.at(-1)?.sequence ?? 0));
      const log = [...previous, ...fresh];
      this.publish({
        duel: { catalog, battle: update.battle, log, ...presentation(update.battle, fresh) },
        notice: command.kind === "refresh" ? "Battle synchronized with the server." : undefined,
      });
    } catch (error) {
      if (this.state !== request) return;
      if (error instanceof ApiError) {
        if (error.code === "SESSION_NOT_FOUND") {
          this.publish({ duel, expired: true, error: "Battle unavailable. The session expired or the server restarted. Create a new character to continue." });
          return;
        }
        if (command.kind !== "refresh" && (conflicts.has(error.code) || error.code === "INVALID_REQUEST")) {
          return this.run(duel, { kind: "refresh" });
        }
      }
      this.publish({ duel, retry: command, error: problem(error) });
    }
  }

  reveal = (event: Strike) => {
    const { duel } = this.state;
    if (duel?.queue[0] !== event || duel.contacted) return;
    this.publish({ ...this.state, duel: { ...duel, contacted: true } });
  };

  advance = (event: Strike, skip = false) => {
    const { duel } = this.state;
    if (duel?.queue[0] !== event) return;
    const { battle, log, catalog } = duel;
    this.publish({ ...this.state, duel: { battle, log, catalog,
      ...presentation(battle, skip ? [] : duel.queue.slice(1)) } });
  };
}
