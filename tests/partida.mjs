import assert from 'node:assert/strict';

const plain = obj => JSON.parse(JSON.stringify(obj));
const size = obj => Buffer.byteLength(JSON.stringify(obj));
const dm = { isDm: true, playerKey: 'dm' };

export async function checkCampaign(engine, instance, demo) {
  const { connect, migrateSheet, migrateState, saveGame, loadSave, listSaves, deleteSave } = engine;
  const sheet = {
    id:'antiga', version:1, classId:'wizard', level:5, subclass:'evocation',
    base:{int:16}, choices:{skills:['Arcana','Atuação']}, spells:['shield'],
    cantrips:['light'], notes:'Névoa 🎲', custom:{precise:0.12345678912345678},
  };
  const legacy = structuredClone(demo);
  const [a,b,c] = Object.values(legacy.creatures);
  Object.assign(a,{kind:'pc',weaponProfs:undefined,classes:[{id:'wizard'},{id:'fighter'},{id:'monk'}],
    raceId:'elf',raceName:'Elfo · Alto Elfo'});
  for (const actor of [a,b,c]) {
    actor.equipment.legs={itemId:actor===c?'trousers':'greaves',uid:'item-'+actor.id,qty:1};
    actor.equipment.feet=actor===a?null:{itemId:'boots',uid:'boots-'+actor.id,qty:1};
  }
  let reference;
  for (const wasm of [undefined,instance]) {
    connect(wasm);
    const game=structuredClone(legacy);
    const input=structuredClone(sheet);
    const upgraded=migrateSheet(input);
    assert.deepEqual(input,sheet);
    assert.equal(upgraded.classes[0].subclass,'evocation');
    assert.deepEqual(upgraded.choices['wizard:skills'],sheet.choices.skills);
    assert.deepEqual(migrateSheet(upgraded),upgraded);
    assert.equal(migrateSheet({version:9,base:{}}),undefined);
    migrateState(game);
    const migrated=structuredClone(game);
    migrateState(game);
    assert.deepEqual(game,migrated);
    assert.deepEqual(game.creatures[a.id].equipment.feet,a.equipment.legs);
    assert.deepEqual(game.creatures[b.id].inventory.at(-1),b.equipment.legs);
    assert.deepEqual(game.creatures[c.id].equipment.legs,c.equipment.legs);
    assert.ok(game.creatures[a.id].weaponProfs.length);
    if (reference) assert.deepEqual({upgraded,migrated},reference);
    else reference={upgraded,migrated};
    const id=game.campaign.id;
    saveGame(game);
    saveGame(game);
    assert.equal(listSaves().filter(m=>m.id===id).length,1);
    assert.equal(listSaves()[0].scenes,Object.keys(game.scenes).length);
    const last=loadSave(id);
    assert.deepEqual(last,plain(game));
    const invalid=structuredClone(game);
    invalid.scenes[game.activeSceneId].tiles='';
    assert.throws(()=>saveGame(invalid));
    for (const patch of [{rev:-1}, {nextLogId:null}, {players:[]}, {creatures:{x:{}}}]) {
      assert.throws(()=>saveGame({...game,...patch}));
    }
    assert.deepEqual(loadSave(id),last);
    const original=localStorage.setItem;
    try {
      localStorage.setItem=(key,value)=>{
        if(key==='mesa-saves') throw Error('sem espaço');
        original.call(localStorage,key,value);
      };
      game.campaign.name='escrita interrompida';
      assert.throws(()=>saveGame(game),/sem espaço/);
      assert.equal(game.campaign.updatedAt,last.campaign.updatedAt);
      assert.deepEqual(loadSave(id),last);
      assert.throws(()=>deleteSave(id),/sem espaço/);
      assert.deepEqual(loadSave(id),last);
    } finally {localStorage.setItem=original;}
    localStorage.setItem('mesa-save-'+id,'{');
    assert.equal(loadSave(id),null);
    assert.equal(localStorage.getItem('mesa-save-'+id),'{');
    deleteSave(id);
    assert.ok(!listSaves().some(m=>m.id===id));
  }
  console.log('Fichas v1, equipamento, índice, validação e restauração após falta de espaço OK');

  const game=structuredClone(demo);
  const actor=Object.values(game.creatures)[0];
  const sc=game.scenes[actor.sceneId];
  game.activeSceneId=sc.id;
  game.log=Array.from({length:400},(_,i)=>({id:i+1,t:1,kind:'chat',text:'mensagem '+i}));
  game.nextLogId=401;
  const reachable=engine.reachable(game,sc.id,actor.x,actor.y,30,game.rules,actor.id);
  const tile=reachable.cost.findIndex(n=>n>0 && n<=30);
  assert.ok(tile>=0);
  let remote=structuredClone(game);
  let sum=0, full=0;
  const intents=[
    {t:'chat',text:'Olá!'}, {t:'roll',expr:'1d20+3'},
    {t:'move',id:actor.id,x:tile%sc.w,y:Math.floor(tile/sc.w)},
    {t:'light',id:actor.id,source:'torch'}, {t:'light',id:actor.id,source:null},
    {t:'dm.setCanMove',id:actor.id,allowed:true}, {t:'dm.setCanMoveAll',allowed:false},
    {t:'dm.setAmbient',ambient:'night'}, {t:'dm.setMoonlight',on:true},
    {t:'dm.setWeather',weather:'rain'}, {t:'dm.setRules',rules:{...game.rules,freeMoveOutOfCombat:true}},
  ];
  for (const intent of intents) {
    const start=game.nextLogId;
    const plan=engine.planUpdate(intent,game);
    const result=engine.applyIntent(game,intent,dm);
    assert.ok(result.ok,intent.t+' '+result.error);
    game.rev++;
    const delta=plain(engine.makeDelta(game,intent,plan,start));
    const before=structuredClone(remote);
    const next=engine.receiveDelta(remote,delta);
    assert.deepEqual(remote,before,'estado anterior ao dado');
    assert.deepEqual(plain(next),plain(game),intent.t);
    assert.equal(engine.receiveDelta(next,delta),'ignore');
    assert.equal(engine.receiveDelta(remote,{...delta,base:delta.base-1}),'sync');
    assert.equal(engine.receiveDelta(remote,{...delta,rev:delta.rev+1}),'sync');
    assert.equal(engine.receiveDelta(remote,{...delta,campaign:'outra'}),'ignore');
    remote=next;
    full+=size({type:'state',state:game});
    sum+=size(delta);
  }
  assert.ok(sum<full);
  assert.equal(engine.planUpdate({t:'move'},{...game,combat:{}}),0);
  console.log(intents.length+' atualizações, registro cheio, duplicatas e lacunas OK. JSON em bytes:',sum,'de',full);
  await checkRoom(engine,demo);
  await checkHostile(engine,demo);
  await checkPlayer(engine,demo);
}

function waitFor(client, type, matches = () => true) {
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Sem resposta '+type)),3000);
    client.onMessage(m=>{
      if(m.type===type && matches(m)){ clearTimeout(timeout); resolve(m); }
    });
  });
}

/** Pacotes quebrados de um navegador qualquer: a mesa do mestre fica como estava e quem joga direito segue jogando. */
async function checkHostile(e,demo) {
  const room=crypto.randomUUID(), game=structuredClone(demo);
  await e.hostGame(game,room,false);
  const bad=await e.makeLocalTransport(room,false), good=await e.makeLocalTransport(room,false);
  try {
    let waiting=waitFor(good,'welcome');
    good.send({type:'hello',name:'Certo',classId:'fighter',playerKey:'certo',delta:1});
    await waiting;
    const players=Object.keys(game.players).length, pieces=Object.keys(game.creatures).length;
    for (const m of [null,undefined,7,'oi',[],{},{type:7},{type:'constructor'},{type:'intent'},{type:'intent',intent:null},{type:'intent',intent:{}},{type:'intent',intent:{t:7}}]) bad.send(m);
    for (const playerKey of ['__proto__','constructor','toString','dm','all']) bad.send({type:'hello',name:'Falso',classId:'fighter',playerKey});
    for (const intent of [null,7,{t:'chat',text:123},{t:'chat'},{t:'cast',id:'x',targets:123},{t:'move',id:{},x:[],y:null}]) good.send({type:'intent',intent});
    // depois de um pedido recusado a mesa vai inteira
    waiting=waitFor(good,'state',m=>m.state.log.at(-1).text==='ainda aqui');
    good.send({type:'intent',intent:{t:'chat',text:'ainda aqui'}});
    await waiting;
    assert.equal(Object.keys(game.players).length,players);
    assert.equal(Object.keys(game.creatures).length,pieces);
    // ficha absurda: entra com os limites do jogo
    waiting=waitFor(bad,'welcome');
    bad.send({type:'hello',name:{},charName:[],classId:'constructor',playerKey:'torto',sheet:{version:2,name:7,classes:[{classId:'wizard',level:1e6}],base:{str:1e9,int:[]},look:{photo:'https://exemplo.test/x.png'}}});
    await waiting;
    const pc=Object.values(game.creatures).find(c=>c.ownerKey?.startsWith('torto'));
    assert.equal(pc.level,20);
    assert.ok(pc.abilities.str<=22&&Number.isFinite(pc.maxHp));
    assert.equal(pc.look.photo,undefined);
  } finally { bad.close(); good.close(); e.leaveGame(); }
  console.log('Pacotes quebrados e ficha absurda não derrubam a mesa do mestre OK');
}

async function checkRoom(e,demo) {
  const room=crypto.randomUUID();
  const game=structuredClone(demo);
  await e.hostGame(game,room,false);
  const client=await e.makeLocalTransport(room,false);
  let old;
  try {
    const hello={type:'hello',name:'Teste',classId:'fighter',playerKey:'nova',delta:1};
    let waiting=waitFor(client,'welcome');
    client.send(hello);
    const before=(await waiting).state;
    // cada jogador recebe só a parte dele da mesa (projection.ts)
    const view=key=>e.visibleStateFor(game,key);
    assert.deepEqual(before,view('nova'));
    const chat={type:'intent',intent:{t:'chat',text:'mensagem'}};
    waiting=waitFor(client,'delta');
    client.send(chat);
    const skipped=await waiting;
    assert.deepEqual(e.receiveDelta(before,skipped),view('nova'));
    waiting=waitFor(client,'delta');
    client.send(chat);
    assert.equal(e.receiveDelta(before,await waiting),'sync');
    waiting=waitFor(client,'state');
    client.send({type:'sync'});
    assert.deepEqual((await waiting).state,view('nova'));
    const actor=Object.values(game.creatures)[0];
    actor.attuned=['item-ausente'];
    waiting=waitFor(client,'state');
    client.send(chat);
    const updated=await waiting;
    assert.equal(updated.state.creatures[actor.id].attuned,undefined);
    assert.deepEqual(updated.state,view('nova'));
    old=await e.makeLocalTransport(room,false);
    waiting=waitFor(old,'welcome');
    old.send({type:'hello',name:'Versão anterior',playerKey:'antiga'});
    await waiting;
    waiting=waitFor(old,'state', m=>m.state.log.at(-1).text==='mensagem');
    client.send(chat);
    assert.deepEqual((await waiting).state,view('antiga'));
  } finally {
    client.close();
    old?.close();
    e.leaveGame();
  }
  console.log('Sala incremental, recuperação de atualização perdida e cliente antigo OK');
}

async function checkPlayer(e,demo) {
  const room=crypto.randomUUID();
  const host=await e.makeLocalTransport(room,true);
  const game=structuredClone(demo);
  function received(rev) {
    return new Promise((resolve,reject)=>{
      const t=setTimeout(()=>{ unsubscribe(); reject(Error('Revisão ausente '+rev)); },3000);
      const unsubscribe=e.app.subscribe(()=>{
        if (e.app.get().game?.rev!==rev) return;
        clearTimeout(t);
        unsubscribe();
        resolve(e.app.get().game);
      });
    });
  }
  try {
    const hello=waitFor(host,'hello');
    await e.joinGame(room,'Nome','Teste','fighter',false);
    assert.equal((await hello).delta,1);
    let saved=received(game.rev);
    host.send({type:'welcome',state:game});
    assert.deepEqual(await saved,game);
    const sendChat=text=>{
      const intent={t:'chat',text};
      const first=game.nextLogId;
      e.applyIntent(game,intent,dm);
      game.rev++;
      return e.makeDelta(game,intent,e.planUpdate(intent,game),first);
    };
    sendChat('perdida');
    const sync=waitFor(host,'sync');
    host.send(sendChat('com lacuna'));
    await sync;
    assert.equal(e.app.get().game.rev,demo.rev);
    saved=received(game.rev);
    host.send({type:'state',state:game});
    assert.deepEqual(await saved,game);
    const d=sendChat('após recuperação');
    saved=received(game.rev);
    host.send(d);
    assert.deepEqual(await saved,game);
  } finally {
    e.leaveGame();
    host.close();
  }
  console.log('Jogador detectou lacuna, pediu a campanha e retomou as atualizações OK');
}
