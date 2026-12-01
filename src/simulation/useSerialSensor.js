
import { useCallback, useEffect, useRef, useState } from 'react'
import { createMovementInterpreter } from '../interpreter/movementInterpreter'
import { createGestureTracker } from '../interpreter/gestureTracker'

export function useSerialSensor() {
  const [movement, setMovement] = useState(null)
  const [status, setStatus] = useState('disconnected')
  const [error, setError] = useState('')

  const portRef = useRef(null)
  const readerRef = useRef(null)

  const interpreterRef = useRef(null)
  const trackerRef = useRef(null)

  const trajectoryRef = useRef([])
  const strokeIdRef = useRef(0)
  const wasMovingRef = useRef(false)

  const resetTracking = useCallback(() => {
    trajectoryRef.current = []
    strokeIdRef.current = 0
    wasMovingRef.current = false
    trackerRef.current?.reset()
  }, [])

  const disconnect = useCallback(async () => {
    const reader = readerRef.current
    const port = portRef.current

    setMovement(null)
    resetTracking()

    if (reader) {
      try {
        await reader.cancel()
      } catch {}
    } else if (port) {
      try {
        await port.close()
      } catch {}

      portRef.current = null
      setStatus('disconnected')
    }
  }, [resetTracking])

  const connect = useCallback(async () => {
    if (!('serial' in navigator)) {
      setError('Web Serial is not supported. Use Chrome or Edge.')
      setStatus('error')
      return
    }

    try {
      setError('')
      setMovement(null)
      resetTracking()
      setStatus('connecting')

      const port = await navigator.serial.requestPort()

      await port.open({
        baudRate: 115200,
      })

      portRef.current = port

      interpreterRef.current = createMovementInterpreter()

      trackerRef.current = createGestureTracker({
        sensitivity: 1,
        smoothing: 0.18,
        movementThreshold: 0.002,
      })

      const reader = port.readable.getReader()
      readerRef.current = reader

      setStatus('connected')

      const decoder = new TextDecoder()
      let buffer = ''

      const readLoop = async () => {
        try {
          while (true) {
            const { value, done } = await reader.read()

            if (done) break

            buffer += decoder.decode(value, {
              stream: true,
            })

            const lines = buffer.split('\n')
            buffer = lines.pop() ?? ''

            for (const line of lines) {
              const cleanLine = line.trim()

              if (!cleanLine.startsWith('{')) continue

              try {
                const sensorData = JSON.parse(cleanLine)

                if (
                  typeof sensorData.timestamp !== 'number' ||
                  !sensorData.accelerometer ||
                  !sensorData.gyroscope
                ) {
                  continue
                }

                const interpretedMovement =
                  interpreterRef.current(sensorData)

                const gesture =
                  trackerRef.current.update(sensorData)

                if (!gesture) continue

                const isMoving =
                  interpretedMovement.speed > 0.025 ||
                  interpretedMovement.intensity > 0.025 ||
                  interpretedMovement.rotation > 0.025

                if (isMoving && !wasMovingRef.current) {
                  strokeIdRef.current += 1
                }

                wasMovingRef.current = isMoving

                if (isMoving) {
                  trajectoryRef.current.push({
                    x: gesture.x,
                    y: gesture.y,
                    timestamp: sensorData.timestamp,
                    strokeId: strokeIdRef.current,
                  })

                  if (trajectoryRef.current.length > 3000) {
                    trajectoryRef.current.shift()
                  }
                }

                setMovement({
                  ...interpretedMovement,
                  gesture,
                  trajectory: {
                    points: [...trajectoryRef.current],
                    current: {
                      x: gesture.x,
                      y: gesture.y,
                    },
                  },
                  sensorData,
                })
              } catch {}
            }
          }
        } catch (err) {
          if (err.name !== 'AbortError') {
            setError(err.message || 'Serial connection failed.')
            setStatus('error')
          }
        } finally {
          if (readerRef.current === reader) {
            readerRef.current = null
          }

          try {
            reader.releaseLock()
          } catch {}

          if (portRef.current === port) {
            portRef.current = null

            try {
              await port.close()
            } catch {}

            setMovement(null)
            resetTracking()

            setStatus((current) =>
              current === 'error' ? 'error' : 'disconnected'
            )
          }
        }
      }

      readLoop()
    } catch (err) {
      setError(err.message || 'Could not connect to ESP32.')
      setStatus('error')
    }
  }, [resetTracking])

  useEffect(() => {
    return () => {
      const reader = readerRef.current
      const port = portRef.current

      if (reader) {
        reader.cancel().catch(() => {})
      } else if (port) {
        port.close().catch(() => {})
      }
    }
  }, [])

  return {
    movement,
    status,
    error,
    connect,
    disconnect,
  }
}
