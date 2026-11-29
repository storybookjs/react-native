import { defineMain } from '@storybook/react-native/node';

export default defineMain({
  stories: [
    '../components/**/*.stories.?(ts|tsx|js|jsx)',
    '../../expo-example/components/**/*.stories.?(ts|tsx|js|jsx)',
  ],
  framework: '@storybook/react-native',
});
