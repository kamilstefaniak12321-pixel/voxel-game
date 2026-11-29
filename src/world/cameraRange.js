// ------------------------------------------------------------
// ZASIĘG KAMERY ŚWIATA (od 1.46.0)
//
// Kamera bliskiego świata sięga do ostatnich wczytanych chunków:
// zasięg widzenia + zapas (base), a z wysoka dalej - żeby chunki pod
// graczem nie znikały (height: o ile kamera jest ponad najwyższym terenem,
// najwyżej HIGH_VIEW + 200; wyżej jest już tylko daleki teren).
//
// Odkąd świat ma 346 bloków wysokości, wierzch wysokiej góry albo wieży
// tuż obok bywa dalej niż ten zasięg (z doliny w górę, ze szczytu w dół)
// i znikałby, ucięty końcem kamery. Dlatego kamera sięga też do
// najdalszego rogu bliskich chunków na całej ich wysokości. Przy terenie
// do 128 mieściło się to w zapasie.
//
//   base   - zasięg widzenia + zapas (Game.cameraFarBase),
//   eyeY   - wysokość kamery,
//   near   - World.nearBounds: reach - najdalszy róg chunka z meshem
//            (w poziomie), top - najwyższy blok tych chunków,
//   height - o ile kamera jest ponad najwyższym terenem (0 bez dalekiego
//            terenu - chunki i tak znikają we mgle),
//   top    - najwyższy możliwy teren świata (generator.top).
// ------------------------------------------------------------

export function worldCameraFar(base, eyeY, near, height = 0, top = 128) {

    // Jak dawniej: zapas + wysokość nad terenem.
    const high = base + Math.ceil(height * 1.15 / 64) * 64;

    // W pionie: do najwyższego bloku nad kamerą albo do dna świata pod nią
    // (nie dalej niż teren + tyle, ile i tak widać z wysoka).
    const vertical = Math.max(near.top - eyeY, Math.min(Math.max(eyeY, 0), top + height));
    const tall = Math.hypot(Math.min(near.reach, base), vertical) + 16;

    return Math.max(high, Math.ceil(tall / 32) * 32);

}
