---
'@storybook/react-native': minor
---

Add the experimental `features.docgenServer` flag. When it is on and the channel server runs (the `websockets` option), the channel server loads the project's presets with Storybook's `experimental_loadStorybook` and runs Storybook's open services, including `core/docgen`. The on-device Controls panel then builds its rows from that server-side docgen, so props show up without `babel-plugin-react-docgen-typescript`, and the server extracts a component again when its source files change.

Like Storybook's dev server, the channel server also keeps the story index current: it watches the story files, updates its index and emits `STORY_INDEX_INVALIDATED` when one is added, changed or removed, and docgen extracts the affected components again. With the flag on, the device takes its story index from the channel server's `/index.json` (which then serves that index, as do the MCP tools), takes it again on each `STORY_INDEX_INVALIDATED`, and reconciles it with the stories in its bundle. When the channel server can't be reached, the device lists the stories in its bundle.

The services run in a child process the channel server starts (the hub), so the bundler's process doesn't load Storybook's server or hold the TypeScript program docgen builds. The hub stops with the bundler, and when it stops the devices fall back to the story argTypes and the channel server to the index it builds itself. Docgen uses the project's own TypeScript: 6 or older, or 7.1 or newer, whose native compiler reads the same props faster and in less memory (TypeScript 7.0 has no API Storybook can use). `typescript.docgenSpecifier` in `main` points docgen at another TypeScript than the project's `typescript`. When docgen can't read types, the hub says so when it starts.

Off by default; nothing changes unless the flag is set.
