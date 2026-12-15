import init, { setup } from './webgpu/mesa_render.js';
import { meshes } from './meshes.js';

const status = document.getElementById('status');
const canvas = document.querySelector('canvas');
const [angle, lamp] = document.querySelectorAll('input');
async function start() {
  if (!navigator.gpu) throw Error('Este navegador não oferece WebGPU. A mesa principal usa WebGL 2.');
  const [, vertices] = await Promise.all([init(), meshes()]);
  const stage = await setup(canvas,vertices);
  status.textContent = 'Rust · wgpu · ' + (vertices.length / 9).toLocaleString('pt-BR') + ' vértices · sombras projetadas · MSAA 4×';
  const render = t => {
    if (!t || !document.hidden) stage.draw(+angle.value, lamp.checked, t/1000);
    frame = requestAnimationFrame(render);
  };
  let frame;
  render(0);
  window.addEventListener('pagehide', event => { if (!event.persisted) { cancelAnimationFrame(frame); stage.free(); } });
}
start().catch(e => {status.textContent=String(e);console.error(e);});
