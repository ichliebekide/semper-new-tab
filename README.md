# Semper New Tab

Firefox-Erweiterung, die den neuen Tab ersetzt: App-Kacheln, Suche, große Uhr, Wetter, Notizen, Erinnerungen, Fokusmodus mit Tagesaufgaben und Timer, eigene Hintergründe.

## Funktionen

- **App-Kacheln** – über das **+** am rechten Rand hinzufügen:
  - *Beliebt*: bekannte Seiten mit Markensymbol, Suchfeld, beliebige Adresse eintippen
  - *Eigene*: Adresse, Name, Symbol per URL oder Datei, Hintergrundfarbe, Zoom
  - *Firefox*: deine meistbesuchten Seiten
  - Kacheln per Drag & Drop sortieren, Links aus der Lesezeichenleiste direkt auf die Fläche ziehen, Stift = bearbeiten, × = entfernen (mit Rückgängig)
- **Kachel-Design** (Paletten-Button in der Leiste) – 12 Vorlagen (Klassisch, Neon, Regenbogen, Glas, Markenglühen, Cyber, Kristall, Traum, Glut, Wappen, Retro, Minimal) mit Live-Vorschau, oder alles selbst einstellen:
  - Form: Abgerundet (Radius frei), Eckig, Kreis, Squircle, Blatt, Tropfen, Blob, Sechseck, Achteck, Raute, Schild
  - Rahmen: Farbe, Verlauf oder Regenbogen; Breite, Deckkraft, drehende Animation
  - Leuchten: beim Darüberfahren, immer oder pulsierend – in Rahmenfarbe, Kachelfarbe oder eigener Farbe, Stärke regelbar
  - Hover: Anheben, Zoom, 3D-Kippen, Wackeln, Hüpfen, Drehen, Schweben; Glanz-Effekt, Schatten, Beschriftung
  - jede Kachel kann zusätzlich eine eigene Rahmenfarbe bekommen (Stift → „Eigene Rahmenfarbe“)
- **Suche** – nutzt die Firefox-Suchmaschine; links umschaltbar auf andere Suchmaschinen oder KI (Claude, ChatGPT, Perplexity, Le Chat). Adressen werden direkt geöffnet.
- **Linke Leiste** – Hilfe, Über, Einstellungen · Lesezeichen, Erinnerungen (mit Zähler für fällige), Notizen, Wetter (Open-Meteo, ohne API-Schlüssel), Fokusmodus, Hintergrund-Galerie
- **Uhr & Datum** – Klick auf die Uhr (oder Einstellungen → „Uhr anpassen“) öffnet das Uhr-Design mit Live-Vorschau:
  - 10 Vorlagen (Klassisch, Hauchdünn, Kräftig, Neon, Elegant, Terminal, Abendrot, Polarlicht, Plakat, Tinte)
  - Schrift: Standard, Serif, Monospace, Rund, Schmal, Slab, Plakativ, Handschrift, jede installierte Schrift per Name oder eine eigene Schriftdatei (TTF/OTF/WOFF/WOFF2); Schriftstärke, Größe, Zeichenabstand
  - Stil: Kontur (Linienstärke), gefüllt oder Farbverlauf; Farbe automatisch passend zum Hintergrund oder frei; Leuchten, Deckkraft, Schatten, blinkender Doppelpunkt
  - Position: oben links/rechts, über der Suche, zwischen Suche und Kacheln, unten links/Mitte/rechts, Abstand zum Rand – Suche und Kacheln rücken automatisch zur Seite
  - 24h/12h, Sekunden, Datum ein/aus mit 5 Formaten
- **Kürzlich geschlossen** unten rechts
- **Hintergründe** (Berg-Symbol in der Leiste) – eigenes Bild, Galerie, täglich neues Bild, einfarbig oder Verlauf mit 20 Farbfeldern und freier Farbwahl (bei hellen Farben wird die Schrift automatisch dunkel), Füllen/Strecken/…, Schatten, Einblenden
- **Einstellungen** – Allgemein (inkl. Sprache, Links zu Uhr- und Kachel-Design), Sicherung (Export/Import als JSON), Darstellung (jedes Element ein-/ausblendbar), Benachrichtigungen
- **Fokusmodus** (Alt+F) – nur Uhr, Begrüßung, Tagesaufgaben und 25/50/5-Minuten-Timer
- **Sprache:** Deutsch oder Englisch (Einstellungen → Allgemein → Sprache; „Automatisch“ folgt der Firefox-Sprache)
- Panels folgen dem hellen/dunklen Firefox-Design

Tastenkürzel: `/` oder `Strg+K` Suchfeld · `Esc` Panels schließen · `Alt+F` Fokusmodus

## Installieren

### Zum Ausprobieren (bis zum nächsten Firefox-Neustart)

1. In Firefox `about:debugging#/runtime/this-firefox` öffnen
2. **Temporäres Add-on laden …** → `manifest.json` aus diesem Ordner wählen
3. Neuen Tab öffnen. Firefox fragt einmal, ob die Erweiterung den neuen Tab übernehmen darf → **Änderungen behalten**

### Dauerhaft

Normale Firefox-Versionen installieren nur signierte Erweiterungen. Zwei Wege:

- **Selbst signieren (empfohlen):** Auf [addons.mozilla.org/developers](https://addons.mozilla.org/developers/) kostenlos anmelden, ZIP hochladen und *„Für mich selbst (nicht gelistet)“* wählen. Die signierte `.xpi` lässt sich dann ganz normal installieren. Mit `web-ext` geht das auch per Befehl:

  ```bash
  npx web-ext sign --channel=unlisted --api-key=… --api-secret=…
  ```

- **Firefox Developer Edition / Nightly / ESR:** In `about:config` `xpinstall.signatures.required` auf `false` setzen und die ZIP-Datei als `.xpi` installieren.

ZIP bauen (im Projektordner):

```bash
zip -r -FS ../semper-new-tab.zip manifest.json newtab.html background.js css js img icons _locales
```

### Als Startseite

Im Panel **Über** (Stern) steht die Adresse der Seite zum Kopieren. In den Firefox-Einstellungen unter *Startseite → Startseite und neue Fenster → Benutzerdefinierte Adressen* einfügen.

## Datenschutz

Alles wird lokal in `browser.storage.local` gespeichert. Externe Abrufe:

| Dienst | Wofür |
|---|---|
| api.open-meteo.com, geocoding-api.open-meteo.com | Wetter für den gewählten Ort |
| picsum.photos | Hintergrund-Galerie (Unsplash-Fotos) |
| cdn.jsdelivr.net (Simple Icons) | Markensymbole beim Hinzufügen bekannter Seiten |
| icons.duckduckgo.com | Favicons für sonstige Seiten |

## Entwicklung

`newtab.html` lässt sich auch ohne Firefox im Browser öffnen (z. B. `python3 -m http.server`): `js/shim.js` ersetzt dann den Erweiterungsspeicher durch `localStorage`. Lesezeichen, Kürzlich geschlossen, Firefox-Suchmaschinen und Benachrichtigungen gibt es nur in der echten Erweiterung.

Aufbau:

```
manifest.json      Manifest V3, ersetzt den neuen Tab
newtab.html        Seite
background.js      Alarme → Desktop-Benachrichtigungen (Erinnerungen, Timer)
css/style.css      Gestaltung
js/main.js         Start, Sichtbarkeit, Tastenkürzel
js/i18n.js         Übersetzungen (Deutsch → Englisch)
_locales/          Name & Beschreibung der Erweiterung (de/en)
js/store.js        Speicher + Standardeinstellungen + Backup
js/tiles.js        Kacheln, Symbole, Drag & Drop
js/addpanel.js     Panel „App hinzufügen“
js/search.js       Suche & Suchmaschinen
js/settings.js     Einstellungen
js/widgets.js      Hilfe, Über, Lesezeichen, Notizen, Erinnerungen
js/weather.js      Wetter
js/wallpaper.js    Hintergrund, Galerie, Tagesbild
js/clock.js        Uhr: Anzeige, Position, Schriftdatei
js/clockstyle.js   Uhr-Design: Standardwerte, Schriften, Vorlagen
js/clockpanel.js   Panel „Uhr anpassen“
js/focus.js        Fokusmodus, Tagesaufgaben, Timer
js/recent.js       Kürzlich geschlossen
img/default.svg    Standard-Hintergrund
```
