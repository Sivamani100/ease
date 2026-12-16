import React, { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import styles from './styles.module.css';

export type ToastLevel = 'info' | 'success' | 'warning' | 'danger';

export interface ToastItem { id: string; message: string; level: ToastLevel }

interface ToastCtx { addToast(msg: string, level?: ToastLevel): void }
const Ctx = createContext<ToastCtx>({ addToast: () => undefined });

export const Toast: React.FC<{ item: ToastItem; onClose(): void }> = ({ item, onClose }) => {
  useEffect(() => { const t = setTimeout(onClose, 4000); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={[styles.toast, styles[item.level]].join(' ')} role="status" aria-live="polite">
      <span className={styles.msg}>{item.message}</span>
      <button className={styles.close} onClick={onClose} aria-label="Dismiss">✕</button>
    </div>
  );
};

export const ToastStack: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const addToast = useCallback((message: string, level: ToastLevel = 'info') => {
    const id = `t-${Date.now()}`;
    setToasts((prev) => [...prev, { id, message, level }]);
  }, []);
  const remove = useCallback((id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);
  return (
    <Ctx.Provider value={{ addToast }}>
      {children}
      <div className={styles.stack} aria-live="assertive">
        {toasts.map((t) => <Toast key={t.id} item={t} onClose={() => remove(t.id)} />)}
      </div>
    </Ctx.Provider>
  );
};

export const useToast = (): ToastCtx => useContext(Ctx);
