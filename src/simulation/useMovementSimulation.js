
import { useEffect, useState } from 'react'
import { getSimulatedSensorData } from './movementSimulator'
import { createMovementInterpreter } from '../interpreter/movementInterpreter'
import { createGestureTracker } from '../interpreter/gestureTracker'

export function useMovementSimulation(scenario = 'flow') {
  const [movement, setMovement] = useState(null)

  useEffect(() => {
    const interpreter = createMovementInterpreter()

    const tracker = createGestureTracker({
      sensitivity: 1,
      smoothing: 0.18,
      movementThreshold: 0.002,
    })

    const startTime = performance.now()

    let trajectory = []
    let strokeId = 0
    let wasMoving = false

    setMovement(null)

    const interval = window.setInterval(() => {
      const elapsed = (performance.now() - startTime) / 1000

      const sensorData = getSimulatedSensorData(
        elapsed,
        scenario
      )

      const interpretedMovement = interpreter(sensorData)

      const gesture = tracker.update(sensorData)

      if (!gesture) return

      const isMoving =
        interpretedMovement.speed > 0.025 ||
        interpretedMovement.intensity > 0.025 ||
        interpretedMovement.rotation > 0.025

      if (isMoving && !wasMoving) {
        strokeId += 1
      }

      wasMoving = isMoving

      if (isMoving) {
        trajectory.push({
          x: gesture.x,
          y: gesture.y,
          timestamp: sensorData.timestamp,
          strokeId,
        })

        if (trajectory.length > 3000) {
          trajectory.shift()
        }
      }

      setMovement({
        ...interpretedMovement,
        gesture,
        trajectory: {
          points: [...trajectory],
          current: {
            x: gesture.x,
            y: gesture.y,
          },
        },
        sensorData,
      })
    }, 50)

    return () => {
      window.clearInterval(interval)
      tracker.reset()
    }
  }, [scenario])

  return movement
}
