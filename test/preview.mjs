/**
 * Renders sample messages with the real module script, the real stylesheet and the real PF2e
 * stylesheet, checks them, and writes screenshots/. Foundry itself is not involved: its own
 * chat rules are approximated in CORE, and `game` is a stub.
 *
 *   node test/preview.mjs <pf2e system dir> <playwright-core dir> <chromium>
 */
import http from "node:http";
import { readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
const [pf2e, pw, exe] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)(path.resolve(pw));
const root = path.resolve(import.meta.dirname, "..");

// The system registers these from a script (register-fonts.ts), not from its stylesheet.
const face = (name, file, weight) => `@font-face{font-family:"${name}";font-weight:${weight};src:url("/pf2e/fonts/${file}.woff2")}`;
const FONTS = [
  ...[500, 600, 700].map((w) => face("Eczar", `eczar-v16-latin-ext_latin-${w}`, w)),
  ...[500, 600].map((w) => face("Gelasio", `gelasio-v9-latin-ext_latin-${w}`, w)),
  face("La Belle Aurore", "la-belle-aurore-v16-latin-regular", 400),
].join("");
const CORE = `@layer core, system;
@layer core {
  *{box-sizing:border-box} body{margin:0;background:#15131c;font:14px/1.4 Signika,Roboto,sans-serif;font-size:16px}
  :root{--font-size-10:.625rem;--font-size-12:.75rem;--font-size-14:.875rem;--font-size-16:1rem;--font-size-18:1.125rem;
    --color-text-primary:#191813;--color-cool-4:#302831;--color-light-1:#f7f3e8;--spacer-1:1px;--spacer-2:2px;--spacer-3:3px;--spacer-4:4px;--spacer-5:5px}
  .flexrow{display:flex;flex-wrap:wrap} .flexrow>*{flex:1} .flexcol{display:flex;flex-direction:column}
  img{border:1px solid #000;max-width:100%} button{width:100%;min-height:28px;border:1px solid #777;cursor:pointer} button,button i{color:#191813}
  .chat-log{width:292px;display:flex;flex-direction:column;gap:7px;padding:8px;margin:0;list-style:none}
  .chat-message{padding:8px;margin:0;font-size:14px;color:#111;background:#ddd;border:2px solid #777;border-radius:6px}
  .message-header{line-height:20px} .message-metadata{flex:0 0 auto;text-align:right;font-size:12px}
  .whisper-to{flex:0 0 100%;font-size:12px} .flavor-text{flex:0 0 100%}
  .dice-roll{text-align:center} .dice-formula,.dice-total{margin:0 0 5px;padding:3px;border:1px solid #999;line-height:24px}
  .dice-tooltip{display:none} h3,h4{margin:0}
}
.chat-log{width:292px}`;

const tag = (t, cls = "") => `<span class="tag ${cls}" data-trait="${t}" data-slug="${t}">${t}</span>`;
const msg = (id, alias, body, { flavor = "", cls = "", whisper = "", time = "Now" } = {}) => ({ id, html: `
<li class="chat-message message flexcol ${cls}" data-message-id="${id}" style="border-color:#e00000">
 <header class="message-header flexrow"><h4 class="message-sender">${alias}</h4>
 <span class="message-metadata"><time class="message-timestamp">${time}</time><a class="message-delete">✕</a></span>
 ${whisper && `<span class="whisper-to">To: ${whisper}</span>`}${flavor && `<span class="flavor-text">${flavor}</span>`}</header>
 <div class="message-content">${body}</div></li>` });
const result = (deg, text, gm) => `<div class="target-dc-result"><div class="target-dc">Target: Ogre Warrior (AC 17)</div>
 <div class="result degree-of-success"${gm ? ' data-visibility="gm"' : ""}>Result: <span class="${deg}">${text}</span> by +12</div></div>`;
const strike = (deg, text, gm) => `<h4 class="action"><strong>Melee Strike: Bo Staff</strong> <span class="action-glyph">1</span></h4>${result(deg, text, gm)}
 <div class="tags traits">${tag("attack")}<hr class="vr">${tag("monk", "tag_alt")}${tag("parry", "tag_alt")}</div><hr>
 <div class="tags modifiers"><span class="tag tag_transparent" data-slug="str">Strength +4</span><span class="tag tag_transparent" data-slug="p">Expert +9</span></div>`;
const roll = (t) => `<div class="dice-roll"><div class="dice-result"><div class="dice-formula">1d20 + 13</div><h4 class="dice-total">${t}</h4></div></div>
 <div class="message-buttons horizontal"><button class="success">Damage</button><button class="critical-success">Critical</button></div>`;
const card = `<div class="pf2e chat-card item-card"><header class="card-header flexrow"><img src="/pf2e/icons/default-icons/spell.svg">
 <h3>Perfect Strike <span class="action-glyph">R</span></h3><h4 class="rank">Focus 5</h4><section class="tags paizo-style">${["primal", "focus", "fortune", "concentrate"].map((t) => tag(t)).join("")}</section></header>
 <section class="card-content"><p><strong>Trigger</strong> You miss a Strike with an unarmed attack.</p><hr><p>You call upon insight from your training to recover accuracy. Reroll the missed attack roll and keep the new result.</p></section>
 <footer><span>Base: 2nd</span><span>Heightened: +3</span></footer></div>`;
// The system's undo button, and the small ones PF2e Toolbelt puts on a total: outside the usual containers.
const undo = `<section class="damage-taken"><span class="statements">Ogre Warrior takes 19 damage.</span><button type="button" class="revert-damage"><i>↺</i></button></section>`;
const small = `<div class="pf2e-toolbelt-merge-buttons" style="position:absolute;right:1px;bottom:1px;display:flex">${["+", "⇄"].map((t) => `<button style="width:1.4rem;height:1.4rem;min-height:0;padding:0;font-size:.75rem"><i>${t}</i></button>`).join("")}</div>`;
const damage = `<section class="dice-roll damage-roll"><div class="dice-result"><div class="dice-formula"><span class="instance color damage fire">2d6 fire</span> + <span class="instance color damage bludgeoning">1d8+4 bludgeoning</span></div>
 <h4 class="dice-total" style="position:relative"><span class="total">19</span><div class="instances">(<span class="damage instance color fire">9</span> + <span class="damage instance color bludgeoning">10</span>)</div>${small}</h4></div></section>
 <section class="damage-application"><button><span class="label">Damage</span></button><button><span class="label">Half</span></button><button><img src="/pf2e/icons/damage/double.svg"><span class="label">Double</span></button></section>${undo}`;
const samples = [
  msg("ooc", "Robert", "<p>Wall of Stone can bridge the gap. The wall is up to 120 feet long and the gorge is about 85 feet wide, so the stone stays.</p>", { time: "1d 10h ago" }),
  msg("card", "Lotus Leaf-Flower", card),
  msg("crit", "Lotus Leaf-Flower", roll(33), { flavor: strike("criticalSuccess", "Critical Hit") }),
  msg("dmg", "Lotus Leaf-Flower", damage, { flavor: `<h4 class="action"><strong>Damage Roll: Bo Staff</strong></h4>` }),
  msg("hidden", "Ogre Warrior With A Very Long Name", roll(9), { flavor: strike("criticalFailure", "Critical Miss", true) }),
  msg("wh", "Robert", "<p>You notice the door is ajar.</p>", { cls: "whisper", whisper: "Sam" }),
];
const page0 = `<!doctype html><meta charset=utf8><base href="/"><style>${CORE}${FONTS}</style><style>@import url("/pf2e/styles/pf2e.css") layer(system);</style>
<link rel=stylesheet href="/styles/chat.css"><body class="system-pf2e theme-dark"><ol class="chat-log themed theme-light">${samples.map((s) => s.html).join("")}</ol>
<div id=outside><div class="chat-message"></div><h4 class="message-sender">x</h4><button>y</button></div>`;

const avatar = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#bbb"/><circle cx="20" cy="15" r="8" fill="#555"/><ellipse cx="20" cy="38" rx="14" ry="13" fill="#555"/></svg>`;
const types = { ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2" };
const server = http.createServer(async (q, r) => {
  const p = decodeURIComponent(q.url.split("?")[0]);
  if (p === "/") return r.setHeader("content-type", "text/html"), r.end(page0);
  if (p === "/avatar.svg") return r.setHeader("content-type", "image/svg+xml"), r.end(avatar);
  if (p.startsWith("/systems/pf2e/")) return r.writeHead(302, { location: p.slice(8) }), r.end();
  const f = p.startsWith("/pf2e/") ? path.join(path.resolve(pf2e), p.slice(6)) : path.join(root, p);
  try { await stat(f); r.setHeader("content-type", types[path.extname(f)] ?? "application/octet-stream"); r.end(await readFile(f)); }
  catch { r.statusCode = 404; r.end(); }
}).listen(0);
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: exe });
const fails = [];
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) fails.push(what); };

async function open(isGM) {
  const page = await browser.newPage({ viewport: { width: 310, height: 900 }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => fails.push(`page error: ${e}`));
  await page.goto(url);
  await page.evaluate(async (isGM) => {
    const hooks = {}, values = {}, defs = new Map();
    const add = (n, f) => (hooks[n] ??= []).push(f);
    window.call = (n, ...a) => (hooks[n] ?? []).forEach((f) => f(...a));
    window.Hooks = { on: add, once: add };
    window.CONST = { TOKEN_DISPOSITIONS: { SECRET: -2, HOSTILE: -1, NEUTRAL: 0, FRIENDLY: 1 }, CHAT_MESSAGE_STYLES: { OTHER: 0, OOC: 1, IC: 2 }, DEFAULT_TOKEN: "icons/svg/mystery-man.svg", DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } };
    window.foundry = { applications: { instances: new Map() } };
    const lotus = { id: "lotus", alliance: "party", ownership: { p1: 3 } }, ogre = { id: "ogre", alliance: "opposition", ownership: {} };
    const gm = { id: "gm", name: "Robert", isGM: true, avatar: "avatar.svg", color: { css: "#dd0000" } };
    const p1 = { id: "p1", name: "Sam", isGM: false, avatar: "avatar.svg", color: { css: "#2e9b1f" }, character: null };
    const m = (id, speakerActor, style, isRoll) => ({ id, author: gm, speakerActor, style, isRoll, isContentVisible: true, flags: {} });
    const messages = [m("ooc", null, 1), m("card", lotus, 0), m("crit", lotus, 0, true), m("dmg", lotus, 0, true), m("hidden", ogre, 0, true), m("wh", null, 1)];
    window.game = {
      user: isGM ? gm : p1, users: [gm, p1], messages: new Map(messages.map((x) => [x.id, x])), modules: new Map(), i18n: { localize: (s) => s },
      settings: { settings: defs, register: (_n, k, d) => (defs.set(k, d), (values[k] = d.default)), get: (_n, k) => values[k], set: (_n, k, v) => ((values[k] = v), defs.get(k).onChange(v)) },
    };
    window.mod = await import("/scripts/module.js");
    call("init"); call("ready");
    for (const x of messages) {
      const html = document.querySelector(`[data-message-id="${x.id}"]`);
      call("renderChatMessageHTML", x, html);
      if (x.speakerActor) { // what PF2e does once core's hook has returned
        const header = html.querySelector(".message-header");
        header.insertAdjacentHTML("afterbegin", `<div class="portrait actor-image"><img src="/avatar.svg" style="transform:scale(1)"></div>`);
        header.classList.add("with-image");
        header.insertAdjacentHTML("beforeend", `<span class="user">${x.author.name}</span>`);
      }
    }
    await document.fonts.ready;
  }, isGM);
  return page;
}

const gm = await open(true);
const slugs = await gm.evaluate(() => Object.values(mod.THEME_GROUPS).flat());
const lang = JSON.parse(await readFile(path.join(root, "lang/en.json"), "utf8")).PF2E_STYLED_CHAT;
check(slugs.every((s) => lang.themes[s]) && slugs.length === Object.keys(lang.themes).length, "every theme is named");
const css = await readFile(path.join(root, "styles/chat.css"), "utf8");
check(slugs.slice(1).every((s) => css.includes(`.chat-message[data-pcs-theme="${s}"] {`)), "every theme has a block");

// Contrast of real text on the real page, in every theme.
const contrast = () => gm.evaluate(() => {
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
  const over = (t, b) => { const a = t[3] / 255; return [0, 1, 2].map((i) => t[i] * a + b[i] * (1 - a)); };
  const lum = (c) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const out = [];
  const li = document.querySelector(".chat-message"), solid = getComputedStyle(li).getPropertyValue("--pcs-solid");
  const probe = document.createElement("i"); li.append(probe); probe.style.color = "var(--pcs-solid)";
  const paper = rgba(getComputedStyle(probe).color); probe.remove();
  for (const s of [".message-content p", ".card-header h3", ".card-header h4", "footer span", ".tag", ".target-dc", ".criticalSuccess", ".criticalFailure", ".damage.fire", ".damage.bludgeoning", ".message-buttons button", ".damage-taken button i", ".dice-total button i", ".dice-total", ".card-content p"])
    for (const el of document.querySelectorAll(".chat-message " + s)) {
      const chain = []; for (let e = el; e && !e.matches(".chat-message"); e = e.parentElement) chain.unshift(rgba(getComputedStyle(e).backgroundColor));
      const bg = chain.reduce((b, t) => over(t, b), paper), fg = over(rgba(getComputedStyle(el).color), bg);
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x); const r = (a + 0.05) / (b + 0.05);
      if (r < 4.5) out.push(`${s} "${el.textContent.trim().slice(0, 14)}" ${r.toFixed(2)}`);
    }
  return [...new Set(out)];
});

const shots = [];
for (const slug of slugs) {
  await gm.evaluate((s) => game.settings.set("", "theme", s), slug);
  await gm.evaluate(() => document.fonts.ready);
  const low = await contrast();
  check(!low.length, `${slug}: text contrast ${low.join("; ")}`);
  const overflow = await gm.evaluate(() => [...document.querySelectorAll(".chat-message")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.dataset.messageId));
  check(!overflow.length, `${slug}: nothing overflows ${overflow}`);
  await gm.addStyleTag({ content: `.gallery :is([data-message-id=dmg],[data-message-id=hidden]){display:none!important}` });
  await gm.evaluate(() => document.querySelector(".chat-log").classList.add("gallery"));
  shots.push([slug, await gm.locator(".chat-log").screenshot()]);
  await gm.evaluate(() => document.querySelector(".chat-log").classList.remove("gallery"));
}
await gm.evaluate(() => game.settings.set("", "theme", "classic"));
const data = (page, id) => page.evaluate((id) => ({ ...document.querySelector(`[data-message-id="${id}"]`).dataset, colour: document.querySelector(`[data-message-id="${id}"]`).style.getPropertyValue("--pcs-player") }), id);
check((await data(gm, "ooc")).colour === "#dd0000", "out-of-character message uses its author's colour");
check((await data(gm, "card")).colour === "#2e9b1f", "a character's message uses their player's colour");
check((await data(gm, "hidden")).colour === "#dd0000", "an NPC's message uses the GM's colour");
check((await data(gm, "hidden")).pcsOutcome === "criticalFailure", "GM sees a hidden result highlighted");
check(await gm.locator('[data-message-id="ooc"] .pcs-avatar').count() === 1 && await gm.locator('[data-message-id="card"] .portrait').count() === 1, "one portrait each");
check(await gm.evaluate(() => {
  const own = [...document.styleSheets].find((x) => x.href?.endsWith("/styles/chat.css"));
  const rules = [...own.cssRules].filter((x) => x.selectorText);
  return rules.length > 30 && rules.every((x) => !document.querySelector(`#outside :is(${x.selectorText.replace(/::before/g, "")})`) && /^\.chat-message(\[data-pcs-|:is\(\s*\[data-pcs-)/.test(x.selectorText));
}), "every rule is limited to themed chat messages");
check(await gm.evaluate(() => document.fonts.check('600 16px Eczar') && [...document.fonts].some((f) => /Eczar/.test(f.family) && f.status === "loaded")), "the system's own fonts loaded in this preview");

const themeOf = (id, disposition) => gm.evaluate(([id, d]) => {
  const x = game.messages.get(id), html = document.querySelector(`[data-message-id="${id}"]`);
  x.token = d === undefined ? null : { disposition: d };
  call("renderChatMessageHTML", x, html);
  return `${html.dataset.pcsTheme}/${html.dataset.pcsBand}`;
}, [id, disposition]);
check((await themeOf("hidden")) === "classic/player", "by default the opposition looks like everyone else");
await gm.evaluate(() => game.settings.set("", "oppositionTheme", "crimson"));
check((await themeOf("hidden")) === "crimson/theme" && (await themeOf("hidden", -1)) === "crimson/theme", "the opposition can have its own theme");
check((await themeOf("card")) === "classic/player" && (await themeOf("ooc")) === "classic/player", "the party and players keep theirs");
check((await themeOf("hidden", -2)) === "classic/player", "a secret disposition is not given away");
check((await themeOf("hidden", 1)) === "classic/player", "a token the GM made friendly is not opposition");
await themeOf("hidden");
await writeFile(path.join(root, "screenshots/opposition.png"), await gm.locator(".chat-log").screenshot());
const grouped = await gm.evaluate(() => {
  const root = document.createElement("div");
  for (const key of ["theme", "oppositionTheme"]) {
    const s = document.createElement("select"); s.name = `pf2e-styled-chat.${key}`;
    for (const v of Object.keys(game.settings.settings.get(key).choices)) s.add(new Option(v, v));
    s.value = game.settings.get("", key); root.append(s);
  }
  call("renderSettingsConfig", {}, root);
  return [...root.children].map((s) => `${s.value}:${s.querySelectorAll("optgroup").length}:${s.options.length}`).join(" ");
});
check(grouped === `classic:5:${slugs.length + 1} crimson:5:${slugs.length + 2}`, `settings menus are grouped and keep their value (${grouped})`);
await gm.evaluate(() => game.settings.set("", "oppositionTheme", "same"));

// With no theme, a message must be exactly as it was before this module touched it.
const traces = () => gm.evaluate(() => [...document.querySelectorAll(".chat-message")].filter((e) => Object.keys(e.dataset).some((k) => k.startsWith("pcs")) || e.style.getPropertyValue("--pcs-player") || e.querySelector(".pcs-avatar")).length);
const themed = await traces();
await gm.evaluate(() => game.settings.set("", "theme", "none"));
check(themed > 0 && (await traces()) === 0, "None leaves nothing of this module on any message");
check((await themeOf("card")) === "undefined/undefined", "None applies to new messages");
await gm.evaluate(() => game.settings.set("", "oppositionTheme", "crimson"));
check((await themeOf("hidden")) === "crimson/theme" && (await themeOf("card")) === "undefined/undefined", "None can be used for the party alone");
await gm.evaluate(() => { game.settings.set("", "theme", "classic"); game.settings.set("", "oppositionTheme", "none"); });
check((await themeOf("hidden")) === "undefined/undefined" && (await themeOf("card")) === "classic/player", "or for the opposition alone");
await gm.evaluate(() => game.settings.set("", "oppositionTheme", "same"));
check((await traces()) === themed && (await gm.locator('[data-message-id="ooc"] .pcs-avatar').count()) === 1, "and a theme can be put back");

const cost = await gm.evaluate(() => {
  const x = game.messages.get("crit"), html = document.querySelector('[data-message-id="crit"]'), t = performance.now();
  for (let i = 0; i < 20000; i++) call("renderChatMessageHTML", x, html);
  return (performance.now() - t) / 20;
});
console.log(`      hook cost: ${cost.toFixed(1)} µs per message`);

await gm.evaluate(() => game.settings.set("", "compact", true));
shots.push(["compact", await gm.locator(".chat-log").screenshot()]);
await gm.evaluate(() => { game.settings.set("", "compact", false); game.settings.set("", "theme", "gilded"); game.settings.set("", "playerColour", "band"); });
shots.push(["gilded, filled header", await gm.locator(".chat-log").screenshot()]);

const player = await open(false);
check(!("pcsOutcome" in (await data(player, "hidden"))), "a hidden result is not given away to a player");
check((await data(player, "crit")).pcsOutcome === "criticalSuccess", "a visible result is highlighted for a player");

await writeFile(path.join(root, "screenshots/classic.png"), shots[0][1]);
shots.splice(slugs.length); // leave the option shots out of the gallery
const sheet = await browser.newPage({ viewport: { width: 1590, height: 900 } });
const cell = ([n, b]) => `<figure><figcaption>${lang.themes[n] ?? n}</figcaption><img src="data:image/png;base64,${b.toString("base64")}"></figure>`;
await sheet.setContent(`<style>body{margin:0;padding:10px;background:#15131c;color:#ddd;font:600 15px sans-serif;display:grid;grid-template-columns:repeat(5,1fr);gap:10px}figure{margin:0}img{width:100%}</style>${shots.map(cell).join("")}`);
await sheet.screenshot({ path: path.join(root, "screenshots/themes.png"), fullPage: true });
await browser.close(); server.close();
console.log(fails.length ? `\n${fails.length} failed` : "\nall passed"); process.exit(fails.length ? 1 : 0);
