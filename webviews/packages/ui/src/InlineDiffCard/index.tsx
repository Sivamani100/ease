import React from 'react';
import styles from './styles.module.css';

export interface InlineDiffLine { type: 'context' | 'add' | 'remove'; text: string }
export interface InlineDiffCardProps {
  filePath: string;
  added: number;
  removed: number;
  lines: InlineDiffLine[];
  onAccept(): void;
  onReject(): void;
  onOpenDiff?(): void;
}

export const InlineDiffCard: React.FC<InlineDiffCardProps> = ({ filePath, added, removed, lines, onAccept, onReject, onOpenDiff }) => (
  <div className={styles.card} role="group" aria-label={`Diff for ${filePath}`}>
    <div className={styles.header}>
      <span className={styles.path}>{filePath}</span>
      <span className={styles.stats}>
        {added > 0 && <span className={styles.add}>+{added}</span>}
        {removed > 0 && <span className={styles.rem}>-{removed}</span>}
      </span>
    </div>
    <pre className={styles.diff}>
      {lines.map((l, i) => (
        <div key={i} className={[styles.line, styles[l.type]].join(' ')}>
          <span className={styles.gutter}>{l.type === 'add' ? '+' : l.type === 'remove' ? '-' : ' '}</span>
          <code>{l.text}</code>
        </div>
      ))}
    </pre>
    <div className={styles.actions}>
      <button className={styles.accept} onClick={onAccept} aria-label="Accept change">Accept</button>
      <button className={styles.reject} onClick={onReject} aria-label="Reject change">Reject</button>
      {onOpenDiff && <button className={styles.diff_btn} onClick={onOpenDiff} aria-label="Open full diff">View diff</button>}
    </div>
  </div>
);
