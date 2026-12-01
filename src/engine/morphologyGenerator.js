
const clamp = (value, min = 0, max = 1) =>
  Math.max(min, Math.min(max, value))

const randomBetween = (min, max, random) =>
  min + (max - min) * random()

function createRandom(seed) {
  let value = seed >>> 0

  return () => {
    value = (value * 1664525 + 1013904223) >>> 0
    return value / 4294967296
  }
}

function createBranch({
  origin,
  angle,
  length,
  depth,
  width,
  curvature,
  irregularity,
  random,
}) {
  const segments = Math.max(5, Math.round(7 + depth * 2))
  const points = []

  const bend = (random() - 0.5) * curvature

  for (let i = 0; i <= segments; i++) {
    const t = i / segments

    const deviation =
      (random() - 0.5) * irregularity * length * 0.12

    const localAngle =
      angle + bend * t + Math.sin(t * Math.PI) * deviation / length

    const distance = length * t + deviation * t

    points.push({
      x: origin.x + Math.cos(localAngle) * distance,
      y: origin.y + Math.sin(localAngle) * distance,
    })
  }

  return {
    depth,
    width,
    length,
    angle,
    points,
    end: points[points.length - 1],
  }
}

function generateBranches({
  origin,
  angle,
  length,
  depth,
  width,
  maxDepth,
  curvature,
  irregularity,
  branchProbability,
  random,
}) {
  const branch = createBranch({
    origin,
    angle,
    length,
    depth,
    width,
    curvature,
    irregularity,
    random,
  })

  const branches = [branch]

  if (depth >= maxDepth || length < 5) {
    return branches
  }

  const childCount = random() < branchProbability ? 2 : 1

  for (let i = 0; i < childCount; i++) {
    const direction = i === 0 ? -1 : 1

    const angleVariation =
      direction * (0.25 + random() * 0.55)

    const childAngle =
      angle + angleVariation + (random() - 0.5) * irregularity

    const childLength =
      length * (0.48 + random() * 0.22)

    const childBranches = generateBranches({
      origin: branch.end,
      angle: childAngle,
      length: childLength,
      depth: depth + 1,
      width: width * 0.68,
      maxDepth,
      curvature: curvature * 1.12,
      irregularity,
      branchProbability,
      random,
    })

    branches.push(...childBranches)
  }

  return branches
}

export function generateMorphology(movement = {}, options = {}) {
  const speed = clamp(movement.speed ?? 0)
  const intensity = clamp(movement.intensity ?? 0)
  const rotation = clamp(movement.rotation ?? 0)
  const rhythm = clamp(movement.rhythm ?? 0)
  const stillness = clamp(movement.stillness ?? 1)

  const seed = options.seed ?? Math.floor(Math.random() * 1000000000)
  const random = createRandom(seed)

  const energy = clamp(
    speed * 0.35 +
    intensity * 0.35 +
    rotation * 0.2 +
    rhythm * 0.1
  )

  const complexity = clamp(
    intensity * 0.45 +
    rhythm * 0.3 +
    rotation * 0.25
  )

  const maxDepth = Math.round(2 + complexity * 3)

  const branchCount = Math.round(
    3 + energy * 5 + rhythm * 4
  )

  const baseLength = 45 + speed * 130
  const curvature = 0.15 + rotation * 1.4
  const irregularity = 0.08 + intensity * 0.65

  const branchProbability = clamp(
    0.25 + complexity * 0.6,
    0.2,
    0.9
  )

  const origin = {
    x: movement.gesture?.x ?? 0.5,
    y: movement.gesture?.y ?? 0.5,
  }

  const branches = []

  for (let i = 0; i < branchCount; i++) {
    const angle =
      (Math.PI * 2 * i) / branchCount +
      (random() - 0.5) * 0.3

    const initialLength =
      baseLength * (0.75 + random() * 0.5)

    const generated = generateBranches({
      origin: { x: 0, y: 0 },
      angle,
      length: initialLength,
      depth: 0,
      width: 2 + energy * 2,
      maxDepth,
      curvature,
      irregularity,
      branchProbability,
      random,
    })

    branches.push(...generated)
  }

  return {
    id: `morphology-${seed}`,
    seed,
    origin,
    properties: {
      energy,
      complexity,
      maxDepth,
      branchCount,
      baseLength,
      curvature,
      irregularity,
      stillness,
    },
    branches,
    createdAt: Date.now(),
  }
}
