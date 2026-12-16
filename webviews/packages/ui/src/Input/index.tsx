import React, { InputHTMLAttributes } from 'react';
import styles from './styles.module.css';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({ error, prefix, suffix, className = '', ...rest }) => (
  <div className={[styles.wrap, error ? styles.errored : ''].filter(Boolean).join(' ')}>
    {prefix && <span className={styles.affix} aria-hidden="true">{prefix}</span>}
    <input {...rest} className={[styles.input, className].filter(Boolean).join(' ')} aria-invalid={!!error} />
    {suffix && <span className={styles.affix} aria-hidden="true">{suffix}</span>}
    {error && <span className={styles.error} role="alert">{error}</span>}
  </div>
);
