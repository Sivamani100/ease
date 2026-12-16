import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { checkDomain } from './allowList.js';

export interface BrowserSessionOptions {
  profileDir?: string;
  artifactDir: string;
  allowedDomains?: string[];
  headless?: boolean;
}

interface PlaywrightLike {
  chromium: {
    launchPersistentContext(dir: string, opts: Record<string, unknown>): Promise<PlaywrightContext>;
  };
}
interface PlaywrightContext {
  newPage(opts?: Record<string, unknown>): Promise<PlaywrightPage>;
  close(): Promise<void>;
}
interface PlaywrightPage {
  goto(url: string): Promise<unknown>;
  click(selector: string): Promise<unknown>;
  fill(selector: string, text: string): Promise<unknown>;
  press(key: string): Promise<unknown>;
  screenshot(opts?: Record<string, unknown>): Promise<Buffer>;
  content(): Promise<string>;
  evaluate(fn: string): Promise<unknown>;
  waitForLoadState(state?: string): Promise<unknown>;
}

const BANNER_SCRIPT = `(() => {
  const bar = document.createElement('div');
  bar.textContent = 'EASE is controlling this window';
  Object.assign(bar.style, { position: 'fixed', top: '0', left: '0', right: '0', zIndex: '2147483647', background: '#6C8CFF', color: '#0B0D10', font: '600 13px Inter, sans-serif', padding: '6px 12px' });
  document.body.appendChild(bar);
})();`;

/** Playwright-backed browser session; degrades to a typed error without Playwright. */
export class BrowserSession {
  private context: PlaywrightContext | undefined;
  private page: PlaywrightPage | undefined;
  private recording = false;
  private readonly opts: Required<Pick<BrowserSessionOptions, 'artifactDir'>> & BrowserSessionOptions;

  constructor(opts: BrowserSessionOptions) {
    this.opts = {
      artifactDir: opts.artifactDir,
      profileDir: opts.profileDir ?? join(homedir(), '.ease', 'browser-profile'),
      allowedDomains: opts.allowedDomains ?? [],
      headless: opts.headless ?? false
    };
  }

  private async ensure(): Promise<void> {
    if (this.page) return;
    const mod = (await import('playwright')) as unknown as PlaywrightLike | undefined;
    if (!mod?.chromium) throw new Error('Playwright is not installed in the agent host; browser tools are unavailable.');
    mkdirSync(this.opts.profileDir!, { recursive: true });
    this.context = await mod.chromium.launchPersistentContext(this.opts.profileDir!, { headless: this.opts.headless });
    this.page = await this.context.newPage(
      this.recording ? { recordVideo: { dir: this.opts.artifactDir } } : undefined as unknown as Record<string, unknown>
    );
  }

  async open(url: string): Promise<string> {
    const verdict = checkDomain(url, { allowed: this.opts.allowedDomains ?? [] });
    if (!verdict.ok) return `${verdict.reason} ${verdict.action}`;
    await this.ensure();
    await this.page!.goto(url);
    await this.page!.evaluate(BANNER_SCRIPT).catch(() => undefined);
    return `opened ${url}`;
  }

  async click(selector: string): Promise<string> { await this.ensure(); await this.page!.click(selector); return `clicked ${selector}`; }
  async type(selector: string, text: string): Promise<string> { await this.ensure(); await this.page!.fill(selector, text); return `typed into ${selector}`; }
  async press(key: string): Promise<string> { await this.ensure(); await this.page!.press(key); return `pressed ${key}`; }
  async scroll(amount: number): Promise<string> { await this.ensure(); await this.page!.evaluate(`window.scrollBy(0, ${amount})`); return `scrolled ${amount}px`; }
  async wait(): Promise<string> { await this.ensure(); await this.page!.waitForLoadState('networkidle'); return 'network idle'; }
  async screenshot(): Promise<string> {
    await this.ensure();
    const buf = await this.page!.screenshot({ fullPage: true });
    const name = `screenshot-${randomUUID().slice(0, 8)}.png`;
    const path = join(this.opts.artifactDir, name);
    const fs = await import('node:fs/promises');
    await fs.mkdir(this.opts.artifactDir, { recursive: true });
    await fs.writeFile(path, buf);
    return path;
  }
  async readPage(): Promise<string> {
    await this.ensure();
    const html = await this.page!.content();
    const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return text.slice(0, 4000);
  }
  async consoleLogs(): Promise<string> { return 'console capture requires page-level listener wiring (Phase 11 polish)'; }
  async networkErrors(): Promise<string> { return 'network capture requires context-level listener wiring (Phase 11 polish)'; }

  startRecording(): void { this.recording = true; }

  async stopRecording(): Promise<string> {
    await this.context?.close();
    this.context = undefined;
    this.page = undefined;
    this.recording = false;
    return join(this.opts.artifactDir, 'video.webm');
  }
}
