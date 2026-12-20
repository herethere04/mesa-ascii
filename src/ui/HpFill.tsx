import type { Creature } from '../game/types';
import { hpParts } from '../render/hpbar';

/** Preenchimento de uma barra de vida: a vida e, no fim, a parte dourada dos PV temporários. */
export function HpFill({ c }: { c: Pick<Creature, 'hp' | 'maxHp' | 'tempHp'> }) {
  const [hp, temp] = hpParts(c.hp, c.maxHp, c.tempHp);
  return <>
    <i style={{ width: `${hp}%` }} />
    {temp > 0 && <i className="hp-temp" style={{ width: `${temp}%` }} title={`${c.tempHp} PV temporários`} />}
  </>;
}

/** "+5" dourado dos PV temporários, para pôr depois da vida. */
export function TempHp({ c }: { c: Pick<Creature, 'tempHp'> }) {
  return c.tempHp ? <em className="hp-plus" title="PV temporários: somem primeiro com o dano ou quando o efeito acaba"> +{c.tempHp}</em> : null;
}
