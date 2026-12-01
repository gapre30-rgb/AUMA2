
function getCanvasPoint(point, origin, scale, width, height) {
  return {
    x: origin.x * width + point.x * scale,
    y: origin.y * height + point.y * scale,
  }
}

function drawBranch(ctx, branch, composition, canvasSize) {
  if (!branch.points || branch.points.length < 2) return

  const { width, height } = canvasSize
  const origin = composition.origin ?? { x: 0.5, y: 0.5 }

  const scale = Math.min(width, height) / 700

  const points = branch.points.map((point) =>
    getCanvasPoint(point, origin, scale, width, height)
  )

  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)

  for (let i = 1; i < points.length - 1; i++) {
    const current = points[i]
    const next = points[i + 1]

    const midX = (current.x + next.x) / 2
    const midY = (current.y + next.y) / 2

    ctx.quadraticCurveTo(
      current.x,
      current.y,
      midX,
      midY
    )
  }

  const last = points[points.length - 1]
  ctx.lineTo(last.x, last.y)

  const color = branch.color ?? composition.color?.primary ?? '#087CF5'

  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(0.45, (branch.width ?? 1) * scale)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.globalAlpha = composition.color?.opacity ?? 0.9

  ctx.stroke()
}

export function renderComposition(ctx, composition, canvasSize) {
  if (!ctx || !composition?.branches) return

  ctx.save()

  composition.branches.forEach((branch) => {
    drawBranch(ctx, branch, composition, canvasSize)
  })

  ctx.restore()
}

export function renderCompositions(ctx, compositions, canvasSize) {
  if (!ctx || !Array.isArray(compositions)) return

  ctx.clearRect(0, 0, canvasSize.width, canvasSize.height)

  compositions.forEach((composition) => {
    renderComposition(ctx, composition, canvasSize)
  })
}

export function clearCanvas(ctx, canvasSize) {
  if (!ctx) return

  ctx.clearRect(0, 0, canvasSize.width, canvasSize.height)
}
