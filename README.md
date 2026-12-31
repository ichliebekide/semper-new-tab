# Semper New Tab

A Firefox extension that replaces the new tab page: app tiles, search, a big clock, weather, notes, reminders, a focus mode with daily tasks and a timer, and custom backgrounds with animated effects, and a few small games. Available in English and German.

## Features

- **App tiles** – add them with the **+** on the right edge:
  - *Popular*: well-known sites with brand icons, a search field, or type any address
  - *Custom*: address, name, icon from a URL or file, background color, zoom
  - *Firefox*: your most visited sites
  - Reorder tiles by drag & drop, drag links from the bookmarks toolbar straight onto the page, pencil = edit, × = remove (with undo)
- **Tile design** (palette button in the toolbar) – 12 presets (Classic, Neon, Rainbow, Glass, Brand glow, Cyber, Crystal, Dream, Ember, Crest, Retro, Minimal) with a live preview, or set everything yourself:
  - Shape: rounded (free radius), square, circle, squircle, leaf, drop, blob, hexagon, octagon, diamond, shield
  - Frame: solid color, gradient or rainbow; width, opacity, rotating animation
  - Glow: on hover, always or pulsing – in the frame color, tile color or a custom color, adjustable strength
  - Hover: lift, zoom, 3D tilt, wiggle, bounce, spin, float; shine effect, shadow, labels
  - every tile can also get its own frame color (pencil → “Custom frame color”)
- **Search** – uses your Firefox search engine; switch to other engines or AI on the left (Claude, ChatGPT, Perplexity, Le Chat). Addresses open directly.
- **Left toolbar** – help, about, settings · bookmarks, reminders (with a counter for due ones), notes, weather (Open-Meteo, no API key), focus mode, background gallery
- **Clock & date** – click the clock (or Settings → “Customize clock”) to open the clock designer with a live preview:
  - 10 presets (Classic, Hairline, Bold, Neon, Elegant, Terminal, Sunset, Aurora, Poster, Ink)
  - Font: default, serif, monospace, rounded, condensed, slab, display, handwriting, any installed font by name, or your own font file (TTF/OTF/WOFF/WOFF2); weight, size, letter spacing
  - Style: outline (line width), solid or gradient; color automatically matched to the background or free choice; glow, opacity, shadow, blinking colon
  - Position: top left/right, above the search, between search and tiles, bottom left/center/right, distance from the edge – search and tiles move aside automatically
  - 24h/12h, seconds, date on/off in 5 formats
- **Recently closed** in the bottom right corner
- **Backgrounds** (mountain icon in the toolbar) – your own image, gallery, a new image every day, solid color or gradient with 20 swatches and a free color picker (text turns dark automatically on light colors), fill/stretch/…, shading, fade-in
- **Background effects** (in the backgrounds panel) – 14 animated effects on top of any image or color: starry sky, light jump, aurora, color mist, network, glyph rain, snow, rain, petals, fireflies, embers, fireworks, bubbles, waves – or “Live weather”, which follows your location
  - Amount, speed, size, opacity, automatic or custom colors; reacts to the mouse, optional sparks at the pointer
  - Pauses in hidden tabs and during games, 30 fps power saving option, still image when the system asks for reduced motion
- **Games** (controller in the toolbar) – five small original games with saved records: Star Pilot, Neon Snake, Crystal Breaker, Orbit Switch, Tile Pairs (uses the icons of your own tiles). Mouse or keyboard, `P` pause, `R` restart, `M` sound, `Esc` close
- **Settings** – General (incl. language, links to clock and tile design), Backup (export/import as JSON), Appearance (show or hide every element), Notifications
- **Focus mode** (Alt+F) – only the clock, a greeting, daily tasks and a 25/50/5-minute timer
- **Language:** English or German (Settings → General → Language; “Automatic” follows the Firefox language)
- Panels follow the light/dark Firefox theme

Keyboard shortcuts: `/` or `Ctrl+K` search field · `Esc` close panels · `Alt+F` focus mode

## Installation

### To try it out (until the next Firefox restart)

1. Open `about:debugging#/runtime/this-firefox` in Firefox
2. **Load Temporary Add-on…** → select `manifest.json` from this folder
3. Open a new tab. Firefox asks once whether the extension may take over the new tab page and the homepage → **Keep changes**

### Permanently

Regular Firefox releases only install signed extensions. Two ways:

- **Sign it yourself (recommended):** Sign up for free at [addons.mozilla.org/developers](https://addons.mozilla.org/developers/), upload the ZIP and choose *“On your own” (unlisted)*. The signed `.xpi` can then be installed normally. With `web-ext` this also works from the command line:

  ```bash
  npx web-ext sign --channel=unlisted --api-key=… --api-secret=…
  ```

- **Firefox Developer Edition / Nightly / ESR:** Set `xpinstall.signatures.required` to `false` in `about:config` and install the ZIP file as an `.xpi`.

Build the ZIP (in the project folder):

```bash
zip -r -FS ../semper-new-tab.zip manifest.json newtab.html background.js css js img icons _locales
```

### As your homepage

Semper New Tab also replaces the Firefox homepage, so it appears when Firefox starts. Firefox asks once whether to keep this change. If you declined, the **About** panel (star icon) shows the page address to copy: paste it in the Firefox settings under *Home → Homepage and new windows → Custom URLs*.

## Privacy

Everything is stored locally in `browser.storage.local`. External requests:

| Service | Used for |
|---|---|
| api.open-meteo.com, geocoding-api.open-meteo.com | Weather for the chosen location |
| picsum.photos | Background gallery (Unsplash photos) |
| cdn.jsdelivr.net (Simple Icons) | Brand icons when adding well-known sites |
| icons.duckduckgo.com | Favicons for other sites |

## Development

`newtab.html` also runs in a normal browser without Firefox (e.g. with `python3 -m http.server`): `js/shim.js` then replaces the extension storage with `localStorage`. Bookmarks, recently closed tabs, Firefox search engines and notifications only work in the real extension.

Structure:

```
manifest.json      Manifest V3, overrides the new tab page
newtab.html        The page
background.js      Alarms → desktop notifications (reminders, timer)
css/style.css      Styles
js/main.js         Startup, visibility, keyboard shortcuts
js/i18n.js         Translations (German → English)
_locales/          Extension name & description (de/en)
js/store.js        Storage, default settings, backup
js/tiles.js        Tiles, icons, drag & drop
js/tilestyle.js    Tile design: shapes, frames, glow, presets
js/stylepanel.js   “Tile design” panel
js/addpanel.js     “Add app” panel
js/search.js       Search & search engines
js/settings.js     Settings
js/widgets.js      Help, about, bookmarks, notes, reminders
js/weather.js      Weather
js/wallpaper.js    Background, gallery, daily image
js/effects.js      Background effects: drawing
js/fx.js           Background effects: page integration, picker
js/fxworker.js     Background effects: runs the drawing in its own thread
js/games.js        Games panel and shared game frame (pause, sound, records)
js/games/          One file per game, loaded on demand
js/clock.js        Clock: display, position, font file
js/clockstyle.js   Clock design: defaults, fonts, presets
js/clockpanel.js   “Customize clock” panel
js/focus.js        Focus mode, daily tasks, timer
js/recent.js       Recently closed
img/default.svg    Default background
```

## License

[MIT](LICENSE)
