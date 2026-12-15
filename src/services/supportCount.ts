/**
 * Ordered, last-writer-wins state for the NEW support-query count.
 *
 * Every count (from a REST response or a socket event) carries the server
 * timestamp `at` taken BEFORE the server counted. A count is applied only if
 * its timestamp is not older than the one already applied, so a slow REST
 * response can never overwrite a newer socket-derived value.
 */
export interface SupportCountState {
  count: number;
  at: number;
}

export const initialSupportCountState: SupportCountState = { count: 0, at: 0 };

export function applySupportCount(
  state: SupportCountState,
  count: unknown,
  at: unknown,
): SupportCountState {
  if (typeof count !== 'number' || !Number.isFinite(count)) return state;
  if (typeof at !== 'number' || !Number.isFinite(at)) return state;
  if (at < state.at) return state; // stale
  return { count: Math.max(0, Math.floor(count)), at };
}
