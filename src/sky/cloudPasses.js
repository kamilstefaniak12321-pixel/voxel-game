// ------------------------------------------------------------
// PRZEBIEGI CHMUR Z GŁĘBIĄ (od 1.46.0)
//
// Chmury rysują się po terenie i sprawdzają jego głębię: chmura zasłania
// teren, który jest za nią, a teren przed nią zasłania ją - dzięki temu
// szczyty mogą wchodzić w chmury albo wystawać nad morze chmur. Daleki
// teren i bliski świat mają osobne kamery i osobną głębię, więc chmury
// niskie dzielą się na dwa odcinki promienia (bloki w poziomie od kamery):
//
//   dalekie - po dalekim terenie: od `split` w dal (razem z pyłem, tęczą,
//             deszczem pod chmurami, chmurami średnimi i wysokimi),
//   bliskie - po bliskim świecie: od kamery do `split`.
//
// Przebieg bliski jest potrzebny tylko wtedy, gdy chmura może znaleźć się
// przed bliskim terenem: kamera jest nad podstawą chmur albo bliski teren
// do niej sięga - i w pobliżu są w ogóle chmury. Inaczej bliski teren
// zawsze zasłania chmury i wystarcza jeden przebieg (jak przed 1.46.0).
// Kamera głęboko w chmurze: tylko przebieg bliski (ta chmura i tak
// zasłania wszystko poza bliskim terenem).
// ------------------------------------------------------------

// Tyle bloków w chmurze kamera jest już "głęboko" (bliżej brzegu rysują
// się oba przebiegi - bez przeskoku przy wchodzeniu w chmurę).
export const CLOUD_DEEP = 1.5;

// Pokrycie chmurami niskimi (0-1), poniżej którego w pobliżu "nie ma chmur".
export const CLOUD_NEAR_COVER = 0.012;

const EVERYTHING = 1e9;


// cameraY   - wysokość kamery,
// base      - podstawa chmur niskich (y świata),
// nearTop   - najwyższy blok bliskich chunków,
// nearReach - najdalszy róg bliskiego chunka z meshem (bloki w poziomie),
// coverNear - największe pokrycie chmurami niskimi w tym zasięgu (0-1),
// cloudDepth - ile bloków chmury jest nad kamerą (0 - poza chmurą).
// Zwraca { far: [od, do] | null, near: [od, do] | null }.

export function planCloudPasses({ cameraY, base, nearTop, nearReach, coverNear, cloudDepth }, out = {}) {

    if (cloudDepth > CLOUD_DEEP) {

        out.far = null;
        out.near = EVERYTHING;

        return out;

    }

    const needed = nearReach > 0 && (cameraY > base - 2 || nearTop > base - 2) && coverNear >= CLOUD_NEAR_COVER;

    out.near = needed ? nearReach : 0;
    out.far = out.near;

    return out;

}
