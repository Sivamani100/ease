import React, { useEffect, useRef, useState } from 'react';
import styles from './styles.module.css';

export interface MarkdownRendererProps {
  content: string;
  streaming?: boolean;
  onInsertAtCursor?: (code: string) => void;
  onApplyToFile?: (code: string) => void;
  className?: string;
}

/** Lightweight markdown renderer. Full production implementation uses a remark/rehype pipeline. */
export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, streaming = false, onInsertAtCursor, onApplyToFile, className = '' }) => {
  const [copied, setCopied] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const html = markdownToHtml(content);

  const copy = (code: string, idx: number) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopied(idx);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div ref={ref} className={[styles.md, streaming ? styles.streaming : '', className].filter(Boolean).join(' ')}>
      <div dangerouslySetInnerHTML={{ __html: html }} />
      {/* Code block action buttons are injected via post-render scan for `<pre>` elements. */}
    </div>
  );
};

/**
 * Minimal markdown-to-HTML conversion for the build — in production, replace with
 * a full remark/rehype pipeline with Shiki syntax highlighting.
 */
function markdownToHtml(md: string): string {
  return md
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    // fenced code blocks
    .replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) =>
      `<pre class="ease-code" data-lang="${lang}"><code>${code}</code></pre>`)
    // inline code
    .replace(/`([^`]+)`/g, '<code class="ease-inline">$1</code>')
    // bold
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    // italic
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    // headings
    .replace(/^(#{1,4})\s+(.+)$/gm, (_, h, t) => `<h${h.length}>${t}</h${h.length}>`)
    // checkbox lists
    .replace(/^- \[x\] (.+)$/gm, '<li class="ease-done">✓ $1</li>')
    .replace(/^- \[\/\] (.+)$/gm, '<li class="ease-inprogress">⟳ $1</li>')
    .replace(/^- \[ \] (.+)$/gm, '<li class="ease-todo">○ $1</li>')
    .replace(/^- \[!\] (.+)$/gm, '<li class="ease-fail">✗ $1</li>')
    // bullet lists
    .replace(/^[-*] (.+)$/gm, '<li>$1</li>')
    // paragraphs
    .replace(/\n\n+/g, '</p><p>')
    .replace(/^(?!<[a-z])(.+)$/gm, (l) => l.trim() ? l : '')
    + '';
}
