
import { useEffect, useRef } from 'react'

import {
  generateColorProfile,
  getBranchColor,
} from '../engine/colorEngine'

import {
  saveCompositions,
  loadCompositions,
} from '../storage/compositionStorage'

const TAU = Math.PI * 2

// Ritmo de crecimiento.
const GROWTH_INTERVAL = 90

// Evolución cromática completa: 9 minutos.
const PALETTE_DURATION = 9 * 60 * 1000

const clamp = (value, min = 0, max = 1) =>
  Math.max(min, Math.min(max, value ?? 0))

const randomBetween = (min, max) =>
  min + Math.random() * (max - min)

function angleDifference(from, to) {
  return Math.atan2(
    Math.sin(to - from),
    Math.cos(to - from)
  )
}

function getStyle(movement) {
  return {
    speed: clamp(movement?.speed),
    intensity: clamp(movement?.intensity),
    rotation: clamp(movement?.rotation),
    rhythm: clamp(movement?.rhythm),
    stillness: clamp(movement?.stillness),
  }
}

function createPersonality(parent = null) {
  if (!parent) {
    return {
      curvature: randomBetween(0.6, 1.4),
      irregularity: randomBetween(0.7, 1.3),
      fluidity: randomBetween(0.8, 1.2),
      thickness: randomBetween(0.85, 1.15),
    }
  }

  return {
    curvature: clamp(
      parent.curvature + randomBetween(-0.12, 0.12),
      0.3,
      1.8
    ),
    irregularity: clamp(
      parent.irregularity + randomBetween(-0.15, 0.15),
      0.3,
      1.8
    ),
    fluidity: clamp(
      parent.fluidity + randomBetween(-0.1, 0.1),
      0.5,
      1.5
    ),
    thickness: clamp(
      parent.thickness * randomBetween(0.88, 1.08),
      0.4,
      1.4
    ),
  }
}

function createInitialRoots(style, paletteProgress = 0) {
  const count = 6 + Math.round(style.rhythm * 4)

  return Array.from({ length: count }, (_, index) => {
    const id = `root-${index}`

    const seed = Math.floor(
      Math.random() * 2147483647
    )

    const colorProfile = generateColorProfile(
      style,
      seed,
      paletteProgress
    )

    return {
      id,
      parentId: null,
      rootId: id,

      x: 0.5,
      y: 0.5,

      angle:
        (TAU * index) / count +
        randomBetween(-0.06, 0.06),

      depth: 0,
      steps: 0,

      seed,
      colorProfile,
      personality: createPersonality(),
    }
  })
}

function createChildColor(parentProfile, depth) {
  const color = getBranchColor(
    parentProfile,
    { depth }
  )

  return {
    ...parentProfile,
    primary: color,
  }
}

function growTip(
  tip,
  direction,
  style,
  width,
  height,
  paletteProgress
) {
  const personality = tip.personality

  // Cada nuevo segmento recibe el color de la etapa actual.
  const colorProfile = generateColorProfile(
    style,
    tip.seed + tip.steps * 0.37 + tip.depth * 17.3,
    paletteProgress
  )

  const steering = angleDifference(
    tip.angle,
    direction
  )

  const nextAngle =
    tip.angle +
    steering *
      (0.025 + style.speed * 0.12) *
      personality.fluidity +
    randomBetween(-1, 1) *
      (0.025 + style.intensity * 0.16) *
      personality.irregularity +
    style.rotation * 0.018

  const depthScale = Math.max(
    0.3,
    1 - tip.depth * 0.12
  )

  const stepLength =
    (
      1.5 +
      style.speed * 4 +
      style.intensity * 2 +
      style.rotation * 1.2
    ) *
    depthScale *
    personality.fluidity

  const start = {
    x: tip.x,
    y: tip.y,
  }

  const end = {
    x: tip.x + (Math.cos(nextAngle) * stepLength) / width,
    y: tip.y + (Math.sin(nextAngle) * stepLength) / height,
  }

  const dx = (end.x - start.x) * width
  const dy = (end.y - start.y) * height

  const distance = Math.hypot(dx, dy)

  const normalX = distance > 0 ? -dy / distance : 0
  const normalY = distance > 0 ? dx / distance : 0

  const bend =
    randomBetween(-1, 1) *
    (
      1.5 +
      style.rotation * 10 +
      style.intensity * 4
    ) *
    personality.curvature

  const control = {
    x: (start.x + end.x) / 2 + (normalX * bend) / width,
    y: (start.y + end.y) / 2 + (normalY * bend) / height,
  }

  const segment = {
    id: `${tip.id}-segment-${tip.steps}`,

    branchId: tip.id,
    parentId: tip.parentId,
    rootId: tip.rootId,

    depth: tip.depth,

    points: [
      start,
      control,
      end,
    ],

    angle: nextAngle,
    length: distance,

    curvature: personality.curvature,
    irregularity: personality.irregularity,

    thickness: Math.max(
      0.45,
      (2.2 - tip.depth * 0.3 + style.intensity * 0.6) *
      personality.thickness
    ),

    opacity: Math.max(
      0.2,
      0.9 - tip.depth * 0.12
    ),

    color: getBranchColor(
      colorProfile,
      { depth: tip.depth }
    ),

    colorProfile,
    personality: { ...personality },
  }

  tip.x = end.x
  tip.y = end.y
  tip.angle = nextAngle
  tip.steps += 1

  return segment
}

function drawBranch(ctx, segment, width, height) {
  const [start, control, end] = segment.points

  ctx.beginPath()

  ctx.moveTo(
    start.x * width,
    start.y * height
  )

  ctx.quadraticCurveTo(
    control.x * width,
    control.y * height,
    end.x * width,
    end.y * height
  )

  ctx.strokeStyle = segment.color
  ctx.lineWidth = segment.thickness
  ctx.globalAlpha = segment.opacity
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  ctx.stroke()

  ctx.globalAlpha = 1
}

function CompositionRenderer({ movement }) {
  const containerRef = useRef(null)
  const canvasRef = useRef(null)

  const movementRef = useRef(null)
  const movementReceivedAtRef = useRef(0)

  const segmentsRef = useRef([])
  const tipsRef = useRef([])

  const initializedRef = useRef(false)

  const animationRef = useRef(null)
  const lastGrowthRef = useRef(0)
  const lastSaveRef = useRef(0)

  const restoredRef = useRef(false)

  // Usa el mismo reloj que requestAnimationFrame.
  const sessionStartedAtRef = useRef(performance.now())

  const sizeRef = useRef({
    width: 0,
    height: 0,
  })

  // Guardar la composición completa.
  const saveSnapshot = () => {
    const snapshot = {
      id: 'bodytrace-live',
      segments: segmentsRef.current,
      tips: tipsRef.current,
      initialized: initializedRef.current,
      updatedAt: Date.now(),
    }

    saveCompositions([snapshot])
  }

  // Exportar composición como PNG.
  const exportComposition = () => {
    const { width, height } = sizeRef.current

    if (!width || !height) return

    const exportCanvas = document.createElement('canvas')

    const scale = 2

    exportCanvas.width = Math.round(width * scale)
    exportCanvas.height = Math.round(height * scale)

    const ctx = exportCanvas.getContext('2d')

    if (!ctx) return

    ctx.scale(scale, scale)

    ctx.fillStyle = '#101010'
    ctx.fillRect(0, 0, width, height)

    segmentsRef.current.forEach((segment) => {
      drawBranch(ctx, segment, width, height)
    })

    // El núcleo solo aparece si existe una composición.
    if (initializedRef.current) {
      ctx.save()

      ctx.globalAlpha = 0.95
      ctx.fillStyle = '#16D9F5'
      ctx.shadowBlur = 14
      ctx.shadowColor = '#087CF5'

      ctx.beginPath()
      ctx.arc(width / 2, height / 2, 2.5, 0, TAU)
      ctx.fill()

      ctx.restore()
    }

    const link = document.createElement('a')

    link.download = `BODYTRACE-${Date.now()}.png`
    link.href = exportCanvas.toDataURL('image/png')

    link.click()
  }

  // Limpiar composición sin desconectar el hardware.
  const clearCanvas = () => {
    segmentsRef.current = []
    tipsRef.current = []

    initializedRef.current = false

    lastGrowthRef.current = 0
    lastSaveRef.current = 0

    const canvas = canvasRef.current

    if (canvas) {
      const { width, height } = sizeRef.current
      const ctx = canvas.getContext('2d')

      if (ctx) {
        ctx.clearRect(0, 0, width, height)
      }
    }

    // Guardar también el estado vacío.
    saveSnapshot()
  }

  // Actualizar movimiento recibido.
  useEffect(() => {
    movementRef.current = movement

    movementReceivedAtRef.current = movement
      ? performance.now()
      : 0
  }, [movement])

  // Redibujar toda la memoria visual.
  const redraw = () => {
    const canvas = canvasRef.current

    if (!canvas) return

    const { width, height } = sizeRef.current

    if (!width || !height) return

    const ctx = canvas.getContext('2d')

    ctx.clearRect(0, 0, width, height)

    segmentsRef.current.forEach((segment) => {
      drawBranch(ctx, segment, width, height)
    })

    // No mostrar núcleo cuando el lienzo está vacío.
    if (initializedRef.current) {
      ctx.save()

      ctx.fillStyle = '#16D9F5'
      ctx.shadowBlur = 14
      ctx.shadowColor = '#087CF5'

      ctx.beginPath()
      ctx.arc(width / 2, height / 2, 2.5, 0, TAU)
      ctx.fill()

      ctx.restore()
    }
  }

  // Recuperar composición guardada.
  useEffect(() => {
    const savedCompositions = loadCompositions()

    if (savedCompositions.length > 0) {
      const saved = savedCompositions[0]

      if (saved && Array.isArray(saved.segments)) {
        segmentsRef.current = saved.segments

        tipsRef.current = Array.isArray(saved.tips)
          ? saved.tips
          : []

        initializedRef.current = Boolean(
          saved.initialized
        )
      }
    }

    restoredRef.current = true

    redraw()
  }, [])

  // Configurar canvas y redimensionamiento.
  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current

    if (!container || !canvas) return

    const resize = () => {
      const rect = container.getBoundingClientRect()

      const pixelRatio = window.devicePixelRatio || 1

      sizeRef.current = {
        width: rect.width,
        height: rect.height,
      }

      canvas.width = Math.round(
        rect.width * pixelRatio
      )

      canvas.height = Math.round(
        rect.height * pixelRatio
      )

      const ctx = canvas.getContext('2d')

      ctx.setTransform(
        pixelRatio,
        0,
        0,
        pixelRatio,
        0,
        0
      )

      redraw()
    }

    const observer = new ResizeObserver(resize)

    observer.observe(container)

    resize()

    return () => observer.disconnect()
  }, [])

  // Guardado al abandonar o recargar.
  useEffect(() => {
    const handlePageExit = () => {
      saveSnapshot()
    }

    window.addEventListener(
      'pagehide',
      handlePageExit
    )

    return () => {
      window.removeEventListener(
        'pagehide',
        handlePageExit
      )

      saveSnapshot()
    }
  }, [])

  // Motor de crecimiento continuo.
  useEffect(() => {
    let running = true

    const animate = (time) => {
      if (!running) return

      const movement = movementRef.current

      const { width, height } = sizeRef.current

      if (
        restoredRef.current &&
        movement &&
        width > 0 &&
        height > 0
      ) {
        const receivedRecently =
          time - movementReceivedAtRef.current < 250

        const raw = movement.raw ?? {}

        const active =
          receivedRecently &&
          (
            movement.rotation > 0.012 ||
            movement.speed > 0.012 ||
            movement.intensity > 0.012 ||
            (raw.angularVelocity ?? 0) > 2 ||
            (raw.accelerationChange ?? 0) > 0.3
          )

        if (active) {
          const style = getStyle(movement)

          // Evolución cromática basada en el tiempo de sesión.
          const elapsedTime =
            time - sessionStartedAtRef.current

          const paletteProgress = clamp(
            elapsedTime / PALETTE_DURATION
          )

          const gyro = movement.sensorData?.gyroscope

          const direction = gyro
            ? Math.atan2(gyro.y, gyro.x)
            : 0

          if (!initializedRef.current) {
            tipsRef.current = createInitialRoots(
              style,
              paletteProgress
            )

            initializedRef.current = true
          }

          // Intervalo de crecimiento.
          if (time - lastGrowthRef.current >= GROWTH_INTERVAL) {
            lastGrowthRef.current = time

            const ctx = canvasRef.current?.getContext('2d')

            if (ctx) {
              const newTips = []

              tipsRef.current.forEach((tip) => {
                const segment = growTip(
                  tip,
                  direction,
                  style,
                  width,
                  height,
                  paletteProgress
                )

                segmentsRef.current.push(segment)

                drawBranch(
                  ctx,
                  segment,
                  width,
                  height
                )

                const branchInterval = Math.max(
                  4,
                  9 - Math.round(style.intensity * 4)
                )

                const shouldBranch =
                  tip.depth < 5 &&
                  tip.steps % branchInterval === 0 &&
                  Math.random() <
                    0.18 + style.intensity * 0.55

                if (
                  shouldBranch &&
                  tipsRef.current.length + newTips.length < 48
                ) {
                  const spread =
                    0.3 + style.rotation * 0.7

                  const childCount =
                    style.intensity > 0.65 &&
                    Math.random() > 0.45
                      ? 2
                      : 1

                  for (let i = 0; i < childCount; i++) {
                    const childId =
                      `${tip.id}-child-${tip.steps}-${i}`

                    const depth = tip.depth + 1

                    newTips.push({
                      id: childId,

                      parentId: tip.id,
                      rootId: tip.rootId,

                      x: tip.x,
                      y: tip.y,

                      angle:
                        tip.angle +
                        (i === 0 ? -1 : 1) * spread +
                        randomBetween(-0.1, 0.1),

                      depth,
                      steps: 0,

                      seed: tip.seed,

                      colorProfile: createChildColor(
                        tip.colorProfile,
                        depth
                      ),

                      personality: createPersonality(
                        tip.personality
                      ),
                    })
                  }
                }
              })

              tipsRef.current.push(...newTips)

              if (tipsRef.current.length > 48) {
                tipsRef.current =
                  tipsRef.current.slice(-48)
              }

              // Guardado automático cada 1.5 segundos.
              if (time - lastSaveRef.current >= 1500) {
                lastSaveRef.current = time
                saveSnapshot()
              }
            }
          }
        }
      }

      animationRef.current =
        requestAnimationFrame(animate)
    }

    animationRef.current =
      requestAnimationFrame(animate)

    return () => {
      running = false

      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className="composition-renderer"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
        }}
      />

      <div
        style={{
          position: 'absolute',
          right: '20px',
          bottom: '20px',
          zIndex: 10,
          display: 'flex',
          gap: '10px',
        }}
      >
        <button
          onClick={clearCanvas}
          style={{
            padding: '12px 18px',
            border: '1px solid rgba(255, 100, 100, 0.45)',
            borderRadius: '8px',
            background: '#171010',
            color: '#FF8585',
            fontSize: '12px',
            fontWeight: '600',
            letterSpacing: '1px',
            cursor: 'pointer',
          }}
        >
          LIMPIAR LIENZO
        </button>

        <button
          onClick={exportComposition}
          style={{
            padding: '12px 18px',
            border: '1px solid rgba(22, 217, 245, 0.4)',
            borderRadius: '8px',
            background: '#101820',
            color: '#16D9F5',
            fontSize: '12px',
            fontWeight: '600',
            letterSpacing: '1px',
            cursor: 'pointer',
          }}
        >
          EXPORT PNG
        </button>
      </div>
    </div>
  )
}

export default CompositionRenderer
