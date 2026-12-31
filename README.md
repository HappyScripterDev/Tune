# Tune

Musik-Player für Windows. Spielt Songs über YouTube und SoundCloud und Musikdateien vom eigenen PC. Für den privaten Gebrauch.

## Installieren

Unter [Releases](https://github.com/HappyScripterDev/Tune/releases/latest) die Datei `Tune-Setup-….exe` laden und doppelklicken. Tune startet danach von selbst und liegt auf dem Desktop und im Startmenü.

Bis Version 1.1 hieß die App Kulisse. Der Installer ersetzt sie, Playlists und Einstellungen bleiben.

Der Installer ist nicht signiert. Zeigt Windows „Der Computer wurde durch Windows geschützt“, auf „Weitere Informationen“ und „Trotzdem ausführen“ klicken.

## Konto

Beim ersten Start legst du ein Konto mit Nutzername, E-Mail und Passwort an. Es liegt nur auf diesem PC, nichts davon geht ins Internet. Gespeichert wird vom Passwort nur ein Hash (scrypt).

- Das erste Konto übernimmt Songs und Playlists, die schon da waren. Jedes weitere hat seine eigene Bibliothek.
- Ein vergessenes Passwort lässt sich nicht zurücksetzen. Dann hilft nur ein neues Konto.
- Auf einem anderen PC legst du ein neues Konto an. Playlists ziehen mit „Playlists sichern“ um.
- Das Konto trennt die Nutzer voneinander, verschlüsselt aber nichts. Wer Zugriff auf dein Windows-Konto hat, kommt an die Dateien.

## Updates

Tune fragt beim Start und danach alle 15 Minuten bei GitHub nach. Gibt es eine neue Version, steht oben „Neues Update verfügbar“. Ein Klick auf „Updaten“ lädt sie, installiert sie und startet Tune neu. Das geht ab Version 1.4, ältere Versionen musst du einmal von Hand ersetzen.

### Eine neue Version veröffentlichen

Änderungen auf den Branch `main` hochladen:

```powershell
git add -A
```

```powershell
git commit -m "Was sich geändert hat"
```

```powershell
git push
```

Den Rest macht GitHub (`.github/workflows/release.yml`): testen, Installer bauen, veröffentlichen. Den Stand siehst du auf GitHub unter „Actions“. Die Versionsnummer zählt dabei von selbst hoch. Für einen größeren Sprung `version` in `package.json` ändern. Schlägt ein Test fehl, wird nichts veröffentlicht. Änderungen nur an der README lösen kein Update aus.

## Mixtapes

Auf der Startseite liegen Mixtapes aus dem, was du likest und hörst: zu deinen zwei stärksten Musikrichtungen, zu zwei Künstlern, neue Songs und ein Lieblingsmix. Danach folgen einzelne Vorschläge. Sie werden jeden Tag neu gemischt. Über „Mehr“ lässt sich ein Mixtape als Playlist speichern oder sofort neu mischen.

Die Musikrichtung eines Künstlers fragt Tune bei Apples freier Musiksuche ab und schickt dafür nur den Künstlernamen. Ähnliche Songs kommen von YouTube Music.

## Selbst bauen

Nötig ist Node.js 24 oder neuer.

```powershell
npm install
```

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | App zum Entwickeln starten |
| `npm test` | Tests für Warteschlange, Lyrics, Import, Speicher, Klang, Übergänge, Lautheit, Rückblick, Discord, Konto und Mixtapes |
| `npm run typecheck` | Typen prüfen |
| `npm run installer` | Setup-Datei in `dist` bauen |

## Bedienung

Alles geht mit Maus oder Tastatur. Die Tasten stehen in der App unter Einstellungen. Ein kopierter Musiklink öffnet mit Strg+V den Import. Das Logo oben links führt zur Startseite.

Beim Start stehen das letzte Lied, die Stelle und die Warteschlange wieder da. Abgespielt wird erst, wenn du auf Abspielen drückst.

Nach dem letzten Titel spielt Tune mit passenden Songs weiter. Das Mond-Symbol schaltet die Musik nach 15, 30 oder 60 Minuten aus, in der letzten Minute wird sie leiser. Taste L oder das Untertitel-Symbol öffnet die Karaoke-Ansicht.

## Klang

Taste K oder das Regler-Symbol öffnet das Klang-Pult: Tempo (×0,5 bis ×2), Tonhöhe (±12 Halbtöne), Equalizer mit zehn Bändern und Hall. Doppelklick auf eine Skala setzt sie zurück. „Tempo mit Tonhöhe koppeln“ verhält sich wie ein Plattenspieler.

Sobald Tonhöhe, Equalizer oder Hall aktiv sind, holt sich die Oberfläche den Ton des eigenen Player-Fensters, bearbeitet ihn und gibt ihn aus. Das Original ist so lange stumm. Der Ton kommt dadurch etwa 0,1 bis 0,2 Sekunden später, die Lyrics gleichen das aus. Tune speichert dabei nichts und hört weder Mikrofon noch andere Programme mit. Steht alles auf neutral, läuft das Original unverändert.

SoundCloud lässt kein anderes Tempo zu. Tonhöhe, Equalizer und Hall gehen auch dort.

Oben im Klang-Pult liegen die Profile. „Profil speichern“ merkt sich die aktuelle Einstellung unter einem Namen, der Papierkorb löscht das gewählte Profil.

## Gleiche Lautstärke

Tune misst beim Hören die Lautheit jedes Titels (nach ITU-R BS.1770) und gleicht sie auf −14 LUFS an. Leise Titel werden um höchstens 6 dB angehoben. Nach etwa 40 Sekunden ist ein Titel gemessen, beim nächsten Mal stimmt die Lautstärke von Anfang an. Steht der Regler auf voll, lassen sich leise Titel nicht weiter anheben.

## Übergänge

Unten im Klang-Pult steht, wie ein Titel in den nächsten übergeht. Die Länge geht von 1 bis 12 Sekunden, voreingestellt ist Überblenden mit 5 Sekunden.

| Art | Was passiert |
| --- | --- |
| Aus | Der nächste Titel startet sofort |
| Einblenden | Der nächste Titel wird langsam lauter |
| Nacheinander | Der alte Titel wird leiser, danach kommt der neue |
| Überblenden | Beide Titel laufen kurz gleichzeitig |

Wer selbst weiterschaltet, bekommt höchstens 1,2 Sekunden Blende. Während beide Titel laufen, gelten Tempo, Tonhöhe, Equalizer und Hall für beide. Ist „Für alle Titel behalten“ aus und gerade Tempo, Tonhöhe oder Hall verstellt, folgt der nächste Titel ohne Überblenden, sonst würde sich der alte am Ende hörbar verändern.

## Bewegung

Tune zeigt alle Animationen, auch wenn sie in Windows ausgeschaltet sind. Weniger Bewegung gibt es in den Einstellungen unter „Bewegung reduzieren“.

## Leiste beim Minimieren

Läuft ein Titel und du minimierst Tune, erscheint oben am Bildschirm eine kleine Leiste mit Cover, Gefällt mir, Zurück, Pause und Weiter. Ein Klick auf den Titel öffnet das Fenster wieder. Gibt es Lyrics mit Zeiten, steht die aktuelle Zeile darunter.

Mit gedrückter Maustaste lässt sich die Leiste verschieben, sie bleibt dann dort. Nahe der Mitte oben rastet sie wieder ein. Abschalten geht in den Einstellungen.

## Rückblick

Am 1. Dezember jedes Jahres liegt der Rückblick auf der Startseite und bleibt bis Ende Januar: gehörte Minuten, meistgehörte Songs und Künstler, dazu die Songs als Playlist. Er reicht vom 1. Dezember des Vorjahres bis zum 30. November. Gezählt wird ab Version 1.3, ein Titel zählt nach 30 Sekunden.

## Playlists sichern und aktuell halten

In den Einstellungen speichert „Playlists sichern“ alle Playlists und Lieblingssongs in eine Datei. Beim Laden kommt nur dazu, was fehlt. Eigene Musikdateien stecken nicht darin, auf einem anderen PC spielen diese Einträge nicht.

Importierte Playlists von YouTube, Spotify und SoundCloud holen neue Titel beim Start und alle sechs Stunden nach. Tune löscht dabei nichts, und selbst gelöschte Titel kommen nicht wieder. Bei Spotify sieht Tune nur die ersten 100 Titel, neue Songs weiter hinten fehlen. Playlists, die vor 1.3 importiert wurden, müssen dafür neu importiert werden.

## Discord-Status

Am Anfang aus. Discord verlangt dafür eine eigene Anwendung:

1. In den Einstellungen „Discord-Status“ einschalten und „Discord-Seite öffnen“ drücken.
2. Dort eine Anwendung mit dem Namen Tune anlegen.
3. Die Anwendungs-ID („Application ID“) kopieren und in Tune einfügen.

Solange Musik läuft, gehen Titel, Künstler, Album und Cover-Adresse an das Discord-Programm auf diesem PC.

## Woher die Musik kommt

- **YouTube:** Suche und Empfehlungen über YouTube Music, Wiedergabe im offiziellen YouTube-Player. Ohne Premium kann YouTube dort Werbung zeigen. Tune blockiert sie nicht. Wird die App von einem Testwerkzeug wie Playwright ferngesteuert, liefert YouTube nur etwa die erste Minute eines Songs. Lange Wiedergabe darum ohne Fernsteuerung prüfen.
- **Spotify:** nur Import per Link, ohne Konto. Tune sucht den Song beim ersten Abspielen auf YouTube. Von einer Playlist liefert Spotify höchstens 100 Titel.
- **SoundCloud:** nur per Link. Die Suche braucht dort einen bezahlten Zugang. Von einem Profil liest Tune nur die Titel, die das SoundCloud-Widget zuerst lädt (im Test 10).
- **Eigene Dateien:** mp3, m4a, flac, ogg, opus, wav.
- **Lyrics:** von LRCLIB. Wort für Wort nur, wenn dort echte Wortzeiten stehen.

YouTube erlaubt Player, die im Hintergrund laufen, nicht. YouTube kann die Wiedergabe jederzeit ändern oder sperren. Dann ist nur `src/main/music/youtube.ts` und `src/renderer/player/main.ts` betroffen.

## Wo deine Daten liegen

In `%APPDATA%\kulisse` (noch der alte Name), in der Datei `library.json`, dazu eine Sicherung `library.json.bak`. Lied und Warteschlange vom letzten Mal stehen in `session.json`, die Konten in `accounts.json`. Weitere Konten haben einen Unterordner in `konten`. Beim Deinstallieren bleibt alles erhalten.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/main` | Hauptprozess: Musikquellen, Speicher, Dateien, Lyrics |
| `src/main/music` | austauschbare Musikquellen, Schnittstelle in `source.ts` |
| `src/renderer/src` | Oberfläche |
| `src/renderer/src/sound` | Klangkette: Tonhöhe, Equalizer, Hall |
| `src/renderer/player` | unsichtbares Fenster, das die Musik spielt, mit zwei Decks für die Übergänge |
| `src/renderer/bar` | Leiste beim Minimieren |
| `src/shared` | Warteschlange, Lyrics-Zeiten, Link-Erkennung |
