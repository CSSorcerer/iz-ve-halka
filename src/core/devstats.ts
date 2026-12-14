/** Geliştirici istatistik yazısı görünsün mü? Ayarlardaki "FPS göstergesi" ya da `?debug=1` (boş `?debug` de sayılır, `?debug=0` kapatır). */
export function devStatsVisible(showFps: boolean, search: string): boolean {
  const p = new URLSearchParams(search);
  if (p.has('debug')) return p.get('debug') !== '0' && p.get('debug') !== 'false';
  return showFps;
}
