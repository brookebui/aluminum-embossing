import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { AluminumSheet, type Tool } from './AluminumSheet'
import './index.css'

export default function App() {
  const [tool, setTool] = useState<Tool>(null)

  return (
    <div className={`app${tool === 'stylus' ? ' tool-stylus' : ''}`}>
      <div className="paper" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />

      <Canvas
        className="scene"
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        dpr={[1, 1.5]}
        camera={{ position: [0, 5.6, 0.55], fov: 26, near: 0.1, far: 40 }}
        onCreated={({ gl, camera }) => {
          gl.setClearColor(0x000000, 0)
          gl.toneMappingExposure = 1.15
          camera.lookAt(0, 0, 0)
        }}
      >
        <AluminumSheet tool={tool} />
      </Canvas>

      <nav className="toolbar" aria-label="Tools">
        <button
          type="button"
          className={tool === 'cut' ? 'active' : undefined}
          onClick={() => setTool((t) => (t === 'cut' ? null : 'cut'))}
          aria-pressed={tool === 'cut'}
        >
          Cut
        </button>
        <button
          type="button"
          className={tool === 'stylus' ? 'active' : undefined}
          onClick={() => setTool((t) => (t === 'stylus' ? null : 'stylus'))}
          aria-pressed={tool === 'stylus'}
        >
          Stylus
        </button>
      </nav>

      <p className="hint">
        {tool === 'stylus' ? 'Press or drag slowly to emboss · Space to tilt' : 'Hold Space to tilt'}
      </p>
    </div>
  )
}
