// Same values as the built-in Controls addon in `@storybook/react-native`.
export const ADDON_ID = 'RNCONTROLS';
export const PARAM_KEY = 'controls';

// Provided by React Native at runtime; this package has no react-native or DOM types.
declare const __DEV__: boolean | undefined;
declare const console: { warn(...data: unknown[]): void };

let warned = false;

/**
 * Controls are built into `@storybook/react-native` and registered by default, so this registers
 * nothing. It's kept so configs that still list this package in `deviceAddons` keep working.
 */
export function register() {
  if (typeof __DEV__ !== 'undefined' && __DEV__ && !warned) {
    warned = true;
    console.warn(
      '[storybook] @storybook/addon-ondevice-controls is no longer needed: the Controls addon is ' +
        "built into @storybook/react-native. Remove it from 'deviceAddons' in .rnstorybook/main " +
        'and uninstall it.'
    );
  }
}
