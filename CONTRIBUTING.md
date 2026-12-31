# Contributing

Thanks for helping. You do not have to write code: a clear bug report or a translation helps just as much.

## Report a bug or suggest something

Use the [forms](https://github.com/HappyScripterDev/Tune/issues/new/choose). Look through the open issues first, someone may have been faster. Security problems go [here](SECURITY.md) instead.

## Change the code

1. For anything bigger than a fix, open an issue first, so we agree before you spend an evening on it.
2. Fork the repository and create a branch.
3. `npm install`, then `npm run dev`. To keep your own library out of it, set `KULISSE_DATA` to an empty folder.
4. Before you open the pull request:

   ```sh
   npm run typecheck
   npm test
   npm run build
   npm run smoke
   ```

5. Add screenshots or a short video if something looks or moves differently.

GitHub runs the same checks on Windows and Linux.

## What to keep in mind

- **Security:** the interface runs without access to Node. It only gets the functions in `src/preload`, and `src/main/ipc.ts` checks every value that arrives.
- **Logic goes into `src/shared`** where it can be tested without a window. New logic comes with a test.
- **Data from outside is never trusted.** Files, links and answers from services go through the checks in `src/shared/validate.ts` or their own parser.
- **Texts live in `i18n.ts`**, in English and German. If you speak only one of them, say so in the pull request.
- **Motion** uses `transform` and `opacity`, reacts to being interrupted, and has a calm version for people who reduce motion.
- **Comments** explain why, in English, in one line if possible.

## What we will not add

Downloads, ad blocking, ways around copy protection, tracking, and code or designs copied from other players.

## License of contributions

Tune has no license yet. By opening a pull request you allow the project to use your change and to put it under the license that is chosen later.

Be kind to each other. The [Code of Conduct](CODE_OF_CONDUCT.md) applies everywhere in this project.
