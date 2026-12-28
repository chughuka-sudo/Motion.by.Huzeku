import { useState } from 'react';
import LatticeLoader from './LatticeLoader';
import './LatticeLoaderDemo.css';

export default function LatticeLoaderDemo() {
  const [status, setStatus] = useState('working');
  const [pattern, setPattern] = useState('orbit');
  const [grid, setGrid] = useState(3);

  return (
    <section className="lattice-loader-demo">
      <div className="lattice-loader-demo__preview">
        <LatticeLoader status={status} pattern={pattern} grid={grid} label="Processing" doneLabel="Completed in" errorLabel="Failed after" glow />
      </div>
      <div className="lattice-loader-demo__controls">
        <label>Pattern
          <select value={pattern} onChange={event => setPattern(event.target.value)}>
            {(grid === 3 ? ['orbit', 'arrow', 'dots', 'ripple', 'spiral', 'snake'] : ['sweep', 'spin', 'rain', 'pulse', 'orbit', 'snake']).map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>Grid
          <select value={grid} onChange={event => { const next = Number(event.target.value); setGrid(next); setPattern(next === 3 ? 'orbit' : 'sweep'); }}>
            <option value={3}>3 × 3</option><option value={4}>4 × 4</option>
          </select>
        </label>
        <label>Status
          <select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="working">Working</option><option value="done">Done</option><option value="error">Error</option>
          </select>
        </label>
      </div>
    </section>
  );
}
