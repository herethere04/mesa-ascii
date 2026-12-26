import assert from 'node:assert/strict';

const dm={isDm:true,playerKey:'dm'}, pc={isDm:false,playerKey:'pc'};

export function checkRules(engine,instance,arena) {
  const now=Date.now, rand=Math.random;
  assert.ok(instance.exports.campaign && instance.exports.draw_cards);
  const {s,a,t,other}=arena();
  const id=a.id;
  Object.assign(a,{
    classes:[{id:'barbarian',sub:'totem_warrior',level:6}], exhaustion:2, stress:1, hp:4, maxHp:28,
    tempHp:8, concentration:'bless', used:{secondWind:1, nat1:1, extra:4},
    effects:[{spell:'aid',hp:4,name:'Ajuda',cond:'Ajuda',by:id}], conditions:['Ajuda','inconsciente'],
    inventory:[{uid:'cloak',itemId:'cloak_protection',qty:1},{uid:'torch',itemId:'torch_item',qty:1}],
    attuning:{uid:'cloak',start:10,need:60000},
  });
  Object.assign(a.spellcasting,{slots:[3,2,1],used:[2,1,1],pactSlots:[0,1],pactUsed:[0,1]});
  t.conditions=['abençoado'];
  t.effects=[{spell:'bless',name:'Bênção',by:id,conc:true,cond:'abençoado'}];
  other.dead=true;
  s.decisions=['fight','pass'].map(key=>({id:key,thiefId:id,victimId:t.id,kind:'theftNoticed',text:'teste'}));
  const ids=[id,'ausente',t.id,other.id,id];
  const steps=[
    [{t:'dm.exhaustion',ids,delta:1}],[{t:'dm.stress',ids,delta:3}],[{t:'dm.stress',ids,delta:-20}],
    [{t:'dm.mist',ids:[t.id],on:true}],[{t:'dm.mist',ids:[],on:true},false],
    [{t:'dm.rest',ids:[other.id],kind:'short'},false],[{t:'dm.rest',ids,kind:'short'}],
    [{t:'dm.rest',ids,kind:'long'}],[{t:'dm.mist',ids,on:false}],
    [{t:'dm.curse',id,curse:{name:'Espinhos',burden:'Dor',resolution:'Sol'}}],
    [{t:'dm.curse',id,remove:2}],[{t:'dm.curse',id,remove:0}],
    [{t:'dm.resolveDecision',id:'fight',action:'combat'}],[{t:'dm.resolveDecision',id:'pass',action:'ignore'}],
    [{t:'dm.resolveDecision',id:'ausente',action:'ignore'}],
    [{t:'carryAspect',id,on:true},true,pc],[{t:'carryAspect',id,on:false},true,pc],
    [{t:'carryAspect',id:t.id,on:true},false],
    [{t:'light',id,source:'torch'},true,pc],[{t:'light',id,source:null},true,pc],
    [{t:'light',id,source:'light'},false,pc],[{t:'light',id:other.id,source:'torch'},false],
    [{t:'dm.heal',id,amount:-3}],[{t:'dm.heal',id,amount:2}],[{t:'dm.heal',id:other.id,amount:-1},false],
    [{t:'dm.heal',id:other.id,amount:8}],[{t:'dm.assign',id,ownerKey:null}],
    [{t:'light',id,source:'torch'},false,pc],[{t:'dm.assign',id,ownerKey:'pc'}],
    // companheiro (criatura de jogador): o registro não diz quanto de vida resta
    [{t:'dm.assign',id:t.id,ownerKey:'pc'}],[{t:'dm.heal',id:t.id,amount:-1}],[{t:'dm.heal',id:t.id,amount:1}],
    [{t:'dm.endCombat'}],[{t:'dm.tarokka'}],
  ];
  function run(wasm) {
    engine.connect(wasm);
    Date.now=()=>1770000000123;
    let seed=931;
    Math.random=()=>((seed=(seed*16807)%2147483647)/2147483647);
    const game=structuredClone(s);
    return steps.map(([intent,ok=true,ctx=dm])=>{
      if (intent.t.startsWith('dm.')) {
        const before=structuredClone(game);
        assert.equal(engine.applyIntent(game,intent,pc).ok,false);
        assert.deepEqual(game,before);
      }
      const result=engine.applyIntent(game,intent,ctx);
      assert.equal(result.ok,ok,JSON.stringify(intent)+' '+result.error);
      return structuredClone({game,result});
    });
  }
  try {
    const expected=run(undefined), actual=run(instance);
    expected.forEach((v,i)=>assert.deepEqual(actual[i],v,'etapa '+i+' '+steps[i][0].t));
    for (let i=0;i<100;i++) {
      const cards=wasm=>{
        let index=i;
        engine.connect(wasm);
        return engine.tarokkaReading(()=>((++index*79)%101)/101);
      };
      assert.deepEqual(cards(instance),cards(undefined));
    }
    console.log(steps.length+' ações de campanha, permissões, condições, descansos e 100 leituras do Tarokka OK');
  } finally {Date.now=now;Math.random=rand;engine.connect(instance);}
}
