import { newDemoCampaign } from '../src/game/demo';
import { reachable, pathTo } from '../src/game/grid';
import { Renderer } from '../src/render/Renderer';
import { connect } from '../src/rust/core';
import init from '../src/rust/mesa_core.wasm?init';

const status = document.querySelector('#status');
const stage = document.querySelector('#mesa');
const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
async function run() {
  const start = performance.now();
  const wasm = await init();
  const g = newDemoCampaign();
  let seed = 41;
  Math.random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const rr = new Renderer(stage);
  rr.gl.setAnimationLoop(null);
  rr.adapt = () => {}; // manter a mesma resolução nas duas execuções
  rr.gl.setPixelRatio(1);
  rr.resize();
  const gl = rr.gl.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const options = new URLSearchParams(location.search);
  const frames = options.has('pixels') ? 0 : options.has('longo') ? 60 : 6;
  const a = Object.values(g.creatures)[0];
  const cases = [
    ['Clareira à noite', 'clareira', 10, 8],
    ['Ponte sob chuva', 'clareira', 27, 16],
    ['Travessia do rio', 'clareira', 28, 13],
    ['Templo submerso', 'templo', 17, 5],
    ['Combate', 'clareira', 11, 8]
  ];
  let ready;
  for (const [title, id, x, y] of cases) {
    status.textContent = 'Carregando ' + title;
    await tick();
    g.activeSceneId = id;
    g.scenes[id].weather = title.includes('chuva') ? 'rain' : 'clear';
    a.x = id === 'clareira' ? x - 1 : 10; a.y = y;
    g.combat = title === 'Combate' ? { order: [{creatureId:a.id}], turn:0 } : null;
    connect(wasm);
    rr.sync(g);
    rr.focus(x, y, true);
    await rr.assetsReady;
    await rr.warm();
    await tick();
    const area = document.createElement('article');
    const heading = document.createElement('p');
    const pair = document.createElement('section');
    area.append(heading, pair);
    document.querySelector('main').append(area);
    const pixels = [];
    for (const motor of [undefined, wasm]) {
      connect(motor);
      const r = reachable(g, id, x - 1, y, 30, g.rules, a.id);
      rr.view.reach = r.cost; rr.view.reachMax = 30;
      rr.view.path = pathTo(r, x+2, y); rr.view.hover = { x:x+2, y };
      rr.setOverlay();
      rr.elapsedScene = 2;
      rr.lastFrame = 0;
      rr.frame(1000);
      const img = new Image();
      img.src = rr.canvas.toDataURL();
      const data = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, data);
      if (!data.some((v,i) => i%4 !== 3 && v > 20)) throw Error('Quadro vazio');
      pixels.push(data);
      const box = document.createElement('figure');
      box.append(img, motor ? 'Rust / WASM' : 'TypeScript');
      pair.append(box);
    }
    ready ??= Math.round(performance.now()-start);
    let changed = 0;
    for (let i = 0; i < pixels[0].length; i += 4) {
      if ([0,1,2].some(k => Math.abs(pixels[0][i+k]-pixels[1][i+k]) > 1)) changed++;
    }
    heading.textContent = title + ' · ' + (changed * 400 / pixels[0].length).toFixed(3) + '% de pixels diferentes (tolerância de 1/255)';
    if (!frames) continue;
    const samples = [[], []];
    for (let round = 0; round < 3; round++) {
      for (const k of round === 1 ? [1,0] : [0,1]) {
        status.textContent = title + ' · medição ' + (round+1) + ' de 3';
        connect(k ? wasm : undefined);
        rr.lastFrame = 0;
        rr.elapsedScene = 2;
        let last = await tick();
        for (let j = 0; j <= frames; j++) {
          rr.frame(last);
          const next = await tick();
          if (j) samples[k].push(next-last);
          last = next;
        }
      }
    }
    for (let i = 0; i < 2; i++) {
      const times = samples[i].sort((a,b) => a-b);
      const pct = p => times[Math.ceil(p * times.length)-1].toFixed(1);
      pair.children[i].append(' · mediana ' + pct(.5) + ' ms · p95 ' + pct(.95) + ' ms');
    }
  }
  status.textContent = 'Concluído · ' + gpu + ' · ' + rr.canvas.width + ' × ' + rr.canvas.height +
    ' · primeiro par em ' + ready + ' ms · ' + frames*3 + ' amostras por motor e cena';
  rr.dispose(); stage.hidden = true;
}
run().catch(err => { status.textContent = String(err); console.error(err); });
