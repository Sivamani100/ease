export type HardwareTier = 'cpu-only' | 'le6gb' | '8to12gb' | '16to24gb' | '24gbplus';

export interface HardwareFacts {
  vramGb: number;   // dedicated GPU VRAM; 0 for pure CPU / iGPU
  ramGb: number;
  diskFreeGb: number;
}

export interface RecommendedModels {
  agent: string;
  autocomplete: string;
  embeddings: string;
}

export interface HardwareReport extends HardwareFacts {
  tier: HardwareTier;
  verdict: string;
  recommended: RecommendedModels;
}

/** Maps measured facts to exactly one of the five tiers. Pure function. */
export function classifyTier(facts: HardwareFacts): HardwareTier {
  if (facts.vramGb <= 0) return 'cpu-only';
  if (facts.vramGb <= 6) return 'le6gb';
  if (facts.vramGb <= 12) return '8to12gb';
  if (facts.vramGb <= 24) return '16to24gb';
  return '24gbplus';
}

/** Tier rank for monotonicity checks. Pure function. */
export function tierRank(tier: HardwareTier): number {
  return ({ 'cpu-only': 0, le6gb: 1, '8to12gb': 2, '16to24gb': 3, '24gbplus': 4 })[tier];
}

/** Recommended default models per tier. Pure function. */
export function recommendedModels(tier: HardwareTier): RecommendedModels {
  const table: Record<HardwareTier, RecommendedModels> = {
    'cpu-only': { agent: 'qwen2.5-coder:7b', autocomplete: 'qwen2.5-coder:1.5b', embeddings: 'nomic-embed-text' },
    le6gb: { agent: 'qwen2.5-coder:7b', autocomplete: 'qwen2.5-coder:1.5b', embeddings: 'nomic-embed-text' },
    '8to12gb': { agent: 'qwen2.5-coder:14b', autocomplete: 'qwen2.5-coder:1.5b', embeddings: 'nomic-embed-text' },
    '16to24gb': { agent: 'qwen2.5-coder:32b', autocomplete: 'qwen2.5-coder:3b', embeddings: 'nomic-embed-text' },
    '24gbplus': { agent: 'qwen2.5-coder:32b', autocomplete: 'qwen2.5-coder:7b', embeddings: 'nomic-embed-text' }
  };
  return table[tier];
}

function verdictFor(tier: HardwareTier, ramGb: number): string {
  const caps: Record<HardwareTier, string> = {
    'cpu-only': `Runs comfortably on CPU with ${ramGb} GB RAM: expect solid results from 3B–7B coder models.`,
    le6gb: 'Your PC can comfortably run models up to ~7B parameters.',
    '8to12gb': 'Your PC can comfortably run models up to ~14B parameters.',
    '16to24gb': 'Your PC can comfortably run models up to ~32B parameters.',
    '24gbplus': 'Your PC can run 32B-class models with headroom for parallel agents.'
  };
  return caps[tier];
}

/** Collects facts via pluggable probes so tests can inject values. */
export interface HardwareProbes {
  totalRamGb(): Promise<number>;
  gpuName(): Promise<string>;
  dedicatedVramGb(): Promise<number>;
  diskFreeGb(): Promise<number>;
}

export class HardwareDetector {
  constructor(private readonly probes: HardwareProbes) {}

  async report(): Promise<HardwareReport> {
    const [ramGb, vramGb, diskFreeGb] = await Promise.all([
      this.probes.totalRamGb(),
      this.probes.dedicatedVramGb(),
      this.probes.diskFreeGb()
    ]);
    const facts: HardwareFacts = { vramGb, ramGb, diskFreeGb };
    const tier = classifyTier(facts);
    return { ...facts, tier, verdict: verdictFor(tier, ramGb), recommended: recommendedModels(tier) };
  }
}

/** Windows probes using PowerShell CIM/nvidia-smi; failures degrade to CPU tier inputs. */
export function windowsProbes(shell: { run(cmd: string): Promise<string> } ): HardwareProbes {
  const num = (s: string | undefined, fallback = 0) => {
    const n = Number((s ?? '').replace(/[^\d.]/g, ''));
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    totalRamGb: async () => {
      try { return num(await shell.run('(Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB')); } catch { return 8; }
    },
    gpuName: async () => {
      try { return (await shell.run("(Get-CimInstance Win32_VideoController | Select-Object -First 1).Name")) ?? 'unknown'; } catch { return 'unknown'; }
    },
    dedicatedVramGb: async () => {
      try {
        const out = await shell.run('nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits');
        const first = out.split(/[\r\n,]+/).find((l) => /\d/.test(l));
        if (first) return num(first);
      } catch { /* no nvidia-smi */ }
      try {
        const out = await shell.run('(Get-CimInstance Win32_VideoController | Select-Object -First 1).AdapterRAM/1GB');
        const v = num(out);
        // Shared-memory iGPUs report tiny dedicated segments; treat <=4 GB as non-accelerated tier.
        return v >= 4 ? v : 0;
      } catch { return 0; }
    },
    diskFreeGb: async () => {
      try { return num(await shell.run('(Get-PSDrive C).Free/1GB')); } catch { return 0; }
    }
  };
}
