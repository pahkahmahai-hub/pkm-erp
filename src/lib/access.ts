import type { SessionInfo } from "@/lib/types";

/**
 * Module access rules.
 * - admin: everything
 * - team GC: HR + online stock only (sees other cards greyed out)
 * - everyone else (SW, accounts without employee): all live modules
 */
export function canAccessModule(session: SessionInfo, moduleKey: string): boolean {
  if (session.isAdmin) return true;
  // บัญชีจำกัดโมดูล (0077) เช่น สำนักงานบัญชี
  const mods = session.appUser.modules;
  if (mods && mods.length) return mods.includes(moduleKey);
  const team = session.employee?.teams?.abbrev;
  if (team === "GC") return ["hr", "online-stock", "work"].includes(moduleKey);
  return true;
}

/** Cost prices are admin-only. */
export function canSeeCost(session: SessionInfo): boolean {
  return session.isAdmin || !!session.appUser.can_see_cost;
}

/** บัญชีดูอย่างเดียว (0077) */
export function isReadOnly(session: SessionInfo): boolean {
  return !session.isAdmin && !!session.appUser.read_only;
}
