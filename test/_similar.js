// api/_similar.js — porovnávanie odovzdaní v rámci triedy a cvičenia (kopírovanie súborov a textu).
// Výsledok je len UPOZORNENIE pre učiteľa (🔁), nikdy automatický trest. Identické nastavenia môžu dať podobné screenshoty
// aj pri čestnej práci, preto sa vyžaduje viac zhôd naraz alebo takmer pixelová zhoda.
import jpeg from "jpeg-js";
import { createHash } from "node:crypto";
import { hgetall } from "./_db.js";

const GW = 17, GH = 16, TOL = 2;               // dHash 16×16 = 256 bitov, tolerancia proti šumu kompresie
const IMG_NEAR = 3, IMG_STRONG = 1;            // Hammingova vzdialenosť: „podobný“ / „takmer identický“
const SKETCH_K = 32, TEXT_MIN_WORDS = 12, TEXT_FLAG = 0.5;
export const FP_KEEP = 3;                      // koľko posledných pokusov z každého záznamu sa porovnáva
export const fpKey = (project, classId, exId) => `fp:${project}:${classId}:${exId}`;

/* ---------- obrázky ---------- */
export function dHashOfJpeg(buf) {
  const { width: w, height: h, data } = jpeg.decode(buf, { useTArray: true, maxMemoryUsageInMB: 256, maxResolutionInMP: 40 });
  const g = [];
  for (let cy = 0; cy < GH; cy++) {
    const y0 = Math.floor((cy * h) / GH), y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * h) / GH));
    for (let cx = 0; cx < GW; cx++) {
      const x0 = Math.floor((cx * w) / GW), x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * w) / GW));
      const sy = Math.max(1, Math.floor((y1 - y0) / 4)), sx = Math.max(1, Math.floor((x1 - x0) / 4));
      let sum = 0, n = 0;
      for (let y = y0; y < y1; y += sy) for (let x = x0; x < x1; x += sx) {
        const i = (y * w + x) * 4; sum += (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000; n++;
      }
      g.push(sum / n);
    }
  }
  const bytes = Buffer.alloc((GH * (GW - 1)) / 8);
  let bit = 0;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW - 1; x++, bit++) {
    if (g[y * GW + x] > g[y * GW + x + 1] + TOL) bytes[bit >> 3] |= 1 << (bit & 7);
  }
  return { d: bytes.toString("hex"), r: Math.round((w / h) * 100) / 100 };
}
const POP = Array.from({ length: 256 }, (_, i) => { let c = 0; for (let k = i; k; k >>= 1) c += k & 1; return c; });
export const hamming = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 2) d += POP[parseInt(a.slice(i, i + 2), 16) ^ parseInt(b.slice(i, i + 2), 16)]; return d; };

/* ---------- text ---------- */
const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; };
export function sketchOf(comment) {
  const w = norm(comment).split(" ").filter(Boolean);
  if (w.length < TEXT_MIN_WORDS) return [];
  const set = new Set();
  for (let i = 0; i + 3 <= w.length; i++) set.add(fnv(w.slice(i, i + 3).join(" ")));
  return [...set].sort((a, b) => a - b).slice(0, SKETCH_K);
}
export function textSim(a, b) {
  if (!a.length || !b.length) return 0;
  const A = new Set(a), B = new Set(b), U = [...new Set([...a, ...b])].sort((x, y) => x - y).slice(0, SKETCH_K);
  return U.filter(x => A.has(x) && B.has(x)).length / U.length;
}

/* ---------- odtlačok odovzdania ---------- */
export function fingerprint(images, comment) {
  const h = [], d = [], r = [];
  for (const im of images || []) {
    const buf = Buffer.from(im.data, "base64");
    h.push(createHash("sha256").update(buf).digest("hex").slice(0, 16));
    try { const x = dHashOfJpeg(buf); d.push(x.d); r.push(x.r); } catch { d.push(""); r.push(0); }
  }
  return { t: Date.now(), h, d, r, s: sketchOf(comment) };
}

// Porovná dva odtlačky. Vráti { strong, weak, n, text } (strong = takmer identické obrázky, weak = podobné).
export function compareFp(a, b) {
  let strong = 0, weak = 0;
  for (let i = 0; i < a.h.length; i++) {
    let best = null;
    for (let j = 0; j < b.h.length; j++) {
      if (a.h[i] === b.h[j]) { best = 0; break; }
      if (a.d[i] && b.d[j] && Math.abs((a.r[i] || 1) / (b.r[j] || 1) - 1) < 0.02) { const dist = hamming(a.d[i], b.d[j]); if (best === null || dist < best) best = dist; }
    }
    if (best !== null && best <= IMG_STRONG) strong++; else if (best !== null && best <= IMG_NEAR) weak++;
  }
  return { strong, weak, n: Math.min(a.h.length, b.h.length), text: textSim(a.s || [], b.s || []) };
}
export function judge(c) {
  const kinds = [];
  const img = c.strong + c.weak;
  if (c.n > 0 && c.strong >= 1 && img / c.n >= 0.5) kinds.push("img");
  else if (img >= 2) kinds.push("img");
  if (c.text >= TEXT_FLAG) kinds.push("text");
  return kinds;
}

// Nájde podobné odovzdania iných členov v tej istej triede a cvičení. Vráti najviac 2 najpodobnejšie.
export async function findSimilar({ project, classId, exId, members, names }, fp) {
  const all = await hgetall(fpKey(project, classId, exId));
  const out = [];
  for (const [field, val] of Object.entries(all || {})) {
    let rec; try { rec = typeof val === "string" ? JSON.parse(val) : val; } catch { continue; }
    const other = field.split("+");
    if (other.some(m => members.includes(m))) continue;   // vlastné pokusy a spoločné tímy sa neporovnávajú
    let best = null;
    for (const o of rec.a || []) {
      const c = compareFp(fp, o), kinds = judge(c);
      if (kinds.length && (!best || c.strong + c.weak + c.text > best.score)) best = { kinds, c, score: c.strong + c.weak + c.text, t: o.t };
    }
    if (best) out.push({ who: other.map(id => names[id] || "?"), kinds: best.kinds, img: best.c.strong + best.c.weak, of: best.c.n, text: Math.round(best.c.text * 100), t: best.t, score: best.score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 2).map(({ score, ...x }) => x);
}
