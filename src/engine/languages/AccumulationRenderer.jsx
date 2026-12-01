
import { useEffect, useRef } from 'react'
import { flowConfig } from './flow'

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, value))

function AccumulationRenderer({ movement }) {
  const canvasRef = useRef(null)
  const movementRef = useRef(movement)

  useEffect(() => {
    movementRef.current = movement
  }, [movement])

  useEffect(() => {
    const canvas = canvasRef.current

    if (!canvas) return

    const ctx = canvas.getContext('2d')

    if (!ctx) return

    const memoryCanvas = document.createElement('canvas')
    const memoryCtx = memoryCanvas.getContext('2d')

    if (!memoryCtx) return

    let width = 0
    let height = 0
    let dpr = 1
    let animationFrame
    let frame = 0
    let time = 0
    let lastTimestamp = null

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

    const depositStructure = (values, sensorData) => {
      const {
        speed,
        intensity,
        rotation,
        rhythm,
      } = values

      const gyro = sensorData?.gyroscope ?? {
        x: 0,
        y: 0,
        z: 0,
      }

      const x = width * clamp(
        0.5 + gyro.y / 500,
        0.12,
        0.88
      )

      const y = height * clamp(
        0.5 - gyro.x / 500,
        0.12,
        0.88
      )

      const baseRadius =
        22 + intensity * 75 + speed * 35

      const layers = 3 + Math.floor(rhythm * 7)

      memoryCtx.save()
      memoryCtx.translate(x, y)

      memoryCtx.globalCompositeOperation = 'lighter'

      for (let layer = 0; layer < layers; layer++) {
        const radius = baseRadius * (
          0.55 + layer * 0.22
        )

        const points = 48
        const phase = time * 0.3 + layer * 0.5

        memoryCtx.beginPath()

        for (let i = 0; i <= points; i++) {
          const angle = (i / points) * Math.PI * 2

          const distortion =
            Math.sin(angle * 3 + phase) * intensity * 12 +
            Math.cos(angle * 5 - phase) * rotation * 10 +
            Math.sin(angle * 2 + time) * speed * 8

          const radiusAtPoint = radius + distortion

          const px = Math.cos(angle) * radiusAtPoint
          const py = Math.sin(angle) * radiusAtPoint * 0.72

          if (i === 0) {
            memoryCtx.moveTo(px, py)
          } else {
            memoryCtx.lineTo(px, py)
          }
        }

        memoryCtx.closePath()

        memoryCtx.strokeStyle = flowConfig.colors.primary
        memoryCtx.lineWidth = 0.5 + intensity * 0.8

        memoryCtx.globalAlpha =
          0.035 + intensity * 0.045 + rhythm * 0.025

        memoryCtx.stroke()
      }

      memoryCtx.restore()

      memoryCtx.globalAlpha = 1
      memoryCtx.globalCompositeOperation = 'source-over'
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

      const sensorData = input?.sensorData

      const movementEnergy =
        values.speed * 0.35 +
        values.intensity * 0.35 +
        values.rotation * 0.30

      // Slowly fade the accumulated visual memory.
      memoryCtx.fillStyle = 'rgba(16, 16, 16, 0.003)'
      memoryCtx.fillRect(0, 0, width, height)

      // Process each sensor sample only once.
      const timestamp = sensorData?.timestamp

      if (
        timestamp !== undefined &&
        timestamp !== lastTimestamp
      ) {
        lastTimestamp = timestamp

        if (movementEnergy > 0.025) {
          depositStructure(values, sensorData)
        }
      }

      // Background.
      ctx.fillStyle = flowConfig.colors.background
      ctx.fillRect(0, 0, width, height)

      // Accumulated composition.
      ctx.drawImage(
        memoryCanvas,
        0,
        0,
        width,
        height
      )

      // Subtle central pulse during rhythmic movement.
      if (values.rhythm > 0.4) {
        const pulse =
          1 + Math.sin(time * 2.5) * values.rhythm * 0.08

        ctx.beginPath()

        ctx.arc(
          width / 2,
          height / 2,
          4 * pulse,
          0,
          Math.PI * 2
        )

        ctx.fillStyle = flowConfig.colors.primary
        ctx.globalAlpha = values.rhythm * 0.4
        ctx.fill()
        ctx.globalAlpha = 1
      }

      time += 0.01 + values.speed * 0.02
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

export default AccumulationRenderer
