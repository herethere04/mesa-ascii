// Peças pequenas compartilhadas pelos menus do mestre e do jogador.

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
          {i > 0 && <span className="sep"> / </span>}
          {fn ? <button className="link" onClick={fn}>{label}</button> : <span className="gold">{label}</span>}
        </span>
      ))}
    </div>
  );
}
