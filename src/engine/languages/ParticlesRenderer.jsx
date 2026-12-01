
import { useEffect, useRef } from 'react'
import { flowConfig } from './flow'

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, value))

function ParticlesRenderer({ movement }) {
  const canvasRef = useRef(null)
  const movementRef = useRef(movement)

  useEffect(() => {
    movementRef.current = movement
  }, [movement])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    let width = 0
    let height = 0
    let dpr = 1
    let animationFrame
    let time = 0
    let frame = 0

    const particles = []

    const resize = () => {
      const rect = canvas.getBoundingClientRect()

      width = rect.width
      height = rect.height
      dpr = window.devicePixelRatio || 1

      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = flowConfig.colors.background
      ctx.fillRect(0, 0, width, height)
    }

    resize()
    window.addEventListener('resize', resize)

    const createParticle = (values, sensorData) => {
      const gyro = sensorData?.gyroscope ?? {
        x: 0,
        y: 0,
        z: 0,
      }

      const x = width * (
        0.5 + clamp(gyro.y / 220, -0.35, 0.35)
      )

      const y = height * (
        0.5 - clamp(gyro.x / 220, -0.35, 0.35)
      )

      const angle =
        Math.atan2(gyro.y, gyro.x) +
        (Math.random() - 0.5) * 1.8

      const force = 0.4 + values.intensity * 3

      return {
        x: x + (Math.random() - 0.5) * 50,
        y: y + (Math.random() - 0.5) * 50,
        vx: Math.cos(angle) * force,
        vy: Math.sin(angle) * force,
        size: 0.8 + Math.random() * 2.5,
        life: 0,
        maxLife: 100 + Math.random() * 180,
        phase: Math.random() * Math.PI * 2,
      }
    }

    const draw = () => {
      const input = movementRef.current

      const speed = input?.speed ?? 0
      const intensity = input?.intensity ?? 0
      const rotation = input?.rotation ?? 0
      const stillness = input?.stillness ?? 1
      const rhythm = input?.rhythm ?? 0
      const sensorData = input?.sensorData

      const movementEnergy =
        speed * 0.35 +
        intensity * 0.35 +
        rotation * 0.30

      // The background slowly erases old particles.
      ctx.fillStyle = `rgba(16, 16, 16, ${
        0.045 + stillness * 0.012
      })`

      ctx.fillRect(0, 0, width, height)

      // Movement generates new particles.
      if (movementEnergy > 0.025) {
        const amount = Math.ceil(
          1 + intensity * 5 + rhythm * 3
        )

        for (let i = 0; i < amount; i++) {
          if (particles.length < 650) {
            particles.push(
              createParticle(
                { intensity },
                sensorData
              )
            )
          }
        }
      }

      const gyro = sensorData?.gyroscope

      const rotationalForce = gyro
        ? clamp(
            Math.sqrt(gyro.x ** 2 + gyro.y ** 2) / 220,
            0,
            1
          )
        : 0

      for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i]

        particle.life += 1

        const progress = particle.life / particle.maxLife
        const opacity = Math.max(0, 1 - progress)

        // Rotation changes the trajectory.
        const turn = rotationalForce * 0.035

        const oldVx = particle.vx

        particle.vx +=
          -particle.vy * turn +
          Math.sin(time + particle.phase) * 0.012

        particle.vy +=
          oldVx * turn +
          Math.cos(time + particle.phase) * 0.012

        // Particles slowly lose energy.
        particle.vx *= 0.995
        particle.vy *= 0.995

        // Quietness allows a slow floating behavior.
        const drift = 0.12 + (1 - stillness) * 0.3

        particle.x += particle.vx * drift
        particle.y += particle.vy * drift

        ctx.beginPath()
        ctx.arc(
          particle.x,
          particle.y,
          particle.size * (0.7 + intensity * 0.5),
          0,
          Math.PI * 2
        )

        ctx.fillStyle = flowConfig.colors.primary
        ctx.globalAlpha = opacity * 0.8
        ctx.fill()

        if (
          progress >= 1 ||
          particle.x < -40 ||
          particle.x > width + 40 ||
          particle.y < -40 ||
          particle.y > height + 40
        ) {
          particles.splice(i, 1)
        }
      }

      ctx.globalAlpha = 1

      // A subtle pulse appears when rhythm is detected.
      if (rhythm > 0.35) {
        const pulse = 0.5 + Math.sin(time * 3) * 0.5

        ctx.beginPath()
        ctx.arc(
          width / 2,
          height / 2,
          12 + pulse * 20,
          0,
          Math.PI * 2
        )

        ctx.strokeStyle = flowConfig.colors.primary
        ctx.globalAlpha = rhythm * 0.16
        ctx.lineWidth = 0.8
        ctx.stroke()
        ctx.globalAlpha = 1
      }

      time += 0.015 + speed * 0.025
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

export default ParticlesRenderer
