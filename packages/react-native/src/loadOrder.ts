/**
 * Import this before any other `storybook/*` module.
 *
 * Storybook's instrumenter reads the preview API's `addons` global once, when it loads, and never
 * reports a call if it isn't there yet, so the Interactions panel would stay empty. The preview API
 * imports `storybook/internal/csf`, which imports `storybook/test` and with it the instrumenter,
 * before setting that global. Entering this import cycle through `csf` sets the global first.
 */
import './polyfills';
import 'storybook/internal/csf';
