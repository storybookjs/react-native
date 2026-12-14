# expo-new-wrapper-example

Minimal Expo app that exercises the new universal `withStorybook` wrapper at
[`@storybook/react-native/withStorybook`](../../packages/react-native/src/withStorybook.ts).

It is intentionally separate from [`expo-example`](../expo-example) so the new
wrapper's behavior can be exercised in isolation, without rozenite, secured
websockets, EAS, or other extras getting in the way.

## How it works

The new wrapper performs an entry-point swap at the Metro resolver level. When
Storybook is enabled, Metro asks for the project entry (`index.js`) and the
resolver redirects it to `.rnstorybook/index.tsx`.

```mermaid
flowchart LR
  subgraph enabled [pnpm storybook]
    Enabled_indexJs[index.js] -->|"swap (resolver)"| SBIndex[.rnstorybook/index.tsx]
    SBIndex --> RegSB["registerRootComponent(StorybookUIRoot)"]
  end
  subgraph disabled [pnpm start]
    Disabled_indexJs[index.js] --> AppTsx[App.tsx]
    AppTsx --> RegApp["registerRootComponent(App)"]
  end
```

This means `.rnstorybook/index.tsx` becomes the bundle entry, so it is
responsible for calling `registerRootComponent` itself. There is no magic
shim — what you see is what gets executed.

When Storybook is disabled, the wrapper returns the Metro config unchanged.
`index.js` -> `App.tsx` runs as the real (placeholder) app, and Storybook is
not in the bundle because nothing imports it.

## Scripts

- `pnpm storybook` — sets `EXPO_PUBLIC_STORYBOOK_ENABLED=true` and starts Expo.
  Metro swaps the entry to `.rnstorybook/index.tsx` and the on-device Storybook
  UI is shown.
- `pnpm ios` / `pnpm android` — same as `pnpm storybook`, targeted at a
  simulator.
- `pnpm start` — plain `expo start`, no env var. The placeholder `App.tsx`
  renders.
- `pnpm check` — TypeScript check.

## Visual tests with Chromatic

This example is set up for [Chromatic's React Native visual testing](https://www.chromatic.com/docs/react-native).
`chromatic.config.json` holds the project token.
It also skips stories Chromatic should not snapshot (`reactNative.excludeStoryIds`):
the generated PerfTesting stories and the loading stories, whose spinner animation
captures in a different frame on every run.

- `pnpm chromatic` builds a release `storybook.apk` and simulator `storybook.app`,
  uploads them, and runs the snapshots on Chromatic's emulator and simulator.
- `pnpm chromatic:build --platform android` (or `ios`) only builds the artifacts into
  `storybook-static/`. Upload them later with `pnpm chromatic -d storybook-static`.

No app code is specific to Chromatic. The Chromatic CLI builds with
`STORYBOOK_ENABLED=true`, `STORYBOOK_DISABLE_UI=true`, `STORYBOOK_SERVER=false` and a
`STORYBOOK_WS_HOST` that points at its capture server. `withStorybook` reads all of
them: it swaps the entry to `.rnstorybook/index.tsx`, writes the websocket host into
`storybook.requires.ts`, hides the on-device UI and skips the local channel server.

Run `pnpm build` at the repo root first so the workspace packages are built. The
`Chromatic` GitHub workflow builds iOS and Android in parallel and uploads both.

The workflow caches `storybook.app` and `storybook.apk` under an
[Expo fingerprint](https://docs.expo.dev/versions/latest/sdk/fingerprint/) of the
native project. When a change only touches JS, it skips the native compile and runs
`node scripts/chromatic-native.mjs repack <ios|android> <cached app> <output>`, which
bundles the JS with the same environment Chromatic uses and swaps it into the cached
app with [`@expo/repack-app`](https://github.com/expo/repack-app). Changing native
dependencies, config plugins or the app config changes the fingerprint and triggers a
full build.

## Migration notes

Compared to the old `@storybook/react-native/metro/withStorybook`, two patterns
have changed in this example:

1. `.rnstorybook/index.tsx` is now a bootstrap entry. It must call
   `registerRootComponent` (Expo) or `AppRegistry.registerComponent` (bare RN).
   It does not need to default-export a component anymore.
2. `App.tsx` does not import `.rnstorybook`. Reaching Storybook is the
   wrapper's job, not the app's. As a side benefit, `pnpm start` honestly
   excludes Storybook from the bundle.

## What is not covered here

- Re.Pack — the universal wrapper's `enhanceRepackConfig` branch is not
  exercised. A separate Re.Pack example is the natural follow-up.
- `expo-router` — `resolveEntryPoint`'s `expo-router/entry` detection is also
  unexercised here. Add an `expo-router` variant if you want to cover it.
- The wider feature set demoed in `expo-example` (secured websockets, MCP,
  rozenite, screenshot testing, web). Use `expo-example` for those.
