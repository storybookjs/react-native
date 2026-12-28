This file provides guidance to agents when working with code in this repository.

## Development Commands

```sh
# Initial Setup
pnpm install
pnpm build

# Development
pnpm dev        # Watch all packages for changes
pnpm example    # Run the expo example app with Storybook

# Story Generation
pnpm -F expo-example storybook-generate # Regenerate storybook.requires.ts

# Testing
pnpm test       # Run unit tests across all packages
pnpm test:ci    # Run tests in CI mode

# Code Quality
pnpm lint       # Run ESLint across the codebase
pnpm format:check   # Check Prettier formatting
pnpm format:fix     # Auto-fix Prettier formatting

# Documentation (from docs/ directory)
cd docs
pnpm start      # Start development server
pnpm build      # Build documentation
pnpm serve      # Serve built documentation
```

## Architecture Overview

**pnpm workspaces monorepo** containing React Native Storybook packages.

### Packages

**Apps**

- examples/expo-example - Expo example app showcasing Storybook
- docs - Documentation site for Storybook React Native

**Core:**

- `@storybook/react-native` - Main package providing Storybook functionality
- `@storybook/react-native-ui` - Full UI components for on-device Storybook
- `@storybook/react-native-ui-lite` - Lightweight UI components
- `@storybook/react-native-ui-common` - Shared UI components
- `@storybook/react-native-theming` - Theming utilities

**On-Device Addons:**

- `@storybook/addon-ondevice-actions` - Deprecated stub; actions are built into `@storybook/react-native` (`src/actions/`)
- `@storybook/addon-ondevice-backgrounds` - Deprecated stub; backgrounds are built into `@storybook/react-native` (`src/backgrounds/`)
- `@storybook/addon-ondevice-controls` - Deprecated no-op stub; Controls are built into `@storybook/react-native` (`src/controls`, on by default)
- `@storybook/addon-ondevice-notes` - Add markdown documentation to stories

### Build System & Metro Configuration

- Uses **tsup** for TypeScript compilation (ES2022, CommonJS output)
- Each package has its own `tsup.config.ts`
- `pnpm prepare` in a package builds it

The `withStorybook` Metro wrapper (for Metro-based projects):

- Enables `unstable_allowRequireContext` for dynamic story imports
- Automatically generates `storybook.requires.ts` file
- Optional WebSocket server for remote control
- Can be conditionally enabled/disabled via `enabled` option
- Supports `liteMode` for reduced bundle size

The `StorybookPlugin` (for Re.Pack/Rspack/Webpack projects):

- Alternative to `withStorybook` for non-Metro bundlers
- Imported from `@storybook/react-native/repack/withStorybook`
- Requires `enablePackageExports: true` in rspack resolve options
- Uses `DefinePlugin` for build-time `STORYBOOK_ENABLED` constant
- No `require.context` configuration needed (rspack handles it natively)
- Same options as `withStorybook` (enabled, configPath, useJs, docTools, liteMode, websockets)

### Testing

- Uses **jest** with `jest-expo` preset
- `universal-test-renderer` for portable story testing
- Story generation tested with Node's native test runner

### Key Concepts

1. **CSF (Component Story Format)** - Standard story syntax
2. **On-device UI** - Native UI that runs directly on mobile devices
3. **Story requires generation** - Automatic generation of story imports via Metro
4. **Portable stories** - Reuse stories in unit tests
5. **WebSocket support** - Remote control stories from external devices
6. **Lite mode** - Alternative UI without heavy dependencies (reanimated, etc.)

## On-Device Testing Tools

- use agent-device to control a simulator `agent-device --help`
- use rn-logs to get metro logs `rn-logs logs --help`
- use `sb-rn` to look up component docs and drive Storybook on the device (`npx sb-rn --help`, run from the example app directory)
- the storybook mcp offers the same tools over MCP

```sh
npx sb-rn status                                   # connected devices, current story, args, globals
npx sb-rn stories select --storyId controlexamples-controlexample--example
npx sb-rn args update --args '{"name":"Alice","age":25}'
npx sb-rn docs show --id controlexamples-controlexample
```

`sb-rn` finds the channel server Metro started in that app; pass `--port` if it runs on another port. Raw events can still be sent to the channel server with `curl -X POST http://localhost:7007/send-event -H "Content-Type: application/json" -d '{"type":"...","args":[...]}'`.

### agent-device (iOS/Android Simulator Control)

```bash
agent-device open host.exp.Exponent --relaunch  # Relaunch Expo Go
agent-device snapshot -c                         # Take accessibility snapshot (shows @refs)
agent-device click @e14                          # Click element by ref from snapshot
agent-device find "Press me" click               # Find text and click it
```

After relaunching, you need to press the "Expo Example" to go to it.

### rn-logs (React Native Log Streaming)

```bash
rn-logs apps                              # List running apps
rn-logs logs --app "host.exp.Exponent"    # Stream logs from Expo Go
```
