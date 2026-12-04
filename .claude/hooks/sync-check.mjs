// Hook "Stop": antes do Claude encerrar o turno, confere se o repositório ficou
// com mudanças não commitadas ou commits não enviados. Se sim, bloqueia UMA vez
// pedindo para atualizar o HISTORICO.md, commitar e dar push.
// (stop_hook_active evita laço infinito: na segunda tentativa ele deixa parar.)
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const git = (cmd) => execSync(`git ${cmd}`, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* sem stdin */ }
if (input.stop_hook_active) process.exit(0);

try { git('rev-parse --is-inside-work-tree'); } catch { process.exit(0); }

const problems = [];
const dirty = git('status --porcelain');
if (dirty) problems.push(`há ${dirty.split('\n').length} arquivo(s) alterado(s) sem commit`);

let hasRemote = false;
try { hasRemote = git('remote').length > 0; } catch { /* nada */ }
if (hasRemote) {
  try {
    const ahead = Number(git('rev-list --count @{u}..HEAD'));
    if (ahead > 0) problems.push(`há ${ahead} commit(s) não enviados ao GitHub`);
  } catch {
    problems.push('o branch atual não tem upstream (faça git push -u origin <branch>)');
  }
}

if (problems.length === 0) process.exit(0);

const reason =
  `Repositório fora de sincronia: ${problems.join('; ')}. ` +
  'Regra do projeto (CLAUDE.md): se o trabalho deste turno mudou o jogo, atualize o HISTORICO.md ' +
  '(seção "Diário" + "Próximos passos"), rode npm run build, faça commit e git push. ' +
  'Se as mudanças não são suas, estão incompletas de propósito, ou o push não é possível ' +
  '(sem login no gh/sem remoto), apenas avise o usuário em uma linha e encerre.';
process.stdout.write(JSON.stringify({ decision: 'block', reason }));
