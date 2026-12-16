/** Les mesures de la prova: temps de cada fotograma, i quantes estrebades (fotogrames de més de 50 ms) hi ha hagut. */
export class Mesures {
  private tots: number[] = [];
  private ultims: number[] = [];
  acabat = false;
  afegeix(ms: number): void {
    if (!this.acabat) this.tots.push(ms);
    this.ultims.push(ms); if (this.ultims.length > 120) this.ultims.shift();
  }
  finestra() {
    const u = this.ultims, mitjana = u.reduce((a, b) => a + b, 0) / Math.max(1, u.length);
    return { mitjana, fps: 1000 / mitjana, pitjor: Math.max(0, ...u) };
  }
  resum() {
    // (els 30 primers fotogrames no compten: és l'escalfament)
    const t = this.tots.slice(30), s = t.slice().sort((a, b) => a - b), q = (p: number) => s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0;
    const mitjana = t.reduce((a, b) => a + b, 0) / Math.max(1, t.length);
    return {
      fotogrames: t.length, fps_mitjana: +(1000 / mitjana).toFixed(1), ms_mitjana: +mitjana.toFixed(2), ms_p50: +q(0.5).toFixed(2), ms_p95: +q(0.95).toFixed(2), ms_p99: +q(0.99).toFixed(2),
      ms_pitjor: +(s.at(-1) ?? 0).toFixed(1), estrebades_50ms: t.filter((x) => x > 50).length, fotogrames_33ms: t.filter((x) => x > 33.4).length,
    };
  }
}
