import { describe, it, expect } from 'vitest';
import { Sim, PLAYER_IFRAMES, REVIVE_HP } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, LOCKED_AT_START } from '../content';
import { defaultSave, upgrade, SAVE_VERSION } from '../core/save';
import { buyNode, nodeState, resetTree, spentSouls, treeConfig, runSouls, awardSouls, perkOf } from './soulTree';
import { takeSnapshot, restoreSnapshot } from './snapshot';

const ALL = CONTENT.soulTree.map((n) => n.id);
const mk = (cfg = {}) => new Sim({ seed: 32, waves: false, enemies: 0, bulletsPerSec: 0, ...cfg });

describe('S32 Ruh Ağacı: kayıt ve satın alma', () => {
  it('düğüm alınır, ruh düşer; önkoşul ve yetersiz ruh engeller; sıfırlama tam iade', () => {
    const d = defaultSave();
    const k1 = CONTENT.soulTree.find((n) => n.id === 'h_keskin1')!, k2 = CONTENT.soulTree.find((n) => n.id === 'h_keskin2')!;
    expect(nodeState(k1, d)).toBe('poor');
    expect(buyNode(CONTENT, d, 'h_keskin1')).toBe(false);
    d.meta.souls = 100;
    expect(nodeState(k2, d)).toBe('locked');
    expect(buyNode(CONTENT, d, 'h_keskin2')).toBe(false);
    expect(buyNode(CONTENT, d, 'h_keskin1')).toBe(true);
    expect(d.meta.souls).toBe(100 - k1.cost);
    expect(nodeState(k1, d)).toBe('owned');
    expect(buyNode(CONTENT, d, 'h_keskin1')).toBe(false); // iki kez alınmaz
    expect(buyNode(CONTENT, d, 'h_keskin2')).toBe(true);
    expect(spentSouls(CONTENT, d)).toBe(k1.cost + k2.cost);
    expect(resetTree(CONTENT, d)).toBe(k1.cost + k2.cost);
    expect(d.meta.souls).toBe(100);
    expect(d.meta.tree).toEqual([]);
  });
  it('eski kayıt (ağaçsız) yükseltilir; bozuk alanlar düzelir', () => {
    const old = { version: SAVE_VERSION, meta: { souls: 12, unlocked: ['char:korrahibe'] }, settings: {}, stats: {} };
    const u = upgrade(old)!;
    expect(u.meta).toEqual({ souls: 12, unlocked: ['char:korrahibe'], tree: [], elem: '', soulsEarned: 0, sealMax: 0, seen: [], ach: [] });
    const bad = upgrade({ version: SAVE_VERSION, meta: { souls: -5, tree: ['h_keskin1', 3, 'h_keskin1'], elem: 7 } })!;
    expect(bad.meta.souls).toBe(0);
    expect(bad.meta.tree).toEqual(['h_keskin1']);
    expect(bad.meta.elem).toBe('');
  });
  it('koşu yapılandırması: boş ağaçta 9 içerik kilitli, Keşif düğümü açar; Element Ustası seçimi', () => {
    const d = defaultSave();
    expect(treeConfig(CONTENT, d)).toEqual({ tree: [], locked: [...LOCKED_AT_START], elem: undefined });
    d.meta.tree = ['k_isin', 'h_keskin1', 'h_zincir'];
    d.meta.elem = 'buz';
    const c = treeConfig(CONTENT, d);
    expect(c.locked).not.toContain('isin');
    expect(c.locked!.length).toBe(8);
    expect(c.elem).toBeUndefined(); // Element Ustası yok
    d.meta.tree.push('h_element');
    expect(perkOf(CONTENT, d, 'elemChoice')).toBe(1);
    expect(treeConfig(CONTENT, d).elem).toBe('buz');
  });
});

describe('S32 Ruh Ağacı: koşuya etkisi', () => {
  it('stat düğümleri yükseltmelerle aynı birimde eklenir', () => {
    const base = mk(), full = mk({ tree: ALL });
    expect(full.mods.ring - base.mods.ring).toBeCloseTo(0.12, 6);
    expect(full.mods.trail - base.mods.trail).toBeCloseTo(0.1, 6);
    expect(full.mods.move - base.mods.move).toBeCloseTo(0.06, 6);
    expect(full.mods.xp - base.mods.xp).toBeCloseTo(0.12, 6);
    expect(full.hpMax - base.hpMax).toBe(15);
    expect(full.mods.dmg).toBe(base.mods.dmg);
    // Kart yükseltmesi alınınca da korunur
    full.upLv.set('guc', 1); full.recomputeMods();
    expect(full.mods.ring - base.mods.ring).toBeCloseTo(0.12, 6);
  });
  it('ayrıcalıklar: yenileme, yasak, 4 kart, sandıkta +1, uzun dokunulmazlık', () => {
    const base = mk({ cards: true }), full = mk({ cards: true, tree: ALL.filter((id) => id !== 'k_secim') });
    expect(full.rerollsLeft - base.rerollsLeft).toBe(2);
    expect(full.banishesLeft - base.banishesLeft).toBe(1);
    expect(full.cardCount).toBe(CONTENT.progression.cardCount + 1);
    full.pendingLevelUps = 1;
    expect(full.openCards()).toBe(true);
    expect(full.offer!.length).toBe(4);
    full.pickCard(full.offer![0]);
    full.chestCards = 1; full.pendingLevelUps = 1;
    expect(full.cardCount).toBe(CONTENT.progression.cardCount + 2);
    full.openCards();
    expect(full.offer!.length).toBe(5);
    full.hurtPlayer(1);
    expect(full.iframes).toBeCloseTo(PLAYER_IFRAMES + 0.15, 6);
  });
  it('Diriliş: bir kez %40 canla döner, ikinci ölüm run\'ı bitirir', () => {
    const s = mk({ mortal: true, tree: ['b_beden1', 'b_beden2', 'b_beden3', 'b_yenilen', 'b_refleks', 'b_dirilis'] });
    expect(s.revivesLeft).toBe(1);
    s.hp = 5; s.iframes = 0;
    s.hurtPlayer(50);
    expect(s.ended).toBeNull();
    expect(s.hp).toBeCloseTo(s.hpMax * REVIVE_HP, 6);
    expect(s.revived).toBe(1);
    expect(s.iframes).toBeGreaterThanOrEqual(2);
    s.hp = 5; s.iframes = 0;
    s.hurtPlayer(50);
    expect(s.ended).toBe('dead');
  });
  it('kilitli içerik kart havuzunda çıkmaz; karakterin başlangıç silahı açık kalır', () => {
    const s = mk({ cards: true, locked: LOCKED_AT_START });
    const el = s.eligibleCards();
    for (const id of LOCKED_AT_START) expect(el).not.toContain(id);
    expect(el).toContain('kivilcim');
    const m = mk({ cards: true, locked: LOCKED_AT_START, character: 'muhurcu' });
    expect(m.hasWeapon('mayin')).toBe(true);
    expect(m.eligibleCards()).toContain('mayin'); // seviye kartı
    expect(mk({ cards: true }).eligibleCards()).toContain('isin'); // kilitsiz (bot/test varsayılanı)
  });
  it('Gezginin Seçimi: ilk kart ekranı yalnız yeni pasif/halka yetenekleri sunar', () => {
    const s = mk({ cards: true, tree: ['k_secim'] });
    expect(s.startCards).toBe(1);
    expect(s.openCards()).toBe(true);
    const abs = s.offer!.map((id) => CONTENT.abilities.find((a) => a.id === id)!);
    expect(abs.length).toBe(CONTENT.progression.cardCount);
    for (const a of abs) expect(a.kind === 'passive' || a.kind === 'ring').toBe(true);
    s.pickCard(s.offer![0]);
    expect(s.startCards).toBe(0);
    expect(s.pendingLevelUps).toBe(0);
  });
  it('Element Ustası: başlangıç elementi yapılandırmadan', () => {
    const k = CONTENT.ring.elements.findIndex((e) => e.id === 'simsek');
    expect(mk({ elem: 'simsek' }).ringElem).toBe(k);
    expect(mk({ elem: 'simsek', character: 'korrahibe' }).ringElem).toBe(k);
  });
  it('anlık görüntü ağacı, kilidi, dirilişi ve başlangıç kartını korur', () => {
    const s = mk({ mortal: true, cards: true, waves: true, tree: ['k_secim', 'b_dirilis'], locked: ['goktasi'], elem: 'buz' });
    for (let t = 0; t < 30; t++) s.step(STEP, 1, 0);
    const r = restoreSnapshot(JSON.parse(JSON.stringify(takeSnapshot(s))), { mortal: true, cards: true, waves: true })!;
    expect(r.cfg.tree).toEqual(['k_secim', 'b_dirilis']);
    expect(r.cfg.locked).toEqual(['goktasi']);
    expect(r.revivesLeft).toBe(1);
    expect(r.startCards).toBe(1);
    expect(r.eligibleCards()).not.toContain('goktasi');
  });
  it('run sonu ruh: formül, ruh ayrıcalığı, kayda yazım', () => {
    const s = mk({ tree: ['s_ruh1', 's_ruh2'] });
    s.kills = 1000;
    for (let t = 0; t < 60 * 30; t++) s.step(STEP, 0, 0);
    expect(s.perks.soul).toBeCloseTo(0.2, 6);
    expect(runSouls(s)).toBe(Math.floor((Math.floor(s.time / 10) + 20) * 1.2));
    const d = defaultSave();
    const n = awardSouls(s, d);
    expect(d.meta.souls).toBe(n);
    expect(d.meta.soulsEarned).toBe(n);
  });
});
