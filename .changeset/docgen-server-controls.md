---
'@storybook/react-native': minor
---

Add the experimental `features.docgenServer` flag. When it is on and the channel server runs (the `websockets` option), the channel server loads the project's presets with Storybook's `experimental_loadStorybook` and runs Storybook's open services, including `core/docgen`. The on-device Controls panel then builds its rows from that server-side docgen, so props show up without `babel-plugin-react-docgen-typescript`, and the server extracts a component again when its source files change. Off by default; nothing changes unless the flag is set.
