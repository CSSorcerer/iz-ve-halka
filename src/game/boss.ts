/**
 * Boss yöneticisi: çıkış takvimi + uyarı, evreler, uyarılı saldırılar (bölgeler), dokunulmazlık, ölüm.
 * Boss havuzdaki sıradan bir düşmandır (`boss` bayrağı, kind = enemies.length + boss sırası); böylece halka,
 * silahlar, durum etkileri ve ızgara aynen çalışır. Rastgelelik `sim.rng` üzerinden (deterministik). Ayarlar `content/bosses.ts`.
 *
 * Adalet kuralları: her saldırı bölgesi `warn` ≥ 1 sn önceden görünür; uyarı sırasında boss durur;
 * evre geçişinde boss 1,5 sn dokunulmaz ve bekleyen bölgeler iptal olur; vurulunca kısa dokunulmazlık (`PLAYER_IFRAMES`).
 */
import type { Sim } from './sim';
import type { BossAttackDef, BossDef } from '../content';

/** Aynı anda en çok bölge (görünüm halka tamponu). */
export const ZONE_SLOTS = 12;
export const ZONE_SLAM = 1, ZONE_NOVA = 2, ZONE_SUMMON = 3;
/** Bölge vurduktan sonra görünür kalma süresi (tick). */
export const ZONE_AFTER = 18;
/** Saldırıdan sonra boss'un kıpırdamadan beklediği süre (sn). */
const RECOVER = 0.4;
const SPAWN_DIST = 720;

export interface BossZone {
  /** 0 = boş. */
  kind: number;
  x: number;
  y: number;
  r: number;
  /** Başlangıç ve vuruş tick'i. */
  t0: number;
  t1: number;
  /** Vuruldu mu (oyuncuya hasar kontrolü yapıldı). */
  fired: boolean;
  /** Oyuncuyu vurdu mu (görünüm: kırmızı flaş). */
  hit: boolean;
  /** Vuruş hasarı. */
  dmg: number;
}

export class BossDirector {
  /** Aktif boss'un içerik sırası (-1 = yok) ve havuz handle'ı. */
  active = -1;
  handle = 0;
  phase = 0;
  hpMax = 1;
  /** Evre geçişi dokunulmazlığı (sn). */
  shield = 0;
  /** Boss hareket çarpanı (uyarı ve geçişte 0). */
  moveMult = 1;
  /** Boss saldırı hazırlığında mı. */
  casting = false;
  readonly zones: BossZone[] = [];
  /** Alınan tüm uyarı/duyurular için son metin ve sayaç (arayüz yeni duyuruyu sayaçtan fark eder). */
  alertText = '';
  alertTick = -1e9;
  alertSeq = 0;
  /** İstatistik. */
  spawned = 0;
  killed = 0;
  finalKilled = false;
  fightT = 0;
  /** Bu boss'a karşı alınan vuruş (oyuncu bölgeye girdi). */
  hitsInFight = 0;
  private order: number[] = [];
  private next = 0;
  private warned = false;
  private castEnd = 0;
  private nextAttack = 0;
  private attackIdx = 0;

  constructor(private readonly sim: Sim) {
    const bs = sim.cfg.content.bosses;
    this.order = bs.map((_, k) => k).sort((a, b) => bs[a].at - bs[b].at);
    for (let k = 0; k < ZONE_SLOTS; k++) this.zones.push({ kind: 0, x: 0, y: 0, r: 0, t0: 0, t1: 0, fired: false, hit: false, dmg: 0 });
  }

  get def(): BossDef | null { return this.active >= 0 ? this.sim.cfg.content.bosses[this.active] : null; }

  /** Boss'un havuzdaki şu anki indeksi (yok ya da ölmüşse -1). */
  get index(): number { return this.active >= 0 ? this.sim.p.enemies.indexOf(this.handle) : -1; }

  /** Dalga hedef sayısı çarpanı (boss yaşarken azalır). */
  crowd(): number {
    if (this.active < 0) return 1;
    const b = this.sim.cfg.content.bosses[this.active];
    return this.fightT < (b.crowdFor ?? Infinity) ? b.crowd : 1;
  }

  /** Boss'un can oranı (0–1); boss yoksa 0. */
  get hpFrac(): number {
    const i = this.index;
    return i < 0 ? 0 : Math.max(0, this.sim.p.enemies.c.hp[i]) / this.hpMax;
  }

  private alert(text: string) { this.alertText = text; this.alertTick = this.sim.tick; this.alertSeq++; }

  /** Takvimdeki sıradaki boss'u uyarır ve zamanı gelince çıkarır (yalnız dalga modunda). */
  private schedule() {
    if (this.active >= 0 || this.next >= this.order.length) return;
    const bs = this.sim.cfg.content.bosses, k = this.order[this.next], b = bs[k], t = this.sim.wave.t;
    if (!this.warned && t >= b.at - b.warnLead) { this.warned = true; this.alert('BOSS YAKLAŞIYOR'); }
    if (t >= b.at) { this.next++; this.warned = false; this.spawn(k); }
  }

  /** Boss'u görüş dışında çıkarır. Aktif boss varsa ya da havuz doluysa false. */
  spawn(k: number): boolean {
    const sim = this.sim, b = sim.cfg.content.bosses[k];
    if (!b || this.active >= 0) return false;
    const pl = sim.player, a = sim.rng.angle();
    if (!sim.spawnBoss(k, pl.x + Math.cos(a) * SPAWN_DIST, pl.y + Math.sin(a) * SPAWN_DIST)) return false;
    const e = sim.p.enemies;
    this.active = k; this.handle = e.handle[e.count - 1];
    this.phase = 0; this.hpMax = b.hp; this.shield = 0; this.casting = false;
    this.attackIdx = 0; this.castEnd = 0;
    this.nextAttack = sim.tick + Math.round(3 * 60); // çıkıştan sonra ilk saldırıya 3 sn
    this.fightT = 0; this.hitsInFight = 0; this.spawned++;
    for (const z of this.zones) z.kind = 0;
    this.applyPhase();
    this.scatter(b.scatter ?? 0);
    this.alert(b.name.toLocaleUpperCase('tr-TR'));
    return true;
  }

  /** Sıradan düşmanların `frac` oranı kaçar (ödülsüz silinir; elite ve boss kalır). Silme ertelenir (tick sonu flush). */
  private scatter(frac: number) {
    if (frac <= 0) return;
    const sim = this.sim, e = sim.p.enemies, c = e.c;
    for (let i = 0; i < e.count; i++) {
      if (c.boss[i] || c.elite[i] || c.hp[i] <= 0 || !sim.rng.chance(frac)) continue;
      c.hp[i] = 0; e.kill(i);
      sim.burst(c.x[i], c.y[i], 2, 0xfff3b0, 160, 0.4);
    }
  }

  private applyPhase() {
    const i = this.index, b = this.def;
    if (i < 0 || !b) return;
    this.sim.p.enemies.c.speed[i] = b.speed * b.phases[this.phase].speedMult;
  }

  /** Her tick (düşman hareketinden önce). */
  update(dt: number) {
    const sim = this.sim;
    if (sim.cfg.waves) this.schedule();
    this.updateZones();
    const i = this.index, b = this.def;
    if (i < 0 || !b) { this.moveMult = 1; return; }
    const c = sim.p.enemies.c;
    this.fightT += dt;
    // Evre geçişi
    const frac = Math.max(0, c.hp[i]) / this.hpMax;
    while (this.phase + 1 < b.phases.length && frac <= b.phases[this.phase + 1].hpBelow) {
      this.phase++;
      this.shield = b.shieldDur;
      this.attackIdx = 0;
      this.casting = false;
      for (const z of this.zones) if (z.kind && !z.fired) z.kind = 0; // bekleyen bölgeler iptal (adil)
      this.nextAttack = sim.tick + Math.round((b.shieldDur + b.phases[this.phase].gap) * 60);
      this.applyPhase();
      this.alert(`FAZ ${this.phase + 1}`);
      sim.burst(c.x[i], c.y[i], 24, b.color, 320, 0.7);
    }
    if (this.shield > 0) this.shield = Math.max(0, this.shield - dt);
    if (this.casting && sim.tick >= this.castEnd) { this.casting = false; this.nextAttack = sim.tick + Math.round(b.phases[this.phase].gap * 60); }
    if (!this.casting && this.shield <= 0 && sim.tick >= this.nextAttack) this.startAttack(i, b);
    this.moveMult = this.shield > 0 || this.casting ? 0 : 1;
  }

  private freeZone(): BossZone | null {
    for (const z of this.zones) if (!z.kind) return z;
    return null;
  }

  private startAttack(i: number, b: BossDef) {
    const sim = this.sim, ph = b.phases[this.phase], a: BossAttackDef = ph.attacks[this.attackIdx % ph.attacks.length];
    this.attackIdx++;
    const c = sim.p.enemies.c, pl = sim.player, t1 = sim.tick + Math.round(a.warn * 60);
    const dmg = a.dmg ?? (a.kind === 'nova' ? 30 : 25);
    const put = (kind: number, x: number, y: number, r: number) => {
      const z = this.freeZone();
      if (!z) return;
      z.kind = kind; z.x = x; z.y = y; z.r = r; z.t0 = sim.tick; z.t1 = t1; z.fired = false; z.hit = false; z.dmg = dmg;
    };
    if (a.kind === 'slam') {
      const n = a.count ?? 1, r = a.radius ?? 80;
      put(ZONE_SLAM, pl.x, pl.y, r); // ilki oyuncunun üstünde (kaçmak için ≥ 1 sn var)
      for (let q = 1; q < n; q++) {
        const ang = sim.rng.angle(), d = sim.rng.range(r * 1.6, r * 3);
        put(ZONE_SLAM, pl.x + Math.cos(ang) * d, pl.y + Math.sin(ang) * d, r);
      }
    } else if (a.kind === 'nova') {
      put(ZONE_NOVA, c.x[i], c.y[i], a.radius ?? 190);
    } else {
      put(ZONE_SUMMON, c.x[i], c.y[i], c.r[i] + 40);
    }
    this.casting = true;
    this.castEnd = t1 + ZONE_AFTER + Math.round(RECOVER * 60);
    this.pendingSummon = a.kind === 'summon' ? a : null;
  }

  private pendingSummon: BossAttackDef | null = null;

  private updateZones() {
    const sim = this.sim, pl = sim.player;
    for (const z of this.zones) {
      if (!z.kind) continue;
      if (!z.fired && sim.tick >= z.t1) {
        z.fired = true;
        if (z.kind === ZONE_SUMMON) this.doSummon(z);
        else {
          const dx = pl.x - z.x, dy = pl.y - z.y;
          if (dx * dx + dy * dy <= z.r * z.r && sim.hurtPlayer(z.dmg)) { z.hit = true; this.hitsInFight++; }
          sim.burst(z.x, z.y, z.kind === ZONE_NOVA ? 30 : 14, 0xff6b6b, z.kind === ZONE_NOVA ? 420 : 260, 0.5);
        }
      }
      if (z.fired && sim.tick > z.t1 + ZONE_AFTER) z.kind = 0;
    }
  }

  private doSummon(z: BossZone) {
    const a = this.pendingSummon, sim = this.sim;
    this.pendingSummon = null;
    if (!a) return;
    const kind = sim.cfg.content.enemies.findIndex((e) => e.id === a.enemy), n = a.count ?? 8;
    if (kind < 0) return;
    const hm = sim.wave.hpMult();
    for (let q = 0; q < n; q++) {
      const ang = (q / n) * Math.PI * 2 + sim.rng.range(0, 0.4);
      sim.spawnEnemy(kind, z.x + Math.cos(ang) * z.r, z.y + Math.sin(ang) * z.r, hm);
    }
    sim.burst(z.x, z.y, 16, 0x5ee6a8, 240, 0.5);
  }

  /** Boss öldü (Sim.hurt çağırır, havuzdan silme ayrıca yapılır). */
  onDeath() {
    const b = this.def;
    if (!b) return;
    this.killed++;
    if (b.final) this.finalKilled = true;
    if (b.healOnKill) this.sim.heal(this.sim.hpMax * b.healOnKill);
    this.alert('YENİLDİ');
    this.active = -1; this.handle = 0; this.shield = 0; this.casting = false; this.moveMult = 1;
    for (const z of this.zones) z.kind = 0;
  }

  /** Run kaydı (S13): takvim konumu ve istatistik. Aktif boss varsa yeniden çıkacak şekilde geri sarılır. */
  saveState() {
    const next = this.active >= 0 ? this.order.indexOf(this.active) : this.next;
    return { next, spawned: this.spawned, killed: this.killed, finalKilled: this.finalKilled };
  }

  loadState(s: { next: number; spawned: number; killed: number; finalKilled: boolean }) {
    this.next = Math.max(0, Math.min(this.order.length, s.next | 0));
    this.spawned = s.spawned; this.killed = s.killed; this.finalKilled = s.finalKilled;
    this.warned = false;
  }

  /** Takvimdeki sıradaki boss'un içerik sırası (yoksa -1). */
  get nextBoss(): number { return this.next < this.order.length ? this.order[this.next] : -1; }

  /** Debug: boss'un canını orana ayarlar. */
  debugHpFrac(f: number) {
    const i = this.index;
    if (i >= 0) this.sim.p.enemies.c.hp[i] = Math.max(1, this.hpMax * f);
  }

  /** Debug: boss'u kaldırır (öldürmeden). */
  debugRemove() {
    const i = this.index;
    if (i >= 0) { const e = this.sim.p.enemies; e.kill(i); e.flush(); }
    this.active = -1; this.handle = 0; this.shield = 0; this.casting = false; this.moveMult = 1;
    for (const z of this.zones) z.kind = 0;
  }
}
