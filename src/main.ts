import { Application, Container, Graphics, Text } from 'pixi.js';
import { startLoop } from './core/loop';
import { FpsMeter } from './core/fps';
import { Joystick } from './core/joystick';
import { Camera } from './core/camera';

/** Görüş: kısa kenar her zaman bu kadar dünya birimi gösterir (dikey/yatayda aynı his). */
const VIEW_SHORT = 640;
const PLAYER_SPEED = 260; // birim/sn

function safeInsets() {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(el);
  const s = getComputedStyle(el);
  const r = { top: parseFloat(s.paddingTop) || 0, right: parseFloat(s.paddingRight) || 0, bottom: parseFloat(s.paddingBottom) || 0, left: parseFloat(s.paddingLeft) || 0 };
  el.remove();
  return r;
}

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

  // Katmanlar: dünya (kamerayla kayar/ölçeklenir) ve ekran arayüzü (sabit)
  const world = new Container();
  const ui = new Container();
  app.stage.addChild(world, ui);

  const grid = new Graphics();
  const player = new Graphics().circle(0, 0, 14).fill(0xf6f3ff).circle(0, 0, 26).stroke({ width: 3, color: 0xff6b35, alpha: 0.9 });
  const origin = new Graphics().circle(0, 0, 180).stroke({ width: 4, color: 0xff6b35, alpha: 0.5 });
  world.addChild(grid, origin, player);

  const joyGfx = new Graphics();
  const fps = new Text({ text: 'FPS', style: { fill: '#b9b1d8', fontSize: 14, fontFamily: 'system-ui, sans-serif' } });
  ui.addChild(joyGfx, fps);

  // Tam ekran düğmesi (destekleyen tarayıcılarda)
  const fsBtn = new Text({ text: '⛶', style: { fill: '#b9b1d8', fontSize: 26, fontFamily: 'system-ui, sans-serif' } });
  fsBtn.eventMode = 'static';
  fsBtn.cursor = 'pointer';
  fsBtn.hitArea = { contains: (x: number, y: number) => x > -16 && x < fsBtn.width + 16 && y > -16 && y < fsBtn.height + 16 };
  const canFs = !!document.documentElement.requestFullscreen;
  fsBtn.visible = canFs;
  fsBtn.on('pointertap', (e) => {
    e.stopPropagation();
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
  });
  ui.addChild(fsBtn);

  let scale = 1;
  let insets = safeInsets();
  const layout = () => {
    insets = safeInsets();
    const { width: w, height: h } = app.screen;
    scale = Math.min(w, h) / VIEW_SHORT;
    world.scale.set(scale);
    fps.position.set(12 + insets.left, 12 + insets.top);
    fsBtn.position.set(w - 40 - insets.right, 8 + insets.top);
  };
  layout();
  app.renderer.on('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 200));

  // Girdi: yüzen joystick (ilk dokunuş merkez olur)
  const joy = new Joystick();
  const cv = app.canvas;
  cv.style.touchAction = 'none';
  const pos = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  cv.addEventListener('pointerdown', (e) => { const [x, y] = pos(e); joy.down(e.pointerId, x, y); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { const [x, y] = pos(e); joy.move(e.pointerId, x, y); });
  const end = (e: PointerEvent) => joy.up(e.pointerId);
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  window.addEventListener('blur', () => joy.up(-1));
  // Klavye (masaüstünde deneme için)
  const keys = new Set<string>();
  window.addEventListener('keydown', (e) => keys.add(e.key.toLowerCase()));
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  // Oyuncu durumu (önceki + şimdiki konum: render'da ara değer)
  let px = 0, py = 0, ppx = 0, ppy = 0;
  let vx = 0, vy = 0;
  const camera = new Camera();
  camera.snap(0, 0);

  const drawGrid = () => {
    // Sonsuz hissi: kamera çevresindeki nokta ızgarası
    const { width: w, height: h } = app.screen;
    const halfW = w / scale / 2 + 60, halfH = h / scale / 2 + 60;
    const cx = Math.round(camera.x / 64) * 64, cy = Math.round(camera.y / 64) * 64;
    grid.clear();
    for (let x = cx - Math.ceil(halfW / 64) * 64; x <= cx + halfW; x += 64)
      for (let y = cy - Math.ceil(halfH / 64) * 64; y <= cy + halfH; y += 64) grid.circle(x, y, 2);
    grid.fill(0x2d2748);
  };

  const meter = new FpsMeter();
  startLoop({
    update(dt) {
      ppx = px; ppy = py;
      let ix = joy.x, iy = joy.y;
      if (!joy.active) {
        const kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
        const ky = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
        const kl = Math.hypot(kx, ky) || 1;
        ix = kx / kl; iy = ky / kl;
      }
      // Hızlanma: hedef hıza yumuşak yaklaş
      const k = 1 - Math.exp(-14 * dt);
      vx += (ix * PLAYER_SPEED - vx) * k;
      vy += (iy * PLAYER_SPEED - vy) * k;
      px += vx * dt; py += vy * dt;
      camera.update(dt, px + vx * 0.15, py + vy * 0.15); // hareket yönüne hafif öne bak
    },
    render(alpha) {
      const { width: w, height: h } = app.screen;
      const rx = ppx + (px - ppx) * alpha, ry = ppy + (py - ppy) * alpha;
      const cx = camera.viewX(alpha), cy = camera.viewY(alpha);
      world.position.set(w / 2 - cx * scale, h / 2 - cy * scale);
      player.position.set(rx, ry);
      drawGrid();
      joyGfx.clear();
      if (joy.active) {
        joyGfx.circle(joy.baseX, joy.baseY, joy.cfg.radius).stroke({ width: 3, color: 0xb9b1d8, alpha: 0.35 });
        joyGfx.circle(joy.knobX, joy.knobY, 28).fill({ color: 0xf6f3ff, alpha: 0.45 });
      }
      fps.text = meter.tick(performance.now()).toFixed(0) + ' FPS · S02';
      app.render();
    },
  });
}

boot();
