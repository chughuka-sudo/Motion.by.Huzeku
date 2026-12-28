import { useState } from 'react';
import SwipeRow from './SwipeRow';
import './swipe-row-demo.css';

export default function SwipeRowDemo() {
  const [items, setItems] = useState([
    { id: 1, title: 'Review design proposal', detail: 'Updated 5 minutes ago' },
    { id: 2, title: 'Prepare release notes', detail: 'Due today' },
    { id: 3, title: 'Check API integration', detail: 'In progress' }
  ]);
  const remove = id => setItems(current => current.filter(item => item.id !== id));
  return <div className="swipe-row-demo">
    <p className="swipe-row-demo__hint">Swipe a row to reveal actions. On desktop, drag horizontally.</p>
    <div className="swipe-row-demo__list">
      {items.map(item => <SwipeRow key={item.id} label={item.title}
        actions={[
          { id: 'delete', label: 'Delete', onSelect: () => remove(item.id) },
          { id: 'archive', label: 'Archive', color: '#52525b', onSelect: () => remove(item.id) }
        ]}
        onCommit={() => remove(item.id)}>
        <div className="swipe-row-demo__copy"><strong>{item.title}</strong><span>{item.detail}</span></div>
      </SwipeRow>)}
    </div>
    {items.length === 0 ? <p className="swipe-row-demo__empty">All items cleared.</p> : null}
  </div>;
}
