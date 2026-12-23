#!/usr/bin/env node

/**
 * Type checks the workspace with both TypeScript versions we support.
 *
 * - `typescript` is 6: typescript-eslint and react-docgen-typescript need its compiler API.
 * - `@typescript/native` is 7. It also provides the `tsc` command, so running `tsc` only covers 7.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { glob } from 'glob';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const compilers = ['typescript', '@typescript/native'];

// The docs site isn't type checked: its tsconfig is only there for editors.
const projects = glob
  .sync(['packages/*/tsconfig.json', 'examples/*/tsconfig.json', 'tests/tsconfig.json'], {
    cwd: root,
  })
  .sort();

if (projects.length === 0) {
  console.error('No projects found to type check');
  process.exit(1);
}

const failed: string[] = [];

for (const compiler of compilers) {
  const tsc = path.join(root, 'node_modules', compiler, 'bin/tsc');
  spawnSync(process.execPath, [tsc, '--version'], { stdio: 'inherit' });

  for (const project of projects) {
    const { status } = spawnSync(process.execPath, [tsc, '--noEmit', '-p', project], {
      cwd: root,
      stdio: 'inherit',
    });
    console.log(`${status === 0 ? '✔' : '✖'} ${project}`);
    if (status !== 0) failed.push(`${project} (${compiler})`);
  }
}

if (failed.length > 0) {
  console.error(`\nType check failed:\n${failed.join('\n')}`);
  process.exit(1);
}
