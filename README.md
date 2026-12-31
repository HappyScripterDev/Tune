<div align="center">

<img src="build/icon.png" width="112" alt="Tune logo">

# Tune

A desktop music player that puts your songs on a stage: big covers, lyrics that follow the singer, and light that moves with the bass.

[![CI](https://img.shields.io/github/actions/workflow/status/HappyScripterDev/Tune/release.yml?branch=main&label=build&color=0f7f8c)](https://github.com/HappyScripterDev/Tune/actions)
[![Release](https://img.shields.io/github/v/release/HappyScripterDev/Tune?color=0f7f8c)](https://github.com/HappyScripterDev/Tune/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/HappyScripterDev/Tune/total?color=0f7f8c)](https://github.com/HappyScripterDev/Tune/releases)
[![Stars](https://img.shields.io/github/stars/HappyScripterDev/Tune?color=0f7f8c)](https://github.com/HappyScripterDev/Tune/stargazers)
![Windows and Linux](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-0f7f8c)

[**Website**](https://happyscripterdev.github.io/Tune/) &nbsp;|&nbsp;
[**Download**](https://github.com/HappyScripterDev/Tune/releases/latest) &nbsp;|&nbsp;
[**Features**](docs/FEATURES.md) &nbsp;|&nbsp;
[**FAQ**](docs/FAQ.md) &nbsp;|&nbsp;
[**Discord**](https://discord.gg/mab6MHdvGv) &nbsp;|&nbsp;
[**Contribute**](CONTRIBUTING.md)

<img src=".github/assets/tune.webp" width="880" alt="Browsing mixtapes in Tune, opening one and reading the lyrics while it plays">

</div>

Tune searches YouTube Music, plays SoundCloud links and your own music files, and imports playlists from Spotify, SoundCloud and YouTube. You need no Premium and no Spotify account. Everything Tune knows about you stays on your computer.

| Lyrics | Sound desk |
| --- | --- |
| <img src=".github/assets/lyrics.webp" alt="Now playing with synced lyrics"> | <img src=".github/assets/sound.webp" alt="Sound desk with tempo, pitch, equalizer and transitions"> |
| Synced line by line, or word by word where LRCLIB has the timing. Press <kbd>L</kbd> for karaoke. | Tempo, pitch, ten equalizer bands, reverb and four kinds of transitions. Press <kbd>K</kbd>. |
| **A mixtape** | **Settings** |
| <img src=".github/assets/list.webp" alt="A mixtape opened as a list"> | <img src=".github/assets/settings.webp" alt="Settings, sorted into categories"> |
| Six new ones every day, built on your PC from what you like and play. | From interface size to lyrics timing. |

<sub>Songs, artists and covers in these pictures are made up.</sub>

## Features

- **Play:** search and recommendations from YouTube Music, SoundCloud links, and mp3, m4a, flac, ogg, opus and wav files
- **Import:** paste a playlist link with <kbd>Ctrl</kbd> <kbd>V</kbd>. Imported playlists look for new songs every six hours
- **Listen:** crossfade from 1 to 12 seconds, even loudness, endless play, sleep timer
- **Look:** colours and spotlights that follow the cover and the bass, cinema mode, your own background picture
- **Mini bar:** minimise Tune and a small bar with controls and the current lyrics line stays on top. Drag it anywhere
- **Share:** copy a link to a song, album or playlist. Anyone with Tune opens it with one click
- **Your headphones:** choose the output device just for Tune
- **Taskbar:** previous, play and next in the preview on Windows
- **Recap:** your listening year, ready every 1 December
- **Several people, one PC:** each account has its own library, stored locally
- **English and German**

Every feature is explained in [docs/FEATURES.md](docs/FEATURES.md).

## Install

### Windows 10 and 11

Download `Tune-Setup-….exe` from the [latest release](https://github.com/HappyScripterDev/Tune/releases/latest) and open it. The installer is not signed, so Windows may show a blue warning. Choose **More info**, then **Run anyway**.

### Linux (64 bit)

Ubuntu, Debian and relatives:

```sh
sudo apt install ./Tune-*.deb
```

Other distributions:

```sh
chmod +x Tune-*.AppImage
./Tune-*.AppImage
```

Linux support is young. Every release is built and started on Ubuntu by GitHub Actions, but it has seen few real desktops so far. [Tell us](https://github.com/HappyScripterDev/Tune/issues/new/choose) what works and what doesn't.

Tune checks for updates by itself and shows a button when there is a new version.

> [!IMPORTANT]
> YouTube's terms do not allow players that run in the background. Tune is a hobby project for private use, and you use it at your own risk. It plays through the official YouTube player, cannot download anything, bypasses no copy protection and does not block ads. YouTube can change or block playback at any time.

## Development

You need [Node.js](https://nodejs.org) 24 or newer.

```sh
git clone https://github.com/HappyScripterDev/Tune.git
cd Tune
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app with live reload |
| `npm test` | Unit tests |
| `npm run typecheck` | Check types |
| `npm run build` then `npm run smoke` | Start the built app with empty data and open every settings page |
| `npm run installer` | Windows installer in `dist` |
| `npm run installer:linux` | AppImage and .deb in `dist` (run it on Linux) |

Built with Electron, React, TypeScript, Vite, Tailwind, Zustand and Motion.

```text
src/main            Electron main process: storage, accounts, files, lyrics, updates
src/main/music      Music sources behind one interface (source.ts)
src/preload         The only functions the interface may call
src/renderer/src    Interface
src/renderer/player Hidden window that plays the music, with two decks for transitions
src/renderer/bar    Mini bar
src/shared          Logic without a window: queue, lyrics timing, links, mixtapes, validation
website             The website, plain HTML, CSS and JavaScript
```

## Docs

| | |
| --- | --- |
| [Features](docs/FEATURES.md) | What Tune can do, with all keys |
| [FAQ](docs/FAQ.md) | Common questions and known limits |
| [Privacy](docs/PRIVACY.md) | Which data goes where |
| [Storage](docs/STORAGE.md) | Files Tune writes, and how to move or delete them |
| [Translations](docs/TRANSLATIONS.md) | Add a language |
| [Releasing](docs/RELEASING.md) | How a new version gets out |

## Contributing

Bug reports, ideas, translations and code are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Please report security problems [privately](SECURITY.md).

## Thanks

[LRCLIB](https://lrclib.net) for the lyrics, [YouTube.js](https://github.com/LuanRT/YouTube.js) for talking to YouTube Music, [music-metadata](https://github.com/Borewit/music-metadata) for reading tags, and [Lucide](https://lucide.dev) for the icons. The layout idea of one big cover at a time comes from [Liner](https://github.com/tryliner/desktop). Tune shares no code or files with it.

## License

No license has been chosen yet, so all rights are reserved for now. You may read the code and use the released app.

Tune is not affiliated with YouTube, Google, Spotify, SoundCloud, Apple, Discord or LRCLIB.
