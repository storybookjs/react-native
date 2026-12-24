# Storybook for React Native

A new docs site is being built for Storybook for React Native, you can find it at https://storybookjs.github.io/react-native/docs/intro/.

> [!IMPORTANT]
> This readme is for v11, for v10 docs see the [v10.7 docs](https://github.com/storybookjs/react-native/tree/v10.7.3).

With Storybook for React Native you can design and develop individual React Native components without running your app.

If you are migrating from 10 to 11 you can find the migration guide [here](https://github.com/storybookjs/react-native/blob/next/MIGRATION.md#from-version-10-to-11)

For more information about storybook visit: [storybook.js.org](https://storybook.js.org)

> [!NOTE]
> Make sure you align your storybook dependencies to the same major version or you will see broken behaviour.

![picture of storybook](https://github.com/user-attachments/assets/cf98766d-8b90-44ab-b718-94ab16e63205)

## Table of contents

- 🚀 [Getting Started](#getting-started)
- 📒 [Writing stories](#writing-stories)
- 🔌 [Addons](#addons)
- 📱 [Hide/Show Storybook](#hideshow-storybook)
- ⚙️ [withStorybook wrapper](#withstorybook-wrapper)
- 🔧 [getStorybookUI](#getstorybookui-options)
- 🏁 [Feature Flags](#feature-flags)
- 🧪 [Using stories in unit tests](#using-stories-in-unit-tests)
- 🤝 [Contributing](#contributing)
- ✨ [Examples](#examples)

## Getting Started

### New project

There is some project boilerplate with `@storybook/react-native` and `@storybook/addon-react-native-web` both already configured with a simple example.

For Expo you can use this [template](https://github.com/dannyhw/expo-template-storybook) with the following command

```sh
# With NPM
npx create-expo-app --template expo-template-storybook AwesomeStorybook
```

For React Native CLI you can use this [template](https://github.com/dannyhw/react-native-template-storybook)

```sh
npx @react-native-community/cli init MyApp --template react-native-template-storybook
```

### Existing project

Run init to setup your project with all the dependencies and configuration files:

```sh
npm create storybook@latest
```

The only thing left to do is return Storybook's UI in your app entry point (such as `App.tsx`) like this:

```tsx
export { default } from './.rnstorybook';
```

Then wrap your metro config with the withStorybook function as seen [below](#additional-steps-update-your-metro-config)

If you want to be able to swap easily between storybook and your app, have a look at this [blog post](https://dev.to/dannyhw/how-to-swap-between-react-native-storybook-and-your-app-p3o)

If you want to add everything yourself check out the manual guide [here](https://github.com/storybookjs/react-native/blob/next/MANUAL_SETUP.md).

#### Additional steps: Update your metro config

We require the unstable_allowRequireContext transformer option to enable dynamic story imports based on the stories glob in `main.ts`. We can also call the storybook generate function from the metro config to automatically generate the `storybook.requires.ts` file when metro runs.

**Expo**

First create metro config file if you don't have it yet.

```sh
npx expo customize metro.config.js
```

Then wrap your config in the withStorybook function as seen below.

```js
// metro.config.js
const { getDefaultConfig } = require('expo/metro-config');
const { withStorybook } = require('@storybook/react-native/metro/withStorybook');

const config = getDefaultConfig(__dirname);

// For basic usage with all defaults, this is all you need
module.exports = withStorybook(config);

// Or customize the options
module.exports = withStorybook(config, {
  // When false, removes Storybook from bundle (useful for production)
  enabled: process.env.EXPO_PUBLIC_STORYBOOK_ENABLED === 'true',

  // Path to your storybook config (default: './.rnstorybook')
  configPath: './.rnstorybook',

  // Optional websockets configuration for syncing between devices
  // websockets: {
  //   port: 7007,
  //   host: 'localhost',
  // },
});
```

**React Native**

```js
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { withStorybook } = require('@storybook/react-native/metro/withStorybook');

const defaultConfig = getDefaultConfig(__dirname);

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('metro-config').MetroConfig}
 */
const config = {};
// set your own config here 👆

const finalConfig = mergeConfig(defaultConfig, config);

// For basic usage with all defaults
module.exports = withStorybook(finalConfig);

// Or customize the options
module.exports = withStorybook(finalConfig, {
  // When false, removes Storybook from bundle (useful for production)
  enabled: process.env.STORYBOOK_ENABLED === 'true',

  // Path to your storybook config (default: './.rnstorybook')
  configPath: path.resolve(__dirname, './.rnstorybook'),
  // note that this is the default so you can the config path blank if you use .rnstorybook

  // Optional websockets configuration for syncing between devices
  // Starts a websocket server on the specified port and host on metro start
  // websockets: {
  //   port: 7007,
  //   host: 'localhost',
  // },
});
```

#### Reanimated setup

Make sure you have `react-native-reanimated` in your project and the plugin setup in your babel config.

```js
// babel.config.js
plugins: ['react-native-reanimated/plugin'],
```

## Re.Pack setup

For projects using [Re.Pack](https://re-pack.dev/) (Rspack/Webpack) instead of Metro, see the full [Re.Pack Setup guide](https://storybookjs.github.io/react-native/docs/intro/getting-started/repack). You can also reference the [RepackStorybookStarter](https://github.com/dannyhw/RepackStorybookStarter) project.

## Expo router specific setup

```sh
npm create storybook@latest
```

choose recommended and then native

```sh
npx expo@latest customize metro.config.js
```

copy the metro config

```js
const { withStorybook } = require('@storybook/react-native/metro/withStorybook');
module.exports = withStorybook(config);
```

add storybook screen to app

create `app/storybook.tsx`

```tsx
export { default } from '../.rnstorybook';
```

Then add a way to navigate to your storybook route and I recommend disabling the header for the storybook route.

Here's a video showing the same setup:

https://www.youtube.com/watch?v=egBqrYg0AIg

## Writing stories

In Storybook we use a syntax called CSF that looks like this:

```tsx
import type { Meta, StoryObj } from '@storybook/react-native';
import { MyButton } from './Button';

const meta = {
  component: MyButton,
} satisfies Meta<typeof MyButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Basic: Story = {
  args: {
    text: 'Hello World',
    color: 'purple',
  },
};
```

You should configure the path to your story files in the `main.ts` config file from the `.rnstorybook` folder.

```ts
// .rnstorybook/main.ts
import type { StorybookConfig } from '@storybook/react-native';

const main: StorybookConfig = {
  stories: ['../components/**/*.stories.?(ts|tsx|js|jsx)'],
  deviceAddons: [],
};

export default main;
```

### Decorators and Parameters

For stories you can add decorators and parameters on the default export or on a specific story.

```tsx
import type { Meta } from '@storybook/react';
import { Button } from './Button';

const meta = {
  title: 'Button',
  component: Button,
  decorators: [
    (Story) => (
      <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    backgrounds: {
      options: {
        red: { name: 'Red', value: '#f00' },
        green: { name: 'Green', value: '#0f0' },
        blue: { name: 'Blue', value: '#00f' },
      },
    },
  },
} satisfies Meta<typeof Button>;

export default meta;
```

For global decorators and parameters, you can add them to `preview.tsx` inside your `.rnstorybook` folder.

```tsx
// .rnstorybook/preview.tsx
import type { Preview } from '@storybook/react-native';

const preview: Preview = {
  decorators: [
    (Story) => (
      <View style={{ flex: 1, color: 'blue' }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    backgrounds: {
      options: {
        plain: { name: 'Plain', value: 'white' },
        warm: { name: 'Warm', value: 'hotpink' },
        cool: { name: 'Cool', value: 'deepskyblue' },
      },
    },
  },
  initialGlobals: {
    backgrounds: { value: 'plain' },
  },
};

export default preview;
```

## Addons

Ondevice addons are addons that can render with the device ui that you see on the phone.

Actions, Backgrounds and Controls are built into `@storybook/react-native` and enabled by default, so they need no extra package. To turn one off, set `features.ondeviceActions`, `features.ondeviceBackgrounds` or `features.ondeviceControls` to `false` in `main.ts`. `@storybook/addon-ondevice-actions`, `@storybook/addon-ondevice-backgrounds` and `@storybook/addon-ondevice-controls` are deprecated and can be removed.

The other addon available is:

- [`@storybook/addon-ondevice-notes`](https://storybook.js.org/addons/@storybook/addon-ondevice-notes): Add some Markdown to your stories to help document their usage

Install it and add it to the `deviceAddons` list in `main.ts` as follows:

```ts
// .rnstorybook/main.ts
import type { StorybookConfig } from '@storybook/react-native';

const main: StorybookConfig = {
  // ... rest of config
  deviceAddons: ['@storybook/addon-ondevice-notes'],
};

export default main;
```

### Using the addons in your story

For details of each ondevice addon, see its guide or readme:

- [actions](https://storybookjs.github.io/react-native/docs/intro/configuration/actions) (built in)
- [backgrounds](https://storybookjs.github.io/react-native/docs/intro/configuration/backgrounds) (built in)
- [controls](https://storybookjs.github.io/react-native/docs/intro/configuration/controls) (built in)
- [notes](https://github.com/storybookjs/react-native/tree/next/packages/ondevice-notes#readme)

## Hide/Show storybook

In v10, you have flexible options for integrating Storybook into your app:

### Option 1: Direct export (simplest)

Just export Storybook directly. Control inclusion via the metro config `enabled` flag:

```tsx
// App.tsx
export { default } from './.rnstorybook';
```

```js
// metro.config.js
module.exports = withStorybook(config, {
  enabled: process.env.EXPO_PUBLIC_STORYBOOK_ENABLED === 'true',
});
```

When `enabled: false`, Metro automatically removes Storybook from your bundle.

### Option 2: Conditional rendering

If you want to switch between your app and Storybook at runtime:

```tsx
// App.tsx
import StorybookUI from './.rnstorybook';
import { MyApp } from './MyApp';

const isStorybook = process.env.EXPO_PUBLIC_STORYBOOK_ENABLED === 'true';

export default function App() {
  return isStorybook ? <StorybookUI /> : <MyApp />;
}
```

### Option 3: Expo Router (recommended for Expo)

Create a dedicated route for Storybook:

```tsx
// app/storybook.tsx
export { default } from '../.rnstorybook';
```

Then navigate to `/storybook` in your app to view stories.

## withStorybook wrapper

`withStorybook` is a wrapper function to extend your [Metro config](https://metrobundler.dev/docs/configuration) for Storybook. It accepts your existing Metro config and an object of options for how Storybook should be started and configured.

```js
// metro.config.js
const { getDefaultConfig } = require('expo/metro-config');
const { withStorybook } = require('@storybook/react-native/metro/withStorybook');

const defaultConfig = getDefaultConfig(__dirname);

module.exports = withStorybook(defaultConfig, {
  enabled: true,
  // See API section below for available options
});
```

### Options

#### enabled

Type: `boolean`, default: `true`

Controls whether Storybook is included in your app bundle. When `true`, enables Storybook metro configuration and generates the `storybook.requires` file. When `false`, removes all Storybook code from the bundle by replacing imports with empty modules.

This is useful for conditionally including Storybook in development but excluding it from production builds:

```js
// metro.config.js
const { getDefaultConfig } = require('expo/metro-config');
const { withStorybook } = require('@storybook/react-native/metro/withStorybook');

const defaultConfig = getDefaultConfig(__dirname);

module.exports = withStorybook(defaultConfig, {
  enabled: process.env.STORYBOOK_ENABLED === 'true',
  // ... other options
});
```

#### useJs

Type: `boolean`, default: `false`

Generates the `.rnstorybook/storybook.requires` file in JavaScript instead of TypeScript.

#### configPath

Type: `string`, default: `path.resolve(process.cwd(), './.rnstorybook')`

The location of your Storybook configuration directory, which includes `main.ts` and other project-related files.

#### docTools

Type: `boolean`, default: `true`

Whether to include doc tools in the storybook.requires file. Doc tools provide additional documentation features and work with `babel-plugin-react-docgen-typescript`. With TypeScript 7 the plugin needs [extra setup](https://storybookjs.github.io/react-native/docs/intro/configuration/cli-configuration#typescript-7).

#### liteMode

Type: `boolean`, default: `false`

Whether to use lite mode for Storybook. In lite mode, the default Storybook UI is mocked out so you don't need to install all its dependencies like react-native-reanimated. This is useful for reducing bundle size and dependencies. Use this when using @storybook/react-native-ui-lite instead of @storybook/react-native-ui.

#### experimental_mcp

Type: `boolean`, default: `false`

Enables an experimental MCP (Model Context Protocol) endpoint at `/mcp` on the Storybook channel server. This can be used by AI tooling to query Storybook documentation and component/story metadata. Available from v10.3 onwards.

You can enable MCP with or without websockets:

- `experimental_mcp: true` starts the HTTP MCP endpoint
- adding `websockets` also enables story selection tools over the same channel server

### websockets

Type: `'auto' | { host?: string, port?: number, secured?: boolean, key?: string | Buffer, cert?: string | Buffer, ca?: string | Buffer | Array<string | Buffer>, passphrase?: string }`, default: `undefined`

If specified, create a WebSocket server on startup. This allows you to sync up multiple devices to show the same story and [arg](https://storybook.js.org/docs/writing-stories/args) values connected to the story in the UI.

Use `'auto'` to automatically detect your LAN IP and inject host/port into the generated `storybook.requires` file.

### websockets.host

Type: `string`, default: `'localhost'`

The host on which to run the WebSocket, if specified.

### websockets.port

Type: `number`, default: `7007`

The port on which to run the WebSocket, if specified.

### websockets.secured

Type: `boolean`, default: `false`

When `true`, the channel server starts on `https` and upgrades WebSocket clients over `wss`.

### websockets.key / websockets.cert

Type: `string | Buffer`, default: `undefined`

TLS private key and certificate used when `secured` is `true`.

## getStorybookUI options

You can pass these parameters to getStorybookUI call in your storybook entry point:

```ts
{
    // initialize storybook with a specific story.  eg: `mybutton--largebutton` or `{ kind: 'MyButton', name: 'LargeButton' }`
    initialSelection?: string | Object;
    // Custom storage to be used instead of AsyncStorage
    storage?: {
        getItem: (key: string) => Promise<string | null>;
        setItem: (key: string, value: string) => Promise<void>;
    };
    // show the onDevice UI
    onDeviceUI?: boolean;
    // enable websockets for the Storybook UI
    enableWebsockets?: boolean;
    // query params for the websocket connection
    query?: string;
    // host for the websocket connection
    host?: string;
    // port for the websocket connection
    port?: number;
    // use secured websockets
    secured?: boolean;
    // store the last selected story in the device's storage
    shouldPersistSelection?: boolean;
    // theme for the Storybook UI
    theme: Partial<Theme>;
}
```

## Feature Flags

Feature flags turn built-in functionality on or off. Add them to the `features` object in `main.ts`:

```ts
// .rnstorybook/main.ts
import type { StorybookConfig } from '@storybook/react-native';

const main: StorybookConfig = {
  stories: ['../components/**/*.stories.?(ts|tsx|js|jsx)'],
  features: {
    // Turn off the built-in Backgrounds panel
    ondeviceBackgrounds: false,
  },
};

export default main;
```

| Flag                  | Default | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ondeviceBackgrounds` | `true`  | Built-in Backgrounds panel with globals-based configuration and full-screen backgrounds. Set to `false` to disable it. Added in v10.3, on by default since v11.                                                                                                                                                                                                                                                                                                    |
| `ondeviceActions`     | `true`  | Built-in Actions panel. Set to `false` to disable it. Replaces `@storybook/addon-ondevice-actions`. Added in v11.                                                                                                                                                                                                                                                                                                                                                  |
| `ondeviceControls`    | `true`  | Built-in Controls panel. Set to `false` to disable it. Replaces `@storybook/addon-ondevice-controls`; the native date picker and slider are optional, with JavaScript fallbacks. Added in v11.                                                                                                                                                                                                                                                                     |
| `docgenServer`        | `false` | Experimental. The Controls panel reads component props from Storybook's server-side docgen, which the channel server runs, instead of relying only on `babel-plugin-react-docgen-typescript`, and the device takes its story index from the channel server, which updates it as story files change. Needs the `websockets` option of `withStorybook`. See [Server-side docgen](https://storybookjs.github.io/react-native/docs/intro/configuration/docgen-server). |

For full documentation including configuration examples, see the [Feature Flags guide](https://storybookjs.github.io/react-native/docs/intro/configuration/feature-flags).

## Using stories in unit tests

Storybook provides testing utilities that allow you to reuse your stories in external test environments, such as Jest. This way you can write unit tests easier and reuse the setup which is already done in Storybook, but in your unit tests. You can find more information about it in the [portable stories section](./PORTABLE_STORIES.md).

## Contributing

We welcome contributions to Storybook!

- 📥 Pull requests and 🌟 Stars are always welcome.
- Read our [contributing guide](../../CONTRIBUTING.md) to get started,
  or find us on [Discord](https://discord.gg/sMFvFsG) and look for the react-native channel.

Looking for a first issue to tackle?

- We tag issues with [Good First Issue](https://github.com/storybookjs/react-native/issues?q=is%3Aopen+is%3Aissue+label%3A%22good+first+issue%22) when we think they are well suited for people who are new to the codebase or OSS in general.
- [Talk to us](https://discord.gg/sMFvFsG), we'll find something to suits your skills and learning interest.

## Examples

Here are some example projects to help you get started

- A mono repo setup by @axeldelafosse https://github.com/axeldelafosse/storybook-rnw-monorepo
- Expo setup https://github.com/dannyhw/expo-storybook-starter
- React Native CLI setup https://github.com/dannyhw/react-native-storybook-starter
- Adding a separate entry point and dev menu item in native files for RN CLI project: https://github.com/zubko/react-native-storybook-with-dev-menu
- Re.Pack setup https://github.com/dannyhw/RepackStorybookStarter
- Want to showcase your own project? open a PR and add it to the list!

## Agent skills

This repo includes agent skills for setting up and working with Storybook for React Native.

### Skills

- **writing-react-native-storybook-stories** - Guides Claude on writing stories using Component Story Format (CSF), including controls, addons, decorators, parameters, and portable stories
- **setup-react-native-storybook** - Guides Claude through adding Storybook to your project, covering Expo, Expo Router, React Native CLI, and Re.Pack setups
- **upgrading-react-native-storybook** - Guides Claude through incremental React Native Storybook upgrades, split by supported migration paths from 5.3.x through 10.x, including converting remaining `storiesOf` stories to CSF during the 6.5.x to 7.6.x migration

### Installation

#### Any AI agent or IDE (universal)

```sh
npx skills add storybookjs/react-native
```

This works with any agent harness that supports skills (Claude Code, Cursor, Windsurf, etc.).
