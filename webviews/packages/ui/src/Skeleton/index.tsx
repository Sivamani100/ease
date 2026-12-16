import React, { CSSProperties } from 'react';
import styles from './styles.module.css';
export const Skeleton: React.FC<{ width?: string; height?: string; borderRadius?: string; className?: string }> = ({ width = '100%', height = '14px', borderRadius, className = '' }) => (
  <span className={[styles.skel, className].filter(Boolean).join(' ')} style={{ width, height, borderRadius } as CSSProperties} aria-hidden="true" />
);
