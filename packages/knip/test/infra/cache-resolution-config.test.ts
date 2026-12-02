import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { main } from '../../src/index.ts';
import { join } from '../../src/util/path.ts';
import { createOptions } from '../helpers/create-options.ts';
import { copyFixture } from '../helpers/copy-fixture.ts';

test('Cached imports follow changes to tsconfig paths', async t => {
  const cwd = await copyFixture('fixtures/resolution/tsconfig-cli-paths');
  const cacheLocation = mkdtempSync(join(tmpdir(), 'knip-cache-paths-'));
  t.after(() => {
    rmSync(cwd, { recursive: true, force: true });
    rmSync(cacheLocation, { recursive: true, force: true });
  });

  const run = async (cache: boolean) =>
    main(await createOptions({ cwd, args: { cache, 'cache-location': cacheLocation, tsConfig: 'tsconfig.app.json' } }));
  const configPath = join(cwd, 'tsconfig.app.json');
  const originalConfig = readFileSync(configPath, 'utf8');

  assert.deepEqual(Object.keys((await run(true)).issues.files), ['src/unused.ts']);

  const config = JSON.parse(originalConfig);
  config.compilerOptions.paths = { '@app/used': ['./src/unused.ts'] };
  writeFileSync(configPath, JSON.stringify(config));

  const expected = await run(false);
  assert.deepEqual(Object.keys(expected.issues.files), ['src/used.ts']);
  assert.deepEqual(await run(true), expected);
  assert.deepEqual(await run(true), expected);

  writeFileSync(configPath, originalConfig);
  assert.deepEqual(await run(true), await run(false));
  assert.equal(readdirSync(cacheLocation).filter(name => name.startsWith('root-')).length, 1);
});
