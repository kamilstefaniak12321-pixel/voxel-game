// Wymiary elementów dodatkowych w tym samym układzie co polana:
// początek pośrodku podstawy ogniska, +Y w górę.
export const KINDLING_STICKS = [[.28, .44, .1875, .65], [-.28, .44, -.1875, -.65]];
// Położenie węgielków i obrys podłoża w pikselach (1/16 bloku).
export const COAL_POSITIONS = [[-4,-3],[-1,-4],[3,-4],[-4,0],[0,0],[4,0],[-3,4],[1,3],[4,4]];
export const ASH_OUTLINE = [[-7,-5],[-6,-5],[-6,-7],[5,-7],[5,-6],[7,-6],
    [7,5],[6,5],[6,7],[-5,7],[-5,6],[-7,6]];
// Dno, ścianki i uchwyty: [szerokość, wysokość, głębokość, x, y, z], w pikselach.
export const POT_PARTS = [
    [10, 1, 10, 0, .5, 0],
    [10, 6, 1, 0, 4, -4.5], [10, 6, 1, 0, 4, 4.5],
    [1, 6, 8, -4.5, 4, 0], [1, 6, 8, 4.5, 4, 0],
    [1, 2, 3, -5.5, 5, 0], [1, 2, 3, 5.5, 5, 0]
];
export const TINDER_SIZE = [.36, .035, .3];
export const KINDLING_SIZE = [.55, 1 / 16, 1 / 16];
export const COAL_SIZE = [1/8, 1/16, 3/16];
export const smooth = t => t * t * (3 - 2 * t);
export function potHeight(fire) {
    if (fire.phase === 'collapsing') return .5 - .43 * smooth(fire.collapse);
    return fire.logs.length > 3 ? .5 : fire.logs.length ? .25 : .07;
}
