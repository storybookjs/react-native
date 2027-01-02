---
'@storybook/react-native': minor
---

Add a built-in Toolbars panel for globals. Global types with a `toolbar` config, which add toolbar menus to Storybook on the web, are now listed in the panel on the device, so you can switch a global such as a theme or a locale for every story. Each value shows as a radio option with its `title` and `right` label, a `type: 'reset'` item adds a reset button, and a toolbar whose global is set by the story's `globals` is shown as locked.

The panel appears when your preview (or an addon's preview) defines a global type with a `toolbar`, so there is nothing to install. Hide it for a story with `parameters.toolbars.disable`, or turn it off with `features: { ondeviceToolbars: false }` in `.rnstorybook/main.ts`.
