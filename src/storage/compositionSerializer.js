
export function serializeComposition(composition) {
  return JSON.stringify(composition)
}

export function deserializeComposition(serialized) {
  if (!serialized) return null

  try {
    return JSON.parse(serialized)
  } catch (error) {
    console.error('Error al reconstruir composición:', error)
    return null
  }
}
