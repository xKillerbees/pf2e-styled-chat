# PF2e Styled Chat

Themes for chat messages in the Pathfinder 2e system for Foundry VTT (v13 and v14).

![All the themes](screenshots/themes.png)

## Themes

- **Player Colours** (default): parchment, with the header in the colour of the character's player. **Player Colours, Night** is the same on a dark page.
- **To match [PF2e Styled Character Sheet](https://github.com/xKillerbees/pf2e-styled-character-sheet):** Gilded, Crimson, Arcane, Verdant, Frost, Obsidian, Parchment, Rulebook, Marble.
- **More:** Stained Glass, Wax Seal, Field Journal, High Contrast.
- **Inspired by [PF2e Dorako UI](https://github.com/Dorako/pf2e-dorako-ui):** Baldur's Gate (Brown and Blue), Foundry Dusk, Discord (Dark and Light), Crusade (its Wrath of the Righteous palette) and Exile (Path of Exile). Its two D&D 5e themes are close to the two Player Colours themes here.

Enemies can have a theme of their own:

![The opposition in Crimson](screenshots/opposition.png)

## Settings

All are per user and apply at once, without a reload. **Don't like it?** Set *Chat theme* to *None (standard Foundry look)* and your chat goes back to normal. Nobody else's changes.

| Setting | What it does |
| --- | --- |
| Chat theme | One of the themes above, or *None* for the standard Foundry and PF2e look |
| Opposition theme | A different theme for enemies: hostile tokens, or actors in the opposition alliance if there is no token. Secret dispositions are never given away |
| Player colours | Fill the header, show a thin edge, or whatever suits the theme |
| Colour traits by kind | Traditions, energy types, actions and so on get their own colours |
| Highlight degrees of success | Tints a check's total and frames criticals. Results the GM has hidden stay hidden |
| Compact messages | Smaller portraits and tighter spacing |

## Performance

The styling is plain CSS, limited to chat messages, with no blurs, filters or animations. A script sets a few attributes on each message as it is drawn. It has no timers or observers, and never writes to the world.

## With Dorako UI

Set both of Dorako UI's chat message themes to "No theme", or the two will clash. You will get a reminder if they are on.

## Development

`node test/preview.mjs <pf2e system dir> <playwright-core dir> <chromium>` renders sample messages in every theme, checks them (including text contrast) and rewrites `screenshots/`. It approximates Foundry's own CSS, so also look at changes in a real world. `tools/package.sh` builds the release zip.

## Credits

The default theme's look, and the palettes of the themes listed as inspired by it, come from [PF2e Dorako UI](https://github.com/Dorako/pf2e-dorako-ui), copyright (c) 2022 Dorako, MIT licensed. Its art is not included. Baldur's Gate, Discord, Foundry and the other names belong to their owners, who have nothing to do with this module. Cinzel is under the SIL Open Font License (`fonts/OFL-Cinzel.txt`). The module is MIT licensed.
