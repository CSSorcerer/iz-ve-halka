import { fixedJoyPos } from './core/viewport';
import { Application, Container, Graphics, Text, TilingSprite } from 'pixi.js';
import { startLoop } from './core/loop';
import { Sim } from './game/sim';
import { SimView } from './game/view';
import { RingView } from './game/ringView';
import { BossView } from './game/bossView';
import { FusionView } from './game/fusionView';
import { CharView } from './game/charView';
import { GhostView } from './game/ghostView';
import { PlayerView } from './game/playerView';
import { MapView } from './game/mapArt';
import { FxView } from './game/fxView';
import { DmgView } from './game/dmgView';
import { ghostFromRun, ghostLife } from './game/ghost';
import { TerrainView } from './game/terrainView';
import { FpsMeter } from './core/fps';
import { devStatsVisible } from './core/devstats';
import { Perf } from './core/perf';
import { AutoQuality, resolveQuality, lowBattery, SAVER_LEVEL, startLevel } from './core/quality';
import { Joystick } from './core/joystick';
import { Camera } from './core/camera';
import { TimeScale } from './core/timescale';
import { DebugPanel } from './ui/debug';
import { CardsUi } from './ui/cards';
import { SaveManager, SAVE_KEY } from './core/save';
import { RunUi } from './ui/runui';
import { MenuUi } from './ui/menu';
import { installTheme, veil, PAL, UI } from './ui/theme';
import { ScreenFx } from './game/screenFx';
import { setLook } from './game/look';
import { TILT, UPRIGHT_SY, tiltedScale, viewBounds, screenDirToWorld } from './game/depth';
import { Horizon } from './game/horizon';
import { DecorField } from './game/decorArt';
import { SpellFx } from './game/spellFx';
import { Lights } from './game/lights';
import { Bloom, bloomOn } from './game/bloom';
import { LOOK } from './game/look';
import { AmbientLight, mapLight } from './game/ambientLight';
import type { ShakeKind } from './core/camera';
import { AudioEngine } from './core/audio';
import { MusicPlayer, type MusicInput } from './core/music';
import { AmbiencePlayer } from './core/ambience';
import { SfxWatch } from './game/sfxWatch';
import { sanitizeSettings, TEXT_SCALES } from './core/save';
import { shapeMark } from './game/shapes';
import { takeSnapshot, restoreSnapshot } from './game/snapshot';
import { validateContent, CONTENT } from './content';
import { selectedCharacter, recordUnlocks, selectedMap, recordMapUnlocks } from './game/unlocks';
import { treeConfig, awardSouls } from './game/soulTree';
import { codexSeen, recordSeen, checkAchievements, claimDailyMult, recordDaily, dailyKey, dailySetup, type DailySetup } from './game/meta34';
import { t } from './content/strings';
import { Tutorial } from './game/tutorial';
import { TutorialUi } from './ui/tutorial';

/** Görüş: kısa kenar her zaman bu kadar dünya birimi gösterir (dikey/yatayda aynı his). */
const VIEW_SHORT = 640;
/** Otomatik run kaydı aralığı (oyun saniyesi, S46). */
const AUTOSAVE_SEC = 20;

/** URL ayarları: ?seed=42&n=400&b=500&trails=0 (b = yük testi ateşi, varsayılan kapalı; silahlar otomatik).
 * `n` verilirse dalga yöneticisi kapalı, sabit hedef sayılı yük testi; `waves=0` da dalgayı kapatır. */
function simConfigFromUrl() {
  const q = new URLSearchParams(location.search);
  const num = (k: string, d: number) => { const v = Number(q.get(k)); return q.has(k) && Number.isFinite(v) ? v : d; };
  const seedParam = q.get('seed');
  const seed = seedParam ? (Number.isFinite(Number(seedParam)) ? Number(seedParam) : seedParam) : (Math.random() * 1e9) | 0;
  return { seed, enemies: Math.min(512, num('n', 400)), bulletsPerSec: num('b', 0), trails: q.get('trails') !== '0', waves: !q.has('n') && q.get('waves') !== '0',
    /** Ölümlü kip: yük testinde (`n`) ve `?mortal=0` ile kapalı. */
    mortal: !q.has('n') && q.get('mortal') !== '0' };
}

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
  if (new URLSearchParams(location.search).get('rehber') === '1') { // S36 stil rehberi
    (await import('./ui/styleguide')).renderStyleGuide();
    return;
  }
  installTheme();
  void veil(true, true); // S43: açılışta örtü; menü ya da oyun hazır olunca açılır
  // Ses (S41): tarayıcı kuralı gereği ilk dokunuş/tuşta açılır
  const audio = new AudioEngine();
  const unlockAudio = () => audio.unlock();
  window.addEventListener('pointerdown', unlockAudio, { capture: true });
  window.addEventListener('keydown', unlockAudio, { capture: true });
  // Müzik (S42): menüde menü parçası, run'da harita/boss parçası; katmanlar sürü yoğunluğuyla açılır
  let musicIn: () => MusicInput = () => ({ map: null, enemies: 0, boss: 'none', ended: null, paused: false });
  const music = new MusicPlayer(() => audio.context(), () => musicIn());
  audio.onDuck = (a, d) => music.duck(a, d);
  music.start();
  const ambience = new AmbiencePlayer(() => audio.context(), () => { const m = musicIn(); return { map: m.map, paused: m.paused, ended: m.ended !== null }; });
  ambience.start();
  document.addEventListener('visibilitychange', () => audio.setHidden(document.hidden)); // S46: arka planda ses yok
  const problems = validateContent();
  if (problems.length) console.error('İçerik hataları:\n' + problems.join('\n'));
  const save = new SaveManager();
  save.load();
  const syncVolumes = () => { audio.setVolume(save.data.settings.sound); music.setVolume(save.data.settings.music); ambience.setVolume(save.data.settings.sound); };
  syncVolumes();
  const host = document.getElementById('app')!;
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: UI.bg,
    antialias: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
    autoDensity: true,
    autoStart: false,
    preference: 'webgl', // WebGPU parçası (~62 KB) hiç indirilmesin; WebGL daha olgun yol
  });
  host.appendChild(app.canvas);

  // Katmanlar: dünya (kamerayla kayar/ölçeklenir) ve ekran arayüzü (sabit)
  const world = new Container();
  const ui = new Container();
  app.stage.addChild(world, ui);

  // Zemin: nokta ızgarası tek TilingSprite (her kare yeniden çizim yok)
  const dotTex = app.renderer.generateTexture({ target: new Graphics().rect(0, 0, 64, 64).fill({ color: PAL.outline, alpha: 0.001 }).circle(32, 32, 2).fill(PAL.track), resolution: 2 });
  const grid = new TilingSprite({ texture: dotTex, width: 100, height: 100 });
  const player = new Container();
  const playerView = new PlayerView(); // S37 karakter çizimi ve animasyonları
  const playerRing = new Graphics();
  const hpGfx = new Graphics();
  // Y1: beden ve can çubuğu dik katta (eğik bakışta dik durur, yerden yüksekte); hale, halka göstergesi ve dalgalar yerde
  const playerStand = new Container();
  playerStand.scale.set(1, UPRIGHT_SY);
  playerStand.position.set(0, -18 * 1.2 * UPRIGHT_SY); // Y3: figürün ayakları (y +18, ölçek 1,2) gölgede
  playerStand.addChild(playerView.body, hpGfx);
  player.addChild(playerView.halo, playerView.fx, playerRing, playerStand);
  let shownColor = -1;
  // Ana menü: Oyna'ya basılana kadar oyun kurulmaz. Ayarlar kalıcıdır, değişince `applySettings` çalışır.
  let applySettings = () => {};
  let menuPlay: () => void = () => {};
  let dailyRun: DailySetup | null = new URLSearchParams(location.search).get('daily') === '1' ? dailySetup(CONTENT, dailyKey()) : null; // S34
  const menu = new MenuUi(() => save.data, {
    onPlay: () => menuPlay(),
    onDaily: () => { dailyRun = dailySetup(CONTENT, dailyKey()); menuPlay(); },
    onSettingsChanged: () => { save.save(); syncVolumes(); applySettings(); },
    onResetSave: () => { save.reset(); save.save(); applySettings(); },
  });
  const skipMenu = new URLSearchParams(location.search).has('n') || new URLSearchParams(location.search).get('menu') === '0';
  if (!skipMenu) {
    menu.openMain();
    void veil(false);
    await new Promise<void>((res) => { menuPlay = res; });
    await veil(true); // S43: menüden oyuna kararak geçiş
  }
  const charParam = new URLSearchParams(location.search).get('char');
  const simCfg = { ...simConfigFromUrl(), simpleRing: save.data.settings.simpleRing, cards: new URLSearchParams(location.search).get('cards') !== '0',
    ...(new URLSearchParams(location.search).get('tree') === 'all' // debug: tüm ağaç
      ? { tree: CONTENT.soulTree.map((n) => n.id), locked: [] }
      : treeConfig(CONTENT, save.data)),
    character: charParam ?? selectedCharacter(CONTENT.characters, save.data).id,
    seal: Math.min(save.data.seal, save.data.meta.sealMax),
    map: new URLSearchParams(location.search).get('map') ?? selectedMap(CONTENT.maps, save.data).id,
    // Günlük mücadele (S34): tohum, karakter, harita ve kural tarihten; mühürsüz
    ...(dailyRun ? { seed: dailyRun.seed, character: dailyRun.character, map: dailyRun.map, rule: dailyRun.rule, seal: 0, daily: dailyRun.key } : {}),
    // Hızlı kip (S52): menüden seçilir (eğitimden sonra); günlükte hep normal; `?quick=1` / `?quick=0` zorlar
    quick: !dailyRun && (new URLSearchParams(location.search).get('quick') === '1' ||
      (new URLSearchParams(location.search).get('quick') !== '0' && save.data.mode === 'quick' && save.data.tutorialDone)),
    // Yankı (S35): önceki run'ın hayaleti; günlükte yok (herkes aynı koşulda), ayardan kapatılabilir; `?ghost=0`
    ghost: !dailyRun && save.data.settings.ghost && new URLSearchParams(location.search).get('ghost') !== '0' ? save.data.ghost : null };
  // Yankı kaydı: biten/bırakılan ölümlü run sonraki run'ın hayaleti olur
  const keepGhost = (s: Sim) => { if (s.cfg.mortal && !s.cfg.daily && s.time >= 20) save.data.ghost = ghostFromRun(s) ?? save.data.ghost; };
  // Kodeks ve başarımlar (S34): run bitince ya da bırakılınca; notları döndürür
  const metaNotes = (s: Sim) => {
    const fresh = recordSeen(save.data, codexSeen(s));
    const achs = s.cfg.mortal ? checkAchievements(CONTENT, s, save.data) : [];
    return [...(fresh > 0 ? [t('codex.new', { n: fresh })] : []), ...achs.map((a) => t('ach.got', { name: a.name, n: a.souls }))];
  };
  // Koşu arayüzü (duraklatma, kayıtlı run sorusu, run sonu)
  const restart = () => {
    if (simRef && !simRef.ended && simRef.cfg.mortal && simRef.tick > 0) {
      awardSouls(simRef, save.data, claimDailyMult(simRef, save.data)); // bırakılan run da ruh verir (S32)
      recordDaily(simRef, save.data);
      keepGhost(simRef);
    }
    if (simRef && !simRef.ended) metaNotes(simRef);
    save.data.run = null; save.save();
    const u = new URL(location.href); u.searchParams.delete('seed');
    void veil(true).then(() => location.assign(u.toString())); // S43: kararak geçiş
  };
  let simRef: Sim | null = null;
  let joyRelease = () => {};
  const runUi = new RunUi({
    onResume: () => joyRelease(),
    onSave: () => { if (simRef && !simRef.ended) { save.data.run = takeSnapshot(simRef); save.save(); } },
    onRestart: restart,
    onSettings: () => menu.openSettings(() => {}),
  });
  if (save.recovered) { runUi.warning = t('save.recovered'); runUi.warningOnce = true; } // S46: bozuk kayıt yedekten döndü
  let resumed: Sim | null = null;
  if (simCfg.mortal && save.data.run) {
    void veil(false); // S46 düzeltme: soru paneli örtünün altında kalmasın
    if (await runUi.askSaved()) resumed = restoreSnapshot(save.data.run, simCfg);
    if (!resumed) { save.data.run = null; save.save(); }
  }
  // Run kuralı kartı (S33): menüden başlayan yeni ölümlü run'da, eğitimden sonra. Seçenekler oyun tohumundan bağımsız.
  const ruleParam = new URLSearchParams(location.search).get('rule');
  if (ruleParam) (simCfg as { rule?: string }).rule = ruleParam;
  else if (!resumed && !dailyRun && !skipMenu && simCfg.mortal && simCfg.cards && save.data.tutorialDone) {
    const pool = [...CONTENT.runRules];
    for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    void veil(false); // S46 düzeltme: kural kartları örtünün altında kalmasın
    (simCfg as { rule?: string }).rule = await runUi.chooseRule(pool.slice(0, 3));
  }
  const sim = resumed ?? new Sim(simCfg);
  simRef = sim;
  musicIn = () => ({
    map: sim.map.id, enemies: sim.p.enemies.count, ended: sim.ended || null, paused: runUi.paused,
    boss: sim.boss.active < 0 ? 'none' : sim.cfg.content.bosses[sim.boss.active].final ? 'final' : 'boss' });
  // Harita zemini (S27): arka plan ve ızgara rengi
  app.renderer.background.color = sim.map.background;
  grid.texture = app.renderer.generateTexture({ target: new Graphics().rect(0, 0, 64, 64).fill({ color: sim.map.background, alpha: 0.001 }).circle(32, 32, 2).fill(sim.map.grid), resolution: 2 });
  const view = new SimView(app.renderer);
  view.decor = new DecorField(sim.map.id); // Y2: yükseklikli dekor + sütunlar (düşmanlarla y-sıralı)
  const rings = new RingView();
  rings.showHint = save.data.settings.ringHint;
  const bossView = new BossView();
  const fusionView = new FusionView();
  const charView = new CharView();
  const ghostView = new GhostView();
  const terrainView = new TerrainView();
  const mapView = new MapView(app.renderer, sim.map); // S39 harita dekoru
  const fxView = new FxView(); // S40 ışıma, donma, bükülme
  const dmgView = new DmgView(); // S43 hasar sayıları
  dmgView.reset(sim);
  const flashGfx = new Graphics();
  const screenFx = new ScreenFx(); // G1: vurulma vinyeti, kısa flaş, düşük can nabzı
  grid.alpha = 0.8; // G1: zemin ızgarası sönük (parlaklık hiyerarşisi)
  view.particles.pc.blendMode = 'add'; // kıvılcımlar toplamalı (parlak)
  grid.visible = false; // Y2: nokta ızgarası yerine dokulu zemin (mapArt/ground.ts)
  const spellFx = new SpellFx(); // Y4: halka kapanışı büyüsü (rün dairesi, sütun, şok dalgası, element parçaları)
  const lights = new Lights(); // Y4: zemine ışık lekeleri
  const bloom = new Bloom(app.renderer); // Y4: gerçek bloom (yalnız yüksek kademe)
  const ambientLight = new AmbientLight(mapLight(sim.map)); // Y5: ortam rengi + oyuncu çevresinde ışık deliği (yalnız zemin katı)
  const shadeObj = { ...mapLight(sim.map), short: 1 }; // dekor karartması (kare başına ayırma yok)
  world.addChild(grid, mapView.under, terrainView.g, ambientLight.sprite, lights.pc, mapView.ambient, fxView.under, charView.g, charView.shadow, ghostView.g, ghostView.body, rings.under, spellFx.ground, fusionView.under, bossView.under, ...view.containers, spellFx.upright, fxView.over, bossView.over, player, rings.over, fusionView.over, dmgView.g);
  /** Bloom'a giren parlak katmanlar. */
  const bright = new Set([rings.under, spellFx.ground, spellFx.upright, fxView.under, fxView.over, fusionView.under, fusionView.over, view.bullets.pc, view.particles.pc, view.fx]);

  // Tecrübe çubuğu (ekranın üst kenarı) + seviye yazısı
  const xpBar = new Graphics();
  const lvText = new Text({ text: 'Sv 1', style: { fill: UI.text, fontSize: 15, fontWeight: '800', fontFamily: 'system-ui, sans-serif', stroke: { color: UI.bg, width: 4 } } });
  lvText.anchor.set(0.5, 0);
  const horizon = new Horizon(); // Y1: ufuk sisi (ekranın üst kenarı koyulaşır)
  horizon.setColor(mapLight(sim.map).fog); // Y5: haritanın sis tonu
  ui.addChild(bloom.sprite, horizon.view, screenFx.view, flashGfx, xpBar, lvText, bossView.hud);
  let shownLevel = 1, lvFlash = 0, shownHit = sim.hitTick;

  // Element göstergesi (üst orta): sıradaki halkanın elementi + zincir sayacı. Dokunmak seçimi değiştirir.
  const chip = new Container();
  const chipGfx = new Graphics();
  const chipStyle = { fill: UI.text, fontSize: 14, fontWeight: '800', fontFamily: 'system-ui, sans-serif', stroke: { color: UI.bg, width: 4 } } as const;
  const chipText = new Text({ text: '', style: chipStyle });
  chipText.anchor.set(0.5);
  const comboText = new Text({ text: '', style: { ...chipStyle, fontSize: 13 } });
  comboText.anchor.set(0.5);
  chip.addChild(chipGfx, chipText, comboText);
  chip.eventMode = 'static';
  chip.cursor = 'pointer';
  chip.hitArea = { contains: (x: number, y: number) => Math.abs(x) < 90 && y > -4 && y < 62 };
  chip.on('pointertap', (e) => { e.stopPropagation(); sim.cycleRingSelection(); });
  ui.addChild(chip);
  const CHIP_W = 150, CHIP_H = 28;
  let chipKey = '', comboKey = '';

  // Evrim duyurusu (S21)
  const evoText = new Text({ text: '', style: { fill: PAL.chestHi, fontSize: 30, fontWeight: '900', fontFamily: 'system-ui, sans-serif', align: 'center', stroke: { color: UI.bg, width: 7 } } });
  evoText.anchor.set(0.5);
  evoText.visible = false;
  ui.addChild(evoText);
  let shownEvo = sim.evolvedTick, shownRevive = sim.reviveTick;
  let bannerTick = -1e9; // Yankı duyurusu (S35)
  if (sim.ghost?.alive && sim.tick < 60) {
    const w = CONTENT.weapons.find((x) => x.id === sim.ghost!.def.weapon)?.name ?? '';
    evoText.text = t('ghost.banner', { weapon: w });
    bannerTick = sim.tick;
  }

  const joyGfx = new Graphics();
  const fps = new Text({ text: 'FPS', style: { fill: UI.textDim, fontSize: 14, fontFamily: 'system-ui, sans-serif' } });
  ui.addChild(joyGfx, fps);

  // Tam ekran düğmesi (destekleyen tarayıcılarda)
  const fsBtn = new Text({ text: '⛶', style: { fill: UI.textDim, fontSize: 26, fontFamily: 'system-ui, sans-serif' } });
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

  let onLayout = () => {};
  let scale = 1;
  let insets = safeInsets();
  let leftHand = false, textScale = 1;
  let reduced = false; // G1: azaltılmış hareket (ayar ya da sistem tercihi)
  const layout = () => {
    insets = safeInsets();
    const { width: w, height: h } = app.screen;
    scale = tiltedScale(w, h, VIEW_SHORT); // Y1: eğik bakış; dikey ekranda görünen yükseklik sınırlı
    world.scale.set(scale, scale * TILT);
    horizon.layout(w, h);
    bloom.resize(w, h);
    // Sol el modu (S17): köşe düğmeleri ayna konumda (FPS yazısı karşı tarafa geçer)
    fps.anchor.set(leftHand ? 1 : 0, 0);
    fps.style.align = leftHand ? 'right' : 'left';
    fps.position.set(leftHand ? w - 12 - insets.right : 12 + insets.left, 36 + insets.top);
    chip.position.set(insets.left + (w - insets.left - insets.right) / 2, 44 + insets.top);
    chip.scale.set(textScale);
    lvText.position.set(insets.left + (w - insets.left - insets.right) / 2, 10 + insets.top);
    fsBtn.position.set(leftHand ? 14 + insets.left : w - 40 - insets.right, 8 + insets.top);
    bossView.layout(w, h, insets.top + 44 + 60 * textScale);
    screenFx.layout(w, h);
    onLayout();
  };
  layout();
  app.renderer.on('resize', layout);
  window.addEventListener('orientationchange', () => { joyRelease(); setTimeout(layout, 200); }); // S55: döndürmede basılı parmak bırakılır, düzen yenilenir

  // Girdi: yüzen joystick (ilk dokunuş merkez olur)
  const joy = new Joystick();
  joyRelease = () => joy.release();
  const cv = app.canvas;
  cv.style.touchAction = 'none';
  const pos = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  cv.addEventListener('pointerdown', (e) => { const [x, y] = pos(e); joy.down(e.pointerId, x, y); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { const [x, y] = pos(e); joy.move(e.pointerId, x, y); });
  const end = (e: PointerEvent) => joy.up(e.pointerId);
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  window.addEventListener('blur', () => joy.release());
  // Klavye (masaüstünde deneme için)
  const keys = new Set<string>();
  window.addEventListener('keydown', (e) => keys.add(e.key.toLowerCase()));
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  // Klavye: 1–4 elementi sabitler, 0 otomatik döngü, E sıradaki seçim
  window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '9') sim.setRingElement(Number(e.key) - 1);
    else if (e.key === '0') sim.setRingAuto();
    else if (e.key.toLowerCase() === 'e') sim.cycleRingSelection();
    else if ((e.key.toLowerCase() === 'p' || e.key === 'Escape') && !sim.ended) runUi.togglePause();
  });

  const sfx = new SfxWatch();
  let hurtAge = 1e9; // G1: son vurulmadan bu yana oyun saniyesi (duraklayınca donar)
  /** G1: ses olayı → standart sarsıntı (SHAKE). */
  const EVENT_SHAKE: Partial<Record<string, ShakeKind>> = { bossAlert: 'bossAlert', bossPhase: 'bossPhase', bossDown: 'bossDown', death: 'death' };
  sfx.reset(sim);
  const camera = new Camera();
  camera.snap(sim.player.x, sim.player.y);
  const FX_DENSITY = [0.3, 0.65, 1];
  let minFrameMs = 0;
  // Otomatik kalite (S45): kare süresi tutmazsa çözünürlük → efekt → 30 FPS; düşük pilde 30 FPS
  const nav = navigator as Navigator & { deviceMemory?: number };
  const autoQ = new AutoQuality(startLevel(window.devicePixelRatio || 1, nav.hardwareConcurrency, nav.deviceMemory));
  let qualityNow = { level: 0, res: 1, fx: 1, fps: 60 as 30 | 60 };
  const applyQuality = () => {
    const st = save.data.settings;
    qualityNow = resolveQuality(st.quality, autoQ.level, st.fps, FX_DENSITY[st.effects], window.devicePixelRatio || 1);
    if (Math.abs(app.renderer.resolution - qualityNow.res) > 0.01) app.renderer.resize(app.screen.width, app.screen.height, qualityNow.res);
    view.fxDensity = qualityNow.fx;
    // 30 FPS: ~33 ms'den sık çizme; 60: yüksek tazeleme hızlı ekranda (90/120 Hz) 60'ın üstünde çizme (ısınma)
    minFrameMs = qualityNow.fps === 30 ? 30 : 12;
  };
  try { // Pil durumu (yalnız destekleyen tarayıcılarda)
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number; charging: boolean; addEventListener(t: string, f: () => void): void }> };
    void nav.getBattery?.().then((b) => {
      const upd = () => { autoQ.setFloor(lowBattery(b) ? SAVER_LEVEL : 0); applyQuality(); };
      b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd); upd();
    }).catch(() => {});
  } catch { /* destek yok */ }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) autoQ.hold(performance.now()); });
  applySettings = () => {
    save.data.settings = sanitizeSettings(save.data.settings);
    const st = save.data.settings;
    camera.shakeEnabled = st.shake;
    reduced = st.reduceMotion || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    camera.reduced = reduced;
    audio.setVolume(st.sound);
    music.setVolume(st.music);
    ambience.setVolume(st.sound);
    rings.showHint = st.ringHint;
    sim.setSimpleRing(st.simpleRing);
    applyQuality();
    fps.visible = devStatsVisible(st.showFps, location.search);
    // Erişilebilirlik (S17)
    sim.elemColors = st.colorBlind ? sim.cfg.content.ring.elements.map((e) => e.cbColor) : null;
    view.colorBlind = rings.shapes = st.colorBlind;
    shownColor = -1;
    textScale = TEXT_SCALES[st.textSize];
    rings.textScale = fusionView.textScale = textScale;
    document.documentElement.style.setProperty('--uiz', String(textScale));
    leftHand = st.leftHand;
    document.body.classList.toggle('lefthand', leftHand);
    layout();
    applyJoystick();
  };
  const applyJoystick = () => {
    if (save.data.settings.joystick === 'fixed') {
      // Sağ el: sağ alt (başparmak bölgesi); sol el modunda sol alt
      const { width: w, height: h } = app.screen;
      joy.fixedAt = fixedJoyPos(w, h, insets, leftHand);
    } else joy.fixedAt = null;
  };
  onLayout = applyJoystick; // S55: her yeniden ölçeklemede sabit joystick yeni konuma
  window.addEventListener('resize', applyJoystick);

  // İlk açılış eğitimi (S16): yalnız ilk kez, yeni run'da; eğitim boyunca ölümsüz
  let tutorial: Tutorial | null = null;
  let tutorialUi: TutorialUi | null = null;
  let godBefore = sim.god;
  const endTutorial = () => {
    if (!tutorial) return;
    sim.god = godBefore;
    save.data.tutorialDone = true; save.save();
    tutorialUi?.destroy(); tutorialUi = null; tutorial = null;
  };
  if (!save.data.tutorialDone && !resumed && !skipMenu && sim.cfg.mortal) {
    tutorial = new Tutorial(sim);
    godBefore = sim.god; sim.god = true;
    tutorialUi = new TutorialUi(tutorial, () => { tutorial?.skip(); endTutorial(); });
  }

  const time = new TimeScale();
  const debug = new DebugPanel(sim, time, {
    onResetCamera: () => camera.snap(0, 0),
    ring: {
      get hint() { return rings.showHint; },
      set hint(v: boolean) { rings.showHint = save.data.settings.ringHint = v; save.save(); },
      get simple() { return sim.cfg.simpleRing; },
      set simple(v: boolean) { sim.setSimpleRing(v); save.data.settings.simpleRing = v; save.save(); },
    },
  });
  applySettings();
  const cardsUi = new CardsUi(sim, () => joy.release());
  fps.eventMode = 'static';
  fps.hitArea = { contains: (x: number, y: number) => x > -12 && x < 260 && y > -12 && y < 60 };
  fps.on('pointertap', (e) => { e.stopPropagation(); debug.registerTap(); });

  let lastAlpha = 0;
  const placeGrid = (cx: number, cy: number) => {
    // Sonsuz hissi: kamerayı izleyen döşeme, desen dünyaya sabit
    const { width: w, height: h } = app.screen;
    const gw = w / scale + 256, gh = h / (scale * TILT) + 256; // Y1: eğik bakışta dikeyde daha çok dünya görünür
    const gx = Math.floor((cx - gw / 2) / 64) * 64, gy = Math.floor((cy - gh / 2) / 64) * 64;
    grid.position.set(gx, gy);
    grid.width = gw + 64; grid.height = gh + 64;
    terrainView.sync(sim.terrain, gx, gy, gx + gw + 64, gy + gh + 64);
    // S39 dekor ve ortam parçacıkları (görünen alan, gerçek zaman)
    const vb = viewBounds(cx, cy, w, h, scale, 16);
    view.decor?.update(vb.x0, vb.y0 - 120, vb.x1, vb.y1 + 40, sim.terrain); // üstte pay: uzun objelerin tepesi ekrana girer
    lights.sync(sim, lastAlpha, LOOK.glow, vb.x0, vb.y0, vb.x1, vb.y1, performance.now() / 1000);
    mapView.sync(vb.x0, vb.y0, vb.x1, vb.y1, performance.now() / 1000, view.fxDensity);
  };

  // Kayıt: sekme gizlenince/kapanınca yaz (telefonda en güvenilir an)
  let savedKills = 0;
  const flushStats = () => { save.data.stats.kills += sim.kills - savedKills; savedKills = sim.kills; };
  const hideSave = () => {
    if (otherTab) runUi.warning = t('save.otherTab');
    flushStats();
    recordSeen(save.data, codexSeen(sim)); // kodeks (S34)
    if (!sim.ended) {
      runUi.openPause(); // sekmeden çıkınca otomatik duraklat
      if (sim.cfg.mortal) save.data.run = takeSnapshot(sim); // tarayıcı sekmeyi öldürürse kaldığı yerden devam
    }
    if (!save.save()) runUi.warning = t('save.failed');
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) hideSave(); });
  // S46: başka sekme aynı kaydı yazarsa uyar (ilerleme ezilebilir)
  let otherTab = false;
  window.addEventListener('storage', (e) => { if (e.key === SAVE_KEY && !otherTab) { otherTab = true; runUi.warning = t('save.otherTab'); } });
  // S46: oyun akarken 20 sn'de bir otomatik kayıt (sekme kapanma olayı gelmeden tarayıcı çökse de run kaybolmasın)
  let autoSavedAt = 0;
  const autoSave = () => {
    if (!sim.cfg.mortal || sim.ended || sim.time - autoSavedAt < AUTOSAVE_SEC) return;
    autoSavedAt = sim.time;
    flushStats();
    save.data.run = takeSnapshot(sim);
    if (!save.save()) runUi.warning = t('save.failed');
  };
  window.addEventListener('pagehide', hideSave);
  // Run sonu: istatistikleri yaz, kaydı sil, sonuç ekranını kısa gecikmeyle aç
  let endHandled = false;
  const onEnded = () => {
    endHandled = true;
    flushStats();
    const st = save.data.stats;
    st.runs++; if (sim.ended === 'won') st.wins++;
    let record: boolean;
    if (sim.cfg.quick) { // S52: hızlı kipin rekoru ayrı; normal en iyi süreye (ve açılışlara) karışmaz
      if (sim.ended === 'won') st.quickWins++;
      record = sim.cfg.mortal && st.quickBest > 0 && sim.time > st.quickBest; // ilk hızlı run rekor sayılmaz
      if (sim.cfg.mortal) st.quickBest = Math.max(st.quickBest, sim.time);
    } else {
      record = sim.cfg.mortal && st.runs > 1 && sim.time > st.bestTime; // ilk run rekor sayılmaz
      st.bestTime = Math.max(st.bestTime, sim.time);
    }
    const fresh = recordUnlocks(CONTENT.characters, save.data);
    const freshMaps = recordMapUnlocks(CONTENT.maps, save.data);
    const souls = sim.cfg.mortal ? awardSouls(sim, save.data, claimDailyMult(sim, save.data)) : 0; // Ruh (S32); ölümsüz denemede yok; günlükte ×1,5 (S34)
    const dailyBest = sim.cfg.mortal && recordDaily(sim, save.data);
    const meta = metaNotes(sim);
    const ghostBefore = save.data.ghost;
    keepGhost(sim);
    const g = save.data.ghost;
    if (g && g !== ghostBefore) meta.push(t('ghost.next', { weapon: CONTENT.weapons.find((w) => w.id === g.weapon)?.name ?? g.weapon, level: g.level,
      time: `${Math.floor(ghostLife(g.time) / 60)}:${String(Math.floor(ghostLife(g.time) % 60)).padStart(2, '0')}` }));
    const seal = sim.cfg.seal ?? 0, sealUp = sim.ended === 'won' && sim.cfg.mortal && seal + 1 > save.data.meta.sealMax && seal < CONTENT.seals.length;
    if (sealUp) save.data.meta.sealMax = seal + 1; // S33: zafer bir sonraki mührü açar
    save.data.run = null; save.save();
    if (save.data.settings.vibration) try { navigator.vibrate?.(sim.ended === 'won' ? [40, 40, 40, 40, 120] : [200]); } catch { /* destek yok */ }
    const notes = [...(souls > 0 ? [t('souls.gained', { n: souls, total: save.data.meta.souls })] : []),
      ...(sealUp ? [t('seal.newUnlock', { n: seal + 1 })] : []),
      ...(dailyBest ? [t('daily.newBest', { best: `${Math.floor(sim.time / 60)}:${String(Math.floor(sim.time % 60)).padStart(2, '0')}` })] : []), ...meta,
      ...fresh.map((ch) => t('chars.newUnlock', { name: ch.name })), ...freshMaps.map((m) => t('maps.newUnlock', { name: m.name }))];
    setTimeout(() => runUi.showEnd(sim, restart, notes, record), sim.ended === 'dead' ? 900 : 1400);
  };

  let lastRenderMs = 0;
  // S44: arayüz grafiklerini yalnız değişince yeniden çiz (her karede geometri kurmak ayırma yapar)
  let flashOn = false, shownHp = -2, chipDrawn = -1, xpDrawn = -1, joyDrawn = -1;
  const meter = new FpsMeter();
  const perf = new Perf(); // S44 çizim aşaması ölçümü
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window as unknown as object, { __perf: perf, __app: app, __sim: sim, __time: time, __save: save }); // ölçüm betikleri için
  let simMs = 0, drawMs = 0, frame = 0;
  startLoop({
    update(dt) {
      let ix = joy.x, iy = joy.y;
      if (!joy.active) {
        const kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
        const ky = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
        const kl = Math.hypot(kx, ky) || 1;
        ix = kx / kl; iy = ky / kl;
      }
      [ix, iy] = screenDirToWorld(ix, iy); // Y1: ekranda itilen yöne gidilsin (eğik bakış)
      if (sim.offer || runUi.blocking || menu.isOpen) joy.release();
      const t0 = performance.now();
      const n = runUi.blocking || menu.isOpen ? 0 : time.steps(); // debug: duraklatma / hız
      for (let k = 0; k < n; k++) { sim.step(dt, ix, iy); tutorial?.update(sim, dt); }
      if (n > 0) hurtAge += dt * n;
      if (tutorial?.finished) endTutorial();
      if (n > 0) dmgView.update(sim, dt * n, save.data.settings.dmgNumbers); // duraklayınca sayılar donar
      if (n > 0 || sim.ended) for (const e of sfx.poll(sim)) { audio.play(e); const sk = EVENT_SHAKE[e.kind]; if (sk) camera.addShake(sk); } // ses olayları (S41); G1: büyük olay sarsıntısı
      if (sim.ended && !endHandled) onEnded();
      if (n > 0) autoSave();
      simMs = simMs * 0.95 + (performance.now() - t0) * 0.05;
      perf.record('sim', performance.now() - t0);
      const pl = sim.player;
      camera.follow(dt, pl.x, pl.y, pl.vx, pl.vy); // G1: yumuşak takip + yumuşatılmış, sınırlı önden bakış
    },
    render(alpha) {
      const nowMs = performance.now();
      if (minFrameMs && nowMs - lastRenderMs < minFrameMs) return;
      const frameGap = nowMs - lastRenderMs;
      lastRenderMs = nowMs;
      const { width: w, height: h } = app.screen;
      const pl = sim.player;
      const rx = pl.px + (pl.x - pl.px) * alpha, ry = pl.py + (pl.y - pl.py) * alpha;
      const cx = camera.viewX(alpha), cy = camera.viewY(alpha);
      world.position.set(w / 2 - cx * scale, h / 2 - cy * scale * TILT);
      player.position.set(rx, ry);
      const r0 = performance.now();
      perf.begin();
      setLook(view.fxDensity, scale, app.renderer.resolution); // G1: ışıma kademesi + en ince çizgi
      lastAlpha = alpha;
      placeGrid(cx, cy); perf.lap('zemin');
      view.sync(sim, alpha); perf.lap('düşman');
      bossView.sync(sim, alpha); perf.lap('boss');
      fusionView.sync(sim, alpha);
      charView.sync(sim, alpha);
      ghostView.sync(sim, alpha); perf.lap('birleşim');
      fxView.density = view.fxDensity;
      fxView.sync(sim, alpha);
      spellFx.detail = LOOK.glow; spellFx.sync(sim, alpha); perf.lap('efekt');
      { // büyük halka flaşı (efekt yoğunluğu düşükse ya da sarsıntı kapalıysa yok)
        const fa = save.data.settings.effects > 0 && save.data.settings.shake && !reduced ? fxView.flash(sim, alpha) : 0;
        if (fa > 0 || flashOn) { flashGfx.clear(); flashOn = fa > 0; if (flashOn) flashGfx.rect(0, 0, w, h).fill({ color: PAL.white, alpha: fa }); }
      }
      if (sim.hitTick !== shownHit) { // oyuncu boss saldırısına yakalandı: titreşim, sarsıntı, kırmızı flaş
        shownHit = sim.hitTick;
        if (save.data.settings.vibration) try { navigator.vibrate?.([30, 30, 60]); } catch { /* destek yok */ }
        camera.addShake('hit');
        hurtAge = 0;
      }
      screenFx.sync({ hurtAge, hpFrac: sim.hpMax > 0 ? sim.hp / sim.hpMax : 1, live: sim.cfg.mortal && !sim.ended && !sim.god, t: nowMs / 1000, reduced });
      const hpKey = sim.cfg.mortal ? Math.round(Math.max(0, sim.hp / sim.hpMax) * 96) : -1; // S44: yalnız değişince çiz (yarım piksel adım)
      if (hpKey !== shownHp) {
        shownHp = hpKey; hpGfx.clear();
        const f = hpKey / 96;
        if (hpKey >= 0) hpGfx.roundRect(-25, 23, 50, 8, 4).fill({ color: PAL.hudEdge, alpha: 0.7 }).roundRect(-24, 24, 48, 6, 3).fill({ color: PAL.track, alpha: 0.9 })
          .roundRect(-24, 24, 48 * f, 6, 3).fill({ color: f > 0.5 ? PAL.hpHigh : f > 0.25 ? PAL.hpMid : PAL.hpLow });
      }
      playerView.sync(sim, performance.now()); perf.lap('oyuncu');
      const fresh = rings.sync(sim, alpha, rx, ry, performance.now()); perf.lap('halka');
      if (fresh) {
        // Halka kapanış hissi: titreşim + büyük halkada sarsıntı (ses S41'de)
        const ev = sim.ringFx[(sim.rings - 1) % sim.ringFx.length];
        if (save.data.settings.vibration) try { navigator.vibrate?.(ev.caught >= 10 || ev.combo >= 4 ? 40 : 15); } catch { /* destek yok */ }
        if (ev.caught >= 10) camera.addShake('ringBig'); else if (ev.caught >= 3 || ev.combo >= 3) camera.addShake('ringSmall');
      }
      // Element göstergesi + zincir
      {
        const def = sim.cfg.content.ring.elements[sim.ringElem];
        const el = { label: `${def.symbol} ${def.label}`, color: sim.elemColor(sim.ringElem) };
        const key = `${sim.ringElem}${sim.ringAuto ? 'a' : 'm'}`;
        if (key !== chipKey) { chipKey = key; chipText.text = sim.ringAuto ? `OTO · ${el.label}` : el.label; }
        if (el.color !== shownColor) {
          shownColor = el.color;
          playerRing.clear().circle(0, 0, 26).stroke({ width: 3, color: el.color, alpha: 0.9 });
          if (rings.shapes) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 - Math.PI / 4; shapeMark(playerRing, def.shape, Math.cos(a) * 26, Math.sin(a) * 26, 6, el.color); }
        }
        const lit = sim.combo > 0 ? Math.round(sim.comboT / sim.cfg.content.ring.comboWindow * CHIP_W) / CHIP_W : 0;
        const ckey = el.color * 1e6 + Math.min(sim.combo, 999) * 1000 + Math.round(lit * CHIP_W); // S44: yalnız değişince çiz
        if (ckey !== chipDrawn) { chipDrawn = ckey; chipGfx.clear().roundRect(-CHIP_W / 2, -CHIP_H / 2 + 10, CHIP_W, CHIP_H, 10).fill({ color: PAL.chipBg, alpha: 0.82 }).stroke({ width: 2, color: el.color, alpha: 0.95 });
        chipText.position.set(0, 10);
        if (sim.combo > 1) {
          const ck = `${sim.combo}`;
          if (ck !== comboKey) { comboKey = ck; comboText.text = `ZİNCİR ×${sim.combo}  +%${Math.round((sim.comboMultFor(sim.combo) - 1) * 100)}`; comboText.style.fill = el.color; }
          comboText.visible = true; comboText.position.set(0, 10 + CHIP_H / 2 + 12);
          chipGfx.roundRect(-CHIP_W / 2, 10 + CHIP_H / 2 + 24, CHIP_W * lit, 4, 2).fill({ color: el.color, alpha: 0.95 });
        } else if (sim.combo === 1 && lit > 0) {
          comboKey = ''; comboText.visible = false;
          chipGfx.roundRect(-CHIP_W / 2, 10 + CHIP_H / 2 + 6, CHIP_W * lit, 3, 2).fill({ color: PAL.white, alpha: 0.5 });
        } else { comboKey = ''; comboText.visible = false; }
        }
      }
      // Evrim duyurusu
      if (sim.evolvedTick !== shownEvo) { shownEvo = sim.evolvedTick; evoText.text = `EVRİM\n${sim.evolvedName.toLocaleUpperCase('tr')}`; }
      if (sim.reviveTick !== shownRevive) { shownRevive = sim.reviveTick; shownEvo = sim.reviveTick; evoText.text = t('souls.revived'); } // Diriliş (S32) aynı duyuruyu kullanır
      {
        const age = (sim.tick - Math.max(sim.evolvedTick, sim.reviveTick, bannerTick)) / 60;
        evoText.visible = age >= 0 && age < 2.2;
        if (evoText.visible) {
          evoText.position.set(w / 2, h * 0.32);
          evoText.alpha = Math.min(1, (2.2 - age) * 2);
          evoText.scale.set((age < 0.2 ? 0.6 + age * 2 : 1) * textScale);
        }
      }
      // Tecrübe çubuğu
      if (sim.level !== shownLevel) { shownLevel = sim.level; lvFlash = 1; lvText.text = `Sv ${sim.level}`; }
      lvFlash = Math.max(0, lvFlash - 0.03);
      {
        const x0 = insets.left, bw = w - insets.left - insets.right, y0 = insets.top;
        const f = Math.min(1, sim.xp / sim.xpNeed);
        const xkey = Math.round(bw * f) * 8 + (lvFlash > 0 ? 1 : 0) + bw * 4096 + x0 * 1e7 + y0 * 1e10; // S44
        if (xkey !== xpDrawn) { xpDrawn = xkey; xpBar.clear()
          .rect(x0, y0, bw, 6).fill({ color: PAL.track, alpha: 0.9 })
          .rect(x0, y0, bw * f, 6).fill({ color: lvFlash > 0 ? PAL.white : PAL.info })
          .rect(x0, y0 + 6, bw, 1.5).fill({ color: PAL.hudEdge, alpha: 0.8 }); } // Y5: eski bronz alt kenar
        lvText.scale.set((1 + lvFlash * 0.5) * textScale);
      }
      const jkey = joy.active ? Math.round(joy.baseX) * 1e9 + Math.round(joy.baseY) * 1e5 + Math.round(joy.knobX) * 300 + Math.round(joy.knobY) + 0.5 : joy.fixedAt ? 0.25 : 0; // S44
      if (jkey !== joyDrawn) { joyDrawn = jkey; joyGfx.clear();
      if (joy.fixedAt && !joy.active) {
        joyGfx.circle(joy.fixedAt.x, joy.fixedAt.y, joy.cfg.radius).stroke({ width: 3, color: PAL.textDim, alpha: 0.2 });
        joyGfx.circle(joy.fixedAt.x, joy.fixedAt.y, 28).fill({ color: PAL.text, alpha: 0.18 });
      }
      if (joy.active) {
        joyGfx.circle(joy.baseX, joy.baseY, joy.cfg.radius).stroke({ width: 3, color: PAL.textDim, alpha: 0.35 });
        joyGfx.circle(joy.knobX, joy.knobY, 28).fill({ color: PAL.text, alpha: 0.45 });
      }
      }
      perf.lap('arayüz');
      const f = meter.tick(performance.now());
      if (frame++ % 15 === 0 && fps.visible) { // yazı güncellemesi pahalı: saniyede ~4 kez
        const p = sim.p;
        const fs = perf.frameStats();
        fps.text = `${f.toFixed(0)} FPS · sim ${simMs.toFixed(2)} ms · çizim ${drawMs.toFixed(2)} ms\n` +
          `%95 ${fs.p95.toFixed(0)} ms · takılma ${fs.hitches} · kalite ${qualityNow.level} (${qualityNow.res}x) · ${perf.top(1)}\n` +
          `düşman ${p.enemies.count} · mermi ${p.bullets.count} · partikül ${p.particles.count} · halka ${sim.rings} (en iyi ×${sim.bestRing})\n` +
          (sim.cfg.waves ? `dalga ${Math.floor(sim.wave.t / 60)}:${String(Math.floor(sim.wave.t % 60)).padStart(2, '0')} · evre ${sim.wave.phase + 1} · hedef ${Math.round(sim.wave.targetNow())} · elite ${sim.wave.elites}\n` : '') +
          (sim.cfg.mortal ? `can ${Math.ceil(sim.hp)}/${sim.hpMax}${sim.ended ? ` · ${sim.ended === 'won' ? 'KAZANDI' : 'ÖLDÜ'}` : ''}\n` : '') +
          `seviye ${sim.level} · tecrübe ${sim.xp}/${sim.xpNeed} · taş ${p.gems.count} · kritik ${sim.crits}\n` +
          `tohum ${sim.rng.seedValue}${time.paused ? ' · DURAKLADI' : time.speed !== 1 ? ` · ${time.speed}x` : ''}${sim.god ? ' · ÖLÜMSÜZ' : ''}`;
        if (debug.isOpen) debug.refresh();
      }
      cardsUi.sync();
      tutorialUi?.sync();
      perf.lap('yazı');
      ambientLight.sync(rx, ry, Math.min(w, h) / scale, LOOK.glow); // Y5: ışık deliği oyuncuda (yalnız zemin kararır)
      shadeObj.short = Math.min(w, h) / scale; view.shade = LOOK.glow >= 1 ? shadeObj : null;
      horizon.view.visible = !ambientLight.sprite.visible; // ortam ışığı açıkken ufuk onun içinde (bir tam ekran geçiş az)
      bloom.render(world, bright, bloomOn(LOOK.glow, qualityNow.level)); // Y4: yalnız en üst kalite basamağında
      app.render(); perf.lap('gpu');
      drawMs = drawMs * 0.95 + (performance.now() - r0) * 0.05;
      // S45: oyun akarken kare süresini otomatik kaliteye ver; menü/duraklatma/kart seçiminde ölçme
      if (save.data.settings.quality === 'auto' && !runUi.blocking && !menu.isOpen && !sim.offer && !sim.ended) {
        if (autoQ.feed(nowMs, frameGap, performance.now() - r0 + simMs)) applyQuality();
      } else autoQ.hold(nowMs, 1500);
    },
  });
  requestAnimationFrame(() => void veil(false)); // ilk kare çizildikten sonra açıl
}

boot();
