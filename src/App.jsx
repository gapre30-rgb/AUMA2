
import { useState } from 'react'
import './App.css'

import GenerativeCanvas from './components/GenerativeCanvas'
import MovementMonitor from './components/MovementMonitor'
import { useMovementSimulation } from './simulation/useMovementSimulation'
import { useBluetoothSensor } from './simulation/useBluetoothSensor'

const visualLanguages = [
  { id: 'flow', number: '01', label: 'FLOW' },
  { id: 'particles', number: '02', label: 'PARTICLES' },
  { id: 'accumulation', number: '03', label: 'ACCUMULATION' },
  { id: 'transformation', number: '04', label: 'TRANSFORMATION' },
  { id: 'composition', number: '05', label: 'COMPOSITION' },
]

function App() {
  const [scenario, setScenario] = useState('flow')
  const [language, setLanguage] = useState('composition')
  const [inputMode, setInputMode] = useState('simulation')

  const simulatedMovement = useMovementSimulation(scenario)
  const bluetooth = useBluetoothSensor()

  const movement =
    inputMode === 'hardware'
      ? bluetooth.movement
      : simulatedMovement

  const handleHardwareConnect = async () => {
    setInputMode('hardware')
    await bluetooth.connect()
  }

  const handleDisconnect = async () => {
    await bluetooth.disconnect()
    setInputMode('simulation')
  }

  const handleSimulation = async () => {
    if (bluetooth.status === 'connected') {
      await bluetooth.disconnect()
    }

    setInputMode('simulation')
  }

  const deviceLabel =
    inputMode === 'simulation'
      ? 'SIMULATION MODE'
      : bluetooth.status === 'connected'
        ? 'HARDWARE CONNECTED'
        : bluetooth.status === 'connecting'
          ? 'CONNECTING'
          : bluetooth.status === 'error'
            ? 'CONNECTION ERROR'
            : 'DISCONNECTED'

  return (
    <main className="studio">
      <header className="studio-header">
        <div className="brand">
          <h1>BODYTRACE<span>.</span></h1>
          <p>EXPERIMENTAL MOVEMENT STUDIO</p>
        </div>

        <div className="device-status">
          <span
            className={`status-indicator ${
              inputMode === 'hardware' &&
              bluetooth.status === 'connected'
                ? 'connected'
                : ''
            }`}
          />
          <span>{deviceLabel}</span>
        </div>
      </header>

      <section className="workspace">
        <div className="canvas-section">
          <div className="section-heading">
            <span>01 / GENERATIVE SPACE</span>
            <span>LIVE CANVAS</span>
          </div>

          <GenerativeCanvas
            movement={movement}
            language={language}
          />
        </div>

        <MovementMonitor
          movement={movement}
          scenario={scenario}
          onScenarioChange={setScenario}
          language={language}
          onLanguageChange={setLanguage}
          visualLanguages={visualLanguages}
          inputMode={inputMode}
          serialStatus={bluetooth.status}
          serialError={bluetooth.error}
          onConnect={handleHardwareConnect}
          onDisconnect={handleDisconnect}
          onSimulation={handleSimulation}
        />
      </section>

      <footer className="studio-footer">
        <span>BODYTRACE STUDIO</span>
        <span>{language.toUpperCase()} / DEVELOPMENT 005</span>
        <span>2026</span>
      </footer>
    </main>
  )
}

export default App
