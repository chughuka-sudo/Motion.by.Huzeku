import { useState } from 'react';
import ThoughtLine from './ThoughtLine';
import './ThoughtLineDemo.css';

export default function ThoughtLineDemo() {
  const [working, setWorking] = useState(true);
  const [steps, setSteps] = useState(['Reading the request', 'Checking relevant context', 'Preparing the response']);
  return (
    <section className="thought-line-demo">
      <div className="thought-line-demo__controls">
        <button type="button" onClick={() => { setWorking(true); setSteps(['Reading the request', 'Checking relevant context', 'Preparing the response']); }}>Start</button>
        <button type="button" onClick={() => setWorking(false)}>Settle</button>
        <button type="button" onClick={() => setSteps(v => [...v, 'Finalizing output'])}>Add step</button>
      </div>
      <ThoughtLine working={working} steps={steps} label="Thinking…" doneLabel="Thought for"
        glyph="sparkle" collapsible collapseOnSettle showTimer
        onSettle={seconds => console.info(`Thought for ${seconds.toFixed(1)}s`)} />
    </section>
  );
}
