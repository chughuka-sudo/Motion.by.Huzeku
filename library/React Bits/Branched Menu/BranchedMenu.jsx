import { isValidElement, useLayoutEffect, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, CursorPointer01Icon, Download04Icon, Layers01Icon, Notification03Icon, PaintBoardIcon, Rocket01Icon, Settings02Icon, TextFontIcon } from '@hugeicons/core-free-icons';
import './BranchedMenu.css';

const DEFAULT_ITEMS = [
  { label: 'Getting started', children: [
    { value: 'install', label: 'Installation', icon: Download04Icon },
    { value: 'quick', label: 'Quick start', icon: Rocket01Icon },
    { value: 'config', label: 'Configuration', icon: Settings02Icon },
    { value: 'theming', label: 'Theming', icon: PaintBoardIcon }
  ]},
  { label: 'Components', children: [
    { value: 'buttons', label: 'Buttons', icon: CursorPointer01Icon },
    { value: 'typography', label: 'Typography', icon: TextFontIcon },
    { value: 'overlays', label: 'Overlays', icon: Layers01Icon },
    { value: 'toasts', label: 'Toasts', icon: Notification03Icon }
  ]}
];
const PAD = 6;
const MARK = 16;
const toSet = value => new Set(Array.isArray(value) ? value : value >= 0 ? [value] : []);
const renderIcon = icon => isValidElement(icon) ? icon : <HugeiconsIcon icon={icon} size={16} strokeWidth={1.8} />;

export default function BranchedMenu({
  items = DEFAULT_ITEMS, defaultOpen = 0, defaultActive = '', onSelect, onToggle,
  color = '#f5f5f5', accentColor = '#f5f5f5', lineColor = '#3f3f46',
  width = 240, rowHeight = 36, indent = 40, trunk = 14, radius = 10,
  lineWidth = 1.5, fontSize = 14, drawDuration = 400, foldDuration = 300,
  className = ''
}) {
  const [open, setOpen] = useState(() => toSet(defaultOpen));
  const [active, setActive] = useState(() => {
    if (defaultActive) return defaultActive;
    const first = items.find((item, index) => item.children?.length && toSet(defaultOpen).has(index));
    return first?.children?.[0]?.value ?? '';
  });
  const navRef = useRef(null);
  const heads = useRef([]);
  const markerRef = useRef(null);
  const callbacks = useRef({ onSelect, onToggle });
  callbacks.current = { onSelect, onToggle };

  const activeSection = items.findIndex(item => item.children?.some(child => child.value === active));
  const markerShown = activeSection >= 0 && open.has(activeSection);

  useLayoutEffect(() => {
    const place = glide => {
      const marker = markerRef.current;
      const head = heads.current[activeSection];
      if (!marker) return;
      const visible = markerShown && head;
      if (!glide) marker.style.transition = 'none';
      if (visible) marker.style.top = `${head.offsetTop + (head.offsetHeight - MARK) / 2}px`;
      marker.toggleAttribute('data-on', Boolean(visible));
      if (!glide) {
        void marker.offsetHeight;
        marker.style.transition = '';
      }
    };
    place(true);
    if (typeof ResizeObserver === 'undefined' || !navRef.current) return;
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) { first = false; return; }
      place(false);
    });
    observer.observe(navRef.current);
    return () => observer.disconnect();
  }, [activeSection, markerShown, items, fontSize, rowHeight]);

  const select = (value, item) => {
    setActive(value);
    callbacks.current.onSelect?.(value, item);
  };
  const toggle = index => {
    const next = new Set(open);
    const isOpen = !next.has(index);
    if (isOpen) next.add(index);
    else next.delete(index);
    setOpen(next);
    callbacks.current.onToggle?.(index, isOpen);
  };

  const curve = Math.max(0, Math.min(radius, rowHeight / 2 - 2, indent - trunk - 8));
  const endX = Math.max(trunk, indent - 8);
  const rowY = index => PAD + index * rowHeight + rowHeight / 2;
  const branch = index => `M ${trunk} ${rowY(index) - curve} A ${curve} ${curve} 0 0 0 ${trunk + curve} ${rowY(index)} H ${endX}`;
  const reach = index => `M ${trunk} 0 V ${rowY(index) - curve} A ${curve} ${curve} 0 0 0 ${trunk + curve} ${rowY(index)} H ${endX}`;
  const pathLength = index => rowY(index) - curve + (Math.PI * curve) / 2 + (endX - trunk - curve);

  return (
    <nav ref={navRef} className={`branched-menu${className ? ` ${className}` : ''}`} style={{
      '--bm-w': `${width}px`, '--bm-ink': color, '--bm-accent': accentColor,
      '--bm-line': lineColor, '--bm-font': `${fontSize}px`, '--bm-row': `${rowHeight}px`,
      '--bm-indent': `${indent}px`, '--bm-line-w': lineWidth,
      '--bm-draw': `${drawDuration}ms`, '--bm-fold': `${foldDuration}ms`
    }}>
      <span ref={markerRef} className="branched-menu__marker" aria-hidden="true" />
      {items.map((item, index) => {
        const children = item.children;
        const isOpen = Boolean(children?.length && open.has(index));
        const leafValue = item.value ?? item.label;
        const leafActive = !children?.length && leafValue === active;
        const bodyHeight = children?.length ? PAD * 2 + children.length * rowHeight : 0;
        return (
          <div key={item.value ?? item.label ?? index} className="branched-menu__section" data-open={isOpen ? '' : undefined}>
            <button ref={element => { heads.current[index] = element; }} type="button"
              className="branched-menu__head" aria-expanded={children?.length ? isOpen : undefined}
              aria-current={leafActive ? 'page' : undefined} data-active={leafActive ? '' : undefined}
              onClick={() => children?.length ? toggle(index) : select(leafValue, item)}>
              {item.label}
              {children?.length ? <span className="branched-menu__chevron" aria-hidden="true"><HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={2} /></span> : null}
            </button>
            {children?.length ? (
              <div className="branched-menu__body">
                <div className="branched-menu__fold">
                  <div aria-hidden={!isOpen} className="branched-menu__tree" style={{ height: bodyHeight }}>
                    <svg className="branched-menu__lines" width={indent} height={bodyHeight} aria-hidden="true">
                      <path className="branched-menu__base" d={`M ${trunk} 0 V ${rowY(children.length - 1) - curve}`} />
                      {children.map((child, childIndex) => <path key={child.value} className="branched-menu__base" d={branch(childIndex)} />)}
                      {children.map((child, childIndex) => <path key={child.value} className="branched-menu__reach" d={reach(childIndex)}
                        style={{ strokeDasharray: pathLength(childIndex), strokeDashoffset: child.value === active ? 0 : pathLength(childIndex) }} />)}
                    </svg>
                    {children.map(child => (
                      <button key={child.value} type="button" className="branched-menu__item"
                        aria-current={child.value === active ? 'page' : undefined}
                        data-active={child.value === active ? '' : undefined} tabIndex={isOpen ? 0 : -1}
                        onClick={() => select(child.value, child)}>
                        {child.icon ? <span className="branched-menu__icon" aria-hidden="true">{renderIcon(child.icon)}</span> : null}
                        <span className="branched-menu__label">{child.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
