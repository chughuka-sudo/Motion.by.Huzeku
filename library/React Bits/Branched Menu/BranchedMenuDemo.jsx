import { useState } from 'react';
import BranchedMenu from './BranchedMenu';
import './BranchedMenuDemo.css';

export default function BranchedMenuDemo() {
  const [selected, setSelected] = useState('quick');
  return (
    <section className="branched-menu-demo">
      <div className="branched-menu-demo__panel">
        <BranchedMenu defaultOpen={[0, 1]} defaultActive="quick"
          onSelect={value => setSelected(value)}
          color="#e4e4e7" accentColor="#a5b4fc" lineColor="#52525b"
          items={[
            { label: 'Getting started', children: [
              { value: 'install', label: 'Installation' }, { value: 'quick', label: 'Quick start' },
              { value: 'config', label: 'Configuration' }, { value: 'theming', label: 'Theming' }
            ]},
            { label: 'Components', children: [
              { value: 'buttons', label: 'Buttons' }, { value: 'typography', label: 'Typography' },
              { value: 'overlays', label: 'Overlays' }, { value: 'toasts', label: 'Toasts' }
            ]},
            { value: 'about', label: 'About this library' }
          ]}
        />
      </div>
      <p className="branched-menu-demo__status">Selected item: <strong>{selected}</strong></p>
    </section>
  );
}
