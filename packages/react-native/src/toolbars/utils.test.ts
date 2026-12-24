import { definePreview } from '../definePreview';
import { getItemTitle, getToolbars, hasProjectToolbars } from './utils';

describe('getToolbars', () => {
  it('returns no toolbars without global types', () => {
    expect(getToolbars(undefined)).toEqual([]);
    expect(getToolbars({})).toEqual([]);
  });

  it('skips global types without a toolbar', () => {
    expect(
      getToolbars({
        backgrounds: { name: 'Backgrounds' },
        theme: { toolbar: { title: 'Theme', items: ['light'] } },
      }).map(({ id }) => id)
    ).toEqual(['theme']);
  });

  it('turns string items into a value and a title', () => {
    const [toolbar] = getToolbars({
      theme: { toolbar: { title: 'Theme', items: ['light', 'dark'] } },
    });

    expect(toolbar.items).toEqual([
      { value: 'light', title: 'light' },
      { value: 'dark', title: 'dark' },
    ]);
  });

  it('keeps object items as they are', () => {
    const items = [
      { value: 'en', title: 'English', right: 'EN' },
      { value: 'fr', icon: 'facehappy' as const },
    ];

    expect(getToolbars({ locale: { toolbar: { items } } })[0].items).toEqual(items);
  });

  it('separates the reset item from the values to pick from', () => {
    const [toolbar] = getToolbars({
      theme: {
        toolbar: { items: ['light', { type: 'reset', title: 'Clear' }, 'dark'] },
      },
    });

    expect(toolbar.items.map(({ value }) => value)).toEqual(['light', 'dark']);
    expect(toolbar.resetItem).toEqual({ type: 'reset', title: 'Clear' });
  });

  // Like Storybook web, where a reset item in a toolbar with an icon resets to the initial value.
  it('clears the value of the reset item in a toolbar with an icon', () => {
    const resetItem = { type: 'reset' as const, value: 'light' };

    expect(
      getToolbars({ theme: { toolbar: { icon: 'user', items: ['dark', resetItem] } } })[0].resetItem
    ).toEqual({ type: 'reset', value: undefined });
    expect(getToolbars({ theme: { toolbar: { items: ['dark', resetItem] } } })[0].resetItem).toBe(
      resetItem
    );
    // The global types from the preview aren't changed.
    expect(resetItem.value).toBe('light');
  });

  it('titles a toolbar with its title, then the global type name, then the global key', () => {
    const toolbars = getToolbars({
      a: { name: 'Name A', toolbar: { title: 'Title A', items: [] } },
      b: { name: 'Name B', toolbar: { items: [] } },
      c: { toolbar: { items: [] } },
    });

    expect(toolbars.map(({ title }) => title)).toEqual(['Title A', 'Name B', 'c']);
  });

  it('keeps the description of the global type', () => {
    expect(
      getToolbars({ theme: { description: 'Theme for components', toolbar: { items: [] } } })[0]
        .description
    ).toBe('Theme for components');
  });

  it('ignores invalid items and toolbars without items', () => {
    expect(
      getToolbars({
        broken: { toolbar: {} as never },
        theme: { toolbar: { items: [null, 'dark', undefined] as never } },
      })
    ).toEqual([
      {
        id: 'theme',
        title: 'theme',
        description: undefined,
        items: [{ value: 'dark', title: 'dark' }],
      },
    ]);
  });
});

describe('getItemTitle', () => {
  it('uses the title, then the value', () => {
    expect(getItemTitle({ value: 'en', title: 'English' })).toBe('English');
    expect(getItemTitle({ value: 'en' })).toBe('en');
    expect(getItemTitle({})).toBe('Untitled');
  });
});

describe('hasProjectToolbars', () => {
  const themeToolbar = { theme: { toolbar: { title: 'Theme', items: ['light', 'dark'] } } };

  it('finds toolbars in a preview default export', () => {
    expect(hasProjectToolbars([{ default: { globalTypes: themeToolbar } }])).toBe(true);
  });

  it('finds toolbars in named exports', () => {
    expect(hasProjectToolbars([{ globalTypes: themeToolbar }])).toBe(true);
  });

  it('finds toolbars in a CSF factories preview', () => {
    const preview = definePreview({ addons: [], globalTypes: themeToolbar });

    expect(hasProjectToolbars([{ default: preview }])).toBe(true);
  });

  it('finds toolbars defined by an addon preview', () => {
    expect(
      hasProjectToolbars([
        { default: { parameters: {} } },
        { default: { globalTypes: themeToolbar } },
      ])
    ).toBe(true);
  });

  it('is false when no global type has a toolbar', () => {
    expect(hasProjectToolbars([])).toBe(false);
    expect(hasProjectToolbars([{ default: { parameters: {} } }, {}])).toBe(false);
    expect(
      hasProjectToolbars([{ default: { globalTypes: { theme: { description: 'Theme' } } } }])
    ).toBe(false);
  });

  it('lets a later annotation replace a global type, like Storybook composes them', () => {
    expect(
      hasProjectToolbars([
        { default: { globalTypes: themeToolbar } },
        { default: { globalTypes: { theme: { description: 'No toolbar' } } } },
      ])
    ).toBe(false);
  });
});
