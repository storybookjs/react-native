---
'@storybook/react-native': patch
---

Fix a type error when passing your Metro config to `withStorybook` in a TypeScript `metro.config.ts`. The package now uses the Metro types from your project instead of a bundled copy, through an optional `metro-config` peer dependency.
