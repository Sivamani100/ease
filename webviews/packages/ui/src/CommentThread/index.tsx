import React, { useState, KeyboardEvent } from 'react';
import styles from './styles.module.css';

export interface Comment { id: string; anchorText: string; comment: string; status: 'pending' | 'resolved' }

export interface CommentThreadProps {
  comments: Comment[];
  onSubmitAll(): void;
  onDelete(id: string): void;
  onApprove(): void;
  onReject(note?: string): void;
}

export const CommentThread: React.FC<CommentThreadProps> = ({ comments, onSubmitAll, onDelete, onApprove, onReject }) => {
  const [rejectNote, setRejectNote] = useState('');
  const pending = comments.filter((c) => c.status === 'pending');
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && e.metaKey) { onReject(rejectNote); setRejectNote(''); } };
  return (
    <div className={styles.thread} aria-label="Artifact comments">
      {pending.length > 0 && (
        <ul className={styles.list}>
          {pending.map((c) => (
            <li key={c.id} className={styles.item}>
              <span className={styles.anchor} title="Anchored text">{c.anchorText.slice(0, 60)}</span>
              <p className={styles.text}>{c.comment}</p>
              <button className={styles.del} onClick={() => onDelete(c.id)} aria-label="Delete comment">Remove</button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.actions}>
        {pending.length > 0 && <button className={styles.submit} onClick={onSubmitAll}>Submit {pending.length} comment{pending.length !== 1 ? 's' : ''}</button>}
        <button className={styles.approve} onClick={onApprove}>Approve / Proceed</button>
        <div className={styles.rejectRow}>
          <textarea className={styles.rejectNote} placeholder="Rejection note (optional)" value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} onKeyDown={handleKeyDown} rows={1} />
          <button className={styles.reject} onClick={() => { onReject(rejectNote || undefined); setRejectNote(''); }}>Reject</button>
        </div>
      </div>
    </div>
  );
};
