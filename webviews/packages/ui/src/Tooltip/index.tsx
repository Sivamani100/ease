import React, { ReactNode, useState } from 'react';
import styles from './styles.module.css';

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right';

export interface TooltipProps {
  content: ReactNode;
  side?: TooltipSide;
  delay?: number;
  children: ReactNode;
}

export const Tooltip: React.FC<TooltipProps> = ({ content, side = 'top', delay = 300, children }) => {
  const [visible, setVisible] = useState(false);
  let timer: ReturnType<typeof setTimeout>;
  const show = () => { timer = setTimeout(() => setVisible(true), delay); };
  const hide = () => { clearTimeout(timer); setVisible(false); };
  return (
    <span className={styles.host} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
      {children}
      {visible && <span className={[styles.tip, styles[side]].join(' ')} role="tooltip">{content}</span>}
    </span>
  );
};
