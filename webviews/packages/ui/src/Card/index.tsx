import React, { ReactNode } from 'react';
import styles from './styles.module.css';

export type CardVariant = 'default' | 'artifact' | 'step';

export interface CardProps {
  variant?: CardVariant;
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({ variant = 'default', header, footer, children, className = '', onClick }) => (
  <div className={[styles.card, styles[variant], onClick ? styles.clickable : '', className].filter(Boolean).join(' ')} onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}>
    {header && <div className={styles.header}>{header}</div>}
    <div className={styles.body}>{children}</div>
    {footer && <div className={styles.footer}>{footer}</div>}
  </div>
);
