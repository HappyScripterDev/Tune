# Privacy

There is no Tune server, no telemetry and no crash reporting. Your account, likes, playlists and listening history are files on your computer.

Tune talks to these services:

| Service | What it gets | When |
| --- | --- | --- |
| YouTube and YouTube Music | Your search words, the songs you play, and the songs Tune asks recommendations for | Search, playback, home page, mixtapes, endless play, opening shared links |
| SoundCloud | The links you paste and the songs you play | Import and playback of SoundCloud songs |
| Spotify | The links you paste | Import and refresh of Spotify playlists |
| LRCLIB | Title, artist, album and length of the song | When lyrics are loaded |
| Apple Music search | Artist names | To learn their genre for mixtapes. Turn mixtapes off and it stops |
| GitHub | A request for the latest version | At the start and every 15 minutes |
| The Discord app on your PC | Title, artist, album and cover address | Only if you turned the Discord status on |

A link you share contains the title of the list and its songs, nothing about you. Browsers do not send this part of the address to any server. Whoever has the link can read it.

Like every website, these services also see your IP address. YouTube's player is YouTube's own code and may store cookies inside Tune. The [YouTube terms](https://www.youtube.com/t/terms) and [Google's privacy policy](https://policies.google.com/privacy) apply to it.

## Your password

Tune stores a salted scrypt hash, never the password. The account separates people from each other. It does not encrypt anything: whoever can open your files on this computer can read your library.

## The website

The website sets no cookies. Your browser asks GitHub for the star and download numbers, and Discord for the member count once a Discord server is linked. The hosting is GitHub Pages.
