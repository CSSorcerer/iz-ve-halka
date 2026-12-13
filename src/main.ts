import { Application, Graphics, Text } from 'pixi.js';
import { startLoop } from './core/loop';
import { FpsMeter } from './core/fps';

async function boot() {
  const host = document.getElementById('app')!;
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: '#0e0c1a',
    antialias: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
    autoDensity: true,
    autoStart: false,
  });
  host.appendChild(app.canvas);

  // Arena: nokta ızgarası + merkez halka
  const grid = new Graphics();
  const ring = new Graphics();
  const fps = new Text({ text: 'FPS', style: { fill: '#b9b1d8', fontSize: 14, fontFamily: 'system-ui, sans-serif' } });
  fps.position.set(12, 12);
  app.stage.addChild(grid, ring, fps);

  const draw = () => {
    const { width: w, height: h } = app.screen;
    grid.clear();
    for (let x = 24; x < w; x += 48) for (let y = 24; y < h; y += 48) grid.circle(x, y, 1.5);
    grid.fill(0x231e3a);
    ring.clear();
    ring.circle(w / 2, h / 2, Math.min(w, h) * 0.28).stroke({ width: 4, color: 0xff6b35, alpha: 0.9 });
    ring.circle(w / 2, h / 2, 10).fill(0xf6f3ff);
  };
  draw();
  app.renderer.on('resize', draw);

  const meter = new FpsMeter();
  let t = 0;
  startLoop({
    update(dt) { t += dt; },
    render() {
      ring.alpha = 0.75 + Math.sin(t * 3) * 0.25;
      fps.text = meter.tick(performance.now()).toFixed(0) + ' FPS · S01';
      app.render();
    },
  });
}

boot();
