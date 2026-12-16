import React from 'react';
import styles from './styles.module.css';

export type ChipType = 'file' | 'folder' | 'selection' | 'terminal' | 'image' | 'generic';

export interface ChipProps {
  label: string;
  type?: ChipType;
  onRemove?: () => void;
  onClick?: () => void;
}

const ICONS: Record<ChipType, string> = {
  file: '📄', folder: '📁', selection: '✂️', terminal: '>', image: '🖼', generic: '·'
};

export const Chip: React.FC<ChipProps> = ({ label, type = 'generic', onRemove, onClick }) => (
  <span className={styles.chip} role={onClick ? 'button' : undefined} onClick={onClick} tabIndex={onClick ? 0 : undefined} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onClick?.(); }}>
    <span className={styles.icon} aria-hidden="true">{ICONS[type]}</span>
    <span className={styles.label}>{label}</span>
    {onRemove && (
      <button className={styles.remove} onClick={(e) => { e.stopPropagation(); onRemove(); }} aria-label={`Remove ${label}`}>✕</button>
    )}
  </span>
);
