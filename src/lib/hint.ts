import { useSyncExternalStore } from "react";
// Which pitch the score-follow mode wants the player to press next (null = none).
let hint: number | null = null;
const subs = new Set<() => void>();
export function setHint(m: number | null) { hint = m; subs.forEach((f) => f()); }
export function useHint() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => hint, () => null);
}
