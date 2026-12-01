
const clamp = (value, min = 0, max = 1) =>
  Math.max(min, Math.min(max, value))

const lerp = (a, b, factor) =>
  a + (b - a) * factor

const PALETTE = {
  electricBlue: '#087CF5',
  cyan: '#16D9F5',
  deepBlue: '#1745C8',
  violet: '#8155F7',
  magenta: '#E34ABF',
  crimson: '#C2185B',
  red: '#F02D45',
  ice: '#A8F5FF',
  white: '#F0F8FF',
}

function hexToRgb(hex) {
  const value = hex.replace('#', '')

  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  }
}

function rgbToHex({ r, g, b }) {
  const toHex = (value) =>
    Math.round(clamp(value, 0, 255))
      .toString(16)
      .padStart(2, '0')

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

function mixColors(colorA, colorB, amount) {
  const a = hexToRgb(colorA)
  const b = hexToRgb(colorB)

  return rgbToHex({
    r: lerp(a.r, b.r, amount),
    g: lerp(a.g, b.g, amount),
    b: lerp(a.b, b.b, amount),
  })
}

export function generateColorProfile(
  movement = {},
  seed = 1,
  paletteProgress = 0
) {
  const speed = clamp(movement.speed ?? 0)
  const intensity = clamp(movement.intensity ?? 0)
  const rotation = clamp(movement.rotation ?? 0)
  const rhythm = clamp(movement.rhythm ?? 0)
  const stillness = clamp(movement.stillness ?? 1)

  // Variación determinista y sutil entre trazos.
  const randomValue = Math.abs(
    Math.sin(seed * 127.1 + 311.7) * 43758.5453
  ) % 1

  // La energía sigue controlando las propiedades visuales,
  // pero no determina la etapa cromática.
  const energy = clamp(
    speed * 0.3 +
    intensity * 0.35 +
    rotation * 0.2 +
    rhythm * 0.15
  )

  // Recorrido cromático: azul → cian → violeta → magenta → rojo.
  const paletteStops = [
    PALETTE.deepBlue,
    PALETTE.electricBlue,
    PALETTE.cyan,
    PALETTE.violet,
    PALETTE.magenta,
    PALETTE.crimson,
    PALETTE.red,
  ]

  // Una pequeña variación evita que todos los trazos
  // tengan exactamente el mismo tono.
  const variation = (randomValue - 0.5) * 0.16

  const position = clamp(
    paletteProgress * (paletteStops.length - 1) + variation,
    0,
    paletteStops.length - 1
  )

  const index = Math.floor(position)
  const nextIndex = Math.min(
    index + 1,
    paletteStops.length - 1
  )

  const primary = mixColors(
    paletteStops[index],
    paletteStops[nextIndex],
    position - index
  )

  // Los tonos secundarios y acentos acompañan la etapa actual.
  const accentColor =
    paletteProgress < 0.34
      ? PALETTE.electricBlue
      : paletteProgress < 0.67
        ? PALETTE.magenta
        : PALETTE.crimson

  const secondary = mixColors(
    primary,
    PALETTE.ice,
    0.2 + rhythm * 0.25
  )

  const accent = mixColors(
    primary,
    accentColor,
    clamp(rotation * 0.35 + intensity * 0.2)
  )

  const highlight =
    intensity > 0.7
      ? PALETTE.white
      : PALETTE.ice

  return {
    primary,
    secondary,
    accent,
    highlight,

    opacity: 0.55 + intensity * 0.35,
    saturation: 0.65 + energy * 0.35,
    brightness: 0.65 + stillness * 0.15 + intensity * 0.2,

    energy,
    seed,
    paletteProgress,
  }
}

export function getBranchColor(profile, branch = {}) {
  if (!profile) return PALETTE.electricBlue

  if (branch.depth >= 3) {
    return profile.highlight
  }

  if (branch.depth === 2) {
    return profile.accent
  }

  if (branch.depth === 1) {
    return profile.secondary
  }

  return profile.primary
}

export function getPalette() {
  return { ...PALETTE }
}
