import type { ModelEntry, Provider } from '../types.js';

/** Merges models across providers, deduplicating by id and annotating badges. */
export class ModelRegistry {
  private readonly providers: Provider[] = [];

  add(provider: Provider): void { this.providers.push(provider); }

  async all(): Promise<ModelEntry[]> {
    const entries: ModelEntry[] = [];
    const seen = new Set<string>();
    for (const p of this.providers) {
      try {
        for (const m of await p.listModels()) {
          if (seen.has(m.id)) continue;
          seen.add(m.id);
          entries.push(m);
        }
      } catch {
        // provider offline: contribute nothing rather than failing the registry
      }
    }
    return entries;
  }

  async byRole(role: ModelEntry['role']): Promise<ModelEntry[]> {
    return (await this.all()).filter((m) => m.role === role);
  }

  async resolve(id: string): Promise<ModelEntry | undefined> {
    return (await this.all()).find((m) => m.id === id);
  }
}
