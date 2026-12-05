import { logger } from 'storybook/internal/client-logger';
import { UPDATE_GLOBALS } from 'storybook/internal/core-events';
import { start } from '../Start';

jest.mock('storybook/manager-api', () => ({
  addons: {
    loadAddons: jest.fn(),
    setChannel: jest.fn(),
    register: jest.fn(),
  },
  types: { PANEL: 'panel' },
}));

const storyEntries = [
  {
    titlePrefix: '',
    directory: './stories',
    files: '**/*.stories.tsx',
    importPathMatcher: /^\.\/.*\.stories\.tsx$/,
    req: Object.assign(
      () => ({ default: { title: 'Example', component: () => null }, Basic: {} }),
      { keys: () => ['./Example.stories.tsx'] }
    ),
  },
];

const preview = {
  default: {
    globalTypes: {
      theme: { toolbar: { title: 'Theme', items: ['light', 'dark'] } },
      // A toolbar global doesn't need an initial value.
      locale: { toolbar: { title: 'Locale', items: ['en', 'fr'] } },
    },
    initialGlobals: { theme: 'light' },
  },
};

// The values the Toolbars panel emits with UPDATE_GLOBALS, applied by the preview's globals store.
describe('toolbar globals', () => {
  const warn = jest.spyOn(logger, 'warn');

  beforeEach(() => warn.mockClear());

  const startWithToolbars = async () => {
    delete (globalThis as { view?: unknown }).view;
    const view = start({ annotations: [preview], storyEntries });
    await view._preview.ready();

    const update = async (globals: Record<string, unknown>) => {
      view._channel.emit(UPDATE_GLOBALS, { globals });
      // The preview applies the update asynchronously.
      await new Promise((resolve) => setTimeout(resolve, 0));
    };

    return { userGlobals: view._preview.storyStoreValue!.userGlobals, update };
  };

  it('selects a value and resets it to the initial value', async () => {
    const { userGlobals, update } = await startWithToolbars();
    expect(userGlobals.get().theme).toBe('light');

    await update({ theme: 'dark' });
    expect(userGlobals.get().theme).toBe('dark');

    await update({ theme: undefined });
    expect(userGlobals.get().theme).toBe('light');
  });

  it('accepts a toolbar global without an initial value', async () => {
    const { userGlobals, update } = await startWithToolbars();

    await update({ locale: 'fr' });
    expect(userGlobals.get().locale).toBe('fr');
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('Attempted to set a global'));
  });
});
