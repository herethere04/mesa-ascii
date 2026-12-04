// Hook "SessionStart": ao abrir o projeto em qualquer PC, puxa o que foi feito
// nos outros (git pull --ff-only) e lembra o Claude de ler o HISTORICO.md.
import { execSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const git = (cmd) => execSync(`git ${cmd}`, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 25000 }).trim();

const notes = [];
try {
  git('rev-parse --is-inside-work-tree');
  const pending = git('status --porcelain');
  if (pending) {
    notes.push(`Há ${pending.split('\n').length} arquivo(s) alterados neste PC que ainda não foram ` +
      'enviados ao GitHub (de uma sessão anterior). Avise o usuário no começo da conversa.');
  }
  if (git('remote')) {
    try {
      const out = git('pull --ff-only');
      notes.push(`git pull --ff-only: ${out.split('\n').pop()}`);
    } catch (e) {
      notes.push(`git pull --ff-only FALHOU (${String(e.stderr || e.message).split('\n')[0]}). ` +
        'Resolva antes de editar: pode haver mudanças locais ou divergência com o GitHub.');
    }
  }
} catch {
  notes.push('Esta pasta ainda não é um repositório git.');
}
notes.push('Leia HISTORICO.md (estado do jogo, decisões, próximos passos) antes de mudar código.');

process.stdout.write(JSON.stringify({
  hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: notes.join('\n') },
}));
