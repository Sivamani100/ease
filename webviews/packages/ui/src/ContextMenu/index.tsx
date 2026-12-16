import React, { ReactNode, useEffect, useRef, useState } from 'react';
import styles from './styles.module.css';

export interface ContextMenuItem { id: string; label: string; danger?: boolean; disabled?: boolean }

export interface ContextMenuProps {
  items: ContextMenuItem[];
  onSelect(id: string): void;
  children: ReactNode;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({ items, onSelect, children }) => {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const show = (e: React.MouseEvent) => { e.preventDefault(); setPos({ x: e.clientX, y: e.clientY }); };
  useEffect(() => {
    const hide = () => setPos(null);
    document.addEventListener('click', hide);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
    return () => document.removeEventListener('click', hide);
  }, []);
  return (
    <div ref={ref} className={styles.host} onContextMenu={show}>
      {children}
      {pos && (
        <ul className={styles.menu} role="menu" style={{ left: pos.x, top: pos.y }}>
          {items.map((it) => (
            <li key={it.id} role="menuitem" aria-disabled={it.disabled}
              className={[styles.item, it.danger ? styles.danger : '', it.disabled ? styles.disabled : ''].filter(Boolean).join(' ')}
              onClick={(e) => { e.stopPropagation(); if (!it.disabled) { onSelect(it.id); setPos(null); } }}>
              {it.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
