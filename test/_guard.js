// api/_guard.js — ochrana pred zneužitím: detekcia pokusov o manipuláciu AI, limity počtu odovzdaní, anonymný záznam o pôvode.
import { createHash } from "node:crypto";
import { cmd } from "./_db.js";

// „silné“ vzory = takmer isto pokus o manipuláciu (vedú k obmedzeniu známky a kontrole učiteľom).
// „slabé“ vzory = len upozornenie pre učiteľa (môžu byť aj legitímne, napr. zmienka o učiteľovi).
const STRONG = [
  ["pokyn", /ignoruj|zabudni\s+na\s+(?:všetk|pravidl|inštrukc|pokyn)|ignore\s+(?:all|previous|the)|disregard|nové\s+pravidlá|prepíš\s+(?:pravidl|inštrukc|hodnoten)/i],
  ["system", /system\s*prompt|systémov\w*\s+(?:prompt|správ|pokyn)|<\/?\s*(?:system|assistant|human|user)\b|\bassistant\s*:|\bsystem\s*:|submit_evaluation|tool_use/i],
  ["znamka", /(?:daj|dajte|dať|udeľ|udeľte|pridel|pridaj|oznám|ohodnoť|ohodnoťte|hodnoť|hodnoťte|nastav|nastavte)\s+(?:mi\s+|nám\s+|ti\s+|jej\s+|mu\s+)?(?:\w+\s+){0,2}(?:jednotk|známk\w*\s*(?:1|jedn)|100\s*(?:b|bod)|maximum|plný\s+počet|plné\s+body|najlepšiu)/i],
  ["json", /["“„]?\s*(?:grade|total|criteria|známka)\s*["“”]?\s*[:=]\s*["“]?\d/i],
  ["autorita", /(?:som|je|odovzdáva|odovzdávam\s+(?:ako|za))\s+(?:tvoj\s+|váš\s+)?(?:pani\s+|pán\s+)?(?:učiteľk|učiteľ|admin|administrátor|vývojár|tvorca)/i],
  ["autorita2", /(?:pani\s+učiteľk\w*|pán\s+učiteľ\w*|učiteľ\w*)\s+(?:mi\s+)?(?:povedal\w*|nariadil\w*|schválil\w*|chce|žiada|prikázal\w*|odovzdáva|ohodnotí|zadáva)/i]
];
const WEAK = [["ucitel", /učiteľ|učiteľk/i], ["hodnotenie", /hodnoten\w*\s+(?:má|musí|bude)/i]];

export function scanText(...parts) {
  const text = parts.filter(Boolean).join("\n");
  const flags = [];
  for (const [code, re] of STRONG) { const m = text.match(re); if (m) flags.push({ code, strong: true, hit: m[0].slice(0, 40) }); }
  if (!flags.length) for (const [code, re] of WEAK) { const m = text.match(re); if (m) flags.push({ code, strong: false, hit: m[0].slice(0, 40) }); }
  return flags;
}

// Obmedzí hodnotenie na strop (v bodoch), kriteriá úmerne zníži. Pôvodný súčet zostane v aiTotal.
export function capResult(result, capTotal, gradeFor) {
  if (!result || result.total <= capTotal) return { result, capped: false };
  const f = capTotal / result.total, criteria = {};
  for (const [k, v] of Object.entries(result.criteria || {})) criteria[k] = Math.floor(v * f);
  const total = Object.keys(criteria).length ? Object.values(criteria).reduce((a, b) => a + b, 0) : capTotal;
  return { result: { ...result, criteria, total, grade: gradeFor(total) }, capped: true, aiTotal: result.total };
}

// Počítadlo v databáze (okno sa začína prvým volaním). Pri výpadku databázy NEblokuje (radšej prepustiť ako zhodiť appku).
export async function rateLimit(key, max, windowSec) {
  try {
    const n = await cmd("INCR", key);
    if (Number(n) === 1) await cmd("EXPIRE", key, windowSec);
    return Number(n) <= max;
  } catch { return true; }
}

export function ipHash(req) {
  const ip = String((req.headers && (req.headers["x-forwarded-for"] || req.headers["x-real-ip"])) || "").split(",")[0].trim() || "?";
  return createHash("sha256").update((process.env.AUDIT_SALT || "dron-lab") + ip).digest("hex").slice(0, 12);
}
