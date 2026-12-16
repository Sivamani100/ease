import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { Button } from '../src/Button/index.js';
import { Chip } from '../src/Chip/index.js';
import { Pill } from '../src/Pill/index.js';
import { Card } from '../src/Card/index.js';
import { Timeline, TimelineItem } from '../src/Timeline/index.js';
import { Skeleton } from '../src/Skeleton/index.js';
import { ProgressBar } from '../src/ProgressBar/index.js';
import { ContextMeter } from '../src/ContextMeter/index.js';
import { InlineDiffCard } from '../src/InlineDiffCard/index.js';
import { CommentThread } from '../src/CommentThread/index.js';
import { Dropdown } from '../src/Dropdown/index.js';
import { Tooltip } from '../src/Tooltip/index.js';
import { Modal } from '../src/Modal/index.js';
import { MarkdownRenderer } from '../src/MarkdownRenderer/index.js';
import { Input } from '../src/Input/index.js';
import { Textarea } from '../src/Textarea/index.js';
import { Toast, ToastStack, useToast } from '../src/Toast/index.js';
import { ContextMenu } from '../src/ContextMenu/index.js';

describe('@ease/ui component snapshots', () => {
  it('renders Button in all variants', () => {
    for (const variant of ['primary', 'secondary', 'ghost', 'danger'] as const) {
      const { container } = render(<Button variant={variant}>Save</Button>);
      expect(container.firstChild).toMatchSnapshot(variant);
    }
  });
  it('renders Chip with type icon and remove control', () => {
    const { container } = render(<Chip label="src/app.ts:42" type="file" onRemove={() => undefined} />);
    expect(container.firstChild).toMatchSnapshot();
  });
  it('renders Pill with status dot variants', () => {
    for (const dot of ['green', 'grey', 'red'] as const) {
      const { container } = render(<Pill label="qwen2.5-coder:7b" dot={dot} />);
      expect(container.firstChild).toMatchSnapshot(dot);
    }
  });
  it('renders Card variants with header and footer', () => {
    const { container } = render(
      <Card variant="artifact" header={<span>task.md</span>} footer={<span>v3</span>}>Body</Card>
    );
    expect(container.firstChild).toMatchSnapshot();
  });
  it('renders Timeline with a done step', () => {
    const { container } = render(
      <Timeline>
        <TimelineItem icon="🔍" summary="Searched codebase" status="done">details</TimelineItem>
      </Timeline>
    );
    expect(container.firstChild).toMatchSnapshot();
  });
  it('renders Skeleton and ProgressBar', () => {
    expect(render(<Skeleton width="80px" height="12px" />).container.firstChild).toMatchSnapshot();
    expect(render(<ProgressBar value={64} label="Downloading" />).container.firstChild).toMatchSnapshot();
  });
  it('renders ContextMeter states and Compact action', () => {
    expect(render(<ContextMeter used={2000} max={8192} />).container.firstChild).toMatchSnapshot('low');
    expect(render(<ContextMeter used={7000} max={8192} onCompact={() => undefined} />).container.firstChild).toMatchSnapshot('high');
  });
  it('renders InlineDiffCard with Accept/Reject', () => {
    const { container } = render(
      <InlineDiffCard filePath="src/a.ts" added={3} removed={1}
        lines={[{ type: 'context', text: 'const a = 1;' }, { type: 'add', text: 'const b = 2;' }, { type: 'remove', text: 'const c = 3;' }]}
        onAccept={() => undefined} onReject={() => undefined} />
    );
    expect(container.firstChild).toMatchSnapshot();
  });
  it('renders CommentThread with pending comment', () => {
    const { container } = render(
      <CommentThread comments={[{ id: 'c1', anchorText: 'Add validation', comment: 'also handle empty', status: 'pending' }]}
        onSubmitAll={() => undefined} onDelete={() => undefined} onApprove={() => undefined} onReject={() => undefined} />
    );
    expect(container.firstChild).toMatchSnapshot();
  });
  it('renders Dropdown trigger and items when opened', () => {
    const { container } = render(
      <Dropdown trigger={<span>Mode</span>} items={[{ id: 'planning', label: 'Planning' }, { id: 'fast', label: 'Fast' }]} onSelect={() => undefined} />
    );
    expect(container.firstChild).toMatchSnapshot();
  });
  it('renders Tooltip host with tip content', () => {
    const { container } = render(<Tooltip content="Tokens used / window"><span>meter</span></Tooltip>);
    expect(container.firstChild).toMatchSnapshot();
  });
  it('renders Modal with title and footer', () => {
    const { container } = render(
      <Modal open onClose={() => undefined} title="Model picker" footer={<Button>Close</Button>}>Body</Modal>
    );
    expect(container.querySelector('div[role="dialog"]')).toMatchSnapshot();
  });
  it('renders MarkdownRenderer with code, list, and streaming state', () => {
    const md = '# Plan\n- [x] research\n- [ ] edit\n\n```ts\nconst x: number = 1;\n```';
    expect(render(<MarkdownRenderer content={md} />).container.firstChild).toMatchSnapshot('static');
    expect(render(<MarkdownRenderer content={md} streaming />).container.firstChild).toMatchSnapshot('streaming');
  });
  it('renders Input with error and Textarea auto-grow', () => {
    expect(render(<Input placeholder="Search…" error="required" />).container.firstChild).toMatchSnapshot();
    expect(render(<Textarea placeholder="Ask anything…" autoGrow />).container.firstChild).toMatchSnapshot();
  });
  it('renders Toast item and stack portal', () => {
    expect(render(<Toast item={{ id: 't1', message: 'Model loaded', level: 'success' }} onClose={() => undefined} />).container.firstChild).toMatchSnapshot();
    expect(render(<ToastStack><span>host</span></ToastStack>).container.firstChild).toMatchSnapshot();
    expect(typeof useToast).toBe('function');
  });
  it('renders ContextMenu host', () => {
    const { container } = render(
      <ContextMenu items={[{ id: 'rename', label: 'Rename' }]} onSelect={() => undefined}><span>target</span></ContextMenu>
    );
    expect(container.firstChild).toMatchSnapshot();
  });
});
