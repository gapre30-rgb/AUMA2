
import { useEffect, useRef } from 'react'
import { flowConfig } from './flow'

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, value))

function TransformationRenderer({ movement }) {
  const canvasRef = useRef(null)
  const movementRef = useRef(movement)

  useEffect(() => {
    movementRef.current = movement
  }, [movement])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    const memoryCanvas = document.createElement('canvas')
    const memoryCtx = memoryCanvas.getContext('2d')

    let width = 0
    let height = 0
    let dpr = 1
    let animationFrame
    let frame = 0
    let time = 0

    const resize = () => {
      const rect = canvas.getBoundingClientRect()

      width = rect.width
      height = rect.height
      dpr = window.devicePixelRatio || 1

      const pixelWidth = Math.max(1, Math.floor(width * dpr))
      const pixelHeight = Math.max(1, Math.floor(height * dpr))

      canvas.width = pixelWidth
      canvas.height = pixelHeight

      memoryCanvas.width = pixelWidth
      memoryCanvas.height = pixelHeight

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      memoryCtx.setTransform(dpr, 0, 0, dpr, 0, 0)

      ctx.fillStyle = flowConfig.colors.background
      ctx.fillRect(0, 0, width, height)
    }

    resize()
    window.addEventListener('resize', resize)

    const drawStructure = (values) => {
      const {
        intensity,
        rotation,
        speed,
        rhythm,
        stillness,
      } = values

      const centerX = width / 2
      const centerY = height / 2

      const baseRadius = Math.min(width, height) * 0.19

      const vertices = 120

      const rotationAngle =
        time * 0.08 +
        rotation * Math.PI * 1.5

      const distortion =
        0.12 + intensity * 0.65

      const stretchX = 1 + rotation * 0.65
      const stretchY = 1 - rotation * 0.3

      memoryCtx.save()
      memoryCtx.translate(centerX, centerY)
      memoryCtx.rotate(rotationAngle)
      memoryCtx.scale(stretchX, stretchY)

      memoryCtx.beginPath()

      for (let i = 0; i <= vertices; i++) {
        const angle = (i / vertices) * Math.PI * 2

        const waveA =
          Math.sin(angle * 3 + time * 0.5) *
          distortion * 0.55

        const waveB =
          Math.cos(angle * 5 - time * 0.3) *
          intensity * 0.4

        const waveC =
          Math.sin(angle * 7 + rhythm * 5) *
          speed * 0.3

        const waveD =
          Math.cos(angle * 2 + time * 0.15) *
          stillness * 0.08

        const radius = baseRadius * (
          1 + waveA + waveB + waveC + waveD
        )

        const x = Math.cos(angle) * radius
        const y = Math.sin(angle) * radius

        if (i === 0) {
          memoryCtx.moveTo(x, y)
        } else {
          memoryCtx.lineTo(x, y)
        }
      }

      memoryCtx.closePath()

      memoryCtx.strokeStyle = flowConfig.colors.primary
      memoryCtx.lineWidth = 1 + intensity * 1.5
      memoryCtx.globalAlpha = 0.3 + intensity * 0.35
      memoryCtx.stroke()

      // Internal geometry changes with rotation and intensity.
      const innerRings = 5

      for (let ring = 1; ring <= innerRings; ring++) {
        const ringRadius = baseRadius * (
          0.15 + ring * 0.13
        )

        memoryCtx.beginPath()

        for (let i = 0; i <= vertices; i++) {
          const angle = (i / vertices) * Math.PI * 2

          const deformation =
            Math.sin(angle * (3 + ring) + time + ring) *
            intensity * 16

          const radius = ringRadius + deformation

          const x = Math.cos(angle) * radius
          const y = Math.sin(angle) * radius

          if (i === 0) {
            memoryCtx.moveTo(x, y)
          } else {
            memoryCtx.lineTo(x, y)
          }
        }

        memoryCtx.closePath()

        memoryCtx.globalAlpha =
          0.08 + intensity * 0.12

        memoryCtx.lineWidth = 0.6
        memoryCtx.stroke()
      }

      memoryCtx.restore()
      memoryCtx.globalAlpha = 1
    }

    const draw = () => {
      const input = movementRef.current

      const values = {
        speed: input?.speed ?? 0,
        intensity: input?.intensity ?? 0,
        rotation: input?.rotation ?? 0,
        stillness: input?.stillness ?? 1,
        rhythm: input?.rhythm ?? 0,
      }

      const movementEnergy =
        values.speed * 0.35 +
        values.intensity * 0.35 +
        values.rotation * 0.30

      // Previous structural states remain faintly visible.
      memoryCtx.fillStyle = 'rgba(16, 16, 16, 0.025)'
      memoryCtx.fillRect(0, 0, width, height)

      // The structure is redrawn as the gesture changes.
      if (frame % 2 === 0) {
        drawStructure(values)
      }

      ctx.fillStyle = flowConfig.colors.background
      ctx.fillRect(0, 0, width, height)

      ctx.drawImage(
        memoryCanvas,
        0,
        0,
        width,
        height
      )

      // A small central point anchors the structure.
      ctx.beginPath()
      ctx.arc(
        width / 2,
        height / 2,
        2 + movementEnergy * 3,
        0,
        Math.PI * 2
      )

      ctx.fillStyle = flowConfig.colors.primary
      ctx.globalAlpha = 0.35 + movementEnergy * 0.4
      ctx.fill()
      ctx.globalAlpha = 1

      time +=
        0.004 +
        values.speed * 0.018 +
        values.intensity * 0.012

      frame += 1

      animationFrame = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      cancelAnimationFrame(animationFrame)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="flow-renderer"
    />
  )
}

export default TransformationRenderer
