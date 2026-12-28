// Liniowe RGB wody. Bliskie chunki i dalekie kafle mają tę samą
// barwę przy tej samej grubości słupa wody, mierzonej w blokach.
export const WATER_SHALLOW_RGB = [0.06, 0.31, 0.32];
export const WATER_DEEP_RGB = [0.015, 0.085, 0.145];
export const WATER_ABSORPTION = 0.23;
export const WATER_MAX_DEPTH = 16;
export const WATER_FRESNEL_GLSL = '0.055 + 0.72 * pow(1.0 - facing, 3.5)';
