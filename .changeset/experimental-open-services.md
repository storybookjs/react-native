---
"@storybook/react-native": minor
---

Add `experimental_openServices` to `withStorybook`. When enabled, the app connects to the project's running `storybook dev` as a headless runtime (via `storybook-addon-headless`), so `storybook tools runtime …` and MCP clients can list it, render stories with args and globals, and see what it shows. The app fetches the dev server's token from Metro on every connect, reconnects after a `storybook dev` restart, and re-announces its stories after Fast Refresh. Off by default.
