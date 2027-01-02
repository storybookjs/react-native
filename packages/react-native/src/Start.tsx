import {
  composeConfigs,
  addons as previewAddons,
  View as PreviewView,
  PreviewWithSelection,
  SelectionStore,
} from 'storybook/internal/preview-api';
import { addons as managerAddons } from 'storybook/manager-api';
import './polyfills';

import type { ReactRenderer } from '@storybook/react';
import { Channel } from 'storybook/internal/channels';
import type {
  Addon_StorySortParameterV7,
  Args,
  ModuleExports,
  NormalizedProjectAnnotations,
  NormalizedStoriesSpecifier,
  ProjectAnnotations,
} from 'storybook/internal/types';
import { View } from './View';
import { prepareStories, type ReactNativeOptions } from './prepareStories';
import { loadStoryIndex } from './serverIndex';
import { getProjectTags } from './storyTags';
export { prepareStories, type ReactNativeOptions } from './prepareStories';

type StoryEntry = NormalizedStoriesSpecifier & {
  req: {
    keys(): string[];
    (id: string): unknown;
  };
};

const createPreviewRoot = (): ReactRenderer['canvasElement'] =>
  ({
    component: () => <></>,
    canvasElement: null,
    mount: () => Promise.resolve({}),
    storyResult: null,
    T: null,
  }) as unknown as ReactRenderer['canvasElement'];

const getReactNativeProjectAnnotations = (getView: () => View | undefined) =>
  ({
    renderToCanvas: (context) => {
      getView()?._setStory(context.storyContext);
    },
    render: (args, context) => {
      const { id, component: Component } = context;

      if (!Component) {
        throw new Error(
          `Unable to render story ${id} as the component annotation is missing from the default export`
        );
      }

      return <Component {...args} />;
    },
  }) satisfies ProjectAnnotations<ReactRenderer>;

/**
 * Since we aren't supporting  these web addons yet in react native (or reimplement them) then we should disable them
 * to avoid running code for addons that are not supported.
 */
globalThis.FEATURES = Object.assign(globalThis.FEATURES ?? {}, {
  measure: false,
  outline: false,
  interactions: false,
  viewport: false,
  highlight: false,
  backgrounds: false,
});

type TeardownRenderArgs = Parameters<PreviewWithSelection<ReactRenderer>['teardownRender']>;

/**
 * Storybook's renderSelection is not safe to run concurrently: when Fast Refresh updates, story selection or
 * remote control overlap, a torn-down render can be left in `storyRenders`, which then breaks args updates.
 * This runs them one at a time.
 */
class ReactNativePreview extends PreviewWithSelection<ReactRenderer> {
  private renderSelectionQueue: Promise<unknown> = Promise.resolve();

  /**
   * Runs once the preview has taken a new story index, when the view shows the stories of each
   * index it takes rather than only the bundle's (see `start`).
   */
  afterStoryIndexChanged?: () => Promise<void>;

  async onStoryIndexChanged() {
    await super.onStoryIndexChanged();
    await this.afterStoryIndexChanged?.();
  }

  protected renderSelection(options?: { persistedArgs?: Args }): Promise<void> {
    const run = this.renderSelectionQueue.then(() => super.renderSelection(options));
    this.renderSelectionQueue = run.catch(() => {});
    return run;
  }

  // Storybook tears down a story that is still rendering (e.g. its loaders are running) by waiting briefly and then
  // reloading the page, which restarts the app in Expo and never resolves elsewhere in React Native. Abort the render
  // instead: once its loaders finish it sees the abort and doesn't draw.
  async teardownRender(...[render, options]: TeardownRenderArgs) {
    if (render && 'isPending' in render && render.isPending()) {
      this.storyRenders = this.storyRenders.filter((r) => r !== render);
      render.torndown = true;
      render.cancelRender();
      if (render.story) await this.storyStoreValue?.cleanupStory(render.story);
      return;
    }

    await super.teardownRender(render, options);
  }
}

export const getProjectAnnotations =
  (view: View, annotations: ModuleExports[]) =>
  async (): Promise<NormalizedProjectAnnotations<ReactRenderer>> =>
    composeConfigs<ReactRenderer>([getReactNativeProjectAnnotations(() => view), ...annotations]);

export function start({
  annotations,
  storyEntries,
  options,
  storySorts,
}: {
  storyEntries: StoryEntry[];
  annotations: ModuleExports[];
  options?: ReactNativeOptions;
  /** The `storySorts` from main, written into the requires file by the generator. */
  storySorts?: Addon_StorySortParameterV7[];
}) {
  const { index, importMap } = prepareStories({
    storyEntries,
    options,
    storySorts,
    projectTags: getProjectTags(annotations),
  });

  // Storybook's open services, which `features.docgenServer` turns on, need `structuredClone` and
  // `crypto.getRandomValues`, which Hermes doesn't have.
  if (globalThis.FEATURES?.docgenServer) {
    const { installOpenServicePolyfills } = require('./openServicePolyfills');
    installOpenServicePolyfills();
  }

  // const channel = createBrowserChannel({ page: 'preview' });
  const channel = new Channel({});

  managerAddons.setChannel(channel);
  previewAddons.setChannel(channel);

  // The built-in panels register in the order their tabs appear: Controls, Actions, Backgrounds.
  // Addons listed in `deviceAddons` were imported before this runs, so their tabs come first.

  // Built in and on by default; `features.ondeviceControls: false` turns it off.
  if (globalThis.FEATURES?.ondeviceControls !== false) {
    const { registerControlsAddon } = require('./controls/register');
    registerControlsAddon();
  }

  // On by default; set `features.ondeviceActions: false` to disable.
  if (globalThis.FEATURES?.ondeviceActions !== false) {
    const { registerActionsAddon } = require('./actions/register');
    registerActionsAddon();
  }

  if (globalThis.FEATURES?.ondeviceBackgrounds !== false) {
    const { registerBackgroundsAddon } = require('./backgrounds/register');
    registerBackgroundsAddon();
  }

  const previewView = {
    prepareForStory: () => {
      return createPreviewRoot();
    },
    prepareForDocs: () => {
      return createPreviewRoot();
    },
    showErrorDisplay: (e: { message?: string; stack?: string }) => {
      console.log(e);
    },
    showDocs: () => {},
    showMain: () => {},
    showNoPreview: () => {},
    showPreparingDocs: () => {},
    showPreparingStory: () => {},
    showStory: () => {},
    showStoryDuringRender: () => {},
  } satisfies PreviewView<ReactRenderer['canvasElement']>;

  const selectionStore = {
    selection: null as unknown as SelectionStore['selection'],
    selectionSpecifier: null,
    setQueryParams: () => {},
    setSelection: (selection: NonNullable<SelectionStore['selection']>) => {
      preview.selectionStore.selection = selection;
    },
  } satisfies SelectionStore;

  let view: View;

  const getProjectAnnotationsInitial = async (): Promise<
    NormalizedProjectAnnotations<ReactRenderer>
  > =>
    composeConfigs<ReactRenderer>([getReactNativeProjectAnnotations(() => view), ...annotations]);

  const preview = new ReactNativePreview(
    async (importPath: string) => importMap[importPath],
    getProjectAnnotationsInitial,
    selectionStore,
    previewView
  );

  view = new View(preview, channel, options);

  if (global) {
    const storybookGlobal = global as typeof globalThis & {
      __STORYBOOK_ADDONS_CHANNEL__?: Channel;
      __STORYBOOK_PREVIEW__?: PreviewWithSelection<ReactRenderer>;
    };

    storybookGlobal.__STORYBOOK_ADDONS_CHANNEL__ = channel;
    storybookGlobal.__STORYBOOK_PREVIEW__ = preview;
  }

  view._storyIndex = index;

  if (globalThis.FEATURES?.docgenServer) {
    // Like Storybook's web preview, the preview takes the server's index, which the server's
    // services read too, and takes it again when the server emits `STORY_INDEX_INVALIDATED`. The
    // view sets `_serverIndexUrl` once it connects to the channel server.
    view._bundledStories = { index, importMap, storySorts };
    preview.getStoryIndexFromServer = async () => {
      view._storyIndex = await loadStoryIndex({
        serverIndexUrl: view._serverIndexUrl,
        bundled: view._bundledStories ?? { index, importMap, storySorts },
      });
      return view._storyIndex;
    };
    preview.afterStoryIndexChanged = () => refreshView(view);
  } else {
    preview.getStoryIndexFromServer = async () => view._storyIndex;
  }

  return view;
}

/** Prepares the stories of the view's index and renders the view again, so it lists them. */
const refreshView = (view: View) =>
  view.createPreparedStoryMapping().then(() => view._forceRerender());

export function updateView(
  viewInstance: View,
  annotations: ModuleExports[],
  normalizedStories: StoryEntry[],
  options?: ReactNativeOptions,
  storySorts?: Addon_StorySortParameterV7[]
) {
  const { importMap, index } = prepareStories({
    storyEntries: normalizedStories,
    options,
    storySorts,
    projectTags: getProjectTags(annotations),
  });

  // Like Storybook's web builders on HMR, stop any running play function so the story can re-render
  viewInstance._preview.onStoryHotUpdated();

  viewInstance._preview.onStoriesChanged({
    importFn: async (importPath: string) => importMap[importPath],
  });

  viewInstance._preview.onGetProjectAnnotationsChanged({
    getProjectAnnotations: getProjectAnnotations(viewInstance, annotations),
  });

  viewInstance._storyIndex = index;

  if (viewInstance._bundledStories) {
    viewInstance._bundledStories = { index, importMap, storySorts };
  }

  const preview = viewInstance._preview as ReactNativePreview;
  preview.onStoryIndexChanged().then(() => {
    // With `afterStoryIndexChanged` the preview refreshes the view itself.
    if (!preview.afterStoryIndexChanged) {
      return refreshView(viewInstance);
    }
  });
}
