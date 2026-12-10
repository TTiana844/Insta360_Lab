// api/_pin.js — osobný PIN žiaka. Ukladá sa len hash (SHA-256 so soľou PIN_SALT), PIN vidí učiteľ raz pri vytvorení.
// Kľúč pin:<classId> je spoločný pre všetky projekty, ktoré zdieľajú databázu, preto musí byť PIN_SALT vo všetkých rovnaký.
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { cmd } from "./_db.js";

const FAIL_MAX = 5, FAIL_WINDOW = 300; // 5 nesprávnych PIN -> zámok na 5 minút
export const pinKey = classId => `pin:${classId}`;
const failKey = (classId, sid) => `pinfail:${classId}:${sid}`;

const salt = () => process.env.PIN_SALT || process.env.TEACHER_PASSWORD || "";
export const pinConfigured = () => !!salt();
export const hashPin = (classId, studentId, pin) => createHash("sha256").update(`${salt()}|${classId}|${studentId}|${pin}`).digest("hex");

const WEAK = new Set(["0000","1111","2222","3333","4444","5555","6666","7777","8888","9999","1234","4321","0123","3210","1212","2121","2580","1004","2000","2020","2021","2022","2023","2024","2025","2026","2027"]);
export function makePin(taken = new Set()) {
  for (;;) { const p = String(randomInt(0, 10000)).padStart(4, "0"); if (!WEAK.has(p) && !taken.has(p)) return p; }
}

export async function setPins(classId, entries) {
  for (const { sid, pin } of entries) {
    await cmd("HSET", pinKey(classId), sid, hashPin(classId, sid, pin));
    await cmd("DEL", failKey(classId, sid));
  }
}
export async function pinHasMap(classId) {
  const keys = (await cmd("HKEYS", pinKey(classId))) || [];
  return Object.fromEntries(keys.map(k => [k, true]));
}

// Výsledok: { ok:true } alebo { ok:false, reason: noconfig|format|locked|nopin|wrong, left? }
export async function verifyPin(classId, sid, pin) {
  if (!pinConfigured()) return { ok: false, reason: "noconfig" };
  const p = String(pin ?? "").trim();
  if (!/^\d{4}$/.test(p)) return { ok: false, reason: "format" };
  const fk = failKey(classId, sid);
  if (Number((await cmd("GET", fk)) || 0) >= FAIL_MAX) return { ok: false, reason: "locked" };
  const stored = await cmd("HGET", pinKey(classId), sid);
  if (!stored) return { ok: false, reason: "nopin" };
  const a = Buffer.from(hashPin(classId, sid, p), "hex"), b = Buffer.from(String(stored), "hex");
  if (a.length === b.length && timingSafeEqual(a, b)) { await cmd("DEL", fk); return { ok: true }; }
  const n = Number(await cmd("INCR", fk));
  if (n === 1) await cmd("EXPIRE", fk, FAIL_WINDOW);
  return { ok: false, reason: n >= FAIL_MAX ? "locked" : "wrong", left: Math.max(0, FAIL_MAX - n) };
}
