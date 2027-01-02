---
sidebar_position: 3
---

# Configuration

This page covers the essential setup and links to detailed guides for advanced features.

## Configuration Overview

The storybook configuration consists of several key files:

- `main.ts`: Main configuration file for story discovery and addons
- `preview.tsx`: Configures the story rendering environment and global parameters
- `index.tsx`: Entry point for the Storybook UI and runtime behavior
- `storybook.requires.ts`: Automatically generated file containing story imports and addon registrations

### main.ts

The `main.ts` file is your primary configuration entry point, located in the `.rnstorybook` directory.

```ts
import type { StorybookConfig } from '@storybook/react-native';

const main: StorybookConfig = {
  stories: [
    // Simple glob pattern
    '../components/**/*.stories.?(ts|tsx|js|jsx)',

    // Directory configuration with title prefix
    {
      directory: '../packages/ui',
      titlePrefix: 'UI',
      files: '**/*.stories.?(ts|tsx|js|jsx)',
    },
  ],

  deviceAddons: ['@storybook/addon-ondevice-notes'],

  // story sorting configuration
  storySorts: [
    {
      method: 'alphabetical',
      includeNames: true,
      order: ['Components', 'Examples'],
    },
  ],
};

export default main;
```

### Options

- `stories`: Array of story patterns or configuration objects
  - `directory`: Base directory for stories
  - `titlePrefix`: Optional prefix for story titles
  - `files`: Glob pattern for story files
- `deviceAddons`: Array of on-device addon packages (`@storybook/addon-ondevice-*` and any other addon bundled with the app). These are loaded only at runtime on the device and are not evaluated as presets by Storybook Core, avoiding errors during server-side operations like `extract`.
- `features`: Turn built-in functionality on or off (see [Feature Flags](./feature-flags.md))
- `storySorts`: Array of story sorters, each an object with `method`, `order`, `includeNames` and `locales`, an `order` array, or a comparator function `(a, b) => number`. Each sorter only orders the stories that the sorters before it consider equal. Comparator functions are copied into `storybook.requires` from their source, so they can't use imports or variables from outside their own body. This replaces `parameters.options.storySort` in `preview.tsx`, which Storybook 11 no longer reads.

## preview.tsx

The `preview.tsx` file configures the story rendering environment and global parameters.

```ts
import { Preview } from '@storybook/react-native';

const preview: Preview = {
  parameters: {
    // UI Configuration
    hideFullScreenButton: false,
    noSafeArea: false,
    storybookUIVisibility: 'visible', // 'visible' | 'hidden'
    layout: 'padded', // 'fullscreen' | 'centered' | 'padded'

    // Background Configuration
    backgrounds: {
      options: {
        light: { name: 'Light', value: 'white' },
        dark: { name: 'Dark', value: '#333' },
      },
    },

    // your own parameters
    my_param: 'anything',
  },

  // Globals you can switch in the Toolbars panel
  globalTypes: {
    theme: {
      toolbar: { title: 'Theme', items: ['light', 'dark'] },
    },
  },

  // Initially selected background and theme
  initialGlobals: {
    backgrounds: { value: 'light' },
    theme: 'light',
  },
};

export default preview;
```

### Notable Parameters

These parameters can be overwritten per story.

- `parameters.hideFullScreenButton`: Toggle fullscreen button visibility
- `parameters.noSafeArea`: Disable safe area insets
- `parameters.storybookUIVisibility`: Controls UI visibility (`'visible'` | `'hidden'`)
- `parameters.layout`: Controls story container layout (`'fullscreen'` | `'centered'` | `'padded'`)
- `parameters.backgrounds`: Built-in Backgrounds panel options (see [Backgrounds](./backgrounds.md))

Global types with a `toolbar` are listed in the built-in Toolbars panel, where you can switch their value for every story (see [Toolbars and globals](./toolbars.md)).

## index.tsx

The entry point file configures the Storybook UI and runtime behavior.

:::warning Keep `storybook.requires` as the first import
`storybook.requires` loads polyfills that Storybook needs on older React Native versions (for example `EventTarget` before 0.86 and `FinalizationRegistry` before 0.88). They have to run before any Storybook package loads, so import `./storybook.requires` before anything else in this file, including `@storybook/react-native-ui` and `@storybook/react-native-ui-lite`. Otherwise the app can fail at startup with an error such as "Property 'EventTarget' doesn't exist".

If an import sorter moves it, add `import '@storybook/react-native/polyfills';` as the first line instead.
:::

```ts
import { view } from './storybook.requires';
import AsyncStorage from '@react-native-async-storage/async-storage';

const StorybookUIRoot = view.getStorybookUI({
  // UI Configuration
  onDeviceUI: true,
  shouldPersistSelection: true,

  // Theme Customization
  theme: {
    // theme documentation coming soon, for now use types to understand the available options
  },

  // Story Selection
  initialSelection: {
    kind: 'Components/Button',
    name: 'Primary',
  },

  // Storage Configuration
  storage: {
    getItem: AsyncStorage.getItem,
    setItem: AsyncStorage.setItem,
  },

  // Websocket Options (auto-injected when using the bundler-agnostic withStorybook)
  // You only need these if you're NOT using the bundler-agnostic wrapper:
  // enableWebsockets: false,
  // host: 'localhost',
  // port: 7007,

  // CustomUIComponent: MyCustomUI, // Optional custom UI component
});

export default StorybookUIRoot;
```

#### Available Options

- **UI Options**
  - `onDeviceUI`: Enable/disable on-device UI (default: true)
  - `shouldPersistSelection`: Persist last viewed story (default: true)

- **Theme Options**
  - `theme`: Customize UI theme and branding

- **Story Selection**
  - `initialSelection`: Set initial story to display
    - String format: `'kind--story'`
    - Object format: `{ kind: string, name: string }`

- **Storage Options**
  - `storage`: Implementation for story persistence
    - `getItem`: Function to retrieve stored values
    - `setItem`: Function to store values

- **Websocket Options** (only needed for manual setups. These are auto-injected when using the bundler-agnostic `withStorybook` wrapper)
  - `enableWebsockets`: Enable remote control (default: false)
  - `host`: Websocket host (default: 'localhost')
  - `port`: Websocket port (default: 7007)

- **Custom UI Options**
  - `CustomUIComponent`: Replace the default Storybook UI with your own implementation

## Bundler Configuration

Wrap your bundler config with the `withStorybook` function. This wrapper auto-detects whether you're using Metro or Re.Pack:

```js
const { getDefaultConfig } = require('expo/metro-config');
const { withStorybook } = require('@storybook/react-native/withStorybook');

const config = getDefaultConfig(__dirname);
module.exports = withStorybook(config);
```

When `STORYBOOK_ENABLED=true` is set, the wrapper automatically swaps your app's entry point with Storybook's entry point, generates the `storybook.requires` file, and configures WebSocket connections. See [Environment Variables](./environment-variables.md) for all supported variables.

For Metro-specific options (advanced), see the [Metro Configuration guide](./metro-configuration.md).

## Generated Files

### storybook.requires.ts

This file is automatically generated by the Metro bundler or CLI. It contains:

- Story imports based on patterns in `main.ts`
- Addon registrations
- Preview configuration
- Hot module reloading setup

**Important**: Never edit this file manually - it's regenerated automatically.

## Advanced Configuration

For more complex setups and advanced features, see these detailed guides:

### [Metro Configuration](./metro-configuration.md)

Configure the `withStorybook` Metro wrapper for automatic story discovery, file generation, WebSocket setup, and production builds.

### [Storybook UI Configuration](./storybook-ui-configuration.md)

Configure the `getStorybookUI` function to customize the appearance and behavior of Storybook in your app, including themes and storage.

### [CLI Configuration](./cli-configuration.md)

Use the `sb-rn-get-stories` command and understand all available CLI options for story generation and doc tools.

### [Feature Flags](./feature-flags.md)

Turn built-in functionality on or off via the `features` config in `main.ts`.

### [Backgrounds](./backgrounds.md)

The built-in, globals-based Backgrounds panel with full-screen support, enabled by default.

### [Actions](./actions.md)

The Actions panel built into `@storybook/react-native`, available now behind a feature flag.

### [Controls](./controls.md)

The Controls panel is built into `@storybook/react-native` and on by default, with an optional native date picker and slider.

### [WebSocket Configuration](./websocket-configuration.md)

Enable remote control of Storybook from external tools, browsers, or other devices for testing and automation.

### [Environment Variables](./environment-variables.md)

Reference for all environment variables supported by the `withStorybook` wrapper, including `STORYBOOK_ENABLED`, WebSocket overrides, and more.

### [MCP Configuration](./mcp-configuration.md)

Enable the experimental MCP endpoint (`/mcp`) for AI tooling to query Storybook docs and metadata (available from v10.3).
