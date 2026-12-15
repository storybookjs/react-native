// The preset of the `@storybook/react-native` framework.
//
// Storybook only reads these properties when it runs its `services` preset with
// `features.docgenServer` on, which React Native Storybook does only when the project opts in (see
// `docs/docs/intro/configuration/docgen-server.md`). They hand that service React's docgen
// provider, which runs React's server-side docgen in a worker. `@storybook/react/preset` is an ES
// module, so it is imported lazily rather than at load time.
//
// React's story-docs provider (code snippets) is left out: there is no Code panel on the device.

const loadReactPreset = () => import('@storybook/react/preset');

module.exports = {
  experimental_docgenProvider: async (existing, options) => {
    const { experimental_docgenProvider } = await loadReactPreset();
    return experimental_docgenProvider(existing, options);
  },
  // Asked by the docgen hub when it starts: whether a TypeScript that React's docgen can use
  // resolves (Storybook warns about the one it found when not). It forwards React's
  // `isDocgenProviderEnabled` under another name, as that name would also turn `docgenServer` on by
  // default for Storybook CLI commands run on this config.
  experimental_reactNativeDocgenReady: async (existing, options) => {
    const { isDocgenProviderEnabled } = await loadReactPreset();
    return isDocgenProviderEnabled(existing, options);
  },
};
