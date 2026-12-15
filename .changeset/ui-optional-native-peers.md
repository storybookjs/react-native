---
'@storybook/react-native-ui': patch
---

`react-native-reanimated`, `react-native-gesture-handler`, `@gorhom/bottom-sheet` and `react-native-svg` are now optional peers of `@storybook/react-native-ui`. Apps that use `LiteUI` with `liteMode` no longer get them installed by npm, which failed the next install on React Native versions that the latest Reanimated does not support.
