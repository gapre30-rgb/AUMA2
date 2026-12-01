
import FlowRenderer from '../engine/languages/FlowRenderer'
import ParticlesRenderer from '../engine/languages/ParticlesRenderer'
import AccumulationRenderer from '../engine/languages/AccumulationRenderer'
import TransformationRenderer from '../engine/languages/TransformationRenderer'
import CompositionRenderer from './CompositionRenderer'

const languages = {
  flow: {
    component: FlowRenderer,
    label: 'FLOW / GENERATIVE MEMORY',
    number: '001',
  },
  particles: {
    component: ParticlesRenderer,
    label: 'PARTICLES / MOTION FIELD',
    number: '002',
  },
  accumulation: {
    component: AccumulationRenderer,
    label: 'ACCUMULATION / VISUAL MEMORY',
    number: '003',
  },
  transformation: {
    component: TransformationRenderer,
    label: 'TRANSFORMATION / MORPHING STRUCTURE',
    number: '004',
  },
  composition: {
    component: CompositionRenderer,
    label: 'COMPOSITION / ORGANIC MORPHOLOGY',
    number: '005',
  },
}

function GenerativeCanvas({ movement, language = 'flow' }) {
  const selected = languages[language] ?? languages.flow
  const Renderer = selected.component

  return (
    <div className="generative-canvas">
      <Renderer movement={movement} />

      <span className="canvas-coordinate top-left">
        BODYTRACE / {selected.number}
      </span>

      <span className="canvas-coordinate bottom-right">
        {selected.label}
      </span>
    </div>
  )
}

export default GenerativeCanvas
