import React from 'react';
import styles from './styles.module.css';
export interface ProgressBarProps { value: number; max?: number; label?: string; className?: string }
export const ProgressBar: React.FC<ProgressBarProps> = ({ value, max = 100, label, className = '' }) => {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div className={[styles.root, className].filter(Boolean).join(' ')}>
      {label && <div className={styles.label}><span>{label}</span><span>{pct}%</span></div>}
      <div className={styles.wrap} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
        <div className={styles.bar} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};
