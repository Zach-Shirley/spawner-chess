// Plays the built game in a real, muted browser with mouse, touch and keyboard, and saves pictures.
//   npx vite preview --host 127.0.0.1 --port 4173      then      node tests/browser.mjs [url]
import { mkdirSync } from "node:fs";
import { openStudio } from "../art/browser.mjs";
const url = process.argv[2] ?? "http://127.0.0.1:4173/";
const only = process.argv[3];
const out = "art/out/shots"; mkdirSync(out, { recursive: true });
const { browser, page: first, close } = await openStudio({ width: 100, height: 100 }); await first.close();
let bad = 0; const check = (name, ok, extra = "") => { if (!ok) bad += 1; console.log(ok ? "ok" : "FAIL", name, extra); };
const KEY = "spawner-chess:saved-game:v1";
async function open(w, h, touch) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const page = await ctx.newPage(); page.setDefaultTimeout(90000);
  page.on("pageerror", (e) => check("page error", false, e.message)); page.on("console", (m) => m.type() === "error" && check("console error", false, m.text()));
  await page.addInitScript(() => { localStorage.setItem("spawner-chess:muted", "1"); });
  await page.goto(url); await page.waitForTimeout(700);
  const hit = (sel) => (touch ? page.tap(sel) : page.click(sel)); const sq = (s) => hit(`[data-square="${s}"]`);
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
  const fits = async (n) => check(`${n}: nothing wider than the screen`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const shot = (n) => page.screenshot({ path: `${out}/${w}-${n}.png` });
  return { ctx, page, hit, sq, saved, fits, shot };
}
const start = async (g, level, side = "White") => { await g.page.getByRole("button", { name: /Play a Bot/ }).click(); await g.page.getByRole("radio", { name: new RegExp("^" + level) }).click(); await g.page.getByRole("radio", { name: side, exact: true }).click(); await g.page.getByRole("button", { name: "Start game" }).click(); const ok = g.page.getByRole("button", { name: "Got it" }); if (await ok.count()) await ok.click(); };
try {
  if (!only || only === "controls") for (const [w, h, touch] of [[1366, 768, false], [390, 700, true]]) {
    const g = await open(w, h, touch); await g.shot("home"); await g.fits("home"); if (KEY.startsWith("spawner")) { await g.page.getByRole("button", { name: /Play a Bot/ }).click(); await g.page.waitForTimeout(300); await g.shot("setup"); await g.fits("setup"); await g.page.keyboard.press("Escape"); }
    await g.page.getByRole("button", { name: /Pass & Play/ }).click(); await g.page.waitForTimeout(400); await g.shot("rules"); await g.fits("rules");
    await g.page.getByRole("button", { name: "Got it" }).click();
    for (const s of ["e2", "e4", "d7", "d5", "e4", "d5", "d8", "d5"]) await g.sq(s);
    check("a fed queen shows its badge", await g.page.locator('[data-square="d5"] .fed-badge').count() === 1);
    for (const s of ["b1", "c3"]) await g.sq(s);
    await g.sq("d5"); check("first tap offers moves and a Spawn button", await g.page.locator("[data-spawn]").count() === 1 && await g.page.locator(".spawning").count() === 0); await g.shot("fed");
    await g.sq("d5"); check("second tap offers spawn squares", await g.page.locator(".spawning .legal-square").count() === 8, await g.page.locator(".spawning .legal-square").count()); await g.page.waitForTimeout(300); await g.shot("spawning"); await g.fits("spawning");
    await g.hit("[data-spawn]"); check("the button switches back", await g.page.locator(".spawning").count() === 0); await g.hit("[data-spawn]");
    await g.sq("d6"); check("a rook is born on d6", await g.page.locator('[data-square="d6"][data-piece="black-rook"]').count() === 1); await g.page.waitForTimeout(150); await g.shot("born");
    check("the queen is no longer fed", await g.page.locator('[data-square="d5"] .fed-badge').count() === 0);
    await g.page.getByRole("button", { name: "Undo" }).click(); check("undo takes the spawn back", await g.page.locator('[data-square="d6"][data-piece]').count() === 0 && await g.page.locator('[data-square="d5"] .fed-badge').count() === 1);
    await g.page.reload(); await g.page.waitForTimeout(500); check("a reload keeps the game and the meal", await g.page.locator('[data-square="d5"] .fed-badge').count() === 1);
    const small = await g.page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => !b.dataset.square && b.offsetParent && b.getBoundingClientRect().height < 43 && !b.classList.contains("move-part")).map((b) => b.innerText || b.ariaLabel)); check("buttons are big enough to tap", !touch || !small.length, small.join("|"));
    if (!touch) {
      await g.page.locator('[data-square="d5"]').focus(); await g.page.keyboard.press("Enter"); await g.page.keyboard.press("s"); check("keyboard: S switches to spawning", await g.page.locator(".spawning").count() === 1);
      await g.page.keyboard.press("ArrowUp"); await g.page.keyboard.press("Enter"); check("keyboard: arrows and Enter spawn", await g.page.locator('[data-square="d6"][data-piece="black-rook"]').count() === 1);
    }
    await g.page.getByRole("button", { name: /Hint/ }).click(); await g.page.waitForFunction(() => /Hint:/.test(document.querySelector(".turn-status").innerText)); check("hint", true, await g.page.locator(".turn-status").innerText());
    await g.ctx.close();
  }
  if (!only || only === "badges") {
    // A queen first, then a knight, bishop and rook fed at once, on both square colours.
    const g = await open(390, 700, true); await g.page.getByRole("button", { name: /Pass & Play/ }).tap(); await g.page.getByRole("button", { name: "Got it" }).tap();
    for (const s of ["e2", "e4", "d7", "d5", "e4", "d5", "d8", "d5", "b1", "c3"]) await g.sq(s); await g.page.waitForTimeout(500); await g.shot("badge-queen");
    for (const s of ["c8", "h3", "c3", "d5", "h3", "g2", "f1", "g2", "h7", "h5", "d1", "h5", "h8", "h5"]) await g.sq(s); await g.page.waitForTimeout(500); await g.shot("badges");
    const size = await g.page.evaluate(() => [...document.querySelectorAll(".piece-badge:has(.fed-badge)")].map((e) => { const b = e.getBoundingClientRect(), q = e.closest("[data-square]"), s = q.getBoundingClientRect(); return { at: q.dataset.square, px: Math.round(b.width), share: +(b.width * b.height / s.width / s.height).toFixed(2), inside: b.right <= s.right + 1 && b.bottom <= s.bottom + 1 }; }));
    check("three badges, at least 18 px, on under a fifth of the square", size.length === 3 && size.every((b) => b.px >= 18 && b.share < 0.2 && b.inside), JSON.stringify(size)); await g.ctx.close();
  }
  if (!only || only === "resign") for (const [mode, side] of [["bot", "White"], ["bot", "Black"], ["pass", "first"]]) {
    const g = await open(390, 700, true); if (mode === "bot") await start(g, "Easy", side); else { await g.page.getByRole("button", { name: /Pass & Play/ }).tap(); const go = g.page.getByRole("button", { name: "Start game" }); if (await go.count()) await go.tap(); const ok = g.page.getByRole("button", { name: "Got it" }); if (await ok.count()) await ok.tap(); }
    await g.page.waitForFunction(() => document.querySelector(".movable-square")); await g.page.getByRole("button", { name: "Resign", exact: true }).first().tap(); await g.page.waitForTimeout(300); await g.page.locator(".modal-dialog [data-autofocus]").tap();
    const why = await g.page.locator("[data-why]").innerText(); check(`resign, ${mode} ${side}`, mode === "bot" ? why.startsWith("You resigned") : /^White resigned/.test(why), `${await g.page.locator(".modal-dialog h2").innerText()} | ${why}`); await g.page.waitForTimeout(300); await g.shot(`resign-${mode}-${side}`); await g.ctx.close();
  }
  if (!only || only === "sideways") for (const [w, h] of [[812, 375], [667, 375]]) {
    const g = await open(w, h, true); await g.shot("home");
    const inView = (name) => g.page.getByRole("button", { name }).evaluate((e) => { const r = e.getBoundingClientRect(), y = Math.min(innerHeight - 1, r.bottom - 2); return r.top >= 0 && r.bottom <= innerHeight && e.contains(document.elementFromPoint(r.left + r.width / 2, y)); });
    check(`sideways home ${w}: every button in view`, await inView(/Play a Bot/) && await inView(/Pass & Play/) && await inView(/How to play/));
    await g.page.getByRole("button", { name: /Play a Bot/ }).tap(); await g.page.waitForTimeout(300); await g.shot("setup"); check(`sideways setup ${w}: Start game in view`, await inView("Start game")); check(`sideways setup ${w}: opens at the top`, await g.page.locator(".modal-dialog").evaluate((e) => e.scrollTop === 0 && e.getBoundingClientRect().top >= 0)); check(`sideways setup ${w}: nothing hidden below`, await g.page.locator(".modal-dialog").evaluate((e) => e.scrollHeight <= e.clientHeight + 1));
    await g.page.getByRole("button", { name: "Start game" }).tap(); const ok = g.page.getByRole("button", { name: "Got it" }); if (await ok.count()) await ok.tap();
    await g.page.waitForFunction(() => document.querySelector(".movable-square")); await g.page.evaluate(() => document.querySelector(".movable-square").click()); await g.page.evaluate(() => document.querySelector(".legal-square").click()); await g.page.waitForTimeout(800);
    await g.page.getByRole("button", { name: "Return home" }).tap(); await g.page.waitForTimeout(500); await g.shot("continue"); check(`sideways home ${w}: Continue and the rest in view`, await inView(/Continue/) && await inView(/Play a Bot/) && await inView(/Pass & Play/) && await inView(/How to play/));
    await g.fits(`sideways ${w}`); await g.ctx.close();
  }
  if (!only || only === "sideways") { const g = await open(700, 390, true); await g.shot("home"); await start(g, "Easy"); await g.page.waitForTimeout(400); await g.shot("game"); await g.fits("sideways"); await g.ctx.close(); }
  if (!only || only === "levels") for (const level of ["Easy", "Casual", "Medium", "Hard", "Expert"]) {
    // A full game by touch: the test's side plays loose captures-first moves until it's over.
    const g = await open(390, 700, true); await start(g, level); let slow = 0, turns = 0, spawns = 0;
    while (turns < 160) {
      const t = Date.now(); await g.page.waitForFunction(() => document.querySelector(".movable-square") || document.querySelector("[data-why]")); slow = Math.max(slow, turns ? Date.now() - t : 0);
      if (await g.page.locator("[data-why]").count()) break;
      const pick = await g.page.evaluate(() => { const all = [...document.querySelectorAll(".movable-square")].map((e) => e.dataset.square); const fed = all.filter((s) => document.querySelector(`[data-square="${s}"].fed-square`)); const list = fed.length && Math.random() < 0.6 ? fed : all; return list[Math.floor(Math.random() * list.length)]; });
      await g.sq(pick); if (await g.page.locator("[data-spawn]").count() && Math.random() < 0.6) { await g.hit("[data-spawn]"); spawns += 1; }
      const to = await g.page.evaluate(() => { const l = [...document.querySelectorAll(".legal-square")]; const c = l.filter((e) => e.classList.contains("capture-square")); const p = (c.length ? c : l); return p[Math.floor(Math.random() * p.length)]?.dataset.square; });
      if (!to) { await g.page.keyboard.press("Escape"); continue; }
      await g.sq(to); const q = g.page.locator("[data-promotion=queen]"); if (await q.count()) await q.tap(); turns += 1; await g.page.waitForTimeout(60);
    }
    const end = await g.page.locator(".modal-dialog").innerText().catch(() => "no ending"); await g.page.waitForTimeout(500); await g.shot(`end-${level}`);
    check(`${level}: a whole game`, /attack|draw|Neither|no legal/.test(end), `${turns} turns, ${spawns} spawn choices, slowest reply ${slow} ms | ${end.replace(/\s+/g, " ").slice(0, 330)}`); await g.ctx.close();
  }
} finally { await close(); }
console.log(bad ? `${bad} failed` : "all good"); process.exitCode = bad ? 1 : 0;
