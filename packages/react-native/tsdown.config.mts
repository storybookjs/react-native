import path from 'node:path';
import { defineConfig } from 'tsdown';

/**
 * Keeps image requires (e.g. the controls color picker's `color-circle.png`) as runtime `require`s
 * so Metro and Re.Pack resolve them as assets. The image is copied to `dist/assets`, and the
 * require is rewritten to point there (all the entries that reach it are in the root of `dist`).
 */
const externalAssets = {
  name: 'storybook-rn-external-assets',
  resolveId(source: string, importer: string | undefined) {
    if (importer && /\.(png|jpe?g|gif|webp)$/.test(source)) {
      return { id: `./assets/${path.basename(source)}`, external: 'relative' };
    }
    return null;
  },
};

/**
 * Keeps the optional peer loaders (`src/controls/optional-peers/*.js`) out of the bundle: each must
 * stay a module of its own (see that folder's README). They're copied to `dist/optional-peers`, and
 * all the entries that reach them are in the root of `dist`.
 */
const optionalPeers = ['datetimepicker', 'slider', 'bottom-sheet'];
const externalOptionalPeers = {
  name: 'storybook-rn-external-optional-peers',
  resolveId(source: string, importer: string | undefined) {
    const match = importer && /(?:^|\/)optional-peers\/([\w-]+)$/.exec(source);
    if (match && optionalPeers.includes(match[1])) {
      return { id: `./optional-peers/${match[1]}.js`, external: 'relative' };
    }
    return null;
  },
};

export default defineConfig((options) => {
  return {
    entry: [
      'src/index.ts',
      'src/preview.ts',
      'src/polyfills.ts',
      'src/open-services.ts',
      'src/withStorybook.ts',
      'src/metro/withStorybook.ts',
      'src/repack/withStorybook.ts',
      'src/stub.tsx',
      'src/node.ts',
      'src/controls/index.ts',
    ],
    format: ['cjs'],
    fixedExtension: false,
    deps: {
      onlyBundle: false,
    },
    plugins: [externalAssets, externalOptionalPeers],
    copy: [
      {
        from: 'src/controls/components/color-picker/resources/color-circle.png',
        to: 'dist/assets',
      },
      ...optionalPeers.map((name) => ({
        from: `src/controls/optional-peers/${name}.js`,
        to: 'dist/optional-peers',
      })),
    ],
    define: {
      'import.meta': '{}',
    },
    // minify: !options.watch,
    clean: !options.watch,
    dts: !options.watch
      ? {
          entry: [
            'src/index.ts',
            'src/preview.ts',
            'src/polyfills.ts',
            'src/open-services.ts',
            'src/withStorybook.ts',
            'src/metro/withStorybook.ts',
            'src/repack/withStorybook.ts',
            'src/node.ts',
            'src/controls/index.ts',
          ],
          resolve: true,
        }
      : false,
  };
});
