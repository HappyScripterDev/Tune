# Translations

All texts of the app are in [`src/renderer/src/i18n.ts`](../src/renderer/src/i18n.ts). English has the same keys as German, and TypeScript reports every key that is missing.

To add a language:

1. Copy the `en` object in `i18n.ts`, name it after the [language code](https://en.wikipedia.org/wiki/List_of_ISO_639_language_codes) and translate the values. Keep the type `typeof de`.
2. Add the code where TypeScript complains: the language type in `src/shared/types.ts`, its check in `src/shared/validate.ts` and the choice in `SettingsView.tsx`.
3. The mini bar and the tray menu have a few texts of their own: `words` in `src/renderer/bar/main.tsx` and `TEXT` in `src/main/tray.ts`.
4. Run `npm run typecheck` and `npm test`, then `npm run dev` and look through every settings page. Long words may need a shorter translation.

Write the way you would tell a friend: short, no exclamation marks, no technical words. Say what a button does.
