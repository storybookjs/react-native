import { view } from './storybook.requires';
import { createMMKV } from 'react-native-mmkv';
import { LiteUI } from '@storybook/react-native-ui-lite';
import { AppRegistry } from 'react-native';
import { name as appName } from '../app.json';

const mmkv = createMMKV({ id: 'storybook' });

const storage = {
  getItem: (key: string) => mmkv.getString(key) ?? null,
  setItem: (key: string, value: string) => mmkv.set(key, value),
};

const StorybookUIRoot = view.getStorybookUI({
  shouldPersistSelection: true,
  storage,
  enableWebsockets: true,
  CustomUIComponent: LiteUI,
});

AppRegistry.registerComponent(appName, () => StorybookUIRoot);
