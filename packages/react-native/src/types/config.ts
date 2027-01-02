import type { StorybookConfig as StorybookConfigBase } from 'storybook/internal/types';
import type { ReactNativeOptions } from '../Start';

export type Features = {
  /**
   * The built-in on-device Backgrounds panel. On by default; set to `false` to disable it.
   * @default true
   */
  ondeviceBackgrounds?: boolean;
  /**
   * The built-in on-device actions addon panel. Enabled by default; set to `false` to disable it.
   * Replaces `@storybook/addon-ondevice-actions`, which you can remove from `deviceAddons`.
   * @default true
   */
  ondeviceActions?: boolean;
  /**
   * The built-in on-device Controls panel. On by default; set to `false` to turn it off.
   * `@storybook/addon-ondevice-controls` is no longer needed, and the native date picker and
   * slider are optional.
   * @default true
   */
  ondeviceControls?: boolean;
  /**
   * Experimental. Reads the props of each story's component with Storybook's server-side docgen
   * instead of relying only on `babel-plugin-react-docgen-typescript`. The channel server (enabled
   * with the `websockets` option of `withStorybook`) runs Storybook's `core/docgen` service, and the
   * Controls panel builds its rows from it. Off by default.
   * @default false
   */
  docgenServer?: boolean;
};

type Addon = string | { name: string; options?: Record<string, any> };

export interface StorybookConfig {
  stories: StorybookConfigBase['stories'];
  /**
   * Addons loaded only at runtime on the device and merged into
   * `storybook.requires`. Not evaluated as presets by Storybook Core, which
   * avoids failures during server-side operations like `extract`.
   */
  deviceAddons?: Addon[];
  /**
   * Sorts the stories. Each sorter only orders the stories that the sorters before it consider
   * equal. Comparator functions are copied into `storybook.requires` from their source, so they
   * can't use anything from outside their own body.
   */
  storySorts?: StorybookConfigBase['storySorts'];
  // TODO move this to params
  reactNative?: ReactNativeOptions;
  features?: Features;
  /**
   * With `features.docgenServer`, `docgenSpecifier` names the TypeScript package docgen loads
   * instead of the project's `typescript`, such as TypeScript 7.1 or newer installed under another
   * name, for docgen that is faster and uses less memory. Docgen can't use TypeScript 7.0.
   */
  typescript?: { docgenSpecifier?: string };
  framework?: '@storybook/react-native';
}
