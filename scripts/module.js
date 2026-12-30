/**
 * PF2e Styled Chat
 *
 * styles/chat.css does the styling. This script's only job is to put on each message, as
 * it is rendered, what CSS cannot work out: the theme, whose colour to use, and the
 * result of a check. There are no observers or timers, nothing is measured, and no
 * document is ever written to.
 *
 * Core fires `renderChatMessageHTML` from inside ChatMessage#renderHTML, and PF2e adds the
 * speaker's portrait and the author's name after that returns. Neither exists yet here.
 */

const MODULE_ID = "pf2e-styled-chat";
const I18N = "PF2E_STYLED_CHAT";

/** Themes in menu order. Each needs a block in chat.css and a name in lang/en.json. */
export const THEME_GROUPS = {
  main: ["classic", "nightfall"],
  sheetDark: ["gilded", "crimson", "arcane", "verdant", "frost", "obsidian"],
  sheetLight: ["parchment", "rulebook", "marble"],
  extra: ["stainedglass", "waxseal", "journal", "contrast"],
  dorako: ["bgbrown", "bgblue", "foundry2", "discorddark", "discordlight", "crusade", "exile"],
};
const THEMES = Object.values(THEME_GROUPS).flat();
const DEFAULT_THEME = "classic";
/** The opposition theme that means "no different from everyone else". */
const SAME = "same";
/** The theme that means the message is left as Foundry and PF2e made it. */
const NO_THEME = "none";

/** Themes designed around a header filled with the player's colour. */
const BAND_THEMES = new Set(["classic", "nightfall", "stainedglass"]);

const FALLBACK_COLOUR = "#6b5b4b";
const DEGREES = ["criticalSuccess", "success", "failure", "criticalFailure"];
const DEGREE_SELECTOR = DEGREES.map((d) => `.degree-of-success .${d}`).join(",");

/** Attributes shared by every message, worked out when a setting changes and not per message. */
const look = {
  standard: { theme: DEFAULT_THEME, band: "player" },
  opposition: { theme: DEFAULT_THEME, band: "player" },
  flags: "",
  outcomes: true,
};

function readSettings() {
  const get = (key) => game.settings.get(MODULE_ID, key);
  const mode = get("playerColour");
  // Null for no theme.
  const resolve = (theme) => {
    if (theme === NO_THEME) return null;
    if (!THEMES.includes(theme)) theme = DEFAULT_THEME;
    const fill = mode === "band" || (mode === "auto" && BAND_THEMES.has(theme));
    return { theme, band: fill ? "player" : "theme" };
  };
  look.standard = resolve(get("theme"));
  const opposition = get("oppositionTheme");
  look.opposition = opposition === NO_THEME || THEMES.includes(opposition) ? resolve(opposition) : look.standard;
  look.flags = ["traits", "compact"].filter(get).join(" ");
  look.outcomes = get("outcomes");
}

/* -------------------------------------------- */

/** The player a character belongs to: whoever has it assigned, or else explicitly owns it. */
export function playerOf(actor) {
  if (!actor) return null;
  const players = game.users.filter((u) => !u.isGM);
  return (
    players.find((u) => u.character?.id === actor.id) ??
    players.find((u) => actor.ownership?.[u.id] === CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER) ??
    null
  );
}

const inks = new Map();

/** Whether light or dark text reads better on a colour. The light text has a shadow, so it is favoured. */
export function inkFor(css) {
  let ink = inks.get(css);
  if (!ink) {
    const channels = [1, 3, 5].map((i) => {
      const c = parseInt(css.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    ink = luminance > 0.3 ? "dark" : "light";
    inks.set(css, ink);
  }
  return ink;
}

/** The degree of success shown in a message, provided this user is allowed to see it. */
function visibleOutcome(message, html) {
  if (!message.isRoll || !message.isContentVisible) return null;
  const node = html.querySelector(DEGREE_SELECTOR);
  if (!node) return null;
  const hidden = node.closest("[data-visibility]");
  if (hidden && hidden.dataset.visibility !== "all" && !game.user.isGM) return null;
  return DEGREES.find((d) => node.classList.contains(d)) ?? null;
}

/**
 * Whether a message comes from the party's enemies. A token's disposition decides, as the GM
 * may have changed it from what the actor's alliance implies. A secret disposition counts as
 * not opposed, so that the theme never gives it away.
 */
export function isOpposition(message) {
  const actor = message.speakerActor;
  if (!actor) return false;
  const disposition = message.token?.disposition;
  if (disposition !== undefined) return disposition === CONST.TOKEN_DISPOSITIONS.HOSTILE;
  return actor.alliance === "opposition";
}

/** Messages other modules draw as banners rather than as messages. */
function isBanner(message) {
  const flags = message.flags ?? {};
  return !!(
    flags["narrator-tools"] ||
    flags["monks-little-details"]?.roundmarker ||
    flags["monks-combat-details"]?.roundmarker
  );
}

/** Takes everything this module adds off a message. */
function removeLook(html) {
  for (const key of ["pcsTheme", "pcsBand", "pcsInk", "pcsFlags", "pcsOutcome"]) delete html.dataset[key];
  html.style.removeProperty("--pcs-player");
  html.querySelector(".pcs-avatar")?.remove();
}

/** Puts the current look on a message. Safe to repeat, which is how settings apply live. */
function applyLook(message, html) {
  if (isBanner(message)) return;
  const current = isOpposition(message) ? look.opposition : look.standard;
  if (!current) return removeLook(html);
  const data = html.dataset;
  const colour = String((playerOf(message.speakerActor) ?? message.author)?.color?.css ?? FALLBACK_COLOUR);
  html.style.setProperty("--pcs-player", colour);
  data.pcsTheme = current.theme;
  data.pcsBand = current.band;
  data.pcsInk = inkFor(colour);
  data.pcsFlags = look.flags;
  const outcome = look.outcomes ? visibleOutcome(message, html) : null;
  if (outcome) data.pcsOutcome = outcome;
  else delete data.pcsOutcome;
  addAvatar(message, html);
}

/** PF2e gives messages from a character a portrait. The rest get their author's avatar. */
function addAvatar(message, html) {
  if (!message.isContentVisible) return;
  const isOOC = message.style === CONST.CHAT_MESSAGE_STYLES.OOC;
  if (message.speakerActor && !isOOC) return;
  const src = message.author?.avatar;
  if (!src || src === CONST.DEFAULT_TOKEN) return;
  const header = html.querySelector(".message-header");
  if (!header || header.querySelector(".portrait")) return;
  const portrait = document.createElement("div");
  portrait.className = "portrait pcs-avatar";
  const img = document.createElement("img");
  img.decoding = "async";
  img.alt = "";
  img.src = src;
  portrait.append(img);
  header.prepend(portrait);
}

/** Re-applies the look to messages already on screen, including those in detached windows. */
function refresh() {
  readSettings();
  const documents = new Set([document]);
  for (const app of foundry.applications.instances?.values() ?? []) {
    if (app.element?.ownerDocument) documents.add(app.element.ownerDocument);
  }
  for (const doc of documents) {
    for (const html of doc.querySelectorAll(".chat-message[data-message-id]")) {
      const message = game.messages.get(html.dataset.messageId);
      if (message) applyLook(message, html);
    }
  }
}

/* -------------------------------------------- */

Hooks.once("init", () => {
  const label = (path) => `${I18N}.${path}`;
  const register = (key, type, fallback, extra = {}) =>
    game.settings.register(MODULE_ID, key, {
      name: label(`settings.${key}.name`),
      hint: label(`settings.${key}.hint`),
      scope: "client",
      config: true,
      type,
      default: fallback,
      onChange: refresh,
      ...extra,
    });

  const themes = {
    [NO_THEME]: label("settings.theme.none"),
    ...Object.fromEntries(THEMES.map((slug) => [slug, label(`themes.${slug}`)])),
  };
  register("theme", String, DEFAULT_THEME, { choices: themes });
  register("oppositionTheme", String, SAME, {
    choices: { [SAME]: label("settings.oppositionTheme.same"), ...themes },
  });
  register("playerColour", String, "auto", {
    choices: Object.fromEntries(["auto", "band", "accent"].map((m) => [m, label(`settings.playerColour.${m}`)])),
  });
  register("traits", Boolean, true);
  register("outcomes", Boolean, true);
  register("compact", Boolean, false);
  readSettings();
});

Hooks.on("renderChatMessageHTML", applyLook);

Hooks.on("updateUser", (_user, changes) => {
  if ("color" in changes || "character" in changes) refresh();
});

/** Lists the themes under headings, which the setting's plain list of choices cannot express. */
Hooks.on("renderSettingsConfig", (_app, element) => {
  const root = element instanceof HTMLElement ? element : element?.[0];
  for (const key of ["theme", "oppositionTheme"]) {
    const select = root?.querySelector(`select[name="${MODULE_ID}.${key}"]`);
    if (select && !select.querySelector("optgroup")) groupThemes(select);
  }
});

function groupThemes(select) {
  const options = new Map([...select.options].map((o) => [o.value, o]));
  const selected = select.value;
  for (const [group, slugs] of Object.entries(THEME_GROUPS)) {
    const optgroup = document.createElement("optgroup");
    optgroup.label = game.i18n.localize(`${I18N}.groups.${group}`);
    optgroup.append(...slugs.map((slug) => options.get(slug)).filter(Boolean));
    select.append(optgroup);
  }
  select.value = selected;
}

Hooks.once("ready", () => {
  if (!game.modules.get("pf2e-dorako-ui")?.active) return;
  if (!look.standard && !look.opposition) return;
  const themed = ["standard", "opposition"].some((kind) => {
    const key = `theme.chat-message-${kind}-theme`;
    if (!game.settings.settings.has(`pf2e-dorako-ui.${key}`)) return false;
    return game.settings.get("pf2e-dorako-ui", key) !== "no-theme";
  });
  if (themed) ui.notifications.warn(game.i18n.localize(`${I18N}.dorako`));
});
