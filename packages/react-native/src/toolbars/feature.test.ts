import { start } from '../Start';
import { definePreview } from '../definePreview';

jest.mock('storybook/manager-api', () => ({
  addons: {
    loadAddons: jest.fn(),
    setChannel: jest.fn(),
  },
}));

const mockRegisterToolbarsAddon = jest.fn();
jest.mock('./register', () => ({ registerToolbarsAddon: mockRegisterToolbarsAddon }));
// The other built-in panels are on by default; keep them out of this test.
jest.mock('../actions/register', () => ({ registerActionsAddon: jest.fn() }));
jest.mock('../backgrounds/register', () => ({ registerBackgroundsAddon: jest.fn() }));
jest.mock('../controls/register', () => ({ registerControlsAddon: jest.fn() }));

const globalTypes = { theme: { toolbar: { title: 'Theme', items: ['light', 'dark'] } } };

const startWith = (annotations: any[]) => start({ annotations, storyEntries: [] });

describe('ondeviceToolbars feature flag', () => {
  const originalFeatures = globalThis.FEATURES;

  beforeEach(() => {
    mockRegisterToolbarsAddon.mockClear();
    delete (globalThis as { view?: unknown }).view;
    globalThis.FEATURES = undefined;
  });

  afterEach(() => {
    globalThis.FEATURES = originalFeatures;
  });

  it('registers the Toolbars panel when the preview defines a toolbar', () => {
    startWith([{ default: { globalTypes } }]);
    expect(mockRegisterToolbarsAddon).toHaveBeenCalledTimes(1);
  });

  it('registers it for a CSF factories preview', () => {
    startWith([{ default: definePreview({ addons: [], globalTypes }) }]);
    expect(mockRegisterToolbarsAddon).toHaveBeenCalledTimes(1);
  });

  it('registers it when other features are set but ondeviceToolbars is not', () => {
    globalThis.FEATURES = { ondeviceBackgrounds: false };
    startWith([{ default: { globalTypes } }]);
    expect(mockRegisterToolbarsAddon).toHaveBeenCalledTimes(1);
  });

  it('does not register it when no global type has a toolbar', () => {
    startWith([
      { default: { parameters: {}, globalTypes: { theme: { description: 'Theme' } } } },
      { default: { initialGlobals: { backgrounds: { value: 'dark' } } } },
    ]);
    expect(mockRegisterToolbarsAddon).not.toHaveBeenCalled();
  });

  it('does not register it when ondeviceToolbars is false', () => {
    globalThis.FEATURES = { ondeviceToolbars: false };
    startWith([{ default: { globalTypes } }]);
    expect(mockRegisterToolbarsAddon).not.toHaveBeenCalled();
  });
});
