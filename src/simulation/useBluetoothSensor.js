
import { useCallback, useEffect, useRef, useState } from 'react'
import { createMovementInterpreter } from '../interpreter/movementInterpreter'

const SERVICE_UUID = '7b8a0001-5f4e-4b2a-9c1d-123456789001'
const CHARACTERISTIC_UUID = '7b8a0002-5f4e-4b2a-9c1d-123456789001'

const initialMovement = {
  speed: 0,
  intensity: 0,
  rotation: 0,
  stillness: 1,
  rhythm: 0,
  raw: {
    accelerationMagnitude: 0,
    angularVelocity: 0,
    accelerationChange: 0,
  },
  sensorData: {
    accelerometer: { x: 0, y: 0, z: 0 },
    gyroscope: { x: 0, y: 0, z: 0 },
    timestamp: 0,
  },
}

export function useBluetoothSensor() {
  const [status, setStatus] = useState('disconnected')
  const [error, setError] = useState(null)
  const [movement, setMovement] = useState(initialMovement)

  const deviceRef = useRef(null)
  const characteristicRef = useRef(null)
  const interpreterRef = useRef(createMovementInterpreter())

  const handleNotification = useCallback((event) => {
    try {
      const dataView = event.target.value

      const bytes = new Uint8Array(
        dataView.buffer,
        dataView.byteOffset,
        dataView.byteLength
      )

      const json = new TextDecoder().decode(bytes)
      const sensorData = JSON.parse(json)

      if (
        !sensorData.accelerometer ||
        !sensorData.gyroscope ||
        typeof sensorData.timestamp !== 'number'
      ) {
        return
      }

      const { accelerometer, gyroscope, timestamp } = sensorData

      const validVectors = [
        accelerometer.x,
        accelerometer.y,
        accelerometer.z,
        gyroscope.x,
        gyroscope.y,
        gyroscope.z,
      ].every(Number.isFinite)

      if (!validVectors) return

      const interpreted = interpreterRef.current(sensorData)

      setMovement({
        ...interpreted,
        sensorData: {
          accelerometer,
          gyroscope,
          timestamp,
        },
      })
    } catch (err) {
      console.error('Error leyendo datos BLE:', err)
    }
  }, [])

  const handleDisconnect = useCallback(() => {
    characteristicRef.current = null
    setStatus('disconnected')
    setMovement(initialMovement)
  }, [])

  const connect = useCallback(async () => {
    if (!navigator.bluetooth) {
      setStatus('error')
      setError(
        'Este navegador no admite Web Bluetooth. Utiliza Chrome o Edge.'
      )
      return
    }

    try {
      setError(null)
      setStatus('connecting')

      interpreterRef.current = createMovementInterpreter()

      const device = await navigator.bluetooth.requestDevice({
        filters: [
          { name: 'BODYTRACE-ESP32' },
        ],
        optionalServices: [SERVICE_UUID],
      })

      deviceRef.current = device

      device.removeEventListener(
        'gattserverdisconnected',
        handleDisconnect
      )

      device.addEventListener(
        'gattserverdisconnected',
        handleDisconnect
      )

      const server = await device.gatt.connect()

      const service = await server.getPrimaryService(SERVICE_UUID)

      const characteristic = await service.getCharacteristic(
        CHARACTERISTIC_UUID
      )

      characteristic.addEventListener(
        'characteristicvaluechanged',
        handleNotification
      )

      characteristicRef.current = characteristic

      await characteristic.startNotifications()

      setStatus('connected')
      console.log('BODYTRACE: Bluetooth conectado')
    } catch (err) {
      console.error('Error de conexión Bluetooth:', err)

      if (deviceRef.current?.gatt?.connected) {
        deviceRef.current.gatt.disconnect()
      }

      characteristicRef.current = null

      setStatus('error')
      setError(
        err.name === 'NotFoundError'
          ? 'No se seleccionó ningún dispositivo.'
          : err.message || 'No fue posible conectar el ESP32.'
      )
    }
  }, [handleDisconnect, handleNotification])

  const disconnect = useCallback(async () => {
    const characteristic = characteristicRef.current

    if (characteristic) {
      characteristic.removeEventListener(
        'characteristicvaluechanged',
        handleNotification
      )
    }

    characteristicRef.current = null

    if (deviceRef.current?.gatt?.connected) {
      deviceRef.current.gatt.disconnect()
    }

    deviceRef.current = null

    setStatus('disconnected')
    setMovement(initialMovement)
    setError(null)
  }, [handleNotification])

  useEffect(() => {
    return () => {
      const device = deviceRef.current

      if (device?.gatt?.connected) {
        device.gatt.disconnect()
      }
    }
  }, [])

  return {
    status,
    error,
    movement,
    connect,
    disconnect,
  }
}
