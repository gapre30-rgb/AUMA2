const wave = (time, frequency, phase = 0) =>
  Math.sin(time * frequency + phase)

export function getSimulatedSensorData(time, scenario = 'flow') {
  let acceleration = { x: 0, y: 0, z: 1 }
  let gyroscope = { x: 0, y: 0, z: 0 }

  if (scenario === 'still') {
    acceleration = {
      x: 0.008 * wave(time, 0.7),
      y: 0.006 * wave(time, 0.5, 1),
      z: 1 + 0.004 * wave(time, 0.4),
    }

    gyroscope = {
      x: 0.5 * wave(time, 0.3),
      y: 0.4 * wave(time, 0.2),
      z: 0.3 * wave(time, 0.25),
    }
  }

  if (scenario === 'flow') {
    acceleration = {
      x: 0.2 * wave(time, 1.1),
      y: 0.15 * wave(time, 0.8, 1),
      z: 1 + 0.08 * wave(time, 0.6),
    }

    gyroscope = {
      x: 35 * wave(time, 0.7),
      y: 24 * wave(time, 0.9, 1),
      z: 30 * wave(time, 0.5, 2),
    }
  }

  if (scenario === 'intense') {
    acceleration = {
      x: 0.75 * wave(time, 3),
      y: 0.6 * wave(time, 2.5, 1),
      z: 1 + 0.4 * wave(time, 2),
    }

    gyroscope = {
      x: 100 * wave(time, 2.5),
      y: 85 * wave(time, 3, 1),
      z: 120 * wave(time, 2, 2),
    }
  }

  if (scenario === 'rhythmic') {
    const pulse = Math.sin(time * 2.5)

    acceleration = {
      x: 0.35 * pulse,
      y: 0.18 * wave(time, 5),
      z: 1 + 0.15 * pulse,
    }

    gyroscope = {
      x: 48 * pulse,
      y: 20 * wave(time, 5),
      z: 35 * pulse,
    }
  }

  return {
    timestamp: time * 1000,
    accelerometer: acceleration,
    gyroscope,
  }
}