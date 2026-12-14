import { describe, it, expect } from 'vitest';
import { SaveManager, SAVE_KEY, BACKUP_KEY, BROKEN_KEY, BACKUP_EVERY, type KeyValueStore } from './save';

class Mem implements KeyValueStore {
  m = new Map<string, string>();
  /** Bu boyutun (toplam karakter) üstünde yazma "dolu" hatası verir. */
  quota = Infinity;
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) {
    let total = v.length;
    for (const [kk, vv] of this.m) if (kk !== k) total += vv.length;
    if (total > this.quota) throw new Error('QuotaExceededError');
    this.m.set(k, v);
  }
  removeItem(k: string) { this.m.delete(k); }
}

describe('S46 kayıt güvenliği', () => {
  it('yedek: önceki sağlam kayıt, en çok dakikada bir yenilenir', () => {
    const st = new Mem(); let t = 0;
    const sm = new SaveManager(st, () => t);
    sm.load(); sm.data.meta.souls = 1; sm.save();
    expect(st.getItem(BACKUP_KEY)).toBeNull(); // ilk yazmada eski kayıt yok
    sm.data.meta.souls = 2; t += BACKUP_EVERY; sm.save();
    expect(JSON.parse(st.getItem(BACKUP_KEY)!).meta.souls).toBe(1);
    sm.data.meta.souls = 3; t += 1000; sm.save();
    expect(JSON.parse(st.getItem(BACKUP_KEY)!).meta.souls).toBe(1); // dakika dolmadı
    expect(JSON.parse(st.getItem(SAVE_KEY)!).meta.souls).toBe(3);
  });
  it('bozuk ana kayıt: yedekten döner, bozuk kopya saklanır', () => {
    const st = new Mem(); let t = 0;
    const a = new SaveManager(st, () => t);
    a.load(); a.data.meta.souls = 7; a.save(); t += BACKUP_EVERY; a.data.meta.souls = 8; a.save();
    st.setItem(SAVE_KEY, '{"version":1,"meta":'); // yarım yazılmış
    const b = new SaveManager(st);
    expect(b.load().meta.souls).toBe(7);
    expect(b.recovered).toBe(true);
    expect(st.getItem(BROKEN_KEY)).toContain('"meta"');
  });
  it('kayıt yoksa varsayılan, kurtarma sayılmaz', () => {
    const b = new SaveManager(new Mem());
    expect(b.load().meta.souls).toBe(0);
    expect(b.recovered).toBe(false);
  });
  it('depolama dolu: yardımcı kopyalar silinip ana kayıt yazılır; o da olmazsa hata bildirilir', () => {
    const st = new Mem(); let t = 0;
    const sm = new SaveManager(st, () => t);
    sm.load(); sm.save(); t += BACKUP_EVERY; sm.save();
    st.setItem(BROKEN_KEY, 'x'.repeat(5000));
    const size = st.getItem(SAVE_KEY)!.length;
    st.quota = size * 2 + 100; // ana + yedek sığar, bozuk kopya sığmaz
    sm.data.meta.souls = 5; t += BACKUP_EVERY;
    expect(sm.save()).toBe(true);
    expect(sm.failed).toBe(false);
    expect(JSON.parse(st.getItem(SAVE_KEY)!).meta.souls).toBe(5);
    expect(st.getItem(BROKEN_KEY)).toBeNull();
    st.quota = 10;
    expect(sm.save()).toBe(false);
    expect(sm.failed).toBe(true);
  });
  it('depolama yok: hata bildirir, çökmez', () => {
    const sm = new SaveManager(null);
    sm.load();
    expect(sm.save()).toBe(false);
    expect(sm.failed).toBe(true);
  });
  it('sıfırlama yedeği de siler (eski ilerleme geri gelmesin)', () => {
    const st = new Mem(); let t = 0;
    const sm = new SaveManager(st, () => t);
    sm.load(); sm.save(); t += BACKUP_EVERY; sm.save();
    expect(st.getItem(BACKUP_KEY)).not.toBeNull();
    sm.reset();
    expect(st.getItem(BACKUP_KEY)).toBeNull();
    expect(new SaveManager(st).load().meta.souls).toBe(0);
  });
});
