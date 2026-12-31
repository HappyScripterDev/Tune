# Storage

Everything is in one folder. It still carries the old name of the app.

| System | Folder |
| --- | --- |
| Windows | `%APPDATA%\kulisse` |
| Linux | `~/.config/kulisse` |

You can open it under Settings, Library.

| File | Content |
| --- | --- |
| `library.json` | Settings, likes, playlists, history, listening time, mixtapes, sound profiles |
| `library.json.bak` | The version before the last one |
| `session.json` | Last song, position and queue |
| `accounts.json` | Accounts with name, email and password hash |
| `konten/` | One folder for every further account |

Tune checks these files when it reads them. Entries it cannot understand are dropped, the rest stays.

## Move to another computer

Save your playlists under Settings, Library, and load the file on the other computer. Loading only adds what is missing. Songs from your own folders do not play there, because the file holds no music.

## Uninstall

Uninstalling keeps the folder, so nothing is lost if you come back. Delete it by hand if you want everything gone.
