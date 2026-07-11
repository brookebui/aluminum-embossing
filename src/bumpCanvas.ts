import * as THREE from 'three'

export const BUMP_SIZE = 512
const NEUTRAL = 128
const BRUSH_RADIUS_PX = 9
const STAMP_SPACING = 0.35 // fraction of brush radius in UV space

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
  texture.needsUpdate = true

  return { canvas, ctx, texture }
}

export function clearBump(ctx: CanvasRenderingContext2D, texture: THREE.CanvasTexture) {
  paintBrushGrain(ctx)
  texture.needsUpdate = true
}

/** Soft indent stamp at UV (0–1). Darker = recessed under bump lighting. */
export function stampEmboss(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  u: number,
  v: number,
  radiusPx = BRUSH_RADIUS_PX,
) {
  const x = u * ctx.canvas.width
  const y = (1 - v) * ctx.canvas.height

  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  const g = ctx.createRadialGradient(x, y, 0, x, y, radiusPx)
  // Quiet mid-gray — grooves read via light, not as dark outlines
  g.addColorStop(0, 'rgba(78, 78, 78, 0.28)')
  g.addColorStop(0.45, 'rgba(100, 100, 100, 0.12)')
  g.addColorStop(1, 'rgba(128, 128, 128, 0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, radiusPx, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  texture.needsUpdate = true
}

/** Stamp along a UV segment so strokes stay continuous. */
export function strokeEmboss(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  from: { u: number; v: number },
  to: { u: number; v: number },
) {
  const brushUv = BRUSH_RADIUS_PX / BUMP_SIZE
  const dist = Math.hypot(to.u - from.u, to.v - from.v)
  const step = brushUv * STAMP_SPACING
  const steps = Math.max(1, Math.ceil(dist / step))

  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    stampEmboss(ctx, texture, from.u + (to.u - from.u) * t, from.v + (to.v - from.v) * t)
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
