// /api/teacher.js
// Chránené heslom TEACHER_PASSWORD (Vercel → Environment Variables).
// Jedna funkcia, viac akcií: { action, password, ... }

import { createHash, timingSafeEqual } from "node:crypto";
import { dbConfigured, dbEnvNames, cmd, hgetall, getJSON, setJSON, newUniqueCode, PROJECT, subsKey, ovrKey } from "./_db.js";
import { pinKey, pinConfigured, makePin, setPins, pinHasMap } from "./_pin.js";
import { EXERCISES } from "./_exercises.js";
import { fpKey } from "./_similar.js";
import { makeQuestions } from "./_oral.js";
import { randomInt } from "node:crypto";

const oralKey = (id, pr = PROJECT) => `oral:${pr}:${id}`;
const EX_IDS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const MAX_STUDENTS = 40;

const sha = s => createHash("sha256").update(String(s)).digest();
const passwordOk = (given, real) => timingSafeEqual(sha(given), sha(real));
const okClassId = id => typeof id === "string" && /^[a-z0-9-]{3,40}$/.test(id);

function parseValues(h) {
  const out = {};
  for (const [k, v] of Object.entries(h)) {
    try { out[k] = JSON.parse(v); } catch { /* preskočiť poškodený záznam */ }
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed. Use POST." });
    return;
  }
  const real = process.env.TEACHER_PASSWORD;
  if (!real) {
    res.status(500).json({ error: "Server nemá nastavený TEACHER_PASSWORD (Vercel → Settings → Environment Variables)." });
    return;
  }
  const body = req.body || {};
  if (!body.password || !passwordOk(body.password, real)) {
    await new Promise(r => setTimeout(r, 600)); // spomalí hádanie hesla
    res.status(401).json({ error: "Nesprávne heslo." });
    return;
  }

  // Kontrola databázy až PO overení hesla — diagnostika (názvy premenných) sa tak ukáže len učiteľovi.
  if (!dbConfigured()) {
    const names = dbEnvNames();
    res.status(500).json({
      error: "Server nemá pripojenú databázu (Upstash Redis). "
        + (names.length
          ? `V tomto nasadení sú premenné: ${names.join(", ")} — hľadá sa dvojica KV_REST_API_URL + KV_REST_API_TOKEN (alebo UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN, aj s predponou); URL musí začínať https://. `
          : "V tomto nasadení nie je žiadna premenná s databázou. ")
        + "Skontroluj, že sú premenné pridané pre prostredie, v ktorom stránku otvárate (Production / Preview), a spusti Redeploy.",
      env: names
    });
    return;
  }

  try {
    switch (body.action) {
      case "check":
        res.status(200).json({ ok: true });
        return;

      case "overview": {
        await cmd("SADD", "projects", PROJECT);
        const projects = ((await cmd("SMEMBERS", "projects")) || []).sort();
        const ids = (await cmd("SMEMBERS", "classes")) || [];
        const classes = [];
        for (const id of ids) {
          const c = await getJSON(`class:${id}`);
          if (c) classes.push({ id: c.id, name: c.name, count: c.students.filter(s => s.name).length, createdAt: c.createdAt });
        }
        classes.sort((a, b) => b.createdAt - a.createdAt);
        const activeId = await cmd("GET", "cfg:active");
        const wanted = okClassId(body.classId) ? body.classId : (activeId || classes[0]?.id);
        if (!wanted) {
          res.status(200).json({ project: PROJECT, projects, classes: [], activeId: null, cls: null, subs: [], ovr: {} });
          return;
        }
        const cls = await getJSON(`class:${wanted}`);
        if (!cls) {
          res.status(404).json({ error: "Trieda neexistuje." });
          return;
        }
        // Staršia trieda bez kódu dostane kód pri prvom otvorení
        if (!cls.code) { cls.code = await newUniqueCode(); await setJSON(`class:${wanted}`, cls); }
        const subs = Object.entries(parseValues(await hgetall(subsKey(wanted)))).map(([key, rec]) => ({ key, ...rec }));
        const ovr = parseValues(await hgetall(ovrKey(wanted)));
        res.status(200).json({ project: PROJECT, projects, classes, activeId, cls, subs, ovr, pinHas: await pinHasMap(wanted), oral: parseValues(await hgetall(oralKey(wanted))) });
        return;
      }

      case "saveClass": {
        const name = String(body.name || "").trim().slice(0, 60);
        if (!name) { res.status(400).json({ error: "Zadaj názov triedy (napr. 4.A 2026/27)." }); return; }
        let lines = Array.isArray(body.lines) ? body.lines.map(l => String(l).trim().slice(0, 80)) : [];
        while (lines.length && !lines[lines.length - 1]) lines.pop(); // prázdne riadky na konci preč
        if (!lines.length) { res.status(400).json({ error: "Zoznam žiakov je prázdny." }); return; }
        if (lines.length > MAX_STUDENTS) { res.status(400).json({ error: `Maximálne ${MAX_STUDENTS} žiakov.` }); return; }

        // Miesto v zozname = stabilné ID (s01, s02 …). Prázdny riadok = neobsadené miesto.
        const students = lines.map((n, i) => ({ id: "s" + String(i + 1).padStart(2, "0"), name: n }));

        let id = body.id;
        let createdAt = Date.now();
        let code = null;
        if (id) {
          if (!okClassId(id)) { res.status(400).json({ error: "Neplatné id triedy." }); return; }
          const old = await getJSON(`class:${id}`);
          if (!old) { res.status(404).json({ error: "Trieda neexistuje." }); return; }
          createdAt = old.createdAt;
          code = old.code || null;
        } else {
          id = "c" + Date.now().toString(36);
        }
        if (!code) code = await newUniqueCode();
        await setJSON(`class:${id}`, { id, name, students, createdAt, code });
        await cmd("SADD", "classes", id);
        if (!body.id && body.setActive !== false) await cmd("SET", "cfg:active", id);
        res.status(200).json({ ok: true, id });
        return;
      }

      case "newCode": {
        if (!okClassId(body.classId)) { res.status(400).json({ error: "Neplatné id triedy." }); return; }
        const c = await getJSON(`class:${body.classId}`);
        if (!c) { res.status(404).json({ error: "Trieda neexistuje." }); return; }
        c.code = await newUniqueCode();
        await setJSON(`class:${c.id}`, c);
        res.status(200).json({ ok: true, code: c.code });
        return;
      }

      // PIN-y žiakov: vytvorenie (zobrazia sa len raz, v databáze ostane iba hash)
      case "pinsGen": {
        if (!okClassId(body.classId)) { res.status(400).json({ error: "Neplatné id triedy." }); return; }
        if (!pinConfigured()) { res.status(500).json({ error: "Vo Verceli chýba premenná PIN_SALT. Nastav ju a znovu nasaď projekt." }); return; }
        const c = await getJSON(`class:${body.classId}`);
        if (!c) { res.status(404).json({ error: "Trieda neexistuje." }); return; }
        const mode = ["missing", "all", "one"].includes(body.mode) ? body.mode : "missing";
        const has = await pinHasMap(c.id);
        let targets = c.students.filter(s => s.name);
        if (mode === "missing") targets = targets.filter(s => !has[s.id]);
        if (mode === "one") targets = targets.filter(s => s.id === String(body.studentId));
        const taken = new Set(), entries = [];
        for (const s of targets) { const pin = makePin(taken); taken.add(pin); entries.push({ sid: s.id, pin, name: s.name }); }
        await setPins(c.id, entries);
        res.status(200).json({ ok: true, className: c.name, pins: entries.map(e => ({ id: e.sid, name: e.name, pin: e.pin })) });
        return;
      }

      // Ústne preskúšanie: vylosuje žiakov (prednosť majú odovzdania s 🔁/🚩) a pripraví tri otázky z ich vlastnej práce
      case "oralPick": {
        if (!okClassId(body.classId)) { res.status(400).json({ error: "Neplatné id triedy." }); return; }
        const ex = EXERCISES[String(body.exId)];
        if (!ex || ex.intro) { res.status(400).json({ error: "Neznáme alebo nehodnotené cvičenie." }); return; }
        const n = Math.min(6, Math.max(1, Number(body.n) || 3)), maxGrade = Math.min(5, Math.max(1, Number(body.maxGrade) || 2));
        const c = await getJSON(`class:${body.classId}`);
        if (!c) { res.status(404).json({ error: "Trieda neexistuje." }); return; }
        const subs = Object.values(parseValues(await hgetall(subsKey(c.id)))).filter(r => String(r.exId) === String(ex.id));
        const ovr = parseValues(await hgetall(ovrKey(c.id))), done = parseValues(await hgetall(oralKey(c.id)));
        const cands = [];
        for (const st of c.students.filter(x => x.name)) {
          if (done[`${st.id}|${ex.id}`] && !body.again) continue;
          const recs = subs.filter(r => (r.members || []).includes(st.id));
          const atts = recs.flatMap(r => (r.attempts || []).filter(a => !a.pending).map(a => ({ a, r })));
          if (!atts.length) continue;
          const best = atts.reduce((m, x) => ((x.a.total || 0) > (m.a.total || 0) ? x : m));
          const o = ovr[`${st.id}|${ex.id}`], grade = o ? o.grade : best.a.grade;
          if (!(grade <= maxGrade)) continue;
          const flagged = atts.some(x => x.a.simFlag || x.a.review);
          cands.push({ st, best, grade, flagged, tie: randomInt(0, 1e9) });
        }
        cands.sort((x, y) => (y.flagged - x.flagged) || (x.tie - y.tie));
        const picked = cands.slice(0, n);
        const headers = { "Content-Type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY || "", "anthropic-version": "2023-06-01" };
        if (process.env.ANTHROPIC_WORKSPACE_ID) headers["anthropic-workspace-id"] = process.env.ANTHROPIC_WORKSPACE_ID;
        const names = Object.fromEntries(c.students.filter(x => x.name).map(x => [x.id, x.name]));
        const out = await Promise.all(picked.map(async p => {
          const q = process.env.ANTHROPIC_API_KEY ? await makeQuestions({ ex, comment: p.best.a.comm, attempt: p.best.a, headers }) : { err: "chýba kľúč", questions: (await import("./_oral.js")).fallbackQuestions(ex) };
          return { id: p.st.id, name: p.st.name, grade: p.grade, flagged: p.flagged, team: (p.best.r.members || []).length > 1 ? p.best.r.members.map(id => names[id] || "?") : null, questions: q.questions, aiErr: q.err || null };
        }));
        res.status(200).json({ ok: true, exId: ex.id, exTitle: ex.title, eligible: cands.length, picked: out });
        return;
      }

      case "oralResult": {
        const { classId, studentId, exId } = body, ex = EXERCISES[String(exId)];
        if (!okClassId(classId) || !/^s\d{2}$/.test(String(studentId)) || !ex) { res.status(400).json({ error: "Neplatné údaje." }); return; }
        const field = `${studentId}|${ex.id}`;
        if (body.result === null || body.result === undefined || body.result === "") { await cmd("HDEL", oralKey(classId), field); }
        else {
          if (!["ok", "fail"].includes(body.result)) { res.status(400).json({ error: "Neplatný výsledok." }); return; }
          await cmd("HSET", oralKey(classId), field, JSON.stringify({ result: body.result, note: String(body.note ?? "").slice(0, 300), ts: Date.now() }));
        }
        res.status(200).json({ ok: true });
        return;
      }

      case "setActive": {
        if (!okClassId(body.classId) || !(await getJSON(`class:${body.classId}`))) {
          res.status(404).json({ error: "Trieda neexistuje." }); return;
        }
        await cmd("SET", "cfg:active", body.classId);
        res.status(200).json({ ok: true });
        return;
      }

      case "deleteClass": {
        if (!okClassId(body.classId)) { res.status(400).json({ error: "Neplatné id triedy." }); return; }
        // Zmaže triedu a jej odovzdania/ručné známky vo VŠETKÝCH projektoch zdieľajúcich databázu
        const projs = (await cmd("SMEMBERS", "projects")) || [];
        const keys = [`class:${body.classId}`, pinKey(body.classId)];
        for (const pr of new Set([...projs, PROJECT])) {
          keys.push(`subs:${pr}:${body.classId}`, `ovr:${pr}:${body.classId}`);
          for (const ex of Object.keys(EXERCISES)) keys.push(fpKey(pr, body.classId, ex));
          keys.push(oralKey(body.classId, pr));
        }
        await cmd("DEL", ...keys);
        await cmd("SREM", "classes", body.classId);
        if ((await cmd("GET", "cfg:active")) === body.classId) await cmd("DEL", "cfg:active");
        res.status(200).json({ ok: true });
        return;
      }

      case "override": {
        const { classId, studentId, exId } = body;
        if (!okClassId(classId) || !/^s\d{2}$/.test(String(studentId)) || !EX_IDS.includes(String(exId))) {
          res.status(400).json({ error: "Neplatné údaje." }); return;
        }
        const field = `${studentId}|${exId}`;
        const g = body.grade === null || body.grade === "" || body.grade === undefined ? null : parseInt(body.grade);
        if (g === null) {
          await cmd("HDEL", ovrKey(classId), field);
        } else {
          if (!(g >= 1 && g <= 5)) { res.status(400).json({ error: "Známka musí byť 1 až 5." }); return; }
          await cmd("HSET", ovrKey(classId), field, JSON.stringify({ grade: g, note: String(body.note || "").slice(0, 300) }));
        }
        res.status(200).json({ ok: true });
        return;
      }

      case "deleteSubmission": {
        if (!okClassId(body.classId) || typeof body.key !== "string" || body.key.length > 80) {
          res.status(400).json({ error: "Neplatné údaje." }); return;
        }
        await cmd("HDEL", subsKey(body.classId), body.key);
        res.status(200).json({ ok: true });
        return;
      }

      default:
        res.status(400).json({ error: "Neznáma akcia." });
    }
  } catch (e) {
    res.status(500).json({ error: "Chyba databázy.", details: String(e.message || e) });
  }
}
