/**
 * Düşman davranışları (S22): menzilli (Okçu, Büyücü), halka karşıtları (Silgi, Bölünen, Kalkan Taşıyıcı, Sıçrayan),
 * destekçiler (Şifacı, Hızlandırıcı Totem). Tanımlar `EnemyDef.ai`; tür başına tablolar burada önceden hesaplanır.
 * Sırası: `update` (destek, ateş, sıçrama, kalkan, Silgi) düşman hareketinden önce; `moveShots` sonra.
 * Tüm zarlar `sim.rng` (deterministik).
 */
import type { Sim } from './sim';
import { PLAYER_HURT_R } from './sim';
import { pointInPoly } from './trail';
import { CAP } from './components';

const NONE = -1;
const BLAST_CAP = 24;
/** Silgi hedef arama aralığı (tick) ve arama yarıçapı. */
const ERASE_SCAN = 10, ERASE_SEEK = 360;
/** Büyücü küresi dönüş hızı (rad/sn). */
const HOMING_TURN = 1.6;

export class EnemyAi {
  /** Tür başına: davranışı var mı, durma mesafesi, bölünme hedef türü ve sayısı, kalkan yenilenmesi. */
  readonly has: Uint8Array;
  readonly keep: Float32Array;
  readonly splitInto: Int16Array;
  readonly splitN: Uint8Array;
  readonly shieldRegen: Float32Array;
  readonly erase: Uint8Array;
  /** S23: dolanma açısı, uyku (uyanma mesafesi/çarpanlar), kayma, ölüm patlaması olan türler. */
  readonly flank: Float32Array;
  readonly drift: Float32Array;
  readonly wake: Float32Array;
  readonly sleepMult: Float32Array;
  readonly wakeMult: Float32Array;
  readonly blastK: Uint8Array;
  /** Bekleyen ölüm patlamaları (Magma Böceği): konum, kalan süre, yarıçap, hasar. */
  readonly blastX = new Float32Array(BLAST_CAP);
  readonly blastY = new Float32Array(BLAST_CAP);
  readonly blastT = new Float32Array(BLAST_CAP);
  readonly blastMax = new Float32Array(BLAST_CAP);
  readonly blastR = new Float32Array(BLAST_CAP);
  readonly blastD = new Float32Array(BLAST_CAP);
  blastN = 0;
  blasts = 0;
  woke = 0;
  private readonly supportKinds: number[] = [];
  /** Toplam: atılan mermi, silinen iz noktası, iyileştirme, bölünme, emilen halka vuruşu (istatistik/test). */
  shotsFired = 0;
  erased = 0;
  healedEnemies = 0;
  splits = 0;
  blocked = 0;
  private readonly sup: Int32Array;
  private readonly buf = new Int32Array(CAP.enemies);

  constructor(private readonly sim: Sim) {
    const n = sim.table.length, enemies = sim.cfg.content.enemies;
    this.has = new Uint8Array(n); this.keep = new Float32Array(n); this.splitInto = new Int16Array(n).fill(NONE);
    this.splitN = new Uint8Array(n); this.shieldRegen = new Float32Array(n); this.erase = new Uint8Array(n);
    this.flank = new Float32Array(n); this.drift = new Float32Array(n); this.wake = new Float32Array(n);
    this.sleepMult = new Float32Array(n).fill(1); this.wakeMult = new Float32Array(n).fill(1); this.blastK = new Uint8Array(n);
    this.sup = new Int32Array(64);
    enemies.forEach((d, k) => {
      const ai = d.ai;
      if (!ai) return;
      this.has[k] = 1;
      this.keep[k] = ai.keep ?? 0;
      if (ai.split) { this.splitInto[k] = enemies.findIndex((e) => e.id === ai.split!.into); this.splitN[k] = ai.split.n; }
      this.shieldRegen[k] = ai.shield?.regen ?? 0;
      this.erase[k] = ai.erase ? 1 : 0;
      if (ai.support) this.supportKinds.push(k);
      this.flank[k] = ai.flank ?? 0; this.drift[k] = ai.drift ?? 0;
      if (ai.dormant) { this.wake[k] = ai.dormant.wake; this.sleepMult[k] = ai.dormant.sleepMult; this.wakeMult[k] = ai.dormant.wakeMult; }
      this.blastK[k] = ai.blast ? 1 : 0;
    });
  }

  private def(k: number) { return this.sim.cfg.content.enemies[k]?.ai; }

  /** Yeni düşman: kalkan, sayaç (rastgele faz: aynı anda ateş etmesinler). */
  onSpawn(i: number, kind: number) {
    const c = this.sim.p.enemies.c;
    c.shield[i] = this.shieldRegen[kind] > 0 ? 1 : 0;
    c.shieldT[i] = 0; c.hasTarget[i] = 0; c.haste[i] = 0; c.awake[i] = 0; c.vx[i] = c.vy[i] = 0;
    c.side[i] = this.flank[kind] > 0 && this.sim.rng.chance(0.5) ? 1 : 0;
    const ai = this.has[kind] ? this.def(kind) : undefined;
    const per = ai?.shoot?.rate ?? ai?.jump?.every ?? 0.5;
    c.aiT[i] = this.has[kind] ? this.sim.rng.range(0.4, 1) * per : 0;
  }

  /** Halka vuruşunu kalkan emdi mi (hurt içinden). */
  absorbRing(j: number): boolean {
    const c = this.sim.p.enemies.c;
    if (!c.shield[j]) return false;
    c.shield[j] = 0; c.shieldT[j] = this.shieldRegen[c.kind[j]];
    this.blocked++;
    this.sim.burst(c.x[j], c.y[j], 10, 0xffffff, 260, 0.35);
    return true;
  }

  /** Ölümde işi olan tür mü (hurt bunu sorar). */
  hasDeath(k: number): boolean { return this.splitInto[k] >= 0 || this.blastK[k] === 1; }

  /** Ölüm: Bölünen parçalara ayrılır, Magma Böceği patlama bırakır (hurt içinden). */
  onDeath(j: number) {
    const sim = this.sim, c = sim.p.enemies.c, k = c.kind[j], into = this.splitInto[k];
    if (c.boss[j]) return;
    if (this.blastK[k]) this.queueBlast(j);
    if (into < 0) return;
    const n = this.splitN[k] * (c.elite[j] ? 2 : 1), hm = sim.cfg.waves ? sim.wave.hpMult() : 1;
    this.splits++;
    for (let q = 0; q < n; q++) {
      const a = (q / n) * Math.PI * 2 + k;
      sim.spawnEnemy(into, c.x[j] + Math.cos(a) * 14, c.y[j] + Math.sin(a) * 14, hm);
    }
  }

  private queueBlast(j: number) {
    const c = this.sim.p.enemies.c, b = this.sim.cfg.content.enemies[c.kind[j]].ai!.blast!;
    if (this.blastN >= BLAST_CAP) return;
    const q = this.blastN++, el = c.elite[j] ? 1.5 : 1;
    this.blastX[q] = c.x[j]; this.blastY[q] = c.y[j]; this.blastT[q] = this.blastMax[q] = b.delay;
    this.blastR[q] = b.r * el; this.blastD[q] = b.dmg * el;
  }

  private updateBlasts(dt: number) {
    const sim = this.sim, pl = sim.player;
    for (let q = 0; q < this.blastN; q++) {
      this.blastT[q] -= dt;
      if (this.blastT[q] > 0) continue;
      const x = this.blastX[q], y = this.blastY[q], r = this.blastR[q];
      const dx = pl.x - x, dy = pl.y - y, rr = r + PLAYER_HURT_R;
      if (dx * dx + dy * dy < rr * rr) sim.hurtPlayer(this.blastD[q]);
      sim.burst(x, y, 16, 0xff5a1f, 300, 0.45);
      this.blasts++;
      const l = --this.blastN; // sondakini buraya taşı
      this.blastX[q] = this.blastX[l]; this.blastY[q] = this.blastY[l]; this.blastT[q] = this.blastT[l];
      this.blastMax[q] = this.blastMax[l]; this.blastR[q] = this.blastR[l]; this.blastD[q] = this.blastD[l];
      q--;
    }
  }

  /**
   * Hareket yönü ve hız çarpanı (moveEnemies içinden, normal düşmanlar için): dolanma, uyku. Sonucu `dir` içine yazar
   * (birim vektör), hız çarpanını döndürür.
   */
  steer(i: number, dx: number, dy: number, d: number, dir: Float32Array): number {
    const c = this.sim.p.enemies.c, k = c.kind[i];
    let ux = d > 0.001 ? dx / d : 0, uy = d > 0.001 ? dy / d : 0, m = 1;
    const fl = this.flank[k];
    if (fl > 0) { // yaklaştıkça açı daralır: önce yandan dolanır, sonra dalar
      const a = fl * Math.min(1, Math.max(0, (d - 70) / 260)) * (c.side[i] ? 1 : -1), co = Math.cos(a), si = Math.sin(a);
      const rx = ux * co - uy * si; uy = ux * si + uy * co; ux = rx;
    }
    if (this.wake[k] > 0) {
      if (!c.awake[i] && d < this.wake[k]) { c.awake[i] = 1; this.woke++; this.sim.burst(c.x[i], c.y[i], 10, 0xb8a98c, 220, 0.4); }
      m = c.awake[i] ? this.wakeMult[k] : this.sleepMult[k];
    }
    dir[0] = ux; dir[1] = uy;
    return m;
  }

  update(dt: number) {
    if (this.blastN) this.updateBlasts(dt);
    const sim = this.sim, e = sim.p.enemies, c = e.c, pl = sim.player, en = sim.cfg.content.enemies;
    // Destekçiler: hızlandırma bayrağını sıfırla, destek listesini topla
    let ns = 0;
    for (let i = 0; i < e.count; i++) {
      c.haste[i] = 0;
      if (c.hp[i] > 0 && this.has[c.kind[i]] && en[c.kind[i]]?.ai?.support && ns < this.sup.length) this.sup[ns++] = i;
    }
    for (let q = 0; q < ns; q++) {
      const s = this.sup[q], sd = en[c.kind[s]].ai!.support!, buf = this.buf;
      const m = sim.grid.query(c.x[s], c.y[s], sd.radius, buf);
      for (let k = 0; k < m; k++) {
        const j = buf[k];
        if (j === s || c.hp[j] <= 0) continue;
        if (sd.haste && !c.boss[j]) c.haste[j] = Math.max(c.haste[j], Math.min(255, Math.round((sd.haste - 1) * 100)));
        if (sd.heal && !c.boss[j]) {
          const max = c.hpMax[j];
          if (c.hp[j] < max) { c.hp[j] = Math.min(max, c.hp[j] + sd.heal * dt); this.healedEnemies += sd.heal * dt; }
        }
      }
    }
    // Tür davranışları
    const tr = sim.trail;
    for (let i = 0; i < e.count; i++) {
      const k = c.kind[i];
      if (!this.has[k] || c.hp[i] <= 0 || c.boss[i]) continue;
      const ai = en[k].ai!;
      if (c.shield[i] === 0 && this.shieldRegen[k] > 0) { c.shieldT[i] -= dt; if (c.shieldT[i] <= 0) c.shield[i] = 1; }
      const stunned = c.stunT[i] > 0;
      if (ai.shoot) {
        c.aiT[i] -= dt;
        if (c.aiT[i] <= 0 && !stunned) {
          const dx = pl.x - c.x[i], dy = pl.y - c.y[i];
          if (dx * dx + dy * dy <= ai.shoot.range * ai.shoot.range) { this.fire(i, ai.shoot); c.aiT[i] = ai.shoot.rate; }
          else c.aiT[i] = 0.3;
        }
      }
      if (ai.jump) {
        c.aiT[i] -= dt;
        if (c.aiT[i] <= 0 && !stunned) {
          const dx = pl.x - c.x[i], dy = pl.y - c.y[i], d = Math.hypot(dx, dy) || 1, j = Math.min(ai.jump.dist, d);
          c.pullT[i] = j / ai.jump.speed; c.pullX[i] = c.x[i] + (dx / d) * j; c.pullY[i] = c.y[i] + (dy / d) * j; c.pullV[i] = ai.jump.speed;
          c.aiT[i] = ai.jump.every;
        }
      }
      if (this.erase[k] && tr.end - tr.start > 1) {
        if ((sim.tick + i) % ERASE_SCAN === 0) { // en yakın iz noktasına yönel
          let best = -1, bd = ERASE_SEEK * ERASE_SEEK;
          for (let p = tr.start; p < tr.end; p += 3) { const dx = tr.x[p] - c.x[i], dy = tr.y[p] - c.y[i], d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = p; } }
          c.hasTarget[i] = best >= 0 ? 1 : 0;
          if (best >= 0) { c.tx[i] = tr.x[best]; c.ty[i] = tr.y[best]; }
        }
        if (c.hasTarget[i] && (sim.tick + i) % 3 === 0) { // değdiği noktadan eskisini sil
          const rr = (c.r[i] + 8) * (c.r[i] + 8);
          for (let p = tr.end - 1; p >= tr.start; p -= 2) {
            const dx = tr.x[p] - c.x[i], dy = tr.y[p] - c.y[i];
            if (dx * dx + dy * dy < rr) { this.erased += tr.eraseUpTo(p); c.hasTarget[i] = 0; sim.burst(c.x[i], c.y[i], 6, 0xffffff, 160, 0.3); break; }
          }
        }
      } else if (this.erase[k]) c.hasTarget[i] = 0;
    }
  }

  private fire(i: number, sh: NonNullable<NonNullable<import('../content/types').EnemyAiDef['shoot']>>) {
    const sim = this.sim, s = sim.p.shots, sc = s.c, c = sim.p.enemies.c, pl = sim.player;
    const base = Math.atan2(pl.y - c.y[i], pl.x - c.x[i]), n = sh.count ?? 1, sp = sh.spread ?? 0.25;
    const dmg = sh.dmg * (c.elite[i] ? 1.5 : 1);
    for (let q = 0; q < n; q++) {
      const j = s.spawn();
      if (j < 0) return;
      const a = n > 1 ? base + sp * (q / (n - 1) - 0.5) : base;
      sc.x[j] = sc.px[j] = c.x[i]; sc.y[j] = sc.py[j] = c.y[i];
      sc.vx[j] = Math.cos(a) * sh.speed; sc.vy[j] = Math.sin(a) * sh.speed;
      sc.r[j] = sh.r; sc.life[j] = sh.life; sc.dmg[j] = dmg; sc.kind[j] = c.kind[i]; sc.homing[j] = sh.homing ? 1 : 0;
      this.shotsFired++;
    }
  }

  /** Düşman mermileri: hareket, yönelme, oyuncuya çarpma. */
  moveShots(dt: number) {
    const sim = this.sim, s = sim.p.shots, c = s.c, pl = sim.player;
    for (let i = 0; i < s.count; i++) {
      c.px[i] = c.x[i]; c.py[i] = c.y[i];
      c.life[i] -= dt;
      if (c.life[i] <= 0) { s.kill(i); continue; }
      if (c.homing[i]) {
        const want = Math.atan2(pl.y - c.y[i], pl.x - c.x[i]), cur = Math.atan2(c.vy[i], c.vx[i]);
        let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        const a = cur + Math.max(-HOMING_TURN * dt, Math.min(HOMING_TURN * dt, d)), sp = Math.hypot(c.vx[i], c.vy[i]);
        c.vx[i] = Math.cos(a) * sp; c.vy[i] = Math.sin(a) * sp;
      }
      c.x[i] += c.vx[i] * dt; c.y[i] += c.vy[i] * dt;
      if (sim.terrain.any && sim.terrain.blocked(c.x[i], c.y[i])) { sim.burst(c.x[i], c.y[i], 4, 0xcfc6b0, 120, 0.3); s.kill(i); continue; } // sütuna çarptı
      const dx = c.x[i] - pl.x, dy = c.y[i] - pl.y, rr = c.r[i] + PLAYER_HURT_R;
      if (dx * dx + dy * dy < rr * rr) {
        sim.hurtPlayer(c.dmg[i]);
        sim.burst(c.x[i], c.y[i], 6, sim.table[c.kind[i]].color, 160, 0.3);
        s.kill(i);
      }
    }
    s.flush();
  }

  /** Halka kapanınca içindeki düşman mermileri silinir (halka = kalkan). */
  clearShotsIn(xs: Float32Array, ys: Float32Array, n: number) {
    const s = this.sim.p.shots, c = s.c;
    for (let i = 0; i < s.count; i++) if (pointInPoly(c.x[i], c.y[i], xs, ys, n)) { this.sim.burst(c.x[i], c.y[i], 3, 0xffffff, 100, 0.25); s.kill(i); }
  }
}
