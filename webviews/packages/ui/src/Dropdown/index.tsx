import React, { KeyboardEvent, useRef, useState } from 'react';
import styles from './styles.module.css';

export interface DropdownItem { id: string; label: string; disabled?: boolean; divider?: boolean }

export interface DropdownProps {
  trigger: React.ReactNode;
  items: DropdownItem[];
  onSelect(id: string): void;
  searchable?: boolean;
}

export const Dropdown: React.FC<DropdownProps> = ({ trigger, items, onSelect, searchable = false }) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const visible = items.filter((i) => !i.divider && (!q || i.label.toLowerCase().includes(q.toLowerCase())));
  const close = () => { setOpen(false); setQ(''); setFocus(0); };
  const select = (id: string) => { onSelect(id); close(); };
  const keyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { setFocus((f) => Math.min(f + 1, visible.length - 1)); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { setFocus((f) => Math.max(f - 1, 0)); e.preventDefault(); }
    else if (e.key === 'Enter') { const it = visible[focus]; if (it) select(it.id); }
    else if (e.key === 'Escape') close();
  };
  return (
    <div className={styles.root} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) close(); }}>
      <button className={styles.trigger} onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open}>{trigger}</button>
      {open && (
        <div className={styles.menu} role="listbox">
          {searchable && <input autoFocus className={styles.search} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={keyDown} aria-label="Search" />}
          <ul ref={listRef} className={styles.list}>
            {visible.map((item, idx) => (
              <li key={item.id} role="option" aria-selected={idx === focus} className={[styles.item, idx === focus ? styles.focused : '', item.disabled ? styles.disabled : ''].filter(Boolean).join(' ')}
                onClick={() => !item.disabled && select(item.id)}
                onMouseEnter={() => setFocus(idx)}>
                {item.label}
              </li>
            ))}
            {visible.length === 0 && <li className={styles.empty}>No results</li>}
          </ul>
        </div>
      )}
    </div>
  );
};
