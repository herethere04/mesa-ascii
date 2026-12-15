import { spawnSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { env, target } from './rust-env.mjs';
const args = ['build', '--manifest-path', 'rust/Cargo.toml', '--locked', '--target', target, '--release'];
const result = spawnSync('cargo', args, { env, stdio: 'inherit' });
if (result.status !== 0 && process.argv.includes('--optional')) {
  console.warn('Não foi possível recompilar o núcleo. O modo de desenvolvimento vai usar o WASM local se disponível ou TypeScript.');
  process.exit(0);
}
if (result.error) throw result.error;
if (result.status !== 0) process.exit(1);
copyFileSync(resolve(env.CARGO_TARGET_DIR || 'rust/target', target, 'release/mesa_core.wasm'), 'src/rust/mesa_core.wasm');
