const clamp = (value, min = 0, max = 1) =>
  Math.max(min, Math.min(max, value))

const lerp = (a, b, factor) =>
  a + (b - a) * factor

function getMagnitude(vector) {
  return Math.sqrt(
    vector.x ** 2 +
    vector.y ** 2 +
    vector.z ** 2
  )
}

function getRhythm(history) {
  if (history.length < 24) return 0

  const values = history
  const mean =
    values.reduce((sum, value) => sum + value, 0) /
    values.length

  const centered = values.map((value) => value - mean)

  const variance =
    centered.reduce((sum, value) => sum + value ** 2, 0) /
    centered.length

  if (variance < 0.0001) return 0

  let bestCorrelation = 0

  // Busca repeticiones aproximadas dentro de la ventana temporal.
  for (let lag = 4; lag <= 20; lag++) {
    let numerator = 0
    let denominator = 0

    for (let i = lag; i < centered.length; i++) {
      numerator += centered[i] * centered[i - lag]
      denominator += centered[i] ** 2
    }

    const correlation =
      denominator > 0 ? numerator / denominator : 0

    bestCorrelation = Math.max(
      bestCorrelation,
      correlation
    )
  }

  return clamp(bestCorrelation)
}

export function createMovementInterpreter() {
  let previousAcceleration = null
  let previousTime = null

  let smoothed = {
    speed: 0,
    intensity: 0,
    rotation: 0,
    stillness: 1,
    rhythm: 0,
  }

  const movementHistory = []
  const stillnessHistory = []

  return function interpret(sensorData) {
    const { accelerometer, gyroscope, timestamp } = sensorData

    const dt = previousTime === null
      ? 0.05
      : Math.max(0.001, (timestamp - previousTime) / 1000)

    const accelerationMagnitude = getMagnitude(accelerometer)
    const angularVelocity = getMagnitude(gyroscope)

    const accelerationChange = previousAcceleration
      ? getMagnitude({
          x: accelerometer.x - previousAcceleration.x,
          y: accelerometer.y - previousAcceleration.y,
          z: accelerometer.z - previousAcceleration.z,
        }) / dt
      : 0

    // SPEED: dynamic activity derived from acceleration changes.
    const speed = clamp(accelerationChange / 12)

    // INTENSITY: strength of acceleration changes.
    const intensity = clamp(accelerationChange / 20)

    // ROTATION: angular velocity measured by the gyroscope.
    const rotation = clamp(angularVelocity / 220)

    // Movement energy combines different gesture qualities.
    const movementEnergy = clamp(
      speed * 0.35 +
      intensity * 0.35 +
      rotation * 0.30
    )

    movementHistory.push(movementEnergy)

    if (movementHistory.length > 80) {
      movementHistory.shift()
    }

    // STILLNESS: proportion of recent samples with low movement.
    stillnessHistory.push(movementEnergy < 0.10 ? 1 : 0)

    if (stillnessHistory.length > 30) {
      stillnessHistory.shift()
    }

    const stillness =
      stillnessHistory.reduce((sum, value) => sum + value, 0) /
      stillnessHistory.length

    // RHYTHM: approximate repetition in the movement history.
    const rhythm = getRhythm(movementHistory)

    const smoothing = 1 - Math.exp(-dt * 5)

    smoothed = {
      speed: lerp(smoothed.speed, speed, smoothing),
      intensity: lerp(smoothed.intensity, intensity, smoothing),
      rotation: lerp(smoothed.rotation, rotation, smoothing),
      stillness: lerp(smoothed.stillness, stillness, smoothing),
      rhythm: lerp(smoothed.rhythm, rhythm, smoothing),
    }

    previousAcceleration = { ...accelerometer }
    previousTime = timestamp

    return {
      ...smoothed,

      raw: {
        accelerationMagnitude,
        angularVelocity,
        accelerationChange,
      },
    }
  }
}