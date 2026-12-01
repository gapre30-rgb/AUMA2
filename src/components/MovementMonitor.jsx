
const scenarios = [
  { id: 'still', label: 'STILL' },
  { id: 'flow', label: 'FLOW' },
  { id: 'intense', label: 'INTENSE' },
  { id: 'rhythmic', label: 'RHYTHMIC' },
]

const qualities = [
  { id: 'speed', label: 'SPEED' },
  { id: 'intensity', label: 'INTENSITY' },
  { id: 'rotation', label: 'ROTATION' },
  { id: 'stillness', label: 'STILLNESS' },
  { id: 'rhythm', label: 'RHYTHM' },
]

function formatValue(value, decimals = 3) {
  return typeof value === 'number'
    ? value.toFixed(decimals)
    : '--'
}

function DataRow({ label, value }) {
  return (
    <div className="sensor-data-row">
      <span>{label}</span>
      <strong>{formatValue(value)}</strong>
    </div>
  )
}

function SensorVector({ label, vector, unit }) {
  return (
    <div className="sensor-vector">
      <div className="sensor-vector-heading">
        <span>{label}</span>
        <span>{unit}</span>
      </div>

      <div className="sensor-vector-values">
        <DataRow label="X" value={vector?.x} />
        <DataRow label="Y" value={vector?.y} />
        <DataRow label="Z" value={vector?.z} />
      </div>
    </div>
  )
}

function MovementMonitor({
  movement,
  scenario,
  onScenarioChange,
  language,
  onLanguageChange,
  visualLanguages,
  inputMode,
  serialStatus,
  serialError,
  onConnect,
  onDisconnect,
  onSimulation,
}) {
  const sensorData = movement?.sensorData

  return (
    <aside className="control-panel">

      {/* VISUAL LANGUAGE */}

      <section className="panel-section">
        <div className="panel-heading">
          <span>02 / VISUAL LANGUAGE</span>
          <span>SELECT</span>
        </div>

        <div className="language-list">
          {visualLanguages.map((item) => (
            <button
              key={item.id}
              className={`panel-language-button ${
                language === item.id ? 'active' : ''
              }`}
              onClick={() => onLanguageChange(item.id)}
            >
              <span className="language-number">
                {item.number}
              </span>

              <strong>{item.label}</strong>

              <span className="language-arrow">
                {language === item.id ? '●' : '↗'}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* MOVEMENT INTERPRETER */}

      <section className="panel-section">
        <div className="panel-heading">
          <span>03 / MOVEMENT INTERPRETER</span>
          <span>LIVE DATA</span>
        </div>

        <div className="interpreter-list">
          {qualities.map((quality) => {
            const value = movement?.[quality.id] ?? 0
            const percentage = Math.max(
              0,
              Math.min(100, value * 100)
            )

            return (
              <div
                className="interpreter-quality"
                key={quality.id}
              >
                <div className="interpreter-info">
                  <span>{quality.label}</span>
                  <strong>{formatValue(value, 2)}</strong>
                </div>

                <div className="interpreter-track">
                  <div
                    className="interpreter-fill"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        <div className="interpreter-footer">
          <span>INTERPRETER</span>
          <span>
            {movement ? 'ACTIVE' : 'WAITING FOR DATA'}
          </span>
        </div>
      </section>

      {/* INPUT SOURCE */}

      <section className="panel-section input-section">
        <div className="panel-heading">
          <span>04 / INPUT SOURCE</span>
          <span>DEVICE</span>
        </div>

        <div className="source-selector">
          <button
            className={
              inputMode === 'simulation'
                ? 'source-button active'
                : 'source-button'
            }
            onClick={onSimulation}
          >
            SIMULATION
          </button>

          <button
            className={
              inputMode === 'hardware'
                ? 'source-button active'
                : 'source-button'
            }
            onClick={
              serialStatus === 'connected'
                ? onDisconnect
                : onConnect
            }
            disabled={serialStatus === 'connecting'}
          >
            {serialStatus === 'connected'
              ? 'DISCONNECT'
              : serialStatus === 'connecting'
                ? 'CONNECTING...'
                : 'HARDWARE'}
          </button>
        </div>

        <div className="source-status">
          <span
            className={`status-indicator ${
              inputMode === 'hardware' &&
              serialStatus === 'connected'
                ? 'connected'
                : ''
            }`}
          />

          <span>
            {inputMode === 'simulation'
              ? 'SIMULATED INPUT'
              : serialStatus === 'connected'
                ? 'MPU6050 CONNECTED'
                : serialStatus === 'connecting'
                  ? 'CONNECTING TO ESP32'
                  : serialStatus === 'error'
                    ? 'CONNECTION ERROR'
                    : 'WAITING FOR DEVICE'}
          </span>
        </div>

        {serialError && inputMode === 'hardware' && (
          <p className="source-error">{serialError}</p>
        )}

        {inputMode === 'simulation' && (
          <div className="scenario-selector">
            <span className="subsection-label">
              SIMULATION SCENARIO
            </span>

            <div className="scenario-list">
              {scenarios.map((item) => (
                <button
                  key={item.id}
                  className={
                    scenario === item.id
                      ? 'scenario-button active'
                      : 'scenario-button'
                  }
                  onClick={() => onScenarioChange(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* RAW SENSOR DATA */}

        <div className="raw-sensor-data">
          <div className="raw-data-heading">
            <span>RAW SENSOR DATA</span>
            <span>MPU6050</span>
          </div>

          <SensorVector
            label="ACCELEROMETER"
            vector={sensorData?.accelerometer}
            unit="G"
          />

          <SensorVector
            label="GYROSCOPE"
            vector={sensorData?.gyroscope}
            unit="°/S"
          />

          <div className="sensor-timestamp">
            <span>TIMESTAMP</span>
            <strong>
              {sensorData?.timestamp ?? '--'} ms
            </strong>
          </div>
        </div>
      </section>

    </aside>
  )
}

export default MovementMonitor
