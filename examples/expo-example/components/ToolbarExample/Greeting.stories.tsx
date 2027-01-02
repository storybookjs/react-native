import type { Meta, StoryObj } from '@storybook/react-native';
import { Greeting, isLocale, LocaleProvider } from './Greeting';

/**
 * The `locale` global has a toolbar in `.rnstorybook/preview.tsx`, so you can switch it in the
 * Toolbars panel. This decorator reads it and provides it to the component, and the selection is
 * kept when you move to another story.
 */
const withLocale: Meta<typeof Greeting>['decorators'] = [
  (Story, { globals }) => (
    <LocaleProvider locale={isLocale(globals.locale) ? globals.locale : 'en'}>
      <Story />
    </LocaleProvider>
  ),
];

const meta = {
  title: 'ToolbarExample/Greeting',
  component: Greeting,
  decorators: withLocale,
  args: {
    name: 'Storybook',
  },
} satisfies Meta<typeof Greeting>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Sets the locale with `globals`, so the Toolbars panel shows it as locked for this story. */
export const FrenchLocked: Story = {
  globals: {
    locale: 'fr',
  },
};
