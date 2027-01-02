# @storybook/addon-ondevice-controls

## 11.1.0

### Minor Changes

- [#1004](https://github.com/storybookjs/react-native/pull/1004) [`dc5de30`](https://github.com/storybookjs/react-native/commit/dc5de30ee712bbe99fcfdc7c53c4bda9320c9e46) Thanks [@dannyhw](https://github.com/dannyhw)! - Update to Storybook 11.1. `@storybook/react-native` and the UI packages now require `storybook` 11.1.0 or later, matching `@storybook/react` 11.1. TypeScript 7.1 is supported; if you use `babel-plugin-react-docgen-typescript`, install TypeScript 6 alongside it as described in the docs.

## 11.0.1

## 11.0.0

### Major Changes

- [#960](https://github.com/storybookjs/react-native/pull/960) [`c1ec5d5`](https://github.com/storybookjs/react-native/commit/c1ec5d596f141155728707f912dafba12c2267ba) Thanks [@dannyhw](https://github.com/dannyhw)! - Deprecated: Controls are built into `@storybook/react-native`. This package is now an empty compatibility stub. `register` registers nothing (the built-in panel is used) and warns once in development that you can remove the package from `deviceAddons` and uninstall it. `ADDON_ID` and `PARAM_KEY` are still exported. `dist/controlArgTypes` is removed; import `getControlArgTypes` and `hasEnabledControl` from `@storybook/react-native/controls`.

  It no longer depends on `@gorhom/portal`, `polished`, `tinycolor2` or `react-native-modal-datetime-picker`, and no longer has `@react-native-community/datetimepicker`, `@react-native-community/slider` or `@gorhom/bottom-sheet` as peers.

## 11.0.0-next.5

### Major Changes

- [#960](https://github.com/storybookjs/react-native/pull/960) [`c1ec5d5`](https://github.com/storybookjs/react-native/commit/c1ec5d596f141155728707f912dafba12c2267ba) Thanks [@dannyhw](https://github.com/dannyhw)! - Deprecated: Controls are built into `@storybook/react-native`. This package is now an empty compatibility stub. `register` registers nothing (the built-in panel is used) and warns once in development that you can remove the package from `deviceAddons` and uninstall it. `ADDON_ID` and `PARAM_KEY` are still exported. `dist/controlArgTypes` is removed; import `getControlArgTypes` and `hasEnabledControl` from `@storybook/react-native/controls`.

  It no longer depends on `@gorhom/portal`, `polished`, `tinycolor2` or `react-native-modal-datetime-picker`, and no longer has `@react-native-community/datetimepicker`, `@react-native-community/slider` or `@gorhom/bottom-sheet` as peers.

## 11.0.0-next.4

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@11.0.0-next.4
  - @storybook/react-native-theming@11.0.0-next.4

## 11.0.0-next.3

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@11.0.0-next.3
  - @storybook/react-native-theming@11.0.0-next.3

## 11.0.0-next.2

### Minor Changes

- [#972](https://github.com/storybookjs/react-native/pull/972) [`0cb0a55`](https://github.com/storybookjs/react-native/commit/0cb0a55d984c0212d004a5eed7531b59ce4c3f7d) Thanks [@officialasishkumar](https://github.com/officialasishkumar)! - Add the `check` and `inline-check` control types. Like on web, they show a checkbox for each option and set the arg to an array of the checked values.

### Patch Changes

- [#965](https://github.com/storybookjs/react-native/pull/965) [`519baac`](https://github.com/storybookjs/react-native/commit/519baac3dff371d08b1241696f56e4d6b4edd8b5) Thanks [@Purv-Kabaria](https://github.com/Purv-Kabaria)! - Keep the number control's text input controlled when the arg has no value yet, so React no longer warns about an uncontrolled input becoming controlled on web.

- [#958](https://github.com/storybookjs/react-native/pull/958) [`490a3f0`](https://github.com/storybookjs/react-native/commit/490a3f07cf1f27dca3c4d517749b2fff1a7abf1e) Thanks [@dannyhw](https://github.com/dannyhw)! - Fix type errors against React Native 0.88's types, where `View` and `TextInput` refs are `ReactNativeElement`-based instances, `KeyboardEventListener` is no longer exported and style objects are read-only. The sidebar tree nodes now export their prop types (`BranchNodeProps`, `LeafNodeProps`) and ref type (`StoryNodeRef`).

- Updated dependencies [[`87b1d83`](https://github.com/storybookjs/react-native/commit/87b1d83fccee5082122e69a72f6076164e6f28d0)]:
  - @storybook/react-native-ui-common@11.0.0-next.2
  - @storybook/react-native-theming@11.0.0-next.2

## 11.0.0-next.1

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@11.0.0-next.1
  - @storybook/react-native-theming@11.0.0-next.1

## 11.0.0-next.0

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@11.0.0-next.0
  - @storybook/react-native-theming@11.0.0-next.0

## 10.6.2

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.6.2
  - @storybook/react-native-theming@10.6.2

## 10.6.1

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.6.1
  - @storybook/react-native-theming@10.6.1

## 10.6.0

### Minor Changes

- [#922](https://github.com/storybookjs/react-native/pull/922) [`93574f3`](https://github.com/storybookjs/react-native/commit/93574f3bb745a423170b7b6e5a1be7cb7f6137a0) Thanks [@dannyhw](https://github.com/dannyhw)! - update storybook versions

### Patch Changes

- [#920](https://github.com/storybookjs/react-native/pull/920) [`526d613`](https://github.com/storybookjs/react-native/commit/526d6131bc14da683679bb26941e4571d37cf902) Thanks [@dannyhw](https://github.com/dannyhw)! - Honor `control: false`, `control: { disable: true }` and `table: { disable: true }` argType annotations in the on-device Controls panel, matching Storybook web. Previously only `parameters.controls.exclude` and `include` could hide a control on device, and a disabled control would still render as editable.

- Updated dependencies [[`93574f3`](https://github.com/storybookjs/react-native/commit/93574f3bb745a423170b7b6e5a1be7cb7f6137a0)]:
  - @storybook/react-native-ui-common@10.6.0
  - @storybook/react-native-theming@10.6.0

## 10.5.4

### Patch Changes

- [#915](https://github.com/storybookjs/react-native/pull/915) [`612b47a`](https://github.com/storybookjs/react-native/commit/612b47a1014e4c07e65cecb2b9a78cb685b6fa39) Thanks [@ndelangen](https://github.com/ndelangen)! - Require storybook ^10.5.4 so RN picks up core telemetry framework inference

- Updated dependencies [[`612b47a`](https://github.com/storybookjs/react-native/commit/612b47a1014e4c07e65cecb2b9a78cb685b6fa39)]:
  - @storybook/react-native-ui-common@10.5.4
  - @storybook/react-native-theming@10.5.4

## 10.5.3

### Patch Changes

- [#913](https://github.com/storybookjs/react-native/pull/913) [`38ce5e6`](https://github.com/storybookjs/react-native/commit/38ce5e6d02fb09cfd365335b7c102241b8cf34d6) Thanks [@ndelangen](https://github.com/ndelangen)! - Require storybook ^10.5.4 so RN picks up core telemetry framework inference

- Updated dependencies [[`38ce5e6`](https://github.com/storybookjs/react-native/commit/38ce5e6d02fb09cfd365335b7c102241b8cf34d6)]:
  - @storybook/react-native-ui-common@10.5.3
  - @storybook/react-native-theming@10.5.3

## 10.5.2

### Patch Changes

- [#904](https://github.com/storybookjs/react-native/pull/904) [`3090813`](https://github.com/storybookjs/react-native/commit/309081321ff054be5b549be674dc23dcaa5d7655) Thanks [@adam-sajko](https://github.com/adam-sajko)! - Fix mapped `select` controls and conditional `if` visibility on device. `useArgs` read `story.args`, which holds the mapped values, while controls expect the raw option keys (`unmappedArgs`) the same way web Storybook does. It now prefers `unmappedArgs`, so mapped selects match their options and `if` conditions that reference a mapped arg evaluate correctly. Native side of storybookjs/storybook#19130.

- [#911](https://github.com/storybookjs/react-native/pull/911) [`c0da377`](https://github.com/storybookjs/react-native/commit/c0da37774a1318c152daa8f4b159d79e64c2f565) Thanks [@dannyhw](https://github.com/dannyhw)! - address npm audit issues

- [#910](https://github.com/storybookjs/react-native/pull/910) [`2e0f148`](https://github.com/storybookjs/react-native/commit/2e0f148ecfa3a346965129f156dcdb1575d3f1fd) Thanks [@dannyhw](https://github.com/dannyhw)! - update storybook deps

- Updated dependencies [[`c0da377`](https://github.com/storybookjs/react-native/commit/c0da37774a1318c152daa8f4b159d79e64c2f565), [`2e0f148`](https://github.com/storybookjs/react-native/commit/2e0f148ecfa3a346965129f156dcdb1575d3f1fd)]:
  - @storybook/react-native-theming@10.5.2
  - @storybook/react-native-ui-common@10.5.2

## 10.5.1

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.5.1
  - @storybook/react-native-theming@10.5.1

## 10.5.0

### Minor Changes

- [`40f25fa`](https://github.com/storybookjs/react-native/commit/40f25fad669a5034b119e07669e7287c9f51c9bc) Thanks [@dannyhw](https://github.com/dannyhw)! - update deps for compatibility with 10.5 and for audit fixes

### Patch Changes

- Updated dependencies [[`40f25fa`](https://github.com/storybookjs/react-native/commit/40f25fad669a5034b119e07669e7287c9f51c9bc)]:
  - @storybook/react-native-theming@10.5.0
  - @storybook/react-native-ui-common@10.5.0

## 10.4.7

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.4.7
  - @storybook/react-native-theming@10.4.7

## 10.4.6

### Patch Changes

- [#900](https://github.com/storybookjs/react-native/pull/900) [`494c1b7`](https://github.com/storybookjs/react-native/commit/494c1b715194a71df18ac7d3f8fe08501b436cba) Thanks [@dannyhw](https://github.com/dannyhw)! - bump dependencies

- Updated dependencies [[`494c1b7`](https://github.com/storybookjs/react-native/commit/494c1b715194a71df18ac7d3f8fe08501b436cba)]:
  - @storybook/react-native-ui-common@10.4.6
  - @storybook/react-native-theming@10.4.6

## 10.4.5

### Patch Changes

- [#896](https://github.com/storybookjs/react-native/pull/896) [`922c104`](https://github.com/storybookjs/react-native/commit/922c104819152d0af56224ad8daa8dba6ad7f66b) Thanks [@dannyhw](https://github.com/dannyhw)! - fix being broken by incompatible legend list versions by bundling it in

- [#896](https://github.com/storybookjs/react-native/pull/896) [`922c104`](https://github.com/storybookjs/react-native/commit/922c104819152d0af56224ad8daa8dba6ad7f66b) Thanks [@dannyhw](https://github.com/dannyhw)! - bump package versions

- Updated dependencies [[`922c104`](https://github.com/storybookjs/react-native/commit/922c104819152d0af56224ad8daa8dba6ad7f66b), [`922c104`](https://github.com/storybookjs/react-native/commit/922c104819152d0af56224ad8daa8dba6ad7f66b)]:
  - @storybook/react-native-ui-common@10.4.5
  - @storybook/react-native-theming@10.4.5

## 10.4.4

### Patch Changes

- [#891](https://github.com/storybookjs/react-native/pull/891) [`e785fc5`](https://github.com/storybookjs/react-native/commit/e785fc528a68163d49a8662fcaab27a8753b9521) Thanks [@dannyhw](https://github.com/dannyhw)! - update storybook dependencies and fixes for color control

- Updated dependencies [[`e785fc5`](https://github.com/storybookjs/react-native/commit/e785fc528a68163d49a8662fcaab27a8753b9521)]:
  - @storybook/react-native-ui-common@10.4.4
  - @storybook/react-native-theming@10.4.4

## 10.4.3

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.4.3
  - @storybook/react-native-theming@10.4.3

## 10.4.2

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.4.2
  - @storybook/react-native-theming@10.4.2

## 10.4.2-next.0

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.4.2-next.0
  - @storybook/react-native-theming@10.4.2-next.0

## 10.4.1

### Patch Changes

- [#886](https://github.com/storybookjs/react-native/pull/886) [`1efd1ce`](https://github.com/storybookjs/react-native/commit/1efd1ced9b3723f67e6fce6b0b1bdec6808fd3e0) Thanks [@dannyhw](https://github.com/dannyhw)! - apply npm audit fixes

- [#883](https://github.com/storybookjs/react-native/pull/883) [`5e10b7f`](https://github.com/storybookjs/react-native/commit/5e10b7f4240e9b23f63e27ef12412c0b0df9bc90) Thanks [@dannyhw](https://github.com/dannyhw)! - liteui animation changes and select control adjustments

- Updated dependencies [[`1efd1ce`](https://github.com/storybookjs/react-native/commit/1efd1ced9b3723f67e6fce6b0b1bdec6808fd3e0), [`5e10b7f`](https://github.com/storybookjs/react-native/commit/5e10b7f4240e9b23f63e27ef12412c0b0df9bc90)]:
  - @storybook/react-native-theming@10.4.1
  - @storybook/react-native-ui-common@10.4.1

## 10.4.0

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.4.0
  - @storybook/react-native-theming@10.4.0

## 10.3.2

### Patch Changes

- [#875](https://github.com/storybookjs/react-native/pull/875) [`609c1fe`](https://github.com/storybookjs/react-native/commit/609c1fe3996be28184054d9413f2404400d77e52) Thanks [@dannyhw](https://github.com/dannyhw)! - update storybook versions

- Updated dependencies [[`609c1fe`](https://github.com/storybookjs/react-native/commit/609c1fe3996be28184054d9413f2404400d77e52), [`b3e2164`](https://github.com/storybookjs/react-native/commit/b3e2164f33988b7b1cb7046eeb46cce79f2273e1)]:
  - @storybook/react-native-ui-common@10.3.2
  - @storybook/react-native-theming@10.3.2

## 10.3.1

### Patch Changes

- [#870](https://github.com/storybookjs/react-native/pull/870) [`7456b7f`](https://github.com/storybookjs/react-native/commit/7456b7fb858a13df814289a39bd4a7fa4a5e31c2) Thanks [@dannyhw](https://github.com/dannyhw)! - update storybook dependencies and fix mcp tool name change

- Updated dependencies [[`7456b7f`](https://github.com/storybookjs/react-native/commit/7456b7fb858a13df814289a39bd4a7fa4a5e31c2)]:
  - @storybook/react-native-ui-common@10.3.1
  - @storybook/react-native-theming@10.3.1

## 10.3.0

### Patch Changes

- [#857](https://github.com/storybookjs/react-native/pull/857) [`32b4cee`](https://github.com/storybookjs/react-native/commit/32b4cee543b92128fd52b996eba66a48fbcdd3e3) Thanks [@dannyhw](https://github.com/dannyhw)! - fix: addon panels only update when active

- [#855](https://github.com/storybookjs/react-native/pull/855) [`6b85c99`](https://github.com/storybookjs/react-native/commit/6b85c9934532ade16f854b07084566d08693965a) Thanks [@dannyhw](https://github.com/dannyhw)! - update dev deps and lock to fix duplicate deps

- Updated dependencies [[`a61dbc0`](https://github.com/storybookjs/react-native/commit/a61dbc0c700f16270128b12fd25be284ada993b0), [`f74c577`](https://github.com/storybookjs/react-native/commit/f74c577ff040c5039024ab9c5fc63fae0eec0a91), [`6b85c99`](https://github.com/storybookjs/react-native/commit/6b85c9934532ade16f854b07084566d08693965a)]:
  - @storybook/react-native-ui-common@10.3.0
  - @storybook/react-native-theming@10.3.0

## 10.3.0-next.6

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.3.0-next.6
  - @storybook/react-native-theming@10.3.0-next.6

## 10.3.0-next.5

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.3.0-next.5
  - @storybook/react-native-theming@10.3.0-next.5

## 10.3.0-next.4

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.3.0-next.4
  - @storybook/react-native-theming@10.3.0-next.4

## 10.3.0-next.3

### Patch Changes

- [#857](https://github.com/storybookjs/react-native/pull/857) [`32b4cee`](https://github.com/storybookjs/react-native/commit/32b4cee543b92128fd52b996eba66a48fbcdd3e3) Thanks [@dannyhw](https://github.com/dannyhw)! - fix: addon panels only update when active

- [#855](https://github.com/storybookjs/react-native/pull/855) [`6b85c99`](https://github.com/storybookjs/react-native/commit/6b85c9934532ade16f854b07084566d08693965a) Thanks [@dannyhw](https://github.com/dannyhw)! - update dev deps and lock to fix duplicate deps

- Updated dependencies [[`6b85c99`](https://github.com/storybookjs/react-native/commit/6b85c9934532ade16f854b07084566d08693965a)]:
  - @storybook/react-native-ui-common@10.3.0-next.3
  - @storybook/react-native-theming@10.3.0-next.3

## 10.3.0-next.2

### Patch Changes

- Updated dependencies [[`f74c577`](https://github.com/storybookjs/react-native/commit/f74c577ff040c5039024ab9c5fc63fae0eec0a91)]:
  - @storybook/react-native-ui-common@10.3.0-next.2
  - @storybook/react-native-theming@10.3.0-next.2

## 10.3.0-next.1

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.3.0-next.1
  - @storybook/react-native-theming@10.3.0-next.1

## 10.3.0-next.0

### Patch Changes

- Updated dependencies [[`a61dbc0`](https://github.com/storybookjs/react-native/commit/a61dbc0c700f16270128b12fd25be284ada993b0)]:
  - @storybook/react-native-ui-common@10.3.0-next.0
  - @storybook/react-native-theming@10.3.0-next.0

## 10.2.3

### Patch Changes

- Updated dependencies [[`769f13e`](https://github.com/storybookjs/react-native/commit/769f13e80d925c7f88ae878dd8566534f1db4588)]:
  - @storybook/react-native-ui-common@10.2.3
  - @storybook/react-native-theming@10.2.3

## 10.2.2

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.2.2
  - @storybook/react-native-theming@10.2.2

## 10.2.2-next.8

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.2.2-next.8
  - @storybook/react-native-theming@10.2.2-next.8

## 10.2.2-next.7

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.2.2-next.7
  - @storybook/react-native-theming@10.2.2-next.7

## 10.2.2-next.6

### Patch Changes

- Updated dependencies []:
  - @storybook/react-native-ui-common@10.2.2-next.6
  - @storybook/react-native-theming@10.2.2-next.6
