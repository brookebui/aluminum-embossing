import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Environment } from '@react-three/drei'
import * as THREE from 'three'
import {
  createBumpCanvas,
  stampBallPoint,
  strokeBallPoint,
  INDENT_DWELL_PER_SEC,
} from './bumpCanvas'

export type Tool = 'cut' | 'stylus' | null

const MAX_TILT = THREE.MathUtils.degToRad(9)
const TILT_LERP = 0.12
const RETURN_LERP = 0.08

const SHEET_W = 2.6
const SHEET_H = 1.7

type Props = {
  tool: Tool
}

export function AluminumSheet({ tool }: Props) {
  const tiltRef = useRef<THREE.Group>(null)
  const meshRef = useRef<THREE.Mesh>(null)
  const tiltHeld = useRef(false)
  const pointerNdc = useRef({ x: 0, y: 0 })
  const target = useRef({ x: 0, z: 0 })
  const painting = useRef(false)
  const lastUv = useRef<{ u: number; v: number } | null>(null)
  const toolRef = useRef(tool)
  toolRef.current = tool

  const bump = useMemo(() => createBumpCanvas(), [])
  const shadowTexture = useMemo(() => createSoftShadowTexture(), [])
  const raycaster = useMemo(() => new THREE.Raycaster(), [])
  const { camera, pointer } = useThree()

  useEffect(() => {
    const stopPaint = () => {
      painting.current = false
      lastUv.current = null
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        tiltHeld.current = true
        stopPaint()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault()
        tiltHeld.current = false
      }
    }
    const onPointerMove = (e: PointerEvent) => {
      pointerNdc.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointerNdc.current.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    const onBlur = () => {
      tiltHeld.current = false
      stopPaint()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', stopPaint)
    window.addEventListener('pointercancel', stopPaint)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', stopPaint)
      window.removeEventListener('pointercancel', stopPaint)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  useEffect(() => {
    return () => {
      bump.texture.dispose()
      shadowTexture.dispose()
    }
  }, [bump.texture, shadowTexture])

  useEffect(() => {
    if (tool !== 'stylus') {
      painting.current = false
      lastUv.current = null
    }
  }, [tool])

  useFrame((_, delta) => {
    const tilt = tiltRef.current
    if (tilt) {
      if (tiltHeld.current) {
        target.current.x = pointerNdc.current.y * MAX_TILT
        target.current.z = -pointerNdc.current.x * MAX_TILT
      } else {
        target.current.x = 0
        target.current.z = 0
      }

      const lerp = tiltHeld.current ? TILT_LERP : RETURN_LERP
      tilt.rotation.x = THREE.MathUtils.lerp(tilt.rotation.x, target.current.x, lerp)
      tilt.rotation.z = THREE.MathUtils.lerp(tilt.rotation.z, target.current.z, lerp)
    }

    // Raycast every frame while pressing — more reliable than mesh pointer move alone
    if (
      !painting.current ||
      toolRef.current !== 'stylus' ||
      tiltHeld.current ||
      !meshRef.current
    ) {
      return
    }

    raycaster.setFromCamera(pointer, camera)
    const hit = raycaster.intersectObject(meshRef.current, false)[0]
    if (!hit?.uv) return

    const next = { u: hit.uv.x, v: hit.uv.y }
    if (lastUv.current) {
      const dist = Math.hypot(next.u - lastUv.current.u, next.v - lastUv.current.v)
      if (dist > 0.0008) {
        strokeBallPoint(bump.ctx, bump.texture, lastUv.current, next)
      } else {
        // Holding still: tip sinks slowly
        stampBallPoint(
          bump.ctx,
          bump.texture,
          next.u,
          next.v,
          INDENT_DWELL_PER_SEC * Math.min(delta, 0.05),
        )
      }
    } else {
      stampBallPoint(bump.ctx, bump.texture, next.u, next.v)
    }
    lastUv.current = next
  })

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (tool !== 'stylus' || tiltHeld.current) return
    e.stopPropagation()
    painting.current = true
    lastUv.current = null
    if (e.uv) {
      stampBallPoint(bump.ctx, bump.texture, e.uv.x, e.uv.y)
      lastUv.current = { u: e.uv.x, v: e.uv.y }
    }
  }

  return (
    <group>
      <ambientLight intensity={0.28} color="#ffffff" />
      <hemisphereLight args={['#f5f5f5', '#cfcbc4', 0.75]} />
      {/* Side-biased key light so bump grooves catch specular — overhead wash hides emboss */}
      <directionalLight position={[4.2, 3.8, 2.6]} intensity={1.65} color="#ffffff" />
      <directionalLight position={[-3.4, 2.8, -2.2]} intensity={0.7} color="#e8ecf4" />
      <directionalLight position={[0.8, 5.5, 0.4]} intensity={0.35} color="#fff8f2" />

      <Environment preset="studio" environmentIntensity={0.75} />

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0.03, 0.001, 0.02]}
        renderOrder={-1}
        raycast={() => undefined}
      >
        <planeGeometry args={[SHEET_W * 1.12, SHEET_H * 1.16]} />
        <meshBasicMaterial
          map={shadowTexture}
          transparent
          opacity={0.38}
          depthWrite={false}
        />
      </mesh>

      <group ref={tiltRef} position={[0, 0.02, 0]}>
        <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} onPointerDown={onPointerDown}>
          <planeGeometry args={[SHEET_W, SHEET_H, 1, 1]} />
          <meshStandardMaterial
            color="#C9CDD1"
            metalness={0.96}
            roughness={0.28}
            bumpMap={bump.texture}
            bumpScale={0.45}
            envMapIntensity={0.95}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  )
}

function createSoftShadowTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')

  const g = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.1,
    size / 2,
    size / 2,
    size * 0.48,
  )
  g.addColorStop(0, 'rgba(42, 38, 32, 0.58)')
  g.addColorStop(0.4, 'rgba(42, 38, 32, 0.2)')
  g.addColorStop(1, 'rgba(42, 38, 32, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.NoColorSpace
  return texture
}
