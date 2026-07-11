import * as THREE from 'three'

const SIZE = 512
const NEUTRAL = 128

/** Create a canvas + texture with fine horizontal brush grain. */
export function createBumpCanvas(): {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  texture: THREE.CanvasTexture
} {
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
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

function paintBrushGrain(ctx: CanvasRenderingContext2D) {
  const { width, height } = ctx.canvas
  const image = ctx.createImageData(width, height)
  const data = image.data

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      // Fine horizontal streaks — reads as brushed aluminum under bump lighting
      const streak = Math.sin(x * 0.35 + pseudoNoise(y * 0.08) * 6) * 4
      const grain = (pseudoNoise(x * 0.9 + y * 12.3) - 0.5) * 10
      const v = Math.max(0, Math.min(255, NEUTRAL + streak + grain))
      data[i] = v
      data[i + 1] = v
      data[i + 2] = v
      data[i + 3] = 255
    }
  }

  ctx.putImageData(image, 0, 0)
}

function pseudoNoise(n: number) {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}
