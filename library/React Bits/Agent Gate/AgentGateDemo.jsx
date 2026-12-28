import { useState } from 'react';
import AgentGate from './AgentGate';
import './AgentGateDemo.css';

export function AgentGateDemo() {
  const [decision, setDecision] = useState(null);
  const [scope, setScope] = useState('once');

  return (
    <div className="agent-gate-demo">
      <AgentGate
        title="Read project files?"
        description="Atlas wants to inspect your project notes."
        decision={decision}
        onDecision={setDecision}
        onScopeChange={setScope}
        defaultScope="once"
      />
      <p className="agent-gate-demo__state">
        Decision: {decision ?? 'pending'} · Scope: {scope}
      </p>
    </div>
  );
}
