---
'@storybook/react-native': patch
---

Storybook no longer fails to start with "Property 'EventTarget' doesn't exist" on React Native versions before 0.86. `storybook/test` creates an `EventTarget` and subclasses `Event` as soon as it's imported, and React Native only provides these globals from 0.86, so `@storybook/react-native/polyfills` now adds them from `event-target-shim` when they're missing.
