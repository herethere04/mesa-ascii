import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { homedir } from 'node:os';
const env = { ...process.env };
const target = 'wasm32-unknown-unknown';
const flags = [];
const tools = resolve('../rust-tools');
if (existsSync(tools + '/cargo')) {
  const std = readdirSync(tools).find(name => name.startsWith('rust-std-') && name.endsWith(target));
  if (std) {
    env.CARGO_HOME = resolve(tools, 'cargo');
    flags.push('--sysroot=' + resolve(tools, std, 'rust-std-' + target));
  }
}
// Evita incluir pastas pessoais nos diagnósticos do WASM distribuído.
const previous = env.CARGO_ENCODED_RUSTFLAGS?.split('\x1f')
  ?? (env.RUSTFLAGS || env.CARGO_TARGET_WASM32_UNKNOWN_UNKNOWN_RUSTFLAGS || '').split(/\s+/).filter(Boolean);
for (const [from, to] of [
  [homedir(), '/home/build'],
  [resolve('.'), '/mesa'],
  [resolve(env.CARGO_HOME || resolve(homedir(), '.cargo')), '/cargo'],
]) flags.push('--remap-path-prefix=' + from + '=' + to);
env.CARGO_ENCODED_RUSTFLAGS = [...previous, ...flags].join('\x1f');
export { env, target };
