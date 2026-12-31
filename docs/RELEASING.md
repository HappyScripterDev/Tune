# Releasing

Every push to `main` that touches the app becomes a release. [`release.yml`](../.github/workflows/release.yml) does the work:

1. It picks the version. If the one in `package.json` is already out, the last number goes up by one. For a bigger step, change `version` yourself.
2. On Windows and Ubuntu it checks types, runs the tests, builds the packages and starts the result.
3. If all of that worked on both systems, it publishes the installer, the AppImage, the .deb and the two `latest*.yml` files that installed copies of Tune look at.
4. It installs an older build on both systems, lets it update itself to the new release and checks that the account is still there.

To write your own release notes, add `.github/notes/<version>.md` before you push. Otherwise GitHub lists the merged pull requests.

If one of the first two steps fails, nothing is published. Changes to docs or the website do not start a release.

Installed copies ask GitHub every 15 minutes. People see a button and decide themselves when to update.

## The website

[`pages.yml`](../.github/workflows/pages.yml) publishes the `website` folder after every change on `main`. It needs one click first: **Settings, Pages, Source: GitHub Actions**.

The page behind shared links is [`website/open`](../website/open).

## Discord

The status needs one application for everyone. Create it once at the [Discord developer portal](https://discord.com/developers/applications), call it Tune and put its application ID into [`src/shared/discord.ts`](../src/shared/discord.ts). The ID is public. While it is empty, Tune hides the setting.

To link a Discord server, put the invite code into `DISCORD` at the top of [`website/main.js`](../website/main.js). The buttons and the live member count appear by themselves. Use an invite that never expires.
