import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { env, target } from './rust-env.mjs';

function run(cmd,args) {
  const result = spawnSync(cmd,args,{env,stdio:'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(1);
}
run('cargo',['build','--manifest-path','gpu/Cargo.toml','--locked','--target',target,'--release']);
const tool = resolve('../rust-tools/wasm-bindgen.exe');
run(existsSync(tool) ? tool : 'wasm-bindgen', ['--target','web','--out-dir','tests/webgpu','--no-typescript',
  resolve(env.CARGO_TARGET_DIR || 'gpu/target',target,'release/mesa_render.wasm')]);
