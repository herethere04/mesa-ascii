import assert from 'node:assert/strict';

function makeViews(count, Vector3) {
  const map = new Map();
  const joint = () => ({ rotation: { x: 0, y: 0, z: 0 } });
  const pair = () => [joint(),joint()];
  for (let i=0; i<count; i++) {
    const legs = [2,4,8,2][i%4];
    const fig = {
      root: { ...joint(), position:new Vector3(), scale:{x:0.83} },
      body:{...joint(),scale:{}}, legs:Array.from({length:legs}, joint),
      knees:legs===2?pair():[], arms:pair(), elbows:pair(), head:joint(), cape:joint(), dead:i%13===12,
    };
    map.set(String(i),{
      fig, motion:{weight:0,phase:0,lean:0.08,seed:(i*0.13)%1}, pos:new Vector3(i,0,i),
      queue:i%3===0?[]:[new Vector3(i,0,i),new Vector3(i+0.1,0,i),new Vector3(i+1,0,i+1),new Vector3(i+2,0,i)],
      tele:i%5===0?{ hideAt:0.32, at:0.52, to:new Vector3(7.5,0,8.5) }:undefined,
      lungeIn:i%2===0?0.3:undefined, lunge:0,cast:i%2===1?0.65:0,flash:1,shake:0.8,facing:3.23,
    });
  }
  return map;
}

function same(a,b,field) {
  if (typeof a === 'number') {
    assert.ok(Math.abs(a-b)<1e-8,field+' '+a+' vs '+b);
  } else if (a && typeof a === 'object') {
    assert.deepEqual(Object.keys(a),Object.keys(b),field);
    for (const k of Object.keys(a)) same(a[k],b[k],field+'.'+k);
  } else assert.equal(a,b,field);
}

export function checkActors(engine,instance) {
  assert.ok(instance.exports.animate_scene);
  const ts=makeViews(16,engine.Vector3), wasm=makeViews(16,engine.Vector3);
  let t=0;
  for(let i=0;i<150;i++) {
    const dt=[0.08,1/60,1/144,0,1/30][i%5];
    t+=dt;
    engine.connect();
    engine.animateViews(ts,dt,t);
    engine.connect(instance);
    engine.animateViews(wasm,dt,t);
    for(const [id,v] of wasm) same(v,ts.get(id),'quadro '+i+' figura '+id);
  }
  console.log('2.400 poses e deslocamentos, diagonais, teleporte, golpe, conjuração e recuo OK');
  if (!process.env.MESA_BENCH) return;
  const single={exports:{...instance.exports,animate_scene:undefined}};
  for(const count of [8,48,128]) {
    const results={ts:[],anterior:[],lote:[]};
    const engines=[['ts',undefined],['anterior',single],['lote',instance]];
    for(let k=0;k<13;k++) for(const [key,wasm] of k%2?engines.toReversed():engines) {
      engine.connect(wasm);
      const views=makeViews(count,engine.Vector3);
      const start=performance.now();
      for(let j=0;j<240;j++) engine.animateViews(views,1/60,j/60);
      const elapsed=performance.now()-start;
      if(k>=4) results[key].push(1000*elapsed/240);
    }
    console.log(count,'figuras, µs/quadro de animação sem GPU',Object.fromEntries(
      Object.entries(results).map(([k,v])=>[k,v.sort((a,b)=>a-b)[4].toFixed(2)])));
  }
  engine.connect(instance);
}

/** Vários bichos na mesma mesa: cada um lê um número de ossos, e o seguinte não pode derrubar o núcleo. */
export function checkBeasts(engine,instance) {
  engine.connect(instance);
  const views=makeViews(12,engine.Vector3), kinds=[[1,9],[1,9],[4,5],[0,12],[5,4],[5,4],[3,12],[2,12],[4,5],[4,5],[0,12],[1,9]];
  const bones=[...views.values()].map((v,i)=>{
    const [kind,n]=kinds[i];
    v.fig.dead=false;
    v.fig.beast={kind,pace:1,bones:Array.from({length:n},()=>({rotation:{set(...a){this.v=a;}}}))};
    return v.fig.beast.bones;
  });
  for(let i=0;i<60;i++) engine.animateViews(views,1/60,i/60);
  assert.ok(bones.flat().every(b=>b.rotation.v.every(Number.isFinite)));
  assert.ok(instance.exports.reserve(8)>0);
  console.log('Corvos, caveiras, espectros e lobos juntos OK');
}

// Exercita os objetos de verdade, incluindo a hierarquia depois do agrupamento
// de malhas. A comparação é geométrica e dispensa um contexto WebGL.
export function checkModels(engine,instance,demo) {
  const kinds=['human','elf','dwarf','goblin','orc','skeleton','spider','wolf'];
  const base=Object.values(demo.creatures)[0];
  const original=Math.random;
  function build(wasm) {
    engine.connect(wasm);
    let seed=9823;
    Math.random=()=>((seed=(seed*16807)%2147483647)/2147483647);
    const actors=makeViews(kinds.length,engine.Vector3);
    const meshes=[];
    for(const [key,v] of actors) {
      const c=structuredClone(base);
      c.look.body=kinds[+key];
      // cada par de mãos tem a sua guarda: espada e escudo, besta e adaga, lança, cajado
      const [main,off]=[['longsword','shield'],['hand_crossbow','dagger'],['spear',null],['quarterstaff',null]][+key%4];
      c.equipment.mainHand={uid:'l',itemId:main,qty:1};
      c.equipment.offHand=off&&{uid:'e',itemId:off,qty:1};
      v.fig=engine.buildCreature(c);
      v.motion.lean=v.fig.body.rotation.x;
      v.fig.root.traverse(node=>{if(node.isMesh) meshes.push(node);});
    }
    return {actors,meshes};
  }
  try {
    const reference=build(), actual=build(instance);
    assert.ok(reference.meshes.length>=kinds.length);
    assert.equal(actual.meshes.length,reference.meshes.length);
    let max=0;
    for (let frame=0;frame<96;frame++) {
      const dt=1/60;
      for (const [state,wasm] of [[reference,undefined],[actual,instance]]) {
        engine.connect(wasm);
        engine.animateViews(state.actors,dt,dt*frame);
        for (const v of state.actors.values()) v.fig.root.updateMatrixWorld(true);
      }
      reference.meshes.forEach((mesh,index)=>{
        const other=actual.meshes[index];
        assert.equal(mesh.geometry.attributes.position.count,other.geometry.attributes.position.count);
        for (let j=0;j<16;j++) max=Math.max(max,Math.abs(mesh.matrixWorld.elements[j]-other.matrixWorld.elements[j]));
      });
    }
    assert.ok(max<1e-8,'diferença máxima nas malhas: '+max);
    console.log(kinds.length+' corpos, '+actual.meshes.length+' malhas em 96 quadros. Maior diferença nas matrizes:',max);
  } finally { Math.random=original;engine.connect(instance); }
}
