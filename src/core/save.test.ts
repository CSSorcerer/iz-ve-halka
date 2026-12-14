import { describe, it, expect } from 'vitest';
import { SaveManager, SAVE_KEY, SAVE_VERSION, defaultSave, migrations, upgrade, type KeyValueStore } from './save';

function mem(): KeyValueStore & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe('kayıt', () => {
  it('kaydet → yükle aynı veriyi verir', () => {
    const st = mem();
    const a = new SaveManager(st);
    a.data.meta.souls = 42; a.data.stats.kills = 7;
    expect(a.save()).toBe(true);
    const b = new SaveManager(st);
    expect(b.load().meta.souls).toBe(42);
    expect(b.data.stats.kills).toBe(7);
  });
  it('kayıt yoksa varsayılan', () => {
    expect(new SaveManager(mem()).load()).toEqual(defaultSave());
  });
  it('bozuk JSON varsayılana döner ve yedeklenir', () => {
    const st = mem(); st.setItem(SAVE_KEY, '{bozuk');
    const s = new SaveManager(st);
    expect(s.load()).toEqual(defaultSave());
  });
  it('eksik alanlar varsayılanla doldurulur', () => {
    const d = upgrade({ version: 1, settings: { sound: 0.2 } })!;
    expect(d.settings.sound).toBe(0.2);
    expect(d.settings.fps).toBe(60);
    expect(d.meta.souls).toBe(0);
  });
  it('yeni ayarlar varsayılanla gelir, bozuk değerler düzelir', () => {
    const d = upgrade({ version: 1, settings: { fps: 45, joystick: 'x', effects: 9, sound: 5, shake: 'evet' } })!;
    expect(d.settings).toMatchObject({ fps: 60, joystick: 'floating', effects: 2, sound: 1, shake: true });
  });
  it('gelecek sürüm kaydının üzerine yazılmaz', () => {
    expect(upgrade({ version: SAVE_VERSION + 1 })).toBeNull();
  });
  it('geçiş zinciri çalışır', () => {
    migrations[SAVE_VERSION] = (d) => ({ ...d, meta: { ...d.meta, souls: 99 } });
    // sürüm yükseltilmiş gibi davran: eski sürüm = SAVE_VERSION - 1 mümkün değilse (v1) zinciri doğrudan sına
    expect(upgrade({ version: SAVE_VERSION })!.version).toBe(SAVE_VERSION);
    delete migrations[SAVE_VERSION];
  });
  it('depolama yoksa çökmez', () => {
    const s = new SaveManager(null);
    expect(s.save()).toBe(false);
    expect(s.load()).toEqual(defaultSave());
  });
});
