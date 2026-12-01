
import { generateMorphology } from './morphologyGenerator'
import { applyRadialSymmetry } from './radialSymmetry'
import {
  generateColorProfile,
  getBranchColor,
} from './colorEngine'

const clamp = (value, min = 0, max = 1) =>
  Math.max(min, Math.min(max, value))

const randomSeed = () =>
  Math.floor(Math.random() * 2147483647)

function getSymmetrySettings(movement) {
  const intensity = clamp(movement.intensity ?? 0)
  const rotation = clamp(movement.rotation ?? 0)
  const rhythm = clamp(movement.rhythm ?? 0)

  return {
    repetitions: Math.round(
      3 + rhythm * 7 + intensity * 3
    ),

    symmetry: clamp(
      0.85 - rotation * 0.3 - intensity * 0.2
    ),

    distortion: clamp(
      0.15 + intensity * 0.55
    ),

    rotation: rotation * Math.PI * 2,
  }
}

export function createCompositionEngine() {
  let compositions = []
  let nextId = 1

  function create(movement, options = {}) {
    if (!movement) return null

    const seed = options.seed ?? randomSeed()

    // 1. Generate original morphology.
    const morphology = generateMorphology(
      movement,
      { seed }
    )

    // 2. Apply radial distribution.
    const symmetrySettings = getSymmetrySettings(movement)

    const symmetrical = applyRadialSymmetry(
      morphology,
      symmetrySettings
    )

    // 3. Generate an individual color profile.
    const colorProfile = generateColorProfile(
      movement,
      seed
    )

    // 4. Assign color to each branch.
    const coloredBranches = symmetrical.branches.map(
      (branch) => ({
        ...branch,
        color: getBranchColor(colorProfile, branch),
      })
    )

    // 5. Build complete composition.
    const composition = {
      id: `composition-${nextId++}`,
      seed,

      origin: morphology.origin,

      branches: coloredBranches,

      morphology: morphology.properties,

      symmetry: symmetrical.symmetry,

      color: colorProfile,

      movement: {
        speed: movement.speed ?? 0,
        intensity: movement.intensity ?? 0,
        rotation: movement.rotation ?? 0,
        rhythm: movement.rhythm ?? 0,
        stillness: movement.stillness ?? 1,
      },

      createdAt: Date.now(),
    }

    compositions.push(composition)

    return composition
  }

  function getAll() {
    return [...compositions]
  }

  function getById(id) {
    return compositions.find(
      (composition) => composition.id === id
    ) ?? null
  }

  function remove(id) {
    compositions = compositions.filter(
      (composition) => composition.id !== id
    )
  }

  function clear() {
    compositions = []
    nextId = 1
  }

  function restore(savedCompositions = []) {
    compositions = [...savedCompositions]

    nextId =
      compositions.reduce((maximum, composition) => {
        const number = Number(
          composition.id?.split('-').at(-1)
        )

        return Number.isFinite(number)
          ? Math.max(maximum, number)
          : maximum
      }, 0) + 1
  }

  return {
    create,
    getAll,
    getById,
    remove,
    clear,
    restore,
  }
}
