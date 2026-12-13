import type { ZodType } from "zod";
import { catalog, character, failure, health, update } from "./contracts.ts";
import type { ActionRequest, BattleUpdate, CharacterRequest } from "./contracts.ts";

export class ApiError extends Error {
  code: string;
  battle?: BattleUpdate["battle"];
  retryAfter?: number;

  constructor(code: string, message: string, battle?: BattleUpdate["battle"], retryAfter?: number) {
    super(message);
    this.code = code;
    this.battle = battle;
    this.retryAfter = retryAfter;
  }
}

const unavailable = () => new ApiError("OFFLINE", "Arena server unavailable. Check the connection and try again.");
const timeout = () => new ApiError("TIMEOUT", "The arena took too long to respond. Try again.");
const invalid = () => new ApiError("INVALID_RESPONSE", "Unexpected arena response. Check the server version and retry.");

export function createClient(transport: typeof fetch = fetch, timeoutMs = 6500) {
  async function request<T>(route: string, schema: ZodType<T>, body?: object, signal?: AbortSignal) {
    const deadline = AbortSignal.timeout(timeoutMs);
    try {
      const response = await transport("/api/v1/" + route, {
        signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
        cache: "no-store",
        redirect: "error",
        ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
      });
      if (response.status === 504) throw timeout();
      if (response.status === 502) throw invalid();
      if (response.status === 503) throw unavailable();
      if (!response.headers.get("content-type")?.startsWith("application/json")) throw invalid();
      const data: unknown = await response.json();
      if (!response.ok) {
        const error = failure.safeParse(data);
        if (!error.success) throw invalid();
        const retry = Number(response.headers.get("retry-after"));
        throw new ApiError(error.data.code, error.data.message, error.data.battle, retry > 0 ? retry : undefined);
      }
      const expected = route === "battles" || route === "characters" ? 201 : 200;
      if (response.status !== expected) throw invalid();
      const result = schema.safeParse(data);
      if (!result.success) throw invalid();
      return result.data;
    } catch (error) {
      if (signal?.aborted || error instanceof ApiError) throw error;
      if (deadline.aborted) throw timeout();
      throw error instanceof SyntaxError ? invalid() : unavailable();
    }
  }

  const battlePath = (id: string) => "battles/" + encodeURIComponent(id);
  return {
    health: (signal?: AbortSignal) => request("health", health, undefined, signal),
    catalog: (signal?: AbortSignal) => request("catalog", catalog, undefined, signal),
    createCharacter: (input: CharacterRequest) => request("characters", character, input),
    createBattle: (characterId: string) => request("battles", update, { characterId }),
    battle: (id: string) => request(battlePath(id), update),
    act: (id: string, action: ActionRequest) => request(battlePath(id) + "/actions", update, action),
    rematch: (id: string) => request(battlePath(id) + "/rematch", update, {}),
  };
}
