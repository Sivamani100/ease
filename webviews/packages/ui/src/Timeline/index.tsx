import React, { ReactNode, useState } from 'react';
import styles from './styles.module.css';

export type StepStatus = 'running' | 'done' | 'failed';

export interface TimelineProps { children: ReactNode }
export const Timeline: React.FC<TimelineProps> = ({ children }) => <ol className={styles.timeline}>{children}</ol>;

export interface TimelineItemProps {
  icon: ReactNode;
  summary: string;
  status: StepStatus;
  defaultExpanded?: boolean;
  children?: ReactNode;
}

export const TimelineItem: React.FC<TimelineItemProps> = ({ icon, summary, status, defaultExpanded = false, children }) => {
  const [open, setOpen] = useState(defaultExpanded);
  const statusIcon = status === 'running' ? '⟳' : status === 'done' ? '✓' : '✗';
  const statusClass = styles[status] ?? '';
  return (
    <li className={[styles.item, statusClass].filter(Boolean).join(' ')}>
      <button className={styles.header} onClick={() => children && setOpen(!open)} aria-expanded={open}>
        <span className={styles.icon} aria-hidden="true">{icon}</span>
        <span className={styles.summary}>{summary}</span>
        <span className={[styles.statusIcon, statusClass].join(' ')} aria-label={status}>{statusIcon}</span>
        {children && <span className={styles.caret} aria-hidden="true">{open ? '▾' : '▸'}</span>}
      </button>
      {open && children && <div className={styles.detail}>{children}</div>}
    </li>
  );
};
