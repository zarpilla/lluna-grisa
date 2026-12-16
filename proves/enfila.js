// Prova d'enfilar-se: corre cap a la paret de davant (la mesa del costat de l'inici) i apunta què fa cada mig segon.
(async () => {
  const d = __dbg, k = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c }));
  d.vista(-1.17, -0.05, 6);
  const log = [];
  k('keydown', 'KeyW');
  for (let i = 0; i < 70; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const b = d.bruna;
    log.push(`${(i / 2).toFixed(1)}s ${b.estat} x${b.pos.x.toFixed(1)} z${b.pos.z.toFixed(1)} y${b.pos.y.toFixed(1)} r${b.resistencia.toFixed(1)}`);
    if (b.estat === 'paret' && !window.__vist) { window.__vist = 1; d.vista(-1.17 + 0.9, 0.15, 5); }
  }
  k('keyup', 'KeyW');
  return log.join('\n');
})()
