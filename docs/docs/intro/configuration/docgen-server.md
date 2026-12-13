---
sidebar_position: 8
---

# Server-side docgen (experimental)

By default the Controls panel learns a component's props from `__docgenInfo`, which [`babel-plugin-react-docgen-typescript`](./cli-configuration.md) adds to your components while Metro bundles them. With the experimental `docgenServer` feature flag, the props come from Storybook's server-side docgen instead: the channel server reads them from your TypeScript source and sends them to the device.

- No Babel plugin is needed for controls, and the plugin's cost is gone from every bundle.
- When you change a component's props, the Controls panel follows without a reload.
- The device lists the stories from the same story index the server reads docgen from, and it follows new, renamed and removed story files while Metro runs.

## Turning it on

Set the `docgenServer` [feature flag](./feature-flags.md) in `main.ts`:

```ts
// .rnstorybook/main.ts
import type { StorybookConfig } from '@storybook/react-native';

const main: StorybookConfig = {
  stories: ['../components/**/*.stories.?(ts|tsx|js|jsx)'],
  framework: '@storybook/react-native',
  features: {
    docgenServer: true,
  },
};

export default main;
```

The docgen runs on the channel server, so turn that on too, with the `websockets` option of `withStorybook`:

```js
// metro.config.js
module.exports = withStorybook(config, {
  websockets: 'auto',
});
```

Restart Metro afterwards, so the channel server reads the flag and the requires file passes it to the device.

Your project needs `typescript` installed, which Storybook's docgen uses to read the components.

Once Controls show the props you expect, you can remove `babel-plugin-react-docgen-typescript` from your Babel config. Keep it if you rely on `argTypesRegex` to create actions for callback props that your stories don't set as args: actions are created when the story loads on the device, before server docgen arrives, so they still need `__docgenInfo` (or an explicit `fn()` arg).

## How it works

Storybook's own dev server runs [open services](https://github.com/storybookjs/storybook/tree/next/code/core/src/shared/open-service), small stateful services that sync between the server and the browser. `core/docgen` is one of them: it extracts a component's props in a worker thread when the Controls panel asks for them.

React Native Storybook has no Storybook dev server, so with `docgenServer` on, the channel server takes that role:

1. It loads your Storybook config with Storybook's `experimental_loadStorybook` (the same way the `storybook tools` CLI does) and runs Storybook's `services` preset on a channel that talks to the connected devices over the existing websocket.
2. On the device, `FEATURES.docgenServer` makes Storybook's preview register `core/docgen`, which forwards its work to the channel server.
3. The Controls panel waits for the selected story to render, then asks for the docgen of its component and merges it with the story's `argTypes` the same way Storybook's web Controls panel does. Story `argTypes` still win over docgen.
4. The channel server watches the files each component's docgen was read from and extracts it again when one changes. The new props reach the device without a reload.

### The story index

Like Storybook's dev server, the channel server keeps a story index and keeps it current. It watches the folders in `stories`, and when a story file is added, changed or removed it updates its index and emits `STORY_INDEX_INVALIDATED` to the devices. Components whose stories changed, left the index or came back are extracted again.

The device takes its story index from the channel server's `/index.json` rather than building its own, and takes it again on each `STORY_INDEX_INVALIDATED`, as Storybook's web preview does. So the device, docgen and the MCP tools read the same index. The device reconciles it with the stories in its bundle:

- An entry is listed once the bundle has its story. Metro sends a new story file a moment after the server has indexed it, and the entry shows up with the hot update.
- Stories in files the server's index doesn't list stay listed from the bundle. Storybook's indexer reads story files without running them, and skips files it can't read that way.
- Docs entries are left out, as there are no docs on the device.
- The entries are sorted by `storySorts` from `main`, as before.

When the channel server can't be reached, the device lists the stories in its bundle.

When nothing answers (the channel server isn't running, or it was started without the flag), the panel falls back to the story's `argTypes` and args after a short timeout.

## Limitations

- **Metro and Re.Pack only, with websockets.** The docgen runs in the process that runs the channel server.
- **Story files under `node_modules`** aren't in the server's index, as Storybook's indexer skips them. Their stories are still listed from the bundle, but docgen can't find their components.
- **Props from other packages** (`node_modules`) are read but not watched for changes.
- **Story `argTypes` read elsewhere on the device** (by other addons, say) no longer have controls inferred, as with Storybook's own `docgenServer`. The built-in Controls panel infers them itself.
- **Polyfills.** Hermes lacks `structuredClone` and `crypto.getRandomValues`, which the open-service runtime needs. With the flag on, Storybook installs fallbacks for them when they're missing. The `crypto.getRandomValues` fallback uses `Math.random` and is not cryptographically secure; if your app needs secure random values, install `react-native-get-random-values` so the fallback isn't used.
