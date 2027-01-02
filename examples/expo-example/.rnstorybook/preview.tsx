import { Appearance } from 'react-native';
import { definePreview } from '@storybook/react-native';

export default definePreview({
  addons: [],

  parameters: {
    actions: { argTypesRegex: '^on[A-Z].*' },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/,
      },
    },
    hideFullScreenButton: false,
    noSafeArea: false,
    my_param: 'anything',
    layout: 'padded', // fullscreen, centered, padded
    storybookUIVisibility: 'visible', // visible, hidden
    backgrounds: {
      options: {
        // 👇 Default options
        dark: { name: 'dark', value: '#333' },
        light: { name: 'plain', value: '#fff' },
        // 👇 Add your own
        app: { name: 'app', value: '#eeeeee' },
      },
    },
  },
  // 👇 Globals with a toolbar can be switched in the Toolbars panel, see components/ToolbarExample
  globalTypes: {
    locale: {
      description: 'Locale for the greeting in the ToolbarExample stories',
      toolbar: {
        title: 'Locale',
        items: [
          { value: 'en', title: 'English', right: 'EN' },
          { value: 'es', title: 'Español', right: 'ES' },
          { value: 'fr', title: 'Français', right: 'FR' },
          { type: 'reset', title: 'Reset' },
        ],
      },
    },
  },
  initialGlobals: {
    // 👇 Set the initial background color
    backgrounds: { value: Appearance.getColorScheme() === 'dark' ? 'dark' : 'plain' },
    locale: 'en',
  },
});
