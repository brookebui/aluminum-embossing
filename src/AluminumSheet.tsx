import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createBumpCanvas } from './bumpCanvas'

const MAX_TILT = THREE.MathUtils.degToRad(9)
const TILT_LERP = 0.12
const RETURN_LERP = 0.08

const SHEET_W = 2.6
const SHEET_H = 1.7

export function AluminumSheet() {
  const tiltRef = useRef<THREE.Group>(null)
  const tiltHeld = useRef(false)
  const pointerNdc = useRef({ x: 0, y: 0 })
  const target = useRef({ x: 0, z: 0 })

  const { texture: bumpMap } = useMemo(() => createBumpCanvas(), [])
  const shadowTexture = useMemo(() => createSoftShadowTexture(), [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        tiltHeld.current = true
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
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  useEffect(() => {
    return () => {
      bumpMap.dispose()
      shadowTexture.dispose()
    }
  }, [bumpMap, shadowTexture])

  useFrame(() => {
    const tilt = tiltRef.current
    if (!tilt) return

    if (tiltHeld.current) {
      // Tip toward/away with vertical mouse; roll with horizontal
      target.current.x = pointerNdc.current.y * MAX_TILT
      target.current.z = -pointerNdc.current.x * MAX_TILT
    } else {
      target.current.x = 0
      target.current.z = 0
    }

    const lerp = tiltHeld.current ? TILT_LERP : RETURN_LERP
    tilt.rotation.x = THREE.MathUtils.lerp(tilt.rotation.x, target.current.x, lerp)
    tilt.rotation.z = THREE.MathUtils.lerp(tilt.rotation.z, target.current.z, lerp)
  })

  return (
    <group>
      <hemisphereLight args={['#f4f1ea', '#7e7a74', 0.6]} />
      <directionalLight position={[2.2, 5.5, 2.4]} intensity={1.4} color="#fff7ef" />
      <directionalLight position={[-3.2, 2.4, -1.6]} intensity={0.28} color="#d5dae6" />

      {/* Shadow stays on the paper — does not tilt */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.001, 0]}
        renderOrder={-1}
      >
        <planeGeometry args={[SHEET_W * 1.2, SHEET_H * 1.24]} />
        <meshBasicMaterial
          map={shadowTexture}
          transparent
          opacity={0.6}
          depthWrite={false}
        />
      </mesh>

      <group ref={tiltRef} position={[0, 0.025, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[SHEET_W, SHEET_H, 1, 1]} />
          <meshStandardMaterial
            color="#C8CBCF"
            metalness={1}
            roughness={0.36}
            bumpMap={bumpMap}
            bumpScale={0.028}
            envMapIntensity={0}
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
