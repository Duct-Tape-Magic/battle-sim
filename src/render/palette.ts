/**
 * Colour helpers and the colours shared across the map (water's edge, rivers,
 * the backdrop behind the map). Terrain colours live with the tile art.
 *
 * Colours are written as 0xRRGGBB. Canvas pixel buffers want the bytes in the
 * opposite order with alpha on top, which is what rgb() produces.
 */

export function rgb(hex: number): number {
  return (0xff000000 | ((hex & 0xff) << 16) | (hex & 0xff00) | ((hex >> 16) & 0xff)) >>> 0
}

/** Like rgb(), with alpha from 0 (clear) to 255 (solid). */
export function rgba(hex: number, alpha: number): number {
  return (((alpha & 0xff) << 24) | ((hex & 0xff) << 16) | (hex & 0xff00) | ((hex >> 16) & 0xff)) >>> 0
}

/** A CSS colour string for 0xRRGGBB. */
export function css(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`
}

/** Behind and around the map. */
export const BACKDROP = 0x0b1220

export const OCEAN_BASE = 0x1c3d72
export const COAST_BASE = 0x2c6cb2

/** Surf where water meets land. */
export const FOAM_BRIGHT = 0xd6effb
export const FOAM_SOFT = 0x8cc6ea
export const SHALLOWS = 0x4a8fd0

export const RIVER = 0x3f93e0
export const RIVER_GLINT = 0x93cff6
