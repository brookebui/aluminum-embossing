import * as THREE from 'three'

export const BUMP_SIZE = 512
const NEUTRAL = 128

/** Ball-point tip radius in bump-map pixels. */
export const BALL_RADIUS_PX = 7
const STAMP_SPACING = 0.32
/** Height drop per stamp (0–1). Builds gradually across a stroke. */
export const INDENT_PER_STAMP = 0.22
/** Extra height drop per second while holding still. */
export const INDENT_DWELL_PER_SEC = 0.9
/** Max channel darkening at full strength (out of 255). */
const MAX_DEPTH = 70

/** Create a canvas + texture with fine horizontal brush grain. */
export function createBumpCanvas(): {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  texture: THREE.CanvasTexture
} {
  const canvas = document.createElement('canvas')
  canvas.width = BUMP_SIZE
  canvas.height = BUMP_SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('2D canvas unavailable')

  paintBrushGrain(ctx)
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.colorSpace = THREE.NoColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true

  return { canvas, ctx, texture }
}

export function clearBump(ctx: CanvasRenderingContext2D, texture: THREE.CanvasTexture) {
  paintBrushGrain(ctx)
  texture.needsUpdate = true
}

/**
 * Soft ball-point indent at UV (0–1).
 * Directly darkens height pixels so Three.js bump lighting can see the groove.
 */
export function stampBallPoint(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  u: number,
  v: number,
  strength = INDENT_PER_STAMP,
  radiusPx = BALL_RADIUS_PX,
) {
  const width = ctx.canvas.width
  const height = ctx.canvas.height
  const cx = u * width
  const cy = (1 - v) * height
  const r = radiusPx
  const r2 = r * r
  const depth = MAX_DEPTH * Math.max(0, Math.min(1, strength))

  const x0 = Math.max(0, Math.floor(cx - r))
  const y0 = Math.max(0, Math.floor(cy - r))
  const x1 = Math.min(width - 1, Math.ceil(cx + r))
  const y1 = Math.min(height - 1, Math.ceil(cy + r))
  const w = x1 - x0 + 1
  const h = y1 - y0 + 1
  if (w <= 0 || h <= 0) return

  const image = ctx.getImageData(x0, y0, w, h)
  const data = image.data

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x0 + x + 0.5 - cx
      const dy = y0 + y + 0.5 - cy
      const d2 = dx * dx + dy * dy
      if (d2 > r2) continue

      // Smooth spherical falloff (ball tip)
      const t = 1 - Math.sqrt(d2) / r
      const falloff = t * t * (3 - 2 * t)
      const drop = depth * falloff
      const i = (y * w + x) * 4
      const next = Math.max(0, data[i] - drop)
      data[i] = next
      data[i + 1] = next
      data[i + 2] = next
    }
  }

  ctx.putImageData(image, x0, y0)
  texture.needsUpdate = true
}

/** Drag stroke with light, continuous ball-point stamps. */
export function strokeBallPoint(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  from: { u: number; v: number },
  to: { u: number; v: number },
  strength = INDENT_PER_STAMP,
) {
  const brushUv = BALL_RADIUS_PX / BUMP_SIZE
  const dist = Math.hypot(to.u - from.u, to.v - from.v)
  if (dist < 1e-6) {
    stampBallPoint(ctx, texture, to.u, to.v, strength * 0.65)
    return
  }

  // Slower strokes press a little deeper
  const speedScale = Math.min(1.25, 0.004 / Math.max(dist, 0.001))
  const step = brushUv * STAMP_SPACING
  const steps = Math.max(1, Math.ceil(dist / step))
  const stampStrength = strength * (0.5 + 0.5 * Math.min(1, speedScale))

  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    stampBallPoint(
      ctx,
      texture,
      from.u + (to.u - from.u) * t,
      from.v + (to.v - from.v) * t,
      stampStrength,
    )
  }
}

function paintBrushGrain(ctx: CanvasRenderingContext2D) {
  const { width, height } = ctx.canvas
  const image = ctx.createImageData(width, height)
  const data = image.data

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const streak = Math.sin(x * 0.35 + pseudoNoise(y * 0.08) * 6) * 4
      const grain = (pseudoNoise(x * 0.9 + y * 12.3) - 0.5) * 10
      const val = Math.max(0, Math.min(255, NEUTRAL + streak + grain))
      data[i] = val
      data[i + 1] = val
      data[i + 2] = val
      data[i + 3] = 255
    }
  }

  ctx.putImageData(image, 0, 0)
}

function pseudoNoise(n: number) {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}
