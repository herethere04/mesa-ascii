import assert from 'node:assert/strict';

const dm = {isDm:true,playerKey:'dm'}, pc = {isDm:false,playerKey:'pc'};

// Mesma campanha, relógio e sequência de dados. Compara até a quantidade
// de sorteios para detectar alterações que só apareceriam na próxima ação.
export function checkCombat(engine, instance, arena, reference=engine) {
  const rng = crypto.getRandomValues, random = Math.random, now = Date.now;
  let checked = 0;
  function compare(s, actions, seed=0) {
    const copies = [undefined,instance].map(wasm=>({wasm,s:structuredClone(s),draws:0,ties:0}));
    for (const [action,who=dm] of actions) {
      const [expected,actual] = copies.map(state=>{
        engine.connect(state.wasm);
        Date.now=()=>1800000000000;
        Math.random=()=>((19 * state.ties++ + seed)%31)/31;
        crypto.getRandomValues=data=>{
          for(let i=0; i<data.length; i++) data[i]=(state.draws++*seed+seed)%60;
          return data;
        };
        const intent=typeof action==='function'?action(state.s):action;
        const result=(state.wasm?engine:reference).applyIntent(state.s,intent,who);
        return {s:state.s,result,draws:state.draws,ties:state.ties};
      });
      const label='Combate '+checked+' / '+seed+' / '+JSON.stringify(action);
      assert.deepEqual(actual.result,expected.result,label);
      assert.deepEqual(actual.s,expected.s,label);
      assert.equal(actual.draws,expected.draws,label);
      assert.equal(actual.ties,expected.ties,label);
      checked++;
      if (actions.length===1) return actual.result;
    }
  }
  try {
    for (const key of ['initiative_groups','initiative','combat_turn','effect_timers','spend_turn']) {
      assert.equal(typeof instance.exports[key],'function');
    }
    for (let seed=0;seed<24;seed++) {
      const {s,a,t,other}=arena();
      a.kind='pc';
      a.abilities.dex=10;
      t.kind=other.kind='npc';
      t.templateId=other.templateId='grupo';
      t.abilities.dex=12;
      other.abilities.dex=13;
      const late={...structuredClone(a),id:'extra',name:'Chegou depois',abilities:{...a.abilities,dex:20}};
      s.creatures[late.id]=late;
      s.rules.groupNpcInitiative=!!(seed&1);
      s.rules.initiativeTies=seed&2?'random':'dex';
      if (seed&4) t.conditions=['inconsciente'];
      if (seed&8) other.dead=true;
      const ids=[t.id,'ausente',a.id,other.id];
      if (seed&16) ids.push(a.id);
      const open={t:'dm.startCombat',ids}, add={t:'dm.addToCombat',id:late.id};
      const removeCurrent=g=>({t:'dm.removeCreature',id:g.combat.order[g.combat.turn].creatureId});
      compare(s,[
        [open,pc],[{t:'dm.startCombat',ids:[]}],[open],[add,pc],[add],[add],
        [{t:'endTurn',id:t.id},pc],[{t:'endTurn',id:a.id},pc],
        [{t:'dm.nextTurn'}],[removeCurrent],[{t:'dm.nextTurn'}],[{t:'dm.endCombat'}],[add],
      ],seed%8);
    }
    for (let seed=0;seed<180;seed++) {
      const {s,a,t,other}=arena();
      const actors=[a,t,other];
      const ids=actors.map(c=>c.id);
      const order=ids.map((creatureId,i)=>({creatureId,reactionUsed:true,initiative:15-i,roll:13-i}));
      s.combat={order,round:4,turn:seed%3,movedSquares:10,actionUsed:true,bonusUsed:true,
        attacksLeft:2,attacksMade:2,dashFeet:15,firstHitDone:true,disengaged:true,
        lightAttack:true,bonusSpell:true,leveledSpell:true};
      s.rules.deadlyMist=!!(seed%3);
      s.rules.stress=!!(seed%5);
      for (const [i,c] of actors.entries()) {
        const mode=Math.floor(seed/3**(i+1))%3;
        c.dead=mode===1;
        c.conditions=mode===2?['inconsciente']:['magia'];
        c.inMist=true;
        c.exhaustion=seed%7;
        c.stress=seed%4;
        c.darkGift='living_shadow';
        c.effects=[
          {spell:'a',name:'A',by:c.id,ttlEnds:2,ttlOwnEnds:1,cond:'magia'},
          {spell:'b',name:'B',by:ids[(i+1)%3],ttlEnds:1,ttlStart:true,cond:'magia',hp:2},
          {spell:'c',name:'C',by:c.id,ttlOwnEnds:2},
          {spell:'d',name:'D',by:ids[(i+2)%3],ttlStart:true},
        ];
      }
      if (seed%11===0) delete s.creatures[t.id];
      const next={t:'dm.nextTurn'};
      compare(s,[[next],[next],[next]],seed%20);
      compare(s,[[{t:'dm.removeCreature',id:ids[Math.floor(seed/7)%3]}],[next]],seed%20);
    }
    // Quando a vez de uma criatura removida aparece depois de outra
    // entrada repetida, todas as ocorrências anteriores contam para o cursor.
    {
      const {s,a,t,other}=arena();
      const order=[a,t,other,a].map(c=>({creatureId:c.id,roll:5,initiative:6}));
      s.combat={order,round:1,turn:1,movedSquares:0,actionUsed:false,bonusUsed:false};
      t.dead=true;
      compare(s,[[{t:'dm.nextTurn'}]]);
    }
    console.log(checked+' ações de combate, iniciativa em grupo, entrada e saída, névoa e expiração de efeitos OK');
    const turns=checked;
    for (let seed=0;seed<60;seed++) {
      const {s,a,t,other}=arena();
      s.rules.npcDieAtZero=seed%2===0;
      t.kind=seed%3?'npc':'pc';
      t.maxHp=t.hp=35;
      t.tempHp=[0,4,14,30,undefined][seed%5];
      t.concentration='bless';
      t.stress=seed%6;
      t.darkGift='living_shadow';
      t.effects=[{spell:'sleep',name:'Sono',by:a.id,cond:'adormecido'}];
      t.conditions=['adormecido'];
      other.effects=[{spell:'bless',by:t.id,conc:true,name:'Bênção',cond:'abençoado'}];
      other.conditions=['abençoado'];
      s.combat={turn:0,round:2,order:[t,a].map(c=>({creatureId:c.id,roll:4,initiative:6})),
        movedSquares:15,actionUsed:true,bonusUsed:true};
      compare(s,[-4,-25,-30,50].map(amount=>[{t:'dm.heal',id:t.id,amount}]),seed);
    }
    const spells=['burning_hands','thunderwave','misty_step','magic_missile','healing_word',
      'fireball','lightning_bolt','shield','alarm','bless','aid','guiding_bolt','fire_bolt'];
    const accepted=new Set();
    for (let seed=0;seed<18;seed++) {
      const {s,a,t,other}=arena();
      t.x=3; other.x=4; other.y=5;
      t.kind='npc'; t.maxHp=t.hp=40;
      const fire=[' FOGO '];
      t.stat={...t.stat,attacks:[],immune:seed===0?fire:[],resist:seed===1?fire:[],
        vulnerable:seed===2?fire:[]};
      if (seed===3) t.resist=fire;
      if (seed===4) t.effects=[{spell:'ward',name:'Barreira',by:t.id,resist:fire}];
      const used=seed===5||seed===6?2:0;
      Object.assign(a.spellcasting,{cantrips:['fire_bolt'],spells,slots:[2,2,2,2],used:Array(4).fill(used),
        pactSlots:[1,1,1,1],pactUsed:Array(4).fill(seed===6?1:0)});
      if (seed===7 || seed===8) a.freeSpells=Object.fromEntries(spells.map(sp=>[sp,1]));
      s.combat=seed===9?null:{round:1,turn:seed===10?1:0,order:[a,t].map(c=>({creatureId:c.id,roll:10,initiative:11})),
        movedSquares:0,actionUsed:seed===11,bonusUsed:seed===12,bonusSpell:seed===13,leveledSpell:seed===14};
      for (const spell of spells) {
        const intent={t:'cast',id:a.id,spell,targets:[t.id],cell:{x:2,y:5}};
        if(seed===8||seed===15) intent.level=4;
        if(seed===16) {intent.targets=[];intent.cell={x:3,y:4};}
        if(seed===17) intent.cell={x:8,y:8};
        const result=compare(s,[[intent,pc]],seed);
        if(result.ok) {
          accepted.add(spell);
          assert.equal(result.events[0]?.k,'spell',spell);
        }
      }
      const cast=spell=>[{t:'cast',id:a.id,spell,targets:[t.id]},pc];
      compare(s,[cast('healing_word'),cast('guiding_bolt'),cast('fire_bolt'),cast('shield')],seed);
    }
    for(const spell of spells) assert.ok(accepted.has(spell),'nenhum sucesso em '+spell);
    console.log((checked-turns)+' ações de dano, concentração, cura e '+accepted.size+' magias OK');
    const damage=checked;
    for (let seed=0;seed<36;seed++) {
      const {s,a,t,other}=arena();
      const id=a.id;
      a.kind='pc';
      a.stat=undefined;
      a.hp=a.maxHp=seed===19?1:200;
      a.speed=40;
      a.classes=[{id:'fighter',level:[1,5,11,20][seed%4]}];
      a.equipment={mainHand:{uid:'d1',itemId:'dagger',qty:1},offHand:{uid:'d2',itemId:'dagger',qty:1}};
      a.effects=[];
      a.conditions=[];
      s.rules.encumbrance='basic';
      s.rules.opportunityAttacks=true;
      for(const [i,c] of [t,other].entries()) {
        c.x=1; c.y=i?3:5;
        c.hostile=true;
        c.sceneId=a.sceneId;
        c.kind='npc';
        c.hp=c.maxHp=200;
        c.stat={...c.stat,attacks:[{kind:'melee',name:'Teste',damage:'1d6',damageType:'fogo',toHit:30,reach:5}]};
        c.conditions=[];
      }
      const order=[a,t,other].map(c=>({creatureId:c.id,roll:10,initiative:12}));
      s.combat={order,turn:0,round:1,actionUsed:false,bonusUsed:false,movedSquares:0};
      if (seed===1) other.conditions=['paralisado'];
      if (seed===2) t.conditions=['cego'];
      if (seed===3) s.combat.disengaged=true;
      if (seed===4) order[1].reactionUsed=true;
      if (seed===5) s.rules.opportunityAttacks=false;
      if (seed===6) t.stat.attacks[0].kind='ranged';
      if (seed===7) other.hostile=false;
      if (seed===8) t.stat.attacks[0].reach=10;
      if (seed===9) s.combat.order.pop();
      const move=compare(s,[[{t:'move',id,x:6,y:4},pc]],seed);
      assert.ok(move.ok,move.error);
      const triggers=move.events.filter(e=>e.k==='attack').length;
      if (seed===19) assert.equal(triggers,1,'queda interrompe o movimento');
      if (seed===3||seed===5) assert.equal(triggers,0);
      if (seed===11) assert.equal(triggers,2,'duas reações no mesmo passo');
      const attack=weapon=>[{t:'attack',id,target:t.id,weapon},pc];
      if(seed===10) s.combat.turn=1;
      if(seed===11) a.equipment.offHand=null;
      if(seed===12) a.conditions=['inconsciente'];
      if(seed===13) s.combat.bonusUsed=true;
      if(seed===14) a.effects=[{spell:'dread',name:'Pavor',by:id,dread:true}];
      if(seed===15) t.effects=[{spell:'mark',name:'Marca',by:id,adv:true}];
      if(seed===16) t.darkGift='gathered_whispers';
      if(seed===17) a.effects=[{spell:'dazed',name:'Confusão',by:id,disNext:true}];
      if(seed===18) a.conditions=['cego'];
      if(seed>=20) {t.x=4; a.darkGift='living_shadow'; a.used={shadow:seed%4};}
      compare(s,[attack('off'),attack('main'),attack('off'),attack('main'),attack('main'),
        attack('main'),attack('main'),[{t:'attack',id,target:t.id,reaction:true},pc]],seed);
    }
    console.log((checked-damage)+' ações de ataque e movimento com reações, interrupção e ação bônus OK');
    checkAreas(engine,instance,arena,reference);
  } finally {crypto.getRandomValues=rng;Date.now=now;Math.random=random;engine.connect(instance);}
  if (process.env.MESA_BENCH) benchmark(engine,instance,arena,reference);
}

function checkAreas(engine,instance,arena,reference) {
  const {s,a}=arena();
  s.creatures={[a.id]:a};
  for(let x=-8;x<=8;x++) for(let y=-8;y<=8;y++) {
    const id='c'+x+','+y;
    s.creatures[id]={id,x:a.x+x,y:a.y+y,sceneId:a.sceneId};
  }
  s.creatures.gone={...a,id:'gone',dead:true};
  s.creatures.away={...a,id:'away',sceneId:'fora'};
  let cases=0;
  for(const shape of ['sphere','cube','cone','line']) for(const size of [1,2,3,4,6,10]) {
    for(const fromSelf of [true,false]) for(let x=-5;x<=5;x++) for(let y=-5;y<=5;y++) {
      const area={shape,size,fromSelf};
      const select=e=>e.areaVictims(s,a,area,a.x+x,a.y+y).map(c=>c.id);
      engine.connect();
      const expected=select(reference);
      engine.connect(instance);
      assert.deepEqual(select(engine),expected,JSON.stringify({area,x,y}));
      cases++;
    }
  }
  console.log(cases+' áreas de magia, bordas, alvo na origem e ordem das vítimas OK');
}

// Mediana de nove rodadas depois de quatro aquecimentos. Inclui o custo
// de passar os dados ao WASM e montar os eventos, sem rede, tela ou GPU.
function benchmark(engine,instance,arena,reference) {
  const {s,a}=arena();
  s.creatures={};
  const ids=[];
  for(let i=0;i<48;i++) {
    const id='actor-'+i;
    const c=structuredClone(a);
    Object.assign(c,{id,x:i%8,y:Math.floor(i/8),effects:[{spell:'teste',by:id,ttlEnds:100000}]});
    s.creatures[id]=c;
    ids.push(id);
  }
  const area={shape:'cone',size:6,fromSelf:true};
  const start={t:'dm.startCombat',ids}, next={t:'dm.nextTurn'};
  for (const [key,n] of [['iniciativa',80],['turno',600],['cone',2000],['movimento',80]]) {
    const samples={ts:[],rust:[]};
    for (let j=0;j<13;j++) {
      for (const mode of j%2?['rust','ts']:['ts','rust']) {
        const wasm=mode==='rust';
        const impl=wasm?engine:reference;
        engine.connect(wasm?instance:undefined);
        const game=structuredClone(s);
        impl.applyIntent(game,start,dm);
        const actor=game.creatures[ids[0]];
        let run;
        if(key==='movimento') {
          // Corredor livre de seis passos com 47 inimigos afastados.
          const move={t:'move',id:actor.id,x:6,y:0};
          game.combat.turn=game.combat.order.findIndex(o=>o.creatureId===actor.id);
          actor.speed=40;
          const scene=game.scenes[actor.sceneId];
          scene.tiles=scene.tiles.slice(0,9)+"#".repeat(9)+scene.tiles.slice(18);
          game.rules.opportunityAttacks=true;
          for(const id of ids.slice(1)) {
            const c=game.creatures[id];
            c.hostile=!actor.hostile;
            c.y+=2;
            c.stat={attacks:[{kind:'melee',name:'Teste',damage:'1d6',damageType:'fogo',toHit:5,reach:5}]};
          }
          run=()=>{
            actor.x=0;
            game.combat.movedSquares=0;
            return impl.applyIntent(game,move,dm);
          };
          const test=run();
          assert.ok(test.ok,test.error);
          assert.equal(actor.x,6);
          assert.equal(test.events.length,1);
        } else if(key==='cone') run=()=>impl.areaVictims(game,actor,area,4,4);
        else run=()=>impl.applyIntent(game,key==='turno'?next:start,dm);
        const before=performance.now();
        for(let i=0;i<n;i++) run();
        const elapsed=performance.now()-before;
        if(j>=4) samples[mode].push(1000*elapsed/n);
      }
    }
    const med=arr=>arr.sort((x,y)=>x-y)[4].toFixed(2);
    console.log(key+' com 48 participantes (µs/operação)',{ts:med(samples.ts),rust:med(samples.rust)});
  }
}
