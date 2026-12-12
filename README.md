# 🎮 BLOCKMASTER

**Vier Welten. Unzählige Abenteuer. 30 Leben.**

BLOCKMASTER ist ein Block-Abenteuerspiel für den Browser: erkunden, Blöcke abbauen, Häuser bauen, gegen Gegner kämpfen – ohne festes Ende.

## Spielen

Das Spiel läuft direkt im Browser (Chrome, Edge, Firefox, Safari), ohne Installation und ohne Build-Schritt. Weil es JavaScript-Module nutzt, muss es über einen kleinen Webserver geöffnet werden (ein Doppelklick auf `index.html` reicht nicht):

```bash
python3 -m http.server 8000
```

Dann im Browser `http://localhost:8000` öffnen.

Alternativ: GitHub Pages für dieses Repository aktivieren (Settings → Pages → Branch wählen). Dann ist das Spiel unter einer festen Adresse spielbar und Freunde können direkt mitspielen.

## Was drin ist

| Aus der Spielidee | Umsetzung |
|---|---|
| Vier Welten | ❄️ Eiswelt (Berge, gefrorene Seen, Eisspitzen) · ⛏️ Höhlenwelt (riesige Höhlen, Lava, leuchtende Kristalle) · 🌲 Waldwelt (dichte Wälder, Dörfer) · 🌼 Wildwiesenwelt (Blumenwiesen, Seen). Jede Welt ist unendlich groß. |
| 30 Leben | 15 Herzen = 30 Lebenspunkte. Leben kommen langsam zurück, wenn man nicht getroffen wird. Heiltränke geben +10. |
| Kreativ- und Überlebensmodus | Kreativ: alle Blöcke, fliegen (F oder 2× Leertaste), unverwundbar. Überleben: 30 Leben, Gegner, man kann sterben. |
| Gegner | **Zombies** (auch unter Wasser) · **Skelette** (extrem schnell, schießen Pfeile; laufen sie in Metallschrott, entsteht Feuer) · **Dorfbewohner** (leben in Hütten, reden mit dir, schenken manchmal Münzen) · **Cryers** (Kristall-Spinnen mit 8 Beinen, laden eine Kristall-Schockwelle auf) |
| Unterwasserwelt | Unter Wasser laufen und schwimmen, Luftblasen-Anzeige, ohne Luft verliert man Leben, Zombies unter Wasser, Seegras. |
| Waffen & Inventar | Schwert, Dreizack (Nahkampf oder werfen – kommt zurück, unter Wasser stärker), Pistole (mit Munition), Spitzhacke. Inventar mit Rucksack und Schnellleiste. |
| Blockmaster-Münzen | Goldmünzen (1) und Kristallmünzen (5), versteckt in den Welten, in Schatztruhen und bei besiegten Gegnern. Shop (Taste E) für Tränke, Munition, Kristallschwert, Baumaterial. Spielwährung, kein echtes Geld. |
| Mit Freunden spielen | Jeder hat eine Spieler-ID (z. B. 7346-9281). Freund gibt die ID ein und betritt deine Welt. Ihr seht euch, baut gemeinsam, könnt chatten (T) und euch Münzen schenken. Freunde werden gespeichert. |
| Tag und Nacht | Sonne, Mond, Sterne, Wolken, Sonnenuntergang. Nachts kommen die Gegner heraus. Tageslänge einstellbar. |
| Spawns an verschiedenen Stellen | Neue Welten und Wiederbeleben setzen dich an einen zufälligen Ort. |
| Erfolge | 15 Erfolge, vom „Ersten Münzfund“ bis „BLOCKMASTER“. Die nächsten drei offenen Erfolge stehen mit Fortschrittsbalken rechts im Bild unter „Ziele“. |
| Einführung | Beim ersten Spielen führt eine Schritt-für-Schritt-Anleitung durch Laufen, Abbauen, Bauen, Münzen, Inventar und die Nacht (eigene Variante für den Kreativmodus). Überspringbar, in den Einstellungen neu startbar. |

## Steuerung

| Taste | Aktion |
|---|---|
| W A S D | Laufen |
| Maus | Umschauen |
| Leertaste | Springen / Schwimmen / Hochfliegen |
| Shift | Rennen / Runterfliegen |
| Linksklick | Abbauen / Angreifen / Schießen |
| Rechtsklick | Block setzen · Dreizack werfen · Trank trinken · Truhe öffnen · mit Dorfbewohnern reden |
| 1–9 / Mausrad | Gegenstand wählen |
| E | Inventar & Shop |
| F | Fliegen (Kreativmodus) |
| T | Chat (Mehrspieler) |
| H | Hilfe |
| Esc | Pause |

## Technik

- Reines HTML/CSS/JavaScript, 3D mit [three.js](https://threejs.org) (liegt in `vendor/`).
- Alle Texturen, Gegner-Modelle und Sounds werden im Code erzeugt – es gibt keine fremden Grafiken oder Sounddateien.
- Spielstand (Welten, Bauwerke, Münzen, Inventar, Erfolge) wird im Browser gespeichert (`localStorage`).
- Mehrspieler läuft direkt zwischen den Geräten (WebRTC über [PeerJS](https://peerjs.com)). Für den Verbindungsaufbau wird der öffentliche PeerJS-Server genutzt; übertragen werden nur Spielername, Position, Bauänderungen, Chat und Münzgeschenke. Gegner werden auf jedem Gerät getrennt berechnet.
- Gesteuert wird mit Maus und Tastatur. Touch-Steuerung für Tablets fehlt noch.

```
index.html      Oberfläche (Menüs, HUD)
style.css       Gestaltung
js/main.js      Spielablauf, Tag/Nacht, Kampf, Bauen, Speichern
js/world.js     Weltgenerierung der vier Welten, Chunks, Meshing
js/blocks.js    Blöcke, Item-Icons
js/textures.js  Texturpaket „Wolkenland“ (32×32, prozedural)
js/audio.js     Sounds: Samples + Synth-Rückfall, Musik
assets/sfx      Soundeffekte (MP3)
assets/music    Ambient-Musikloop
tools/          Texturvorschau, Sound-Generator
js/mobs.js      Zombies, Skelette, Dorfbewohner, Cryers
js/entities.js  Münzen, Partikel, Pfeile, Dreizack
js/player.js    Bewegung, Schwimmen, Luft, Leben
js/net.js       Mehrspieler
js/ui.js        Inventar, Shop, Erfolge, Einstellungen
js/tutorial.js  Einführung und Ziel-Anzeige
```

## Grafik & Sound: Paket „Wolkenland“

Alle Texturen und Klänge sind eigene Arbeit und werden aus Code erzeugt, ohne fremde Samples oder Bildvorlagen.

- **Texturen:** `js/textures.js` zeichnet beim Start 49 Kacheln mit 32×32 px aus eigenen Farbrampen. Eine Vorschau gibt es unter `tools/texture-preview.html`.
- **Sounds:** `python3 tools/make_sounds.py` (braucht numpy und ffmpeg) baut `assets/sfx/*.mp3` und `assets/music/ambient.mp3` neu. Abbau-, Bruch- und Schrittgeräusche hängen vom Material ab (Erde, Stein, Holz, Glas, Pflanze, Schnee, Sand). Fehlt eine Datei, spielt `js/audio.js` den alten Synth-Klang.
- **Musik:** ein ruhiger 64-Sekunden-Loop; die Lautstärke lässt sich unter Einstellungen → Musik regeln.

