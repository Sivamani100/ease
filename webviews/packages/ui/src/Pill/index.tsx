import React from 'react';
import styles from './styles.module.css';

export type PillDot = 'green' | 'grey' | 'red' | 'none';

export interface PillProps {
  label: string;
  dot?: PillDot;
  onClick?: () => void;
  className?: string;
  'aria-label'?: string;
}

export const Pill: React.FC<PillProps> = ({ label, dot = 'none', onClick, className = '', ...rest }) => (
  <button className={[styles.pill, onClick ? styles.clickable : '', className].filter(Boolean).join(' ')} onClick={onClick} type="button" {...rest}>
    {dot !== 'none' && <span className={[styles.dot, styles[dot]].join(' ')} aria-hidden="true" />}
    <span>{label}</span>
  </button>
);
