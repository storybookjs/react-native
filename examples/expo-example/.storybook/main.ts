import type { StorybookConfig } from '@storybook/react-native-web-vite';

type ServerStorybookConfig = StorybookConfig & {
  reactNativeServerOptions: { host: string; port: number };
};

const main: ServerStorybookConfig = {
  stories: ['../components/**/*.stories.?(ts|tsx|js|jsx)'],

  addons: [
    '@storybook/addon-react-native-server',
    'storybook-addon-deep-controls',
    // Headless runtimes: the on-device app registers itself here (see experimental_openServices in
    // metro.config.js) and agents drive it with `storybook tools runtime …`. The launcher lets
    // `storybook tools runtime launch --platform ios` start the app from nothing.
    {
      name: 'storybook-addon-headless',
      options: {
        launchers: [
          {
            id: 'expo-example-ios',
            platform: 'ios',
            description:
              'Opens the example dev client on an iOS simulator (starting Metro, building if needed)',
            command: 'sh ./scripts/launch-ios.sh {device}',
          },
        ],
      },
    },
  ],

  framework: {
    name: '@storybook/react-native-web-vite',
    options: {},
  },

  // react-native-svg's web build imports getAssetByID from
  // @react-native/assets-registry, which react-native no longer installs
  // (0.87+). Point it at react-native-web's registry, which is the one that
  // actually gets populated on web.
  viteFinal: async (config) => {
    const { mergeConfig } = await import('vite');

    return mergeConfig(config, {
      resolve: {
        alias: [
          {
            find: /^@react-native\/assets-registry\/registry$/,
            replacement: 'react-native-web/dist/modules/AssetRegistry',
          },
        ],
      },
    });
  },

  // logLevel: 'debug',

  reactNativeServerOptions: {
    host: 'localhost',
    port: 7007,
  },
};

export default main;
