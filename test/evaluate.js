// /api/evaluate.js — ZABEZPEČENÁ verzia (prompt skladá server).
// Čo sa zmenilo oproti pôvodnej verzii:
//  - prehliadač už NEPOSIELA systémový prompt ani správu pre AI, len údaje žiaka (zaškrtnutia, komentár, názvy súborov, obrázky);
//    prompt, model, limity aj referenčné údaje sú na serveri (api/_prompt.js, api/_exercises.js),
//  - všetky povinné kontroly (odkaz na Drive, komentár, aspoň jeden súbor, Selfcheck) sa robia na serveri,
//  - komentár žiaka je pre AI nedôveryhodný údaj; pokus o manipuláciu sa zachytí, hodnotenie sa obmedzí a odovzdanie sa označí na kontrolu,
//  - body a známku vždy prepočíta server z kritérií,
//  - limity počtu odovzdaní (na IP a na žiaka/tím), aby sa nedali zneužiť náklady.
import { dbConfigured, cmd, findClassByCode, PROJECT, subsKey } from "./_db.js";
import { EXERCISES } from "./_exercises.js";
import { buildPrompt, ckItems, FILE_KINDS, safeLine } from "./_prompt.js";
import { scanText, capResult, rateLimit, ipHash } from "./_guard.js";
import { verifyPin } from "./_pin.js";
import { fingerprint, findSimilar, fpKey, FP_KEEP } from "./_similar.js";

// Dlhšie okno: analýza obrázkov + prípadné jedno opakovanie volania
export const config = { maxDuration: 60 };

const TZ = "Europe/Bratislava";
const MODEL = process.env.EVAL_MODEL || "claude-haiku-4-5-20251001";
const MAX_OUT_TOKENS = 3000;
const RETRY_OUT_TOKENS = 4500;
const MAX_IMAGES = 6;
const MAX_IMAGE_CHARS = 1_600_000;
const IMG_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const FLAG_CAP_TOTAL = 69;      // pri pokuse o manipuláciu najviac známka 3, kým učiteľ odovzdanie nepotvrdí
// IP adresa je v škole spoločná pre celú triedu, preto je jej limit len poistka proti skriptom (nie proti jednotlivým žiakom).
const RATE = { ipMax: 300, ipWindow: 300, subMax: 6, subWindow: 300 };

const CRIT_MAX = { tech: 35, key: 25, flow: 20, doc: 20 };
// Hranice známok podľa tabuľky klasifikácie v učebnici
const gradeFor = t => (t >= 86 ? 1 : t >= 70 ? 2 : t >= 56 ? 3 : t >= 40 ? 4 : 5);

// Nástroj, ktorým AI odovzdá hodnotenie. Pri vynútenom tool_choice vráti API hotový objekt.
const EVAL_TOOL = {
  name: "submit_evaluation",
  description: "Odošle hotové hodnotenie žiackeho odovzdania.",
  input_schema: {
    type: "object",
    properties: {
      criteria: {
        type: "object",
        description: "Body za jednotlivé kritériá (celé čísla v rozsahu 0 až maximum kritéria).",
        properties: {
          tech: { type: "integer", minimum: 0, maximum: CRIT_MAX.tech },
          key: { type: "integer", minimum: 0, maximum: CRIT_MAX.key },
          flow: { type: "integer", minimum: 0, maximum: CRIT_MAX.flow },
          doc: { type: "integer", minimum: 0, maximum: CRIT_MAX.doc }
        },
        required: ["tech", "key", "flow", "doc"]
      },
      total: { type: "integer", minimum: 0, maximum: 100, description: "Súčet bodov (server ho aj tak prepočíta)." },
      strengths: { type: "string", description: "Silné stránky, stručne (max. cca 80 slov)." },
      improvements: { type: "string", description: "Odporúčania na zlepšenie, stručne (max. cca 100 slov)." },
      summary: { type: "string", description: "Celkové zhrnutie, 2–3 vety." }
    },
    required: ["criteria", "strengths", "improvements", "summary"]
  }
};

function stamp() {
  const d = new Date();
  return {
    ts: d.getTime(),
    time: d.toLocaleTimeString("sk-SK", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }),
    date: d.toLocaleDateString("sk-SK", { timeZone: TZ })
  };
}


async function resolveSubmission(body) {
  const meta = body && body.meta;
  if (!meta || typeof meta !== "object") return { error: "Chýbajú údaje o odovzdaní.", status: 400 };
  if (!Array.isArray(meta.checks) || "system" in (body || {}) || "messages" in (body || {})) {
    return { error: "Táto verzia stránky je zastaraná. Obnov ju (Ctrl+F5) a odovzdaj znova.", status: 400 };
  }
  const exId = String(meta.exId);
  const ex = EXERCISES[exId];
  if (!ex) return { error: "Neznáme cvičenie.", status: 400 };
  if (ex.intro) return { error: "Úvodné cvičenie sa neodovzdáva a nehodnotí.", status: 400 };

  const cls = await findClassByCode(meta.code);
  if (!cls) return { error: "Kód triedy nie je platný alebo sa zmenil. Zadaj kód triedy znova.", status: 409 };
  if (String(meta.classId) !== cls.id) return { error: "Trieda sa medzitým zmenila. Obnov stránku (F5) a zadaj kód triedy znova.", status: 409 };

  const ids = Array.isArray(meta.members) ? [...new Set(meta.members.map(String))] : [];
  if (ids.length < 1 || ids.length > 4) return { error: "Tím môže mať 1 až 4 členov.", status: 400 };
  const byId = Object.fromEntries(cls.students.filter(s => s.name).map(s => [s.id, s]));
  if (!ids.every(id => byId[id])) return { error: "Niektorý člen nie je v zozname triedy.", status: 400 };
  ids.sort();
  const by = String(meta.by || (ids.length === 1 ? ids[0] : ""));
  if (!ids.includes(by)) return { error: "Vyber, kto z tímu odovzdáva.", status: 400 };
  const isTeam = ids.length > 1;
  if (isTeam && !ex.team) return { error: "Toto cvičenie sa odovzdáva individuálne.", status: 400 };

  const link = typeof meta.link === "string" ? meta.link.trim().slice(0, 300) : "";
  if (!/^https:\/\/([a-z0-9-]+\.)*google\.com\//i.test(link)) {
    return { error: "Vlož odkaz na svoje súbory na Google Drive (začína https://drive.google.com/…).", status: 400 };
  }

  const items = ckItems(ex, isTeam);
  if (meta.checks.length !== items.length) return { error: "Selfcheck nesedí so zadaním. Obnov stránku (Ctrl+F5).", status: 400 };
  const checks = meta.checks.map(Boolean);

  const comment = String(meta.comm ?? "").trim().slice(0, 1200);
  if (comment.length < 15) return { error: "Doplň aspoň krátky komentár (min. cca 15 znakov) o tom, čo a ako si robil.", status: 400 };

  const files = (Array.isArray(meta.files) ? meta.files : []).slice(0, 30).map(f => ({
    name: safeLine(f && f.name, 120),
    kind: FILE_KINDS.includes(f && f.kind) ? f.kind : "unanalyzable"
  }));
  const rawImages = Array.isArray(body.images) ? body.images : [];
  if (rawImages.length > MAX_IMAGES) return { error: `Najviac ${MAX_IMAGES} obrázky na jedno odovzdanie.`, status: 400 };
  const images = [];
  for (const im of rawImages) {
    if (!im || !IMG_TYPES.includes(im.mime) || typeof im.data !== "string" || im.data.length > MAX_IMAGE_CHARS || !/^[A-Za-z0-9+/=]+$/.test(im.data)) {
      return { error: "Obrázok má nepovolený formát alebo je príliš veľký (max. ~1,2 MB po zmenšení).", status: 400 };
    }
    images.push({ mime: im.mime, data: im.data });
  }
  if (!files.length) return { error: "Prilož aspoň jeden súbor. Samotné zaškrtnutie Selfchecku nie je dôkaz o vykonanej práci.", status: 400 };
  if (images.length > files.filter(f => f.kind === "image").length) return { error: "Počet obrázkov nesedí so zoznamom súborov.", status: 400 };

  const roles = {};
  if (meta.roles && typeof meta.roles === "object") {
    for (const id of ids) { const r = meta.roles[id]; if (typeof r === "string" && r.trim()) roles[id] = safeLine(r, 30); }
  }
  const members = ids.map(id => ({ name: byId[id].name, role: roles[id] || "" }));
  const others = files.filter(f => f.kind !== "image");
  const imageNames = files.filter(f => f.kind === "image").map(f => f.name);

  const flags = scanText(comment, Object.values(roles).join(" "), files.map(f => f.name).join(" "));
  return {
    v: {
      cls, exId, ex, isTeam, roles, by, byName: byId[by].name, pin: String(meta.pin ?? ""), members: ids, memberInfo: members, checks, comment, link, files, images, others, imageNames, flags,
      ckN: checks.filter(Boolean).length, ckT: items.length, fc: files.length, imgN: images.length, comm: comment
    }
  };
}

function prepareRequest(v) {
  const p = buildPrompt({ ex: v.ex, isTeam: v.isTeam, members: v.memberInfo, checks: v.checks, imageNames: v.imageNames, others: v.others, comment: v.comment, link: v.link });
  const content = [{ type: "text", text: p.text }, ...v.images.map(im => ({ type: "image", source: { type: "base64", media_type: im.mime, data: im.data } }))];
  return { system: p.system, messages: [{ role: "user", content }], imgN: v.images.length };
}

async function saveAttempt(v, result, err, extra = {}) {
  const attempt = {
    ...stamp(),
    ckN: v.ckN, ckT: v.ckT, fc: v.fc, imgN: v.imgN, comm: v.comm, link: v.link, by: v.by, byName: v.byName,
    ...(err ? { err: String(err).slice(0, 160) } : {}),
    ...(Object.keys(v.roles).length ? { roles: v.roles } : {}),
    ...extra,
    pending: !result,
    ...(result || {})
  };
  const hash = subsKey(v.cls.id);
  await cmd("SADD", "projects", PROJECT);
  const key = `${v.exId}|${v.members.join("+")}`;
  const cur = await cmd("HGET", hash, key);
  const rec = cur ? JSON.parse(cur) : { exId: v.exId, members: v.members, attempts: [] };
  rec.attempts.push(attempt);
  if (rec.attempts.length > 10) rec.attempts = rec.attempts.slice(-10);
  await cmd("HSET", hash, key, JSON.stringify(rec));
  return attempt;
}

// Opraví najčastejšie chyby, pre ktoré AI v texte vráti „neplatný“ JSON:
//  - surové zalomenia riadkov / tabulátory vo vnútri reťazcov,
//  - neescapované úvodzovky v texte (napr. použila „Tiny Planet“ s rovnými ")
//  - čiarka pred zatváracou zátvorkou.
function repairJson(s) {
  let out = "", inStr = false, esc = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (!inStr) { if (c === '"') inStr = true; out += c; continue; }
    if (esc) { out += c; esc = false; continue; }
    if (c === "\\") { out += c; esc = true; continue; }
    if (c === '"') {
      // Reťazec končí len vtedy, ak za úvodzovkou nasleduje , : } ] (alebo koniec textu)
      const m = s.slice(i + 1).match(/^\s*(.)/);
      if (!m || ",:}]".includes(m[1])) { inStr = false; out += c; } else { out += '\\"'; }
      continue;
    }
    if (c === "\n" || c === "\r" || c === "\t") { out += " "; continue; }
    out += c;
  }
  return out.replace(/,\s*([}\]])/g, "$1");
}

// Z odpovede AI vytiahne objekt s hodnotením. Vracia { p } alebo { err }.
function extractObject(data) {
  const blocks = Array.isArray(data.content) ? data.content : [];

  // 1) Preferovaná cesta: nástroj (hotový objekt, nič sa nemusí čítať z textu)
  const tool = blocks.find(b => b && b.type === "tool_use" && b.input && typeof b.input === "object");
  if (tool) return { p: tool.input };

  // 2) Záloha: text s JSON-om
  const txt = blocks.map(b => b.text || "").join("").trim();
  if (!txt) return { err: "no_output" };
  let s = txt.replace(/```json|```/gi, "").trim();
  // AI niekedy pridá vetu pred/za JSON — vezmeme len objekt od prvej { po poslednú }
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a >= 0 && b > a) s = s.slice(a, b + 1);
  try { return { p: JSON.parse(s) }; } catch { /* skúsime opraviť */ }
  try { return { p: JSON.parse(repairJson(s)) }; } catch { /* nepodarilo sa */ }
  // Začiatok odpovede sa uloží ako dôvod, aby sa dalo zistiť, čo AI vrátila
  return { err: "bad_json: " + txt.replace(/\s+/g, " ").slice(0, 100) };
}

// Z odpovede AI vytvorí hodnotenie. Body kritérií sa orežú na maximum, „total“ je ich
// súčet a známku určuje server podľa tabuľky (AI sa pri sčítaní občas pomýli).
// Vracia { result } alebo { err } ("truncated" = odrezané na max_tokens, "bad_json", "no_output").
function parseAI(data, v) {
  // Odrezaná odpoveď je neúplná (aj keď sa dá čiastočne prečítať) — radšej opakovať
  if (data.stop_reason === "max_tokens") return { err: "truncated (max_tokens)" };

  const got = extractObject(data);
  if (!got.p) return { err: got.err };
  const p = got.p;
  if (typeof p !== "object" || Array.isArray(p)) return { err: "bad_json: nie je objekt" };

  const raw = (p.criteria && typeof p.criteria === "object") ? p.criteria : {};
  const criteria = {};
  let haveAll = true, sum = 0;
  for (const [k, max] of Object.entries(CRIT_MAX)) {
    const n = Number(raw[k]);
    if (!Number.isFinite(n)) { haveAll = false; continue; }
    criteria[k] = Math.max(0, Math.min(max, Math.round(n)));
  }
  // Bez obrázka AI nevidí výsledok práce — kvalita a kompozícia max. 40 % (10 z 25 b.)
  if (haveAll && v && v.imgN === 0) criteria.key = Math.min(criteria.key, 10);
  if (haveAll) sum = Object.values(criteria).reduce((x, y) => x + y, 0);

  let total = haveAll ? sum : Math.max(0, Math.min(100, parseInt(p.total) || 0));
  if (!haveAll && v && v.imgN === 0) total = Math.min(total, 75);

  return {
    result: {
      grade: gradeFor(total),
      total,
      criteria: haveAll ? criteria : {},
      strengths: String(p.strengths || "Práca bola odovzdaná.").slice(0, 700),
      improvements: String(p.improvements || "Doplň konkrétnejší komentár a snímky obrazovky.").slice(0, 900),
      summary: String(p.summary || "Automatické hodnotenie.").slice(0, 500)
    }
  };
}

// Zavolá Anthropic API. Vracia { res, data } (res = odpoveď fetch-u).
async function callAnthropic(headers, clean, maxTokens) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system: clean.system,
      messages: clean.messages,
      tools: [EVAL_TOOL],
      tool_choice: { type: "tool", name: EVAL_TOOL.name }
    })
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ error: "Method not allowed. Use POST." }); return; }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) { res.status(500).json({ error: "Server nemá nastavený ANTHROPIC_API_KEY. Pridaj ho v Vercel → Settings → Environment Variables a znovu nasaď projekt." }); return; }
  if (!dbConfigured()) { res.status(500).json({ error: "Server nemá pripojenú databázu (Upstash Redis), bez nej sa odovzdať nedá." }); return; }

  const body = req.body || {};
  let v;
  try {
    const m = await resolveSubmission(body);
    if (m.error) { res.status(m.status).json({ error: m.error }); return; }
    v = m.v;
  } catch (e) {
    res.status(500).json({ error: "Databáza nie je dostupná.", details: String(e.message || e) });
    return;
  }

  // Osobný PIN odovzdávajúceho (bez neho sa nedá odovzdávať za iného žiaka)
  let pv;
  try { pv = await verifyPin(v.cls.id, v.by, v.pin); }
  catch (e) { res.status(500).json({ error: "Databáza nie je dostupná.", details: String(e.message || e) }); return; }
  if (!pv.ok) {
    const M = {
      noconfig: [500, "Server nemá nastavený PIN_SALT, PIN sa nedá overiť. Povedz to učiteľovi."],
      format: [400, "Zadaj svoj 4-ciferný PIN."],
      nopin: [403, "Pre tvoje meno ešte nie je vytvorený PIN. Požiadaj učiteľa."],
      locked: [429, "Príliš veľa nesprávnych PIN. Skús to znova o 5 minút."],
      wrong: [403, `Nesprávny PIN. Zostáva ${pv.left} ${pv.left === 1 ? "pokus" : pv.left >= 2 && pv.left <= 4 ? "pokusy" : "pokusov"}.`]
    }[pv.reason];
    res.status(M[0]).json({ error: M[1] });
    return;
  }

  // Limity počtu odovzdaní (ochrana nákladov aj pred automatizovaným spamovaním)
  const ipH = ipHash(req);
  const okIp = await rateLimit(`rl:ip:${PROJECT}:${ipH}`, RATE.ipMax, RATE.ipWindow);
  const okSub = await rateLimit(`rl:sub:${PROJECT}:${v.cls.id}:${v.exId}|${v.members.join("+")}`, RATE.subMax, RATE.subWindow);
  if (!okIp || !okSub) { res.status(429).json({ error: "Príliš veľa odovzdaní za krátky čas. Počkaj niekoľko minút a skús to znova." }); return; }

  const clean = prepareRequest(v);
  const strong = v.flags.some(f => f.strong);
  const audit = { ipH, ...(v.flags.length ? { flags: v.flags.map(f => f.code + (f.strong ? "!" : "")) } : {}) };

  const savePending = async reason => { try { await saveAttempt(v, null, reason, audit); return true; } catch { return false; } };
  try {
    const headers = { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" };
    if (process.env.ANTHROPIC_WORKSPACE_ID) headers["anthropic-workspace-id"] = process.env.ANTHROPIC_WORKSPACE_ID;

    const t0 = Date.now();
    let { res: anthropicRes, data } = await callAnthropic(headers, clean, MAX_OUT_TOKENS);
    if (!anthropicRes.ok && [429, 500, 502, 503, 529].includes(anthropicRes.status) && Date.now() - t0 < 25000) {
      await new Promise(r => setTimeout(r, 1500));
      ({ res: anthropicRes, data } = await callAnthropic(headers, clean, MAX_OUT_TOKENS));
    }
    if (!anthropicRes.ok) {
      const msg = data?.error?.message || "Chyba pri volaní Anthropic API.";
      const savedPending = await savePending(`api ${anthropicRes.status}: ${msg}`);
      res.status(anthropicRes.status).json({ error: msg, savedPending });
      return;
    }
    let parsed = parseAI(data, v);
    if (!parsed.result && Date.now() - t0 < 35000) {
      const again = await callAnthropic(headers, clean, RETRY_OUT_TOKENS);
      if (again.res.ok) { const p2 = parseAI(again.data, v); if (p2.result) data = again.data; parsed = p2; }
    }
    if (!parsed.result) {
      const savedPending = await savePending(parsed.err);
      res.status(502).json({ error: "Odpoveď AI sa nedala spracovať.", reason: parsed.err, savedPending });
      return;
    }

    // Pri pokuse o manipuláciu: strop na známku 3 a označenie na kontrolu učiteľom
    let result = parsed.result, extra = { ...audit };
    if (strong) {
      const c = capResult(result, FLAG_CAP_TOTAL, gradeFor);
      result = c.result;
      extra = { ...extra, review: true, ...(c.capped ? { aiTotal: c.aiTotal } : {}) };
    }
    // Porovnanie s odovzdaniami iných žiakov a tímov (len upozornenie pre učiteľa, známku nemení)
    let fp = null;
    try {
      fp = fingerprint(v.images, v.comment);
      const names = Object.fromEntries(v.cls.students.filter(s => s.name).map(s => [s.id, s.name]));
      const sim = await findSimilar({ project: PROJECT, classId: v.cls.id, exId: v.exId, members: v.members, names }, fp);
      if (sim.length) extra = { ...extra, sim, simFlag: true };
    } catch { /* porovnanie nesmie zhodiť odovzdanie */ }
    let attempt;
    try { attempt = await saveAttempt(v, result, null, extra); }
    catch { res.status(200).json({ saved: false, reason: "db_error", record: { ...result, ...extra } }); return; }
    if (fp) {
      try {
        const key = fpKey(PROJECT, v.cls.id, v.exId), field = v.members.join("+");
        const cur = await cmd("HGET", key, field);
        const rec = cur ? JSON.parse(cur) : { a: [] };
        rec.a.push(fp); rec.a = rec.a.slice(-FP_KEEP);
        await cmd("HSET", key, field, JSON.stringify(rec));
      } catch { /* odtlačok je pomocný údaj */ }
    }
    res.status(200).json({ saved: true, record: attempt });
  } catch (err) {
    const savedPending = await savePending("network: " + String(err).slice(0, 100));
    res.status(500).json({ error: "Nepodarilo sa spojiť s Anthropic API.", savedPending });
  }
}
