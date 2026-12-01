
const TAU = Math.PI * 2

const clamp = (value, min = 0, max = 1) =>
  Math.max(min, Math.min(max, value))

const createRandom = (seed) => {
  let state = seed >>> 0

  return () => {
    state += 0x6D2B79F5

    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function rotatePoint(point, angle) {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)

  return {
    x: point.x * cos - point.y * sin,
    y: point.x * sin + point.y * cos,
    t: point.t,
  }
}

function distortPoint(point, amount, random) {
  const distance = Math.hypot(point.x, point.y)
  const angle = Math.atan2(point.y, point.x)

  const variation =
    (random() - 0.5) * amount * Math.max(distance, 1) * 0.12

  const distortedDistance = Math.max(
    0,
    distance + variation
  )

  return {
    x: Math.cos(angle) * distortedDistance,
    y: Math.sin(angle) * distortedDistance,
    t: point.t,
  }
}

export function applyRadialSymmetry(
  morphology,
  options = {}
) {
  if (!morphology?.branches) {
    return null
  }

  const repetitions = Math.max(
    1,
    Math.min(24, Math.floor(options.repetitions ?? 8))
  )

  const symmetry = clamp(options.symmetry ?? 0.85)
  const distortion = clamp(options.distortion ?? 0.15)
  const rotation = options.rotation ?? 0

  const random = createRandom(
    morphology.seed ?? 1
  )

  const branches = []

  for (let repetition = 0; repetition < repetitions; repetition++) {
    const baseAngle =
      (TAU / repetitions) * repetition + rotation

    const angleVariation =
      (random() - 0.5) *
      (1 - symmetry) *
      0.8

    const finalAngle = baseAngle + angleVariation

    morphology.branches.forEach((branch) => {
      const points = branch.points.map((point) => {
        const rotated = rotatePoint(point, finalAngle)

        return distortPoint(
          rotated,
          distortion * (1 - symmetry),
          random
        )
      })

      branches.push({
        ...branch,
        id: `${branch.depth}-${repetition}-${branches.length}`,
        symmetryIndex: repetition,
        points,
      })
    })
  }

  return {
    ...morphology,

    symmetry: {
      repetitions,
      strength: symmetry,
      distortion,
      rotation,
    },

    branches,
  }
}
