// Hook "UserPromptSubmit": se a mensagem do usuário parece um pedido para enviar ao
// GitHub ou para encerrar a sessão, lembra o Claude do ritual de envio (CLAUDE.md).
// Nas outras mensagens não faz nada: commit/push só acontecem quando pedidos.
import { readFileSync } from 'node:fs';

let prompt = '';
try { prompt = JSON.parse(readFileSync(0, 'utf8') || '{}').prompt ?? ''; } catch { /* sem stdin */ }

// minúsculas e sem acentos, para casar "é", "ê" etc.
const t = prompt.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const patterns = [
  /\b(encerra\w*|finaliza\w*|termina\w*|acaba\w*|fecha\w*|para\w*)\b.{0,25}\b(por )?(hoje|hj|o dia|sessao)\b/,
  /\bpor (hoje|hj)\b.{0,15}\b(e so|chega|deu|acabou|terminou|encerr\w*)\b/,
  /\b(e so|chega|deu|acabou) por (hoje|hj)\b/,
  /\bvou (parar|sair|dormir|nessa)\b/,
  /\b(fim|final) (do dia|da sessao)\b/,
  /\b(manda|envia|sobe|joga|salva|atualiza)\w*\b.{0,20}\b(repo\w*|github|git|nuvem)\b/,
  /\b(faz|faca|fazer|da|de)\b.{0,10}\b(commit|push)\b/,
  /^\s*(commit|push|publica\w*)\b/,
];

if (patterns.some((re) => re.test(t))) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'UserPromptSubmit',
      additionalContext:
        'A mensagem parece um pedido para enviar ao GitHub ou para encerrar a sessão. ' +
        'Se for isso mesmo, siga "Enviar para o GitHub" do CLAUDE.md: npm run build, atualizar ' +
        'HISTORICO.md (Diário, Decisões, Próximos passos), commit e git push. Se não for, ignore este aviso.',
    },
  }));
}
