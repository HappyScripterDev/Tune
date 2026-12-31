# Features

## Finding your way

Everything works with the mouse or the keyboard. The logo in the top left corner leads back to the home page.

| Key | Action |
| --- | --- |
| <kbd>↑</kbd> <kbd>↓</kbd> | Browse |
| <kbd>Enter</kbd> | Open, play |
| <kbd>Esc</kbd> | Back |
| <kbd>Space</kbd> | Pause and play |
| <kbd>←</kbd> <kbd>→</kbd> | Seek |
| <kbd>Ctrl</kbd> <kbd>K</kbd> | Search |
| <kbd>Ctrl</kbd> <kbd>F</kbd> | Filter the open list |
| <kbd>Ctrl</kbd> <kbd>1</kbd> to <kbd>4</kbd> | Home, Playlists, Albums, Files |
| <kbd>Ctrl</kbd> <kbd>V</kbd> | Open a copied music link or a link shared from Tune |
| <kbd>K</kbd> | Sound desk |
| <kbd>L</kbd> | Karaoke |
| <kbd>F</kbd> | Full screen |
| <kbd>Alt</kbd> <kbd>↑</kbd> <kbd>↓</kbd> | Move a song in a playlist |
| <kbd>Del</kbd> | Remove a song from a playlist |

## Music sources

- **YouTube:** search and recommendations through YouTube Music, playback in the official YouTube player. Without Premium, YouTube may show ads there. Tune does not block them.
- **Spotify:** import by link, without an account. Tune looks up each song on YouTube when you play it for the first time. Spotify shows at most 100 songs of a playlist.
- **SoundCloud:** by link only, because their search needs paid access. From a profile, Tune reads the songs the SoundCloud widget loads first (10 in our test).
- **Your files:** mp3, m4a, flac, ogg, opus and wav. Add folders under Settings, Library.

Imported playlists look for new songs at every start and then every six hours. Tune never deletes songs from them, and songs you removed stay removed.

## Sharing

The share button in a list or in the now playing view copies a link. The menu of a song, playlist, mixtape or album has it too. Whoever has Tune opens the link in the browser with one click, or copies it and presses <kbd>Ctrl</kbd> <kbd>V</kbd> in Tune. They hear the songs at once and can save the list as their own playlist. It is a copy: later changes on your side do not reach them.

The list itself sits in the link, so nothing is uploaded. A link holds about 150 songs. For a longer playlist, Tune offers to save a file instead. Your own music files cannot be shared, and Tune tells you how many are left out.

The AppImage registers for these links only if your desktop integrates AppImages. If not, use <kbd>Ctrl</kbd> <kbd>V</kbd>.

## Lyrics

Lyrics come from [LRCLIB](https://lrclib.net). They light up word by word only where LRCLIB has real word timings, otherwise line by line. Size and timing can be changed under Settings, Lyrics.

## Mixtapes

The home page holds up to six mixtapes: two for your strongest genres, two for artists, one with songs that are new to you and one with favourites. They change every day. Under **More** you can save one as a playlist or shuffle it again.

## Sound desk

Tempo from ×0.5 to ×2, pitch by ±12 semitones, an equalizer with ten bands, and reverb. Double-click a scale to reset it. You can save your settings as a profile.

As soon as pitch, equalizer or reverb are on, Tune takes the sound of its own player window, processes it and plays the result. This adds 0.1 to 0.2 seconds of delay, which the lyrics make up for. Tune records nothing and listens to no microphone and no other program.

SoundCloud does not allow a different tempo. Pitch, equalizer and reverb work there too.

## Output device

Under Settings, Playback you choose the headphones or speakers for Tune. Other programs stay where they are. If you unplug the device, the music goes on through the system's device and comes back when you plug it in again.

YouTube's player only knows the system's device. For any other one, Tune takes the sound the way described above, so the same 0.1 to 0.2 seconds of delay apply.

## Transitions

| Kind | What happens |
| --- | --- |
| Off | The next song starts at once |
| Fade in | The next song gets louder slowly |
| One after another | The old song fades out, then the new one starts |
| Crossfade | Both songs play together for a moment |

The length goes from 1 to 12 seconds and starts at a crossfade of 5 seconds. If you skip a song yourself, the fade takes 1.2 seconds at most.

## Even loudness

Tune measures how loud each song is (ITU-R BS.1770) and brings it to −14 LUFS. Quiet songs are raised by 6 dB at most. A song is measured after about 40 seconds, so from the second time on it starts at the right level.

## Endless play and sleep timer

After the last song, Tune goes on with matching ones. The moon icon stops the music after 15, 30 or 60 minutes and fades it out during the last minute.

## Mini bar

If you minimise Tune while music plays, a small bar appears at the top of the screen with cover, like, previous, pause, next and the current line of the lyrics. Drag it anywhere. Near the top centre it snaps back into place.

## Windows taskbar

Rest the mouse on Tune in the taskbar while a song is loaded: the preview has buttons for previous, play and next.

## Recap

On 1 December, your year appears on the home page and stays until the end of January: minutes, top songs, top artists, and the songs as a playlist. It covers 1 December to 30 November. A song counts after 30 seconds.

## Accounts

An account keeps the library of one person on this PC apart from the others. It is not an online account. A forgotten password cannot be reset. See [Storage](STORAGE.md).

## Discord status

Not in this version. Until 1.0 everybody had to create an application on Discord first. It comes back with one application for everyone, so that a single switch is enough. If you entered your own application ID in 1.0, it keeps working.
