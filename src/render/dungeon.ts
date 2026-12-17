import * as T from 'three';

// Cenário exclusivo do menu. A câmera não recebe controles nem dados da partida.
export function drawDungeon(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  const scene = new T.Scene();
  scene.background = new T.Color(0x101321);
  scene.fog = new T.FogExp2(0x151728, .047);
  const camera = new T.PerspectiveCamera(46, 1, .1, 35);
  const stone = [0x62616a, 0x595766, 0x545460, 0x66616a, 0x6b666b];
  const blocks: { matrix: T.Matrix4; color: T.Color }[] = [];
  const part = new T.Object3D();
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, angle = 0) {
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.rotation.z = angle;
    part.updateMatrix();
    blocks.push({ matrix: part.matrix.clone(), color: new T.Color(color) });
  }
  for (let i = -17; i <= 15; i++) {
    for (let j = 0; j < 14; j++) {
      const k = Math.abs(i * 31 + j * 13 + i * j);
      box(i + j % 2 * .5, -.1, j, .986, .2, .986, stone[k % 5]);
      box(i * 1.2 + j % 2 * .6, j * .6 + .3, -.4 - k % 4 * .012, 1.18, .58, .76, stone[(k + j) % 5]);
    }
  }
  // Portão de carvalho com ferragens e arco de pedra.
  for (let i = -6; i <= 6; i++) {
    const x = i * .2, h = 2.65 + Math.sqrt(1.69 - x*x);
    box(x, .4 + h/2, .08, .19, h, .16, i % 2 ? 0x512818 : 0x643b22);
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 5; j++) box(side * 1.55, .66 + j * .53, .21, .52, .515, .68, stone[j]);
    for (const y of [.8, 1.9, 2.9]) {
      box(side*.72, y, .21, 1.1, .115, .09, 0x241f22);
      for (const x of [.25,.58,.91,1.19]) box(side*x, y, .26, .042, .042, .02, 0xc68c42, .78);
    }
    box(side * .2, 1.65, .29, .1, .27, .13, 0xc68c42);
    for (const x of [side * 2.65, side * 6.15]) {
      for (let j = 0; j < 11; j++) box(x, .36 + j*.72, .25, .86, .7, 1.1, stone[j%5]);
      for (const y of [.24, 3.88, 4.3]) box(x, y, .27, 1.14, .39, 1.38, 0x827b76);
    }
    const bx = side * 4.4;
    box(bx, 3.6, .22, 1.56, 4.6, .1, 0x82182d);
    box(bx, 1.3, .22, 1.1, 1.1, .1, 0x82182d, Math.PI/4);
    box(bx, 3.1, .3, .76, .76, .06, 0xd5903c, Math.PI/4);
    box(bx, 3.1, .35, .53, .53, .06, 0x711426, Math.PI/4);
    box(bx, 3.1, .4, .065, 1.9, .05, 0xffc266);
    const x = side*2.65;
    box(x, 2.4, 1, .15, .82, .25, 0x291e18);
    box(x, 2.72, 1, .38, .18, .38, 0x342727);
    const flame = new T.Mesh(new T.OctahedronGeometry(.16), new T.MeshBasicMaterial({ color: 0xffed9a }));
    flame.position.set(x, 3.02, 1);
    flame.scale.y = 2.2;
    scene.add(flame);
    const fire = new T.PointLight(0xff8331, 16, 8, 1.6);
    fire.position.set(x, 3, 1.5);
    scene.add(fire);
  }
  for (let j = 0; j < 15; j++) {
    const a = (j + .5)*Math.PI/15;
    box(1.56*Math.cos(a), 3.05+1.56*Math.sin(a), .21, j === 7 ? .82 : .59, .315, .72, stone[j % 5], a);
  }
  for (let j=0; j<3; j++) box(0, .07+j*.14, .94-j*.28, 4.85-j*.39, .14, 1.9-j*.56, stone[j]);
  const masonry = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), blocks.length);
  blocks.forEach(({matrix, color}, i) => {
    masonry.setMatrixAt(i, matrix);
    masonry.setColorAt(i, color);
  });
  scene.add(masonry, new T.HemisphereLight(0xabbcff, 0x59404a, .86));
  const moon = new T.DirectionalLight(0x8fbcff, 1.1);
  moon.position.set(-5, 7, 2);
  scene.add(moon);
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 1.4, 1920 / w);
    if (canvas.width === Math.floor(w * ratio) && canvas.height === Math.floor(h * ratio)) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w/h;
    camera.position.set(2.9, 2.65, 10.4);
    camera.lookAt(0, 2.1, 0);
    camera.setViewOffset(w, h, -w * (w > 850 ? .22 : 0), 0, w, h);
    renderer.render(scene, camera);
  }
  draw();
  const observer = new ResizeObserver(draw);
  observer.observe(canvas);
  return () => {
    observer.disconnect();
    scene.traverse(o => {
      if (o instanceof T.Mesh) { o.geometry.dispose(); o.material.dispose(); }
    });
    masonry.dispose();
    renderer.dispose();
  };
}
