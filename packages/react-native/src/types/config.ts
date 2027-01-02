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
   * Experimental. Enable the built-in on-device Interactions panel, which lists the steps and
   * assertions from a story's play function and can rerun it. Play functions run and get the
   * story's root element as `canvasElement`. Dispatching events on elements needs a React Native
   * version with `EventTarget` support on elements, currently the Canary release channel.
   * @default false
   */
  ondeviceInteractions?: boolean;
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
  framework?: '@storybook/react-native';
}
