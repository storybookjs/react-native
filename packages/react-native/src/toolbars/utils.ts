import type { GlobalTypes, ModuleExports } from 'storybook/internal/types';

type ToolbarConfig = NonNullable<GlobalTypes[string]['toolbar']>;

export type ToolbarItem = Exclude<ToolbarConfig['items'][number], string>;

export interface Toolbar {
  /** The global this toolbar sets, the key in `globalTypes`. */
  id: string;
  /** The toolbar `title`, or the global type's `name` or key when it has none. */
  title: string;
  description?: string;
  /** The values to pick from. The reset item isn't included. */
  items: ToolbarItem[];
  /** The `{ type: 'reset' }` item, if the toolbar has one. */
  resetItem?: ToolbarItem;
}

const isResetItem = (item: ToolbarItem) => item.type === 'reset';

/**
 * The global types that have a `toolbar`, with their items normalized the way Storybook web's
 * toolbar does it: a string item becomes `{ value, title }`, and the reset item of a toolbar with
 * an `icon` gets no value, so it puts the global back to its initial value.
 */
export function getToolbars(globalTypes: GlobalTypes | undefined): Toolbar[] {
  return Object.entries(globalTypes ?? {}).flatMap(([id, globalType]) => {
    const toolbar = globalType?.toolbar;

    if (!toolbar || !Array.isArray(toolbar.items)) return [];

    const items = toolbar.items
      .map((item): ToolbarItem | undefined => {
        if (typeof item === 'string') return { value: item, title: item };
        if (!item || typeof item !== 'object') return undefined;
        if (isResetItem(item) && toolbar.icon) return { ...item, value: undefined };
        return item;
      })
      .filter((item): item is ToolbarItem => !!item);

    return [
      {
        id,
        title: toolbar.title || globalType.name || id,
        description: globalType.description,
        items: items.filter((item) => !isResetItem(item)),
        resetItem: items.find(isResetItem),
      },
    ];
  });
}

/** The label of a toolbar item, like the web toolbar's menu. */
export const getItemTitle = (item: ToolbarItem): string => item.title ?? item.value ?? 'Untitled';

/**
 * Whether the project annotations (`.rnstorybook/preview.tsx` and the previews of addons) define a
 * global type with a `toolbar`. Their `globalTypes` are merged the way Storybook composes them, so
 * a later annotation replaces a global type of the same name.
 */
export function hasProjectToolbars(annotations: ModuleExports[]): boolean {
  const globalTypes: GlobalTypes = Object.assign(
    {},
    ...annotations.map(
      (moduleExports) => moduleExports?.default?.globalTypes ?? moduleExports?.globalTypes
    )
  );

  return getToolbars(globalTypes).length > 0;
}
