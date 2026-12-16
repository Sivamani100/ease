import React, { ButtonHTMLAttributes } from 'react';
import styles from './styles.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize    = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?:    ButtonSize;
  loading?: boolean;
  icon?:    React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary', size = 'md', loading = false, icon,
  disabled, children, className = '', ...rest
}) => (
  <button
    {...rest}
    disabled={disabled || loading}
    aria-busy={loading}
    className={[styles.btn, styles[variant], styles[size], loading ? styles.loading : '', className].filter(Boolean).join(' ')}
  >
    {loading ? <span className={styles.spinner} aria-hidden="true" /> : icon}
    {children && <span>{children}</span>}
  </button>
);
