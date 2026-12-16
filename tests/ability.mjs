import assert from 'node:assert/strict';

export function checkAbility(engine,instance,arena) {
  const dm={isDm:true,playerKey:'dm'}, pc={isDm:false,playerKey:'pc'};
  const {s,a,t,other}=arena();
  const id=a.id;
  const classes=[{id:'rogue',level:2},{id:'fighter',level:3},{id:'warlock',sub:'undead',level:4}];
  Object.assign(a,{hp:10,maxHp:12,prof:3,stress:3,used:{},conditions:['amedrontado'],classes,darkGift:'living_shadow'});
  t.ownerKey=undefined;
  other.dead=true;
  const turn={order:[{creatureId:id},{creatureId:t.id}],turn:0,actionUsed:false,bonusUsed:false,attacksLeft:2,dashFeet:10};
  const tests=[];
  function act(act,bonus=false,ok=true,actor={},fight=turn,ctx=pc) {
    tests.push([{t:'act',act,id,bonus},ok,actor,fight,ctx]);
  }
  for (const name of ['dash','disengage','dodge','hide','secondWind','dread']) {
    const bonus=['secondWind','dread'].includes(name);
    act(name);
    act(name,false,false,{}, {...turn,turn:1});
    act(name,false,false,{}, {...turn,turn:1},dm);
    act(name,false,false,{}, {...turn,[bonus?'bonusUsed':'actionUsed']:true});
    act(name,false,false,{ownerKey:'outra'});
    act(name,false,false,{conditions:['inconsciente']});
    act(name,false,bonus||name==='hide',{},null);
    act(name,true,name!=='dodge');
  }
  act('disengage',true,true,{classes:[],effects:[{bonusDisengage:true}]});
  act('hide',true,false,{classes:[]});
  act('hide',false,true,{ownerKey:undefined},turn,dm);
  act('secondWind',false,false,{classes:[]});
  act('secondWind',false,false,{used:{secondWind:1}});
  act('dread',false,false,{classes:[]});
  act('dread',false,false,{used:{dread:3}});
  act('dread',false,true,{tempHp:30,used:{dread:2}});
  const fear={t:'dm.fear',ids:[id,other.id,'ausente',t.id,id]};
  tests.push([fear,true,{},turn,dm],[fear,true,{effects:[{dread:true}]},turn,dm],
    [fear,false,{},turn,pc],[{...fear,ids:[other.id]},false,{},turn,dm],
    [{...fear,dc:14.5},true,{stress:0.5},turn,dm],
    [{...fear,dc:1},true,{},turn,dm]);
  const now=Date.now, random=crypto.getRandomValues;
  try {
    assert.ok(instance.exports.ability);
    Date.now=()=>1770000001234;
    for(const [intent,ok,actor,fight,ctx] of tests) {
      function run(wasm) {
        engine.connect(wasm);
        let draws=0;
        crypto.getRandomValues=data=>{
          for (let i=0;i<data.length;i++) data[i]=draws++*43;
          return data;
        };
        const game=structuredClone(s);
        Object.assign(game.creatures[id],structuredClone(actor));
        game.combat=structuredClone(fight);
        const result=engine.applyIntent(game,intent,ctx);
        assert.equal(result.ok,ok,JSON.stringify(intent)+' '+result.error);
        if (!ok) assert.equal(draws,0);
        return {game,result,draws};
      }
      const expected=run(undefined),actual=run(instance);
      assert.deepEqual(actual,expected,JSON.stringify(intent));
      if (ok && intent.act==='hide') {
        assert.deepEqual(actual.result.events.map(e=>e.to),ctx===pc?['pc','dm']:['dm']);
      }
    }
    console.log(tests.length+' testes de ações de turno, Furtividade privada, medo e Dom Sombrio OK');
  } finally {engine.connect(instance);Date.now=now;crypto.getRandomValues=random;}
}
