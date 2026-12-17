// Peças pequenas compartilhadas pelos menus do mestre e do jogador.
import { BackBtn } from './botoes';

export const randomRoom = () =>
  Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

export function Mode({ online, setOnline }: { online: boolean; setOnline: (b: boolean) => void }) {
  return (
    <>
      <label>Conexão</label>
      <div className="row">
        <button className={!online ? 'on' : ''} onClick={() => setOnline(false)}>Local (abas deste PC)</button>
        <button className={online ? 'on' : ''} onClick={() => setOnline(true)}>Online (P2P pela internet)</button>
      </div>
    </>
  );
}

export function Crumbs({ items }: { items: [string, (() => void) | null][] }) {
  return (
    <div className="crumbs">
      {items.map(([label, fn], i) => (
        <span key={i}>
          {/* depois do botão de voltar não vai barra: a seta já separa */}
          {i > 0 && !items[i - 1][0].startsWith('‹') && <span className="sep"> / </span>}
          {fn ? (label.startsWith('‹')
            // volta: só a seta desenhada; para onde ela leva fica na dica
            ? <BackBtn className="crumb-back" onClick={fn} title={`voltar: ${label.slice(1).trim()}`} />
            : <button className="link" onClick={fn}>{label}</button>) : <span className="gold">{label}</span>}
        </span>
      ))}
    </div>
  );
}
