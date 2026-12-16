import React from 'react';
import styles from './styles.module.css';
export interface ContextMeterProps { used: number; max: number; onCompact?: () => void }
export const ContextMeter: React.FC<ContextMeterProps> = ({ used, max, onCompact }) => {
  const pct = Math.min(100, Math.round((used / max) * 100));
  const cls = pct < 60 ? styles.low : pct < 85 ? styles.mid : styles.high;
  return (
    <div className={styles.meter} title={`${used.toLocaleString()} / ${max.toLocaleString()} tokens`}>
      <div className={styles.bar}><div className={[styles.fill, cls].join(' ')} style={{ width: `${pct}%` }} /></div>
      <span className={styles.label}>{pct}%</span>
      {onCompact && pct >= 60 && (
        <button className={styles.compact} onClick={onCompact} aria-label="Compact conversation">Compact</button>
      )}
    </div>
  );
};
