
import { useEffect, useRef } from 'react'
import { flowConfig } from './flow'

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, value))

// ------------------------------------------
// INDIVIDUAL LINE PERSONALITIES
// ------------------------------------------

function getLinePersonality(index) {
  return {
    frequency: 0.7 + Math.abs(Math.sin(index * 12.3)) * 1.1,
    amplitude: 0.55 + Math.abs(Math.cos(index * 7.8)) * 0.8,
    phase: index * 0.73,
    curvature: 0.4 + Math.abs(Math.sin(index * 3.4)) * 1.2,
    drift: Math.sin(index * 5.2) * 0.7,
    tension: 0.5 + Math.abs(Math.cos(index * 2.6)) * 0.9,
    thickness: 0.65 + Math.abs(Math.sin(index * 4.1)) * 1.1,
    persistence: 0.5 + Math.abs(Math.cos(index * 8.2)) * 0.5,
  }
}

function FlowRenderer({ movement }) {
  const canvasRef = useRef(null)
  const movementRef = useRef(movement)

  useEffect(() => {
    movementRef.current = movement
  }, [movement])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    // Independent visual memory layers.
    const heatCanvas = document.createElement('canvas')
    const heatCtx = heatCanvas.getContext('2d')

    const ephemeralCanvas = document.createElement('canvas')
    const ephemeralCtx = ephemeralCanvas.getContext('2d')

    const persistentCanvas = document.createElement('canvas')
    const persistentCtx = persistentCanvas.getContext('2d')

    const transformCanvas = document.createElement('canvas')
    const transformCtx = transformCanvas.getContext('2d')

    let width = 0
    let height = 0
    let dpr = 1

    let animationFrame
    let time = 0
    let frame = 0

    let lastHeatTimestamp = null

    let current = {
      speed: 0,
      intensity: 0,
      rotation: 0,
      stillness: 1,
      rhythm: 0,
    }

    let heatPosition = {
      x: 0.5,
      y: 0.5,
    }

    // ------------------------------------------
    // CANVAS SETUP
    // ------------------------------------------

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect()

      width = rect.width
      height = rect.height
      dpr = window.devicePixelRatio || 1

      const pixelWidth = Math.max(1, Math.floor(width * dpr))
      const pixelHeight = Math.max(1, Math.floor(height * dpr))

      const layers = [
        canvas,
        heatCanvas,
        ephemeralCanvas,
        persistentCanvas,
        transformCanvas,
      ]

      layers.forEach((layer) => {
        layer.width = pixelWidth
        layer.height = pixelHeight
      })

      ;[
        ctx,
        heatCtx,
        ephemeralCtx,
        persistentCtx,
        transformCtx,
      ].forEach((context) => {
        context.setTransform(dpr, 0, 0, dpr, 0, 0)
      })
    }

    resizeCanvas()
    window.addEventListener('resize', resizeCanvas)

    // ------------------------------------------
    // ABSTRACT GESTURE POSITION
    // ------------------------------------------

    const updateHeatPosition = (sensorData) => {
      if (!sensorData) return

      const acceleration = sensorData.accelerometer
      const gyro = sensorData.gyroscope

      const targetX =
        0.5 +
        acceleration.x * 0.22 +
        (gyro.y / 220) * 0.18

      const targetY =
        0.5 -
        acceleration.y * 0.22 -
        (gyro.x / 220) * 0.18

      const boundedX = clamp(targetX, 0.08, 0.92)
      const boundedY = clamp(targetY, 0.08, 0.92)

      heatPosition.x +=
        (boundedX - heatPosition.x) * 0.12

      heatPosition.y +=
        (boundedY - heatPosition.y) * 0.12
    }

    // ------------------------------------------
    // HEATMAP MEMORY
    // ------------------------------------------

    const drawHeat = (values, sensorData) => {
      const {
        speed,
        intensity,
        rotation,
        stillness,
      } = values

      // Heat fades slowly during stillness
      // and more quickly during active movement.
      const fade =
        0.004 + (1 - stillness) * 0.018

      heatCtx.fillStyle =
        `rgba(16, 16, 16, ${fade})`

      heatCtx.fillRect(0, 0, width, height)

      if (!sensorData) return

      // Do not deposit the same sensor sample repeatedly
      // across multiple animation frames.
      const timestamp = sensorData.timestamp

      if (timestamp === lastHeatTimestamp) return

      lastHeatTimestamp = timestamp

      // Update the abstract position only with new data.
      updateHeatPosition(sensorData)

      // Movement energy determines whether new heat is deposited.
      const movementEnergy =
        speed * 0.35 +
        intensity * 0.35 +
        rotation * 0.30

      // Stillness preserves existing heat without adding more.
      if (movementEnergy < 0.025) return

      const x = heatPosition.x * width
      const y = heatPosition.y * height

      // Fast gestures create elongated traces.
      // Slow gestures create more localized concentrations.
      const radius =
        24 + intensity * 55 + speed * 35

      const elongation =
        1 + speed * 1.8

      const angle = Math.atan2(
        sensorData.gyroscope.y,
        sensorData.gyroscope.x
      )

      heatCtx.save()

      heatCtx.translate(x, y)
      heatCtx.rotate(angle)
      heatCtx.scale(elongation, 1)

      const gradient = heatCtx.createRadialGradient(
        0, 0, 0,
        0, 0, radius
      )

      const deposit =
        0.045 +
        speed * 0.10 +
        intensity * 0.20

      gradient.addColorStop(
        0,
        `rgba(12, 183, 242, ${deposit})`
      )

      gradient.addColorStop(
        0.35,
        `rgba(12, 120, 220, ${deposit * 0.65})`
      )

      gradient.addColorStop(
        0.7,
        `rgba(12, 90, 180, ${deposit * 0.25})`
      )

      gradient.addColorStop(
        1,
        'rgba(12, 90, 180, 0)'
      )

      heatCtx.globalCompositeOperation = 'lighter'
      heatCtx.fillStyle = gradient

      heatCtx.beginPath()
      heatCtx.arc(0, 0, radius, 0, Math.PI * 2)
      heatCtx.fill()

      heatCtx.restore()
      heatCtx.globalCompositeOperation = 'source-over'
    }

    // ------------------------------------------
    // FLOW LINE PERSONALITIES
    // ------------------------------------------

    const drawFlowLines = (
      target,
      values,
      options = {}
    ) => {
      const {
        persistent = false,
        offset = 0,
      } = options

      const {
        speed,
        intensity,
        rotation,
        stillness,
        rhythm,
      } = values

      const movement = 1 - stillness

      const traceCount = persistent
        ? 18
        : flowConfig.behavior.traceCount

      const centerY = height / 2

      for (let i = 0; i < traceCount; i++) {
        const index = i + offset
        const personality = getLinePersonality(index)

        const individualSpeed =
          speed * personality.frequency

        const individualIntensity =
          intensity * personality.tension

        const individualRotation =
          rotation * personality.curvature

        const individualRhythm =
          rhythm * personality.drift

        const tension =
          personality.tension * intensity

        const amplitude =
          (8 + movement * 35 + tension * 30) *
          personality.amplitude

        const fluidity =
          0.5 +
          speed * 0.7 +
          (1 - intensity) * 0.3

        const lineOffset =
          (i - traceCount / 2) *
          (3 + movement * 4) *
          personality.curvature

        target.beginPath()

        for (let x = 0; x <= width; x += 4) {
          const progress = x / Math.max(width, 1)

          const waveA =
            Math.sin(
              progress * 7 * personality.frequency +
              personality.phase +
              time * (0.2 + individualSpeed)
            ) * amplitude

          const waveB =
            Math.cos(
              progress * 4 * personality.curvature +
              personality.phase * 0.7 -
              time * 0.35
            ) * amplitude * 0.45

          const deformation =
            Math.sin(
              progress * 12 +
              time * personality.frequency +
              personality.phase
            ) *
            individualIntensity *
            35

          const torsion =
            Math.sin(
              progress * 5 +
              time * 0.3 +
              personality.phase
            ) *
            individualRotation *
            42

          const pulse =
            Math.sin(
              time * 2.5 +
              personality.phase
            ) *
            individualRhythm *
            20

          const residual =
            Math.sin(
              progress * 3 +
              personality.phase
            ) *
            stillness *
            5

          const stretch =
            Math.sin(
              progress * 6 +
              personality.phase +
              time * 0.15
            ) *
            speed *
            personality.tension *
            24

          const drift =
            Math.sin(
              time * 0.18 +
              personality.phase
            ) *
            personality.drift *
            12

          const y =
            centerY +
            waveA * fluidity +
            waveB +
            deformation +
            torsion +
            pulse +
            residual +
            stretch +
            drift +
            lineOffset

          if (x === 0) {
            target.moveTo(x, y)
          } else {
            target.lineTo(x, y)
          }
        }

        target.strokeStyle = flowConfig.colors.primary

        target.lineWidth = persistent
          ? 0.45 + personality.thickness * 0.65
          : 0.55 +
            personality.thickness * 0.65 +
            intensity * 0.35

        const baseOpacity = persistent
          ? 0.10 + intensity * 0.13
          : 0.18 + movement * 0.20

        target.globalAlpha =
          baseOpacity * personality.persistence

        target.stroke()
      }

      target.globalAlpha = 1
    }

    // ------------------------------------------
    // STRUCTURAL MEMORY
    // ------------------------------------------

    const transformMemory = (intensity, rotation) => {
      transformCtx.clearRect(0, 0, width, height)

      transformCtx.drawImage(
        persistentCanvas,
        0,
        0,
        width,
        height
      )

      persistentCtx.clearRect(0, 0, width, height)

      persistentCtx.save()
      persistentCtx.translate(width / 2, height / 2)

      const angle = (rotation - 0.5) * 0.025
      const scale = 1 + intensity * 0.012

      persistentCtx.rotate(angle)
      persistentCtx.scale(scale, scale)
      persistentCtx.globalAlpha = 0.96

      persistentCtx.drawImage(
        transformCanvas,
        -width / 2,
        -height / 2,
        width,
        height
      )

      persistentCtx.restore()
      persistentCtx.globalAlpha = 1
    }

    // ------------------------------------------
    // MAIN RENDER LOOP
    // ------------------------------------------

    const draw = () => {
      const input = movementRef.current

      const targets = {
        speed: input?.speed ?? 0,
        intensity: input?.intensity ?? 0,
        rotation: input?.rotation ?? 0,
        stillness: input?.stillness ?? 1,
        rhythm: input?.rhythm ?? 0,
      }

      Object.keys(current).forEach((key) => {
        current[key] +=
          (targets[key] - current[key]) * 0.035
      })

      const {
        speed,
        intensity,
        rotation,
        stillness,
        rhythm,
      } = current

      const movementEnergy =
        speed * 0.35 +
        intensity * 0.35 +
        rotation * 0.30

      const sensorData = input?.sensorData

      // 1. HEATMAP
      drawHeat(current, sensorData)

      // 2. EPHEMERAL MEMORY
      ephemeralCtx.fillStyle =
        `rgba(16, 16, 16, ${0.035 + stillness * 0.035})`

      ephemeralCtx.fillRect(0, 0, width, height)

      // 3. PERSISTENT MEMORY
      if (
        frame % 4 === 0 &&
        movementEnergy > 0.055
      ) {
        drawFlowLines(
          persistentCtx,
          current,
          {
            persistent: true,
            offset: frame * 0.015,
          }
        )
      }

      // 4. STRUCTURAL MEMORY
      if (
        frame > 0 &&
        frame % 100 === 0 &&
        (intensity > 0.35 || rotation > 0.45)
      ) {
        transformMemory(intensity, rotation)
      }

      // 5. RECENT TRACES
      if (movementEnergy > 0.025) {
        drawFlowLines(
          ephemeralCtx,
          current,
          {
            offset: frame * 0.02,
          }
        )
      }

      // 6. FINAL COMPOSITION
      ctx.fillStyle = flowConfig.colors.background
      ctx.fillRect(0, 0, width, height)

      // Heatmap behind the lines.
      ctx.drawImage(heatCanvas, 0, 0, width, height)

      // Persistent traces.
      ctx.drawImage(
        persistentCanvas,
        0,
        0,
        width,
        height
      )

      // Recent traces.
      ctx.drawImage(
        ephemeralCanvas,
        0,
        0,
        width,
        height
      )

      // 7. TEMPORAL EVOLUTION
      const temporalSpeed =
        0.003 +
        speed * 0.012 +
        intensity * 0.008 +
        rhythm * 0.004

      time += temporalSpeed * (1 - stillness * 0.85)

      frame += 1

      animationFrame = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      cancelAnimationFrame(animationFrame)
      window.removeEventListener('resize', resizeCanvas)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="flow-renderer"
    />
  )
}

export default FlowRenderer
