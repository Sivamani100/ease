import React, { ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';
import styles from './styles.module.css';

export interface ModalProps {
  open: boolean;
  onClose(): void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}

export const Modal: React.FC<ModalProps> = ({ open, onClose, title, children, footer, width = '480px' }) => {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className={styles.overlay} role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={styles.modal} style={{ maxWidth: width }}>
        {title && <div className={styles.header}><span>{title}</span><button onClick={onClose} className={styles.close} aria-label="Close">✕</button></div>}
        <div className={styles.body}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>,
    document.body
  );
};
