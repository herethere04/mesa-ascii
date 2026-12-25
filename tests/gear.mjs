import assert from 'node:assert/strict';

const pc={isDm:false,playerKey:'pc'}, dm={isDm:true,playerKey:'dm'};
const other={isDm:false,playerKey:'outra'};
const entry=(itemId,uid=itemId,qty=1)=>({itemId,uid,qty});

export function checkGear(engine,instance,arena) {
  assert.ok(instance.exports.gear);
  let count=0;
  const now=Date.now, rng=crypto.getRandomValues;
  const initial=arena();
  const {a,t}=initial;
  a.inventory=['dagger','greatsword','shield','boots','cloak_protection','ring_protection','ring_fire_res','ration','torch_item'].map(x=>entry(x));
  a.inventory.push(entry('potion_heal','pot',3));
  a.equipment={};
  a.kind='pc'; // a sintonia do jogador espera o descanso
  a.light='torch';
  a.hp=1;
  a.maxHp=23;
  a.conditions=['inconsciente'];
  const id=a.id;
  const intent=(type, fields={}, ok=true, ctx=pc, elapsed=0)=>({intent:{t:type,id,...fields},ok,ctx,elapsed});
  const equip=(itemUid,slot,ok=true,ctx=pc)=>intent('equip',{itemUid,slot},ok,ctx);
  const bind=(type,itemUid,ok=true)=>intent(type,{itemUid},ok);
  function replay(state,steps) {
    count+=steps.length;
    function run(wasm) {
      engine.connect(wasm);
      const game=structuredClone(state);
      let time=1770000000123;
      Date.now=()=>time;
      crypto.getRandomValues=buf=>{buf.fill(2);return buf;};
      return steps.map(step=>{
        time+=step.elapsed;
        const r=engine.applyIntent(game,step.intent,step.ctx);
        assert.equal(r.ok,step.ok,JSON.stringify(step.intent)+' '+r.error);
        return structuredClone({game,r});
      });
    }
    const first=run(undefined);
    const second=run(instance);
    first.forEach((x,i)=>assert.deepEqual(second[i],x,JSON.stringify(steps[i].intent)));
    return second.at(-1).game;
  }
  try {
    const s=initial.s;
    replay(s,[
      equip('shield','mainHand',false),equip('greatsword','offHand',false),equip('boots',undefined,false,other),
      intent('swapHands',{},false),equip('dagger'),intent('swapHands'),equip('shield'),intent('swapHands',{},false),
      equip('greatsword'),intent('swapHands',{},false),equip('dagger','offHand'),
      intent('unequip',{slot:'offHand'}),intent('unequip',{slot:'offHand'},false),
      equip('ring_protection'),equip('ring_fire_res'),intent('attuneCancel'),
      bind('attune','ring_fire_res'),intent('attuneDone',{},false,pc),intent('attuneDone',{},false,dm),
      intent('attuneDone',{},true,dm,60000),bind('attune','ring_fire_res',false),
      bind('unattune','ring_fire_res'),intent('attuneDone',{},true,dm,60000),
      bind('unattune','ring_fire_res',false),bind('attune','dagger',false),
      // caído: só o mestre dá a poção; depois de acordar, usa sozinho
      bind('useItem','pot',false),intent('useItem',{itemUid:'pot'},true,dm),bind('useItem','ration'),bind('useItem','boots',false),
      bind('useItem','absent',false),bind('dropItem','absent',false),
    ]);
    const great = structuredClone(s);
    great.creatures[id].inventory.push(entry('colossal_sword'));
    const held = replay(great,[
      equip('colossal_sword',undefined,false),
      intent('light',{source:null}),
      equip('dagger'),equip('colossal_sword',undefined,false),
      intent('unequip',{slot:'mainHand'}),
      equip('shield'),equip('colossal_sword',undefined,false),
      intent('unequip',{slot:'offHand'}),
      equip('colossal_sword','offHand',false),
      equip('colossal_sword'),equip('shield',undefined,false),equip('dagger',undefined,false),
      intent('light',{source:'torch'},false),intent('swapHands',{},false),
    ]);
    assert.equal(held.creatures[id].equipment.mainHand.itemId, 'colossal_sword');
    assert.ok(!held.creatures[id].equipment.offHand);
    const freed = replay(held,[intent('unequip',{slot:'mainHand'}),equip('shield'),equip('dagger')]);
    assert.equal(freed.creatures[id].equipment.offHand.itemId, 'shield');
    for (const potion of ['action','bonus']) {
      const fight=structuredClone(s);
      fight.rules.potion=potion;
      fight.creatures[id].conditions=[];
      fight.combat={round:1,order:[a,t].map(o=>({creatureId:o.id,initiative:8,roll:7})),turn:0,
        actionUsed:false,bonusUsed:false,attacksLeft:2,movedSquares:0};
      replay(fight,[equip('boots',undefined,false),equip('dagger'),equip('shield'),equip('greatsword',undefined,false),
        bind('useItem','pot',potion==='bonus'),bind('useItem','pot',false),equip('boots',undefined,true,dm),
        bind('attune','cloak_protection',false)]);
      fight.combat.turn=1;
      replay(fight,[equip('dagger',undefined,false),bind('useItem','pot',false),intent('useItem',{itemUid:'pot'},false,dm)]);
    }
    const chest={id:'box',name:'Baú',sceneId:a.sceneId,kind:'chest',x:a.x+1,y:a.y+1,
      locked:true,gold:27,open:false,items:[entry('ruby','r1'),entry('ruby','r2',3),entry('dagger','d2')]};
    s.containers.box=chest;
    const open=(container,ok=true)=>intent('openContainer',{container},ok);
    const take=(container,itemUid,ok=true)=>intent('takeFromContainer',{container,itemUid},ok);
    replay(s,[open('box',false),open('ausente',false),open(t.id,false),take(t.id,'all',false)]);
    a.inventory.push(entry('key_rusty'));
    const end=replay(s,[open('box'),open('box'),take('box','gold'),take('box','r2'),take('box','all')]);
    assert.equal(end.creatures[id].inventory.find(x=>x.itemId==='ruby').qty,4);
    chest.x=a.x+4;
    replay(s,[open('box',false),take('box','all',false)]);
    t.dead=true; t.x=a.x+1; t.y=a.y;
    t.inventory=[entry('ruby','r3')]; t.equipment={feet:entry('boots','b2')};
    s.rules.corpsesLootable=true;
    replay(s,[open(t.id),take(t.id,'all')]);
    s.containers.sack={...chest,id:'sack',kind:'sack',x:a.x,y:a.y,locked:false,open:true,items:[],gold:0};
    const ground=replay(s,[bind('dropItem','boots'),take('sack','all')]);
    assert.ok(!ground.containers.sack);
    for (const wasm of [undefined,instance]) {
      engine.connect(wasm);
      const game=structuredClone(s);
      for (const i of [{t:'dm.giveItem',id,itemId:'ruby',qty:4},{t:'dm.addItemToContainer',container:'box',itemId:'boots'}]) {
        assert.equal(engine.applyIntent(game,i,other).ok,false);
        assert.equal(engine.applyIntent(game,i,dm).ok,true);
      }
      assert.equal(game.creatures[id].inventory.at(-1).qty,4);
      assert.equal(game.containers.box.items.at(-1).itemId,'boots');
      const gold=game.creatures[id].gold, boxGold=game.containers.box.gold, logs=game.log.length;
      assert.equal(engine.applyIntent(game,{t:'dm.giveItem',id,itemId:'silver_coin',qty:35},dm).ok,true);
      assert.equal(engine.applyIntent(game,{t:'dm.addItemToContainer',container:'box',itemId:'copper_coin',qty:7},dm).ok,true);
      assert.equal(engine.applyIntent(game,{t:'dm.giveItem',id,itemId:'gold_coin',qty:10000},dm).error,'Quantidade inválida (1 a 9999).');
      assert.equal(game.creatures[id].gold,Math.round((gold+3.5)*100)/100);
      assert.equal(game.containers.box.gold,Math.round((boxGold+0.07)*100)/100);
      assert.equal(game.log.at(-1).text,game.creatures[id].name+' recebeu 35 pp (3,5 po).');
      assert.equal(game.log.length,logs+1);
    }
    console.log(count+' ações com inventário, equipamento, sintonia, poções, saque e eventos idênticos OK');
  } finally { Date.now=now; crypto.getRandomValues=rng; engine.connect(instance); }
}
