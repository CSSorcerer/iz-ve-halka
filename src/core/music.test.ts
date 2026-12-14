import { describe, it, expect } from 'vitest';
import { TRACKS, stepNotes, degreeToMidi, MusicDirector, CROWD_FULL, STEPS_PER_BAR, BARS, type MusicInput, type TrackId } from './music';
import { CONTENT } from '../content';

const inp = (o: Partial<MusicInput> = {}): MusicInput => ({ map: 'gece-bozkiri', enemies: 0, boss: 'none', ended: null, paused: false, ...o });
const bar = (id: TrackId, layers: number, b = 0) => Array.from({ length: STEPS_PER_BAR }, (_, s) => stepNotes(TRACKS[id], b * STEPS_PER_BAR + s, layers)).flat();

describe('S42 müzik', () => {
  it('her haritanın, menünün, boss/final ve zafer/yenilginin parçası var; desenler 16 adım, yürüyüş 4 ölçü', () => {
    for (const m of CONTENT.maps) expect(TRACKS[m.id as TrackId]).toBeDefined();
    for (const t of Object.values(TRACKS)) {
      expect(t.prog.length).toBe(BARS);
      for (const p of [t.arpPat, t.leadPat, t.bassPat]) expect(p.length).toBe(STEPS_PER_BAR);
      for (const p of [t.kickPat, t.hatPat]) expect([0, STEPS_PER_BAR]).toContain(p.length);
    }
  });
  it('notalar duyulabilir aralıkta ve dizide', () => {
    for (const [id, t] of Object.entries(TRACKS)) for (let s = 0; s < STEPS_PER_BAR * BARS; s++) for (const n of stepNotes(t, s, 4)) {
      if (n.voice === 'kick' || n.voice === 'hat') continue;
      expect(n.midi, id).toBeGreaterThanOrEqual(24); expect(n.midi, id).toBeLessThanOrEqual(100);
      expect(t.scale).toContain((((n.midi - t.root) % 12) + 12) % 12);
    }
    expect(degreeToMidi(TRACKS.menu, 7)).toBe(TRACKS.menu.root + 12);
  });
  it('katmanlar: 1 yalnız pad, 2 bas ekler, 3 arpej, 4 davul ve melodi', () => {
    const voices = (l: number) => new Set(bar('gece-bozkiri', l).map((n) => n.voice));
    expect([...voices(1)]).toEqual(['pad']);
    expect(voices(2).has('bass')).toBe(true); expect(voices(2).has('arp')).toBe(false);
    expect(voices(3).has('arp')).toBe(true); expect(voices(3).has('kick')).toBe(false);
    for (const v of ['kick', 'hat', 'lead'] as const) expect(voices(4).has(v)).toBe(true);
    expect(bar('gece-bozkiri', 4).length).toBeGreaterThan(bar('gece-bozkiri', 1).length * 5);
  });
  it('zafer/yenilgi tek sefer çalar, diğerleri döner', () => {
    expect(stepNotes(TRACKS.win, STEPS_PER_BAR * BARS, 4)).toEqual([]);
    expect(stepNotes(TRACKS.lose, STEPS_PER_BAR * BARS + 16, 4)).toEqual([]);
    expect(bar('lav-ovasi', 4, BARS)).toEqual(bar('lav-ovasi', 4, 0));
  });
  it('parça seçimi: menü, harita, boss, final, sonuç', () => {
    const d = new MusicDirector();
    expect(d.trackFor(inp({ map: null }))).toBe('menu');
    expect(d.trackFor(inp({ map: 'lav-ovasi' }))).toBe('lav-ovasi');
    expect(d.trackFor(inp({ boss: 'boss' }))).toBe('boss');
    expect(d.trackFor(inp({ boss: 'final' }))).toBe('final');
    expect(d.trackFor(inp({ ended: 'won', boss: 'final' }))).toBe('win');
    expect(d.trackFor(inp({ ended: 'dead' }))).toBe('lose');
    expect(d.trackFor(inp({ map: 'bilinmeyen' }))).toBe('gece-bozkiri');
  });
  it('sürü büyüdükçe katman artar, dağılınca yavaşça azalır; eşikte titremez', () => {
    const d = new MusicDirector();
    expect(d.update(inp(), 1).layers).toBe(1);
    let l = 1;
    for (let k = 0; k < 40; k++) l = d.update(inp({ enemies: CROWD_FULL }), 0.25).layers;
    expect(l).toBe(4);
    // eşik çevresinde gidip gelen kalabalık katmanı oynatmaz
    const seen = new Set<number>();
    const d2 = new MusicDirector();
    for (let k = 0; k < 80; k++) d2.update(inp({ enemies: CROWD_FULL * 0.36 }), 0.25);
    for (let k = 0; k < 80; k++) seen.add(d2.update(inp({ enemies: CROWD_FULL * (k % 2 ? 0.3 : 0.4) }), 0.25).layers);
    expect(seen.size).toBe(1);
    // iniş yükselişten yavaş
    let down = 0;
    while (d.update(inp({ enemies: 0 }), 0.25).layers > 1) down++;
    expect(down * 0.25).toBeGreaterThan(3);
    // boss hep tam, duraklatınca sakin
    const d3 = new MusicDirector();
    for (let k = 0; k < 40; k++) d3.update(inp({ boss: 'boss' }), 0.25);
    expect(d3.layers).toBe(4);
    for (let k = 0; k < 120; k++) d3.update(inp({ boss: 'boss', paused: true }), 0.25);
    expect(d3.layers).toBe(1);
  });
});
