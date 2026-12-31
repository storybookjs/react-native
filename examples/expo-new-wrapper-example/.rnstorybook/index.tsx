// This file is the app's bundle entry when Storybook is enabled.
// `withStorybook` swaps the resolver from the project's `index.js` to this
// file, so it must register a root component itself. See ../metro.config.js
// and ../README.md for the full picture.
import { view } from './storybook.requires';
import Storage from 'expo-sqlite/kv-store';
import { registerRootComponent } from 'expo';
import { LiteUI } from '@storybook/react-native-ui-lite';

const StorybookUIRoot = view.getStorybookUI({
  shouldPersistSelection: true,
  storage: {
    getItem: (key) => Storage.getItem(key),
    setItem: (key, value) => Storage.setItem(key, value),
  },
  enableWebsockets: true,
  CustomUIComponent: LiteUI,
});

registerRootComponent(StorybookUIRoot);
