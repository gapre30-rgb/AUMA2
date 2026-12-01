
import {
  serializeComposition,
  deserializeComposition,
} from './compositionSerializer'

const STORAGE_KEY = 'bodytrace-compositions'

export function saveCompositions(compositions) {
  try {
    const serialized = serializeComposition(compositions)

    localStorage.setItem(STORAGE_KEY, serialized)

    return true
  } catch (error) {
    console.error('Error al guardar composiciones:', error)
    return false
  }
}

export function loadCompositions() {
  try {
    const serialized = localStorage.getItem(STORAGE_KEY)

    if (!serialized) return []

    const compositions = deserializeComposition(serialized)

    return Array.isArray(compositions)
      ? compositions
      : []
  } catch (error) {
    console.error('Error al cargar composiciones:', error)
    return []
  }
}

export function clearCompositions() {
  localStorage.removeItem(STORAGE_KEY)
}
