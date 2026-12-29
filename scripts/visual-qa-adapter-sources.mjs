import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

// The registry only composes adapters; their bodies live in adapters/*.ts.
export const readAdapterSources = async (frontendRoot) => {
  const visualQaRoot = resolve(frontendRoot, 'src/visual-qa');
  const modules = (await readdir(resolve(visualQaRoot, 'adapters')))
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
    .sort()
    .map((name) => `adapters/${name}`);
  const sources = await Promise.all(
    ['stateAdapters.ts', ...modules].map((file) => readFile(resolve(visualQaRoot, file), 'utf8')),
  );
  return sources.join('\n');
};
