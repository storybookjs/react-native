import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Channel } from 'storybook/internal/channels';
import { GLOBALS_UPDATED, UPDATE_GLOBALS } from 'storybook/internal/core-events';
import { Addon_TypesEnum, type GlobalTypes } from 'storybook/internal/types';
import { addons } from 'storybook/manager-api';
import { ThemeProvider, theme } from '@storybook/react-native-theming';

import { PANEL_ID, PARAM_KEY } from './constants';
import { registerToolbarsAddon } from './register';

// manager-api imports the web icon set, which ships untransformed ESM.
jest.mock('@storybook/icons', () => ({}));

interface StoryLike {
  id: string;
  globalTypes: GlobalTypes;
  globals: Record<string, unknown>;
  storyGlobals: Record<string, unknown>;
}

const globalTypes: GlobalTypes = {
  theme: {
    description: 'Theme for the components',
    toolbar: {
      title: 'Theme',
      items: ['light', 'dark', { type: 'reset', title: 'Clear' }],
    },
  },
  locale: {
    toolbar: {
      title: 'Locale',
      items: [
        { value: 'en', title: 'English', right: 'EN' },
        { value: 'fr', title: 'Français', right: 'FR' },
      ],
    },
  },
  // Not a toolbar, so the panel doesn't list it.
  backgrounds: { name: 'Backgrounds' },
};

const createStory = (overrides: Partial<StoryLike> = {}): StoryLike => ({
  id: 'example--basic',
  globalTypes,
  globals: { theme: 'dark', locale: 'en' },
  storyGlobals: {},
  ...overrides,
});

let current = createStory();
const channel = new Channel({});
const emit = jest.spyOn(channel, 'emit');

const getPanel = () =>
  Object.values(addons.getElements(Addon_TypesEnum.PANEL)).find((p) => p.id === PANEL_ID);

const renderPanel = () =>
  render(<ThemeProvider theme={theme}>{getPanel()!.render({ active: true })}</ThemeProvider>);

beforeAll(() => {
  addons.setChannel(channel);
  registerToolbarsAddon();
  addons.loadAddons({
    store: () => ({ fromId: () => current, getSelection: () => ({ storyId: current.id }) }),
  } as any);
});

beforeEach(() => {
  current = createStory();
  emit.mockClear();
});

test('registers a Toolbars panel that a story can hide with parameters.toolbars.disable', () => {
  const panel = getPanel();

  expect(panel?.title).toBe('Toolbars');
  expect(panel?.paramKey).toBe(PARAM_KEY);
});

test('lists each toolbar with its values and selects the current global', async () => {
  await renderPanel();

  expect(screen.getByText('Theme')).toBeOnTheScreen();
  expect(screen.getByText('Locale')).toBeOnTheScreen();
  expect(screen.queryByText('Backgrounds')).not.toBeOnTheScreen();
  expect(screen.getByText('Theme for the components')).toBeOnTheScreen();

  expect(screen.getAllByRole('radio')).toHaveLength(4);
  expect(screen.getByRole('radio', { name: 'dark' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'light' })).not.toBeChecked();
  expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'Français' })).not.toBeChecked();
  expect(screen.getByText('EN')).toBeOnTheScreen();
});

test('selecting a value updates the global', async () => {
  await renderPanel();

  await fireEvent.press(screen.getByRole('radio', { name: 'light' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Français' }));

  expect(emit).toHaveBeenCalledWith(UPDATE_GLOBALS, { globals: { theme: 'light' } });
  expect(emit).toHaveBeenCalledWith(UPDATE_GLOBALS, { globals: { locale: 'fr' } });
});

test('the reset item puts the global back to its initial value', async () => {
  await renderPanel();

  // Only the theme toolbar has a reset item.
  expect(screen.getAllByRole('button')).toHaveLength(1);

  await fireEvent.press(screen.getByRole('button', { name: 'Clear Theme' }));

  // The preview's globals store treats `undefined` as "back to initialGlobals".
  expect(emit).toHaveBeenCalledWith(UPDATE_GLOBALS, { globals: { theme: undefined } });
});

test('shows the selection again when the globals change', async () => {
  await renderPanel();

  current = createStory({ globals: { theme: 'light', locale: 'en' } });
  await act(async () => {
    channel.emit(GLOBALS_UPDATED, { globals: current.globals });
  });

  expect(screen.getByRole('radio', { name: 'light' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'dark' })).not.toBeChecked();
});

test('locks a toolbar whose global is set by the story', async () => {
  current = createStory({
    globals: { theme: 'dark', locale: 'en' },
    storyGlobals: { theme: 'dark' },
  });
  await renderPanel();

  expect(screen.getByText('Theme is set at the story level')).toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: 'light' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Clear Theme' })).toBeDisabled();
  // The locale isn't set by the story, so it can still be changed.
  expect(screen.getByRole('radio', { name: 'Français' })).toBeEnabled();

  await fireEvent.press(screen.getByRole('radio', { name: 'light' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Clear Theme' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Français' }));

  expect(emit).toHaveBeenCalledTimes(1);
  expect(emit).toHaveBeenCalledWith(UPDATE_GLOBALS, { globals: { locale: 'fr' } });
});

test('shows setup instructions when no global type has a toolbar', async () => {
  current = createStory({ globalTypes: { backgrounds: { name: 'Backgrounds' } } });
  await renderPanel();

  expect(screen.getByText('Setup Instructions')).toBeOnTheScreen();
  expect(screen.queryAllByRole('radio')).toHaveLength(0);
});
