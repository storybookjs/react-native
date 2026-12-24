---
sidebar_position: 7
---

# Toolbars and globals

Globals are values that apply to every story, like a theme or a locale. On the web, Storybook shows a toolbar menu for each global type that has a `toolbar` config. `@storybook/react-native` shows the same menus in the Toolbars panel on the device, so the globals you set there apply to every story and are kept when you switch stories.

The panel is built into `@storybook/react-native`. It appears when your project defines a global type with a `toolbar`, so there's nothing to install or enable.

## Setup

Define the global types in `preview.tsx`, then read the selected value from `globals` in a decorator:

```tsx
// .rnstorybook/preview.tsx
import type { Preview } from '@storybook/react-native';
import { ThemeProvider } from '../components/ThemeProvider';

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Theme for the components',
      toolbar: {
        title: 'Theme',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
          { type: 'reset', title: 'Reset' },
        ],
      },
    },
  },
  initialGlobals: {
    theme: 'light',
  },
  decorators: [
    (Story, { globals }) => (
      <ThemeProvider theme={globals.theme}>
        <Story />
      </ThemeProvider>
    ),
  ],
};

export default preview;
```

- `globalTypes.<name>.toolbar.title` — the heading of the toolbar in the panel. Without it, the global type's `name` or key is used.
- `globalTypes.<name>.description` — shown under the heading.
- `globalTypes.<name>.toolbar.items` — the values to pick from. An item can be a string, or an object with a `value`, a `title` to show instead of the value and a `right` label shown at the end of the row.
- An item with `type: 'reset'` adds a button that resets the global, like the reset option of the web toolbar. Without a `value`, it puts the global back to its value in `initialGlobals`.
- `initialGlobals.<name>` — the value selected when Storybook starts.

Icons (`icon` on a toolbar or an item), `dynamicTitle` and `shortcuts` only apply to the web toolbar. They're accepted but not used on the device.

Global types are read when Storybook starts. If you add the first one while the app is running, reload the app to see the Toolbars panel.

## Setting a global for a story

A component or story can set a global with `globals`. The panel then shows that toolbar as locked while the story is selected:

```tsx
import type { Meta, StoryObj } from '@storybook/react-native';
import { MyComponent } from './MyComponent';

const meta = {
  component: MyComponent,
} satisfies Meta<typeof MyComponent>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Dark: Story = {
  globals: {
    theme: 'dark',
  },
};
```

## Disabling the Toolbars panel

To hide the panel for a single story, set `parameters.toolbars.disable`. The globals still apply to the story:

```tsx
export const WithoutToolbars: Story = {
  parameters: {
    toolbars: { disable: true },
  },
};
```

To turn the panel off everywhere, set the `ondeviceToolbars` [feature flag](./feature-flags.md) to `false` in `main.ts` and restart your bundler:

```ts
// .rnstorybook/main.ts
import type { StorybookConfig } from '@storybook/react-native';

const main: StorybookConfig = {
  stories: ['../components/**/*.stories.?(ts|tsx|js|jsx)'],
  features: {
    ondeviceToolbars: false,
  },
};

export default main;
```
