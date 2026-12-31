# FAQ

**Does Tune cost anything?**
No.

**Do I need YouTube Premium or a Spotify account?**
No. Without Premium, YouTube may show ads in its player.

**Does YouTube allow this?**
YouTube's terms do not allow players that run in the background, so you use Tune at your own risk. YouTube can change or block playback at any time.

**Can Tune download songs or block ads?**
No, and pull requests for either will be declined.

**Windows warns me about the installer.**
It is not signed, because a certificate costs money every year. Choose **More info**, then **Run anyway**. Releases are built by [GitHub Actions](https://github.com/HappyScripterDev/Tune/actions) from the code in this repository.

**I forgot my password.**
Nobody can reset it. Create a new account. If you saved your playlists as a file, you can load them there.

**A song does not play.**
Some videos may only be played on youtube.com. Choose another version from the search.

**The lyrics are missing or late.**
They come from [LRCLIB](https://lrclib.net), where anyone can add them. You can shift the timing under Settings, Lyrics.

**A shared link does nothing.**
The browser asks once whether it may open Tune. If it does not ask, copy the link and press <kbd>Ctrl</kbd> <kbd>V</kbd> in Tune.

**The animations are missing.**
Check **Reduce motion** under Settings, Appearance.

## Linux

**The AppImage does not start.**
Many distributions need FUSE 2 for AppImages. On Ubuntu 24.04 and newer, the package is called `libfuse2t64`. Ubuntu 24.04 also restricts the sandbox that Electron uses, so take the `.deb` there.

**What is missing on Linux?**
Autostart. Tune runs through XWayland when you start it from the menu, because Wayland does not let programs choose where the mini bar goes.

**What has been tested?**
GitHub Actions starts the built app, the AppImage and the installed .deb on Ubuntu for every release. Sound output, the tray icon and the mini bar still need reports from real desktops.
