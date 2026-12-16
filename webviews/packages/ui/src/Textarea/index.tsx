import React, { TextareaHTMLAttributes, useEffect, useRef } from 'react';
import styles from './styles.module.css';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  autoGrow?: boolean;
  maxRows?:  number;
}

export const Textarea: React.FC<TextareaProps> = ({ autoGrow = false, maxRows = 10, className = '', onChange, ...rest }) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  const resize = () => {
    const el = ref.current;
    if (!el || !autoGrow) return;
    el.style.height = 'auto';
    const lineH = parseInt(getComputedStyle(el).lineHeight, 10) || 20;
    el.style.height = Math.min(el.scrollHeight, lineH * maxRows) + 'px';
  };
  useEffect(resize);
  return (
    <textarea
      ref={ref}
      {...rest}
      className={[styles.textarea, className].filter(Boolean).join(' ')}
      onChange={(e) => { resize(); onChange?.(e); }}
      rows={1}
    />
  );
};
