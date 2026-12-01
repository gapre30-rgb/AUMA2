
const GRAVITY = 9.80665
const DEG_TO_RAD = Math.PI / 180

const clamp = (value, min, max) =>
  Math.min(Math.max(value, min), max)

const magnitude = (v) =>
  Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z)

const normalize = (v) => {
  const m = magnitude(v)

  if (m < 0.000001) return { x: 0, y: 0, z: 1 }

  return {
    x: v.x / m,
    y: v.y / m,
    z: v.z / m,
  }
}

const cross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})

const normalizeQuaternion = (q) => {
  const m = Math.sqrt(
    q.w * q.w + q.x * q.x + q.y * q.y + q.z * q.z
  )

  if (m < 0.000001) {
    return { w: 1, x: 0, y: 0, z: 0 }
  }

  return {
    w: q.w / m,
    x: q.x / m,
    y: q.y / m,
    z: q.z / m,
  }
}

const multiplyQuaternion = (a, b) => ({
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
})

const rotateVector = (q, v) => {
  const vectorQuaternion = {
    w: 0,
    x: v.x,
    y: v.y,
    z: v.z,
  }

  const conjugate = {
    w: q.w,
    x: -q.x,
    y: -q.y,
    z: -q.z,
  }

  const result = multiplyQuaternion(
    multiplyQuaternion(q, vectorQuaternion),
    conjugate
  )

  return {
    x: result.x,
    y: result.y,
    z: result.z,
  }
}

const createInitialQuaternion = (acceleration) => {
  const { x, y, z } = acceleration

  const roll = Math.atan2(y, z)
  const pitch = Math.atan2(-x, Math.sqrt(y * y + z * z))

  const cr = Math.cos(roll / 2)
  const sr = Math.sin(roll / 2)
  const cp = Math.cos(pitch / 2)
  const sp = Math.sin(pitch / 2)

  return normalizeQuaternion({
    w: cr * cp,
    x: sr * cp,
    y: cr * sp,
    z: -sr * sp,
  })
}

export function createGestureTracker({
  sensitivity = 2.5,
  smoothing = 0.22,
  movementThreshold = 0.0005,
  accelerationDeadzone = 0.08,
  correctionGain = 2.5,
} = {}) {
  let initialized = false
  let quaternion = { w: 1, x: 0, y: 0, z: 0 }

  let previousTime = null

  let velocity = { x: 0, y: 0, z: 0 }
  let position = { x: 0, y: 0, z: 0 }

  let filteredAcceleration = { x: 0, y: 0, z: 0 }

  let cursor = { x: 0.5, y: 0.5 }
  let previousCursor = { ...cursor }

  let stillFrames = 0

  function reset() {
    initialized = false
    quaternion = { w: 1, x: 0, y: 0, z: 0 }

    previousTime = null

    velocity = { x: 0, y: 0, z: 0 }
    position = { x: 0, y: 0, z: 0 }

    filteredAcceleration = { x: 0, y: 0, z: 0 }

    cursor = { x: 0.5, y: 0.5 }
    previousCursor = { ...cursor }

    stillFrames = 0
  }

  function initialize(sensorData) {
    quaternion = createInitialQuaternion(sensorData.accelerometer)

    previousTime = sensorData.timestamp ?? Date.now()

    velocity = { x: 0, y: 0, z: 0 }
    position = { x: 0, y: 0, z: 0 }

    filteredAcceleration = { x: 0, y: 0, z: 0 }

    cursor = { x: 0.5, y: 0.5 }
    previousCursor = { ...cursor }

    stillFrames = 0
    initialized = true

    return {
      x: 0.5,
      y: 0.5,
      displacement: 0,
      drawing: false,
      calibrated: true,
      acceleration: { x: 0, y: 0, z: 0 },
      velocity: { ...velocity },
    }
  }

  function update(sensorData) {
    if (!sensorData?.accelerometer || !sensorData?.gyroscope) {
      return null
    }

    if (!initialized) {
      return initialize(sensorData)
    }

    const timestamp = sensorData.timestamp ?? Date.now()

    const dt = clamp((timestamp - previousTime) / 1000, 0, 0.05)
    previousTime = timestamp

    if (dt <= 0) return null

    const acceleration = sensorData.accelerometer
    const gyroscope = sensorData.gyroscope

    // Convert gyroscope readings from degrees/s to radians/s.
    const gyro = {
      x: gyroscope.x * DEG_TO_RAD,
      y: gyroscope.y * DEG_TO_RAD,
      z: gyroscope.z * DEG_TO_RAD,
    }

    // Estimate gravity direction in sensor coordinates.
    const measuredGravity = normalize(acceleration)

    const estimatedGravity = rotateVector(
      {
        w: quaternion.w,
        x: -quaternion.x,
        y: -quaternion.y,
        z: -quaternion.z,
      },
      { x: 0, y: 0, z: 1 }
    )

    // Correct small orientation errors using the accelerometer.
    const orientationError = cross(
      measuredGravity,
      estimatedGravity
    )

    const correctedGyro = {
      x: gyro.x + correctionGain * orientationError.x,
      y: gyro.y + correctionGain * orientationError.y,
      z: gyro.z + correctionGain * orientationError.z,
    }

    // Integrate angular velocity into orientation.
    const rotation = multiplyQuaternion(quaternion, {
      w: 0,
      x: correctedGyro.x,
      y: correctedGyro.y,
      z: correctedGyro.z,
    })

    quaternion = normalizeQuaternion({
      w: quaternion.w + 0.5 * rotation.w * dt,
      x: quaternion.x + 0.5 * rotation.x * dt,
      y: quaternion.y + 0.5 * rotation.y * dt,
      z: quaternion.z + 0.5 * rotation.z * dt,
    })

    // Convert acceleration from g to m/s².
    const accelerationWorld = rotateVector(quaternion, {
      x: acceleration.x * GRAVITY,
      y: acceleration.y * GRAVITY,
      z: acceleration.z * GRAVITY,
    })

    // Remove gravity from the vertical axis.
    const linearAcceleration = {
      x: accelerationWorld.x,
      y: accelerationWorld.y,
      z: accelerationWorld.z - GRAVITY,
    }

    // Remove tiny sensor fluctuations.
    const linearMagnitude = magnitude(linearAcceleration)

    const isStill =
      linearMagnitude < 0.12 &&
      magnitude(gyro) < 0.04

    if (isStill) {
      stillFrames += 1
    } else {
      stillFrames = 0
    }

    // Zero-velocity correction after sustained stillness.
    if (stillFrames >= 6) {
      velocity = { x: 0, y: 0, z: 0 }

      filteredAcceleration = {
        x: 0,
        y: 0,
        z: 0,
      }
    } else {
      const axes = ['x', 'y', 'z']

      axes.forEach((axis) => {
        let value = linearAcceleration[axis]

        if (Math.abs(value) < accelerationDeadzone) {
          value = 0
        }

        filteredAcceleration[axis] +=
          (value - filteredAcceleration[axis]) * 0.25
      })

      // Integrate acceleration into velocity.
      velocity.x += filteredAcceleration.x * dt
      velocity.y += filteredAcceleration.y * dt
      velocity.z += filteredAcceleration.z * dt

      // Mild damping to limit accumulated drift.
      const damping = Math.pow(0.985, dt * 50)

      velocity.x *= damping
      velocity.y *= damping
      velocity.z *= damping

      // Integrate velocity into relative position.
      position.x += velocity.x * dt
      position.y += velocity.y * dt
      position.z += velocity.z * dt
    }

    // Map estimated physical displacement to canvas coordinates.
    const targetX = clamp(
      0.5 + position.x * sensitivity,
      0.02,
      0.98
    )

    const targetY = clamp(
      0.5 - position.y * sensitivity,
      0.02,
      0.98
    )

    previousCursor = { ...cursor }

    cursor.x += (targetX - cursor.x) * smoothing
    cursor.y += (targetY - cursor.y) * smoothing

    const displacement = Math.hypot(
      cursor.x - previousCursor.x,
      cursor.y - previousCursor.y
    )

    return {
      x: cursor.x,
      y: cursor.y,

      displacement,
      drawing: displacement > movementThreshold,

      calibrated: true,
      still: stillFrames >= 6,

      acceleration: { ...linearAcceleration },
      velocity: { ...velocity },
      position: { ...position },
    }
  }

  function calibrate(sensorData) {
    if (!sensorData?.accelerometer) return

    reset()
    initialize(sensorData)
  }

  return {
    update,
    calibrate,
    reset,
  }
}
