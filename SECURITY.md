# Security

Only the [latest release](https://github.com/HappyScripterDev/Tune/releases/latest) gets fixes.

## Report a problem

Please do not write about it in public first. Open the [Security tab](https://github.com/HappyScripterDev/Tune/security) and choose **Report a vulnerability**. Only the maintainer can read it. If the button is missing, open an issue that says you found a security problem, without any details, and wait for an answer.

Useful to know: the version, the steps, and what an attacker could do.

Tune is a hobby project. There is no bounty and no guaranteed response time.

## How Tune protects you

- Context isolation is on and Node is off in every window. The interface gets a short list of functions and nothing else.
- Every call from the interface is checked in the main process.
- The YouTube player runs in its own window, apart from the interface and your files.
- Passwords are stored as salted scrypt hashes.
- Releases are built by GitHub Actions, and updates come only from this repository.

The installers are not signed. That is a known limit.
