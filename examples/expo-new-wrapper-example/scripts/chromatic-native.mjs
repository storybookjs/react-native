#!/usr/bin/env node
// Lets CI reuse a native Storybook build for Chromatic when only JS changed.
//
//   node scripts/chromatic-native.mjs fingerprint <ios|android>
//     Prints a hash of everything that affects the native build. CI uses it as
//     the cache key for storybook.app / storybook.apk.
//
//   node scripts/chromatic-native.mjs repack <ios|android> <source> <output>
//     Rebuilds the JS bundle the way `chromatic react-native-build` does and
//     swaps it into a cached storybook.app / storybook.apk, skipping the native
//     compile.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFingerprintAsync } from '@expo/fingerprint';
import { repackAppAndroidAsync, repackAppIosAsync } from '@expo/repack-app';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// The environment `chromatic react-native-build` (chromatic 18.x) builds with, so
// a repacked app connects to Chromatic's capture server like a full build does.
const chromaticHost = 'react-native.capture.chromatic.com';
const chromaticEnv = {};
for (const [name, value] of Object.entries({
  STORYBOOK_ENABLED: 'true',
  STORYBOOK_DISABLE_UI: 'true',
  STORYBOOK_SERVER: 'false',
  STORYBOOK_WEBSOCKET_HOST: chromaticHost,
  STORYBOOK_WS_HOST: chromaticHost,
  STORYBOOK_WEBSOCKET_PORT: '7007',
  STORYBOOK_WS_PORT: '7007',
  STORYBOOK_WEBSOCKET_SECURED: 'true',
  STORYBOOK_WS_SECURED: 'true',
})) {
  chromaticEnv[name] = value;
  chromaticEnv[`EXPO_PUBLIC_${name}`] = value;
}

const [command, platform, source, output] = process.argv.slice(2);

if (platform !== 'ios' && platform !== 'android') {
  fail('platform must be ios or android');
}

if (command === 'fingerprint') {
  const { hash } = await createFingerprintAsync(projectRoot, { platforms: [platform] });
  console.log(hash);
} else if (command === 'repack') {
  if (!source || !output) {
    fail('repack needs a source app and an output path');
  }
  const outputPath = path.resolve(output);
  const outputDir = path.dirname(outputPath);
  await mkdir(outputDir, { recursive: true });
  Object.assign(process.env, chromaticEnv);
  const repack = platform === 'ios' ? repackAppIosAsync : repackAppAndroidAsync;
  await repack({
    platform,
    projectRoot,
    sourceAppPath: path.resolve(source),
    outputPath,
    // Next to the output, so moving the finished app never crosses filesystems
    workingDirectory: path.join(outputDir, `.repack-${platform}`),
    exportEmbedOptions: {},
    env: chromaticEnv,
  });
  console.log(`Repacked ${path.relative(process.cwd(), outputPath)}`);
} else {
  fail('command must be fingerprint or repack');
}

function fail(message) {
  console.error(
    `${message}\nUsage: chromatic-native.mjs fingerprint <ios|android>\n       chromatic-native.mjs repack <ios|android> <source> <output>`
  );
  process.exit(1);
}
