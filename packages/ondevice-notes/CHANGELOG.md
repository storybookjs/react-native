# @storybook/addon-ondevice-notes

## 11.1.0

### Minor Changes

- [#1004](https://github.com/storybookjs/react-native/pull/1004) [`dc5de30`](https://github.com/storybookjs/react-native/commit/dc5de30ee712bbe99fcfdc7c53c4bda9320c9e46) Thanks [@dannyhw](https://github.com/dannyhw)! - Update to Storybook 11.1. `@storybook/react-native` and the UI packages now require `storybook` 11.1.0 or later, matching `@storybook/react` 11.1. TypeScript 7.1 is supported; if you use `babel-plugin-react-docgen-typescript`, install TypeScript 6 alongside it as described in the docs.

### Patch Changes

- Updated dependencies [[`dc5de30`](https://github.com/storybookjs/react-native/commit/dc5de30ee712bbe99fcfdc7c53c4bda9320c9e46)]:
  - @storybook/react-native-theming@11.1.0

## 11.0.1

### Patch Changes

- [#995](https://github.com/storybookjs/react-native/pull/995) [`8c85090`](https://github.com/storybookjs/react-native/commit/8c85090664cd0823222853d2505ad954ff87ed51) Thanks [@dannyhw](https://github.com/dannyhw)! - Require Storybook 11.0.0 or later in peer dependencies, instead of 11.0.0-beta.1.

- Updated dependencies []:
  - @storybook/react-native-theming@11.0.1

## 11.0.0

### Minor Changes

- [#927](https://github.com/storybookjs/react-native/pull/927) [`3e4b969`](https://github.com/storybookjs/react-native/commit/3e4b96911eca3c94aece2e36caf1baf4d2aa07b4) Thanks [@hryhoriiK97](https://github.com/hryhoriiK97)! - Notes can now be rendered natively with `react-native-enriched-markdown`.

  Install `react-native-enriched-markdown` in your app and rebuild it (`npx expo prebuild` or `pod install`); the addon picks it up automatically and renders notes as native text with support for GitHub Flavored Markdown tables, task lists, `==highlight==`, superscript, subscript and syntax-highlighted code blocks. Without it, or where its native module is unavailable (Expo Go, tvOS, old architecture), notes keep using the previous JavaScript renderer, so nothing changes for existing setups.

  Highlighting and LaTeX math add native code to your app; if you only need plain notes, add `"enriched-markdown": { "enableCodeHighlight": false, "enableMath": false }` to your app's `package.json`.

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@11.0.0

## 11.0.0-next.5

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@11.0.0-next.5

## 11.0.0-next.4

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@11.0.0-next.4

## 11.0.0-next.3

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@11.0.0-next.3

## 11.0.0-next.2

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@11.0.0-next.2

## 11.0.0-next.1

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@11.0.0-next.1

## 11.0.0-next.0

### Minor Changes

- [#927](https://github.com/storybookjs/react-native/pull/927) [`3e4b969`](https://github.com/storybookjs/react-native/commit/3e4b96911eca3c94aece2e36caf1baf4d2aa07b4) Thanks [@hryhoriiK97](https://github.com/hryhoriiK97)! - Notes can now be rendered natively with `react-native-enriched-markdown`.

  Install `react-native-enriched-markdown` in your app and rebuild it (`npx expo prebuild` or `pod install`); the addon picks it up automatically and renders notes as native text with support for GitHub Flavored Markdown tables, task lists, `==highlight==`, superscript, subscript and syntax-highlighted code blocks. Without it, or where its native module is unavailable (Expo Go, tvOS, old architecture), notes keep using the previous JavaScript renderer, so nothing changes for existing setups.

  Highlighting and LaTeX math add native code to your app; if you only need plain notes, add `"enriched-markdown": { "enableCodeHighlight": false, "enableMath": false }` to your app's `package.json`.

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@11.0.0-next.0

## 10.6.2

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.6.2

## 10.6.1

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.6.1

## 10.6.0

### Minor Changes

- [#922](https://github.com/storybookjs/react-native/pull/922) [`93574f3`](https://github.com/storybookjs/react-native/commit/93574f3bb745a423170b7b6e5a1be7cb7f6137a0) Thanks [@dannyhw](https://github.com/dannyhw)! - update storybook versions

### Patch Changes

- Updated dependencies [[`93574f3`](https://github.com/storybookjs/react-native/commit/93574f3bb745a423170b7b6e5a1be7cb7f6137a0)]:
  - @storybook/react-native-theming@10.6.0

## 10.5.4

### Patch Changes

- [#915](https://github.com/storybookjs/react-native/pull/915) [`612b47a`](https://github.com/storybookjs/react-native/commit/612b47a1014e4c07e65cecb2b9a78cb685b6fa39) Thanks [@ndelangen](https://github.com/ndelangen)! - Require storybook ^10.5.4 so RN picks up core telemetry framework inference

- Updated dependencies [[`612b47a`](https://github.com/storybookjs/react-native/commit/612b47a1014e4c07e65cecb2b9a78cb685b6fa39)]:
  - @storybook/react-native-theming@10.5.4

## 10.5.3

### Patch Changes

- [#913](https://github.com/storybookjs/react-native/pull/913) [`38ce5e6`](https://github.com/storybookjs/react-native/commit/38ce5e6d02fb09cfd365335b7c102241b8cf34d6) Thanks [@ndelangen](https://github.com/ndelangen)! - Require storybook ^10.5.4 so RN picks up core telemetry framework inference

- Updated dependencies [[`38ce5e6`](https://github.com/storybookjs/react-native/commit/38ce5e6d02fb09cfd365335b7c102241b8cf34d6)]:
  - @storybook/react-native-theming@10.5.3

## 10.5.2

### Patch Changes

- [#911](https://github.com/storybookjs/react-native/pull/911) [`c0da377`](https://github.com/storybookjs/react-native/commit/c0da37774a1318c152daa8f4b159d79e64c2f565) Thanks [@dannyhw](https://github.com/dannyhw)! - address npm audit issues

- [#910](https://github.com/storybookjs/react-native/pull/910) [`2e0f148`](https://github.com/storybookjs/react-native/commit/2e0f148ecfa3a346965129f156dcdb1575d3f1fd) Thanks [@dannyhw](https://github.com/dannyhw)! - update storybook deps

- Updated dependencies [[`c0da377`](https://github.com/storybookjs/react-native/commit/c0da37774a1318c152daa8f4b159d79e64c2f565), [`2e0f148`](https://github.com/storybookjs/react-native/commit/2e0f148ecfa3a346965129f156dcdb1575d3f1fd)]:
  - @storybook/react-native-theming@10.5.2

## 10.5.1

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.5.1

## 10.5.0

### Minor Changes

- [`40f25fa`](https://github.com/storybookjs/react-native/commit/40f25fad669a5034b119e07669e7287c9f51c9bc) Thanks [@dannyhw](https://github.com/dannyhw)! - update deps for compatibility with 10.5 and for audit fixes

### Patch Changes

- Updated dependencies [[`40f25fa`](https://github.com/storybookjs/react-native/commit/40f25fad669a5034b119e07669e7287c9f51c9bc)]:
  - @storybook/react-native-theming@10.5.0

## 10.4.7

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.4.7

## 10.4.6

### Patch Changes

- [#900](https://github.com/storybookjs/react-native/pull/900) [`494c1b7`](https://github.com/storybookjs/react-native/commit/494c1b715194a71df18ac7d3f8fe08501b436cba) Thanks [@dannyhw](https://github.com/dannyhw)! - bump dependencies

- Updated dependencies [[`494c1b7`](https://github.com/storybookjs/react-native/commit/494c1b715194a71df18ac7d3f8fe08501b436cba)]:
  - @storybook/react-native-theming@10.4.6

## 10.4.5

### Patch Changes

- [#896](https://github.com/storybookjs/react-native/pull/896) [`922c104`](https://github.com/storybookjs/react-native/commit/922c104819152d0af56224ad8daa8dba6ad7f66b) Thanks [@dannyhw](https://github.com/dannyhw)! - fix being broken by incompatible legend list versions by bundling it in

- [#896](https://github.com/storybookjs/react-native/pull/896) [`922c104`](https://github.com/storybookjs/react-native/commit/922c104819152d0af56224ad8daa8dba6ad7f66b) Thanks [@dannyhw](https://github.com/dannyhw)! - bump package versions

- Updated dependencies []:
  - @storybook/react-native-theming@10.4.5

## 10.4.4

### Patch Changes

- [#891](https://github.com/storybookjs/react-native/pull/891) [`e785fc5`](https://github.com/storybookjs/react-native/commit/e785fc528a68163d49a8662fcaab27a8753b9521) Thanks [@dannyhw](https://github.com/dannyhw)! - update storybook dependencies and fixes for color control

- Updated dependencies []:
  - @storybook/react-native-theming@10.4.4

## 10.4.3

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.4.3

## 10.4.2

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.4.2

## 10.4.2-next.0

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.4.2-next.0

## 10.4.1

### Patch Changes

- [#886](https://github.com/storybookjs/react-native/pull/886) [`1efd1ce`](https://github.com/storybookjs/react-native/commit/1efd1ced9b3723f67e6fce6b0b1bdec6808fd3e0) Thanks [@dannyhw](https://github.com/dannyhw)! - apply npm audit fixes

- [#883](https://github.com/storybookjs/react-native/pull/883) [`5e10b7f`](https://github.com/storybookjs/react-native/commit/5e10b7f4240e9b23f63e27ef12412c0b0df9bc90) Thanks [@dannyhw](https://github.com/dannyhw)! - liteui animation changes and select control adjustments

- Updated dependencies [[`1efd1ce`](https://github.com/storybookjs/react-native/commit/1efd1ced9b3723f67e6fce6b0b1bdec6808fd3e0), [`5e10b7f`](https://github.com/storybookjs/react-native/commit/5e10b7f4240e9b23f63e27ef12412c0b0df9bc90)]:
  - @storybook/react-native-theming@10.4.1

## 10.4.0

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.4.0

## 10.3.2

### Patch Changes

- [#875](https://github.com/storybookjs/react-native/pull/875) [`609c1fe`](https://github.com/storybookjs/react-native/commit/609c1fe3996be28184054d9413f2404400d77e52) Thanks [@dannyhw](https://github.com/dannyhw)! - update storybook versions

- Updated dependencies []:
  - @storybook/react-native-theming@10.3.2

## 10.3.1

### Patch Changes

- [#870](https://github.com/storybookjs/react-native/pull/870) [`7456b7f`](https://github.com/storybookjs/react-native/commit/7456b7fb858a13df814289a39bd4a7fa4a5e31c2) Thanks [@dannyhw](https://github.com/dannyhw)! - update storybook dependencies and fix mcp tool name change

- Updated dependencies []:
  - @storybook/react-native-theming@10.3.1

## 10.3.0

### Patch Changes

- [#857](https://github.com/storybookjs/react-native/pull/857) [`32b4cee`](https://github.com/storybookjs/react-native/commit/32b4cee543b92128fd52b996eba66a48fbcdd3e3) Thanks [@dannyhw](https://github.com/dannyhw)! - fix: addon panels only update when active

- [#855](https://github.com/storybookjs/react-native/pull/855) [`6b85c99`](https://github.com/storybookjs/react-native/commit/6b85c9934532ade16f854b07084566d08693965a) Thanks [@dannyhw](https://github.com/dannyhw)! - update dev deps and lock to fix duplicate deps

- Updated dependencies []:
  - @storybook/react-native-theming@10.3.0

## 10.3.0-next.6

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.3.0-next.6

## 10.3.0-next.5

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.3.0-next.5

## 10.3.0-next.4

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.3.0-next.4

## 10.3.0-next.3

### Patch Changes

- [#857](https://github.com/storybookjs/react-native/pull/857) [`32b4cee`](https://github.com/storybookjs/react-native/commit/32b4cee543b92128fd52b996eba66a48fbcdd3e3) Thanks [@dannyhw](https://github.com/dannyhw)! - fix: addon panels only update when active

- [#855](https://github.com/storybookjs/react-native/pull/855) [`6b85c99`](https://github.com/storybookjs/react-native/commit/6b85c9934532ade16f854b07084566d08693965a) Thanks [@dannyhw](https://github.com/dannyhw)! - update dev deps and lock to fix duplicate deps

- Updated dependencies []:
  - @storybook/react-native-theming@10.3.0-next.3

## 10.3.0-next.2

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.3.0-next.2

## 10.3.0-next.1

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.3.0-next.1

## 10.3.0-next.0

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.3.0-next.0

## 10.2.3

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.2.3

## 10.2.2

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.2.2

## 10.2.2-next.8

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.2.2-next.8

## 10.2.2-next.7

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.2.2-next.7

## 10.2.2-next.6

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-theming@10.2.2-next.6
