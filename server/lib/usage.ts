/** Daily usage tracking (requests + tokens), persisted to DATA_DIR/usage.json. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { UsageRecord } from "../providers/types";

interface Day {
  day: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  byModel: Record<string, { inputTokens: number; outputTokens: number }>;
}

const today = () => new Date().toISOString().slice(0, 10);

export class UsageTracker {
  private current: Day;
  private file: string | null;

  constructor(dataDir: string | null) {
    this.file = dataDir ? join(dataDir, "usage.json") : null;
    this.current = this.load();
  }

  private empty(): Day {
    return { day: today(), requests: 0, inputTokens: 0, outputTokens: 0, byModel: {} };
  }

  private load(): Day {
    if (!this.file) return this.empty();
    try {
      const d = JSON.parse(readFileSync(this.file, "utf8")) as Day;
      return d.day === today() ? d : this.empty();
    } catch {
      return this.empty();
    }
  }

  private roll(): void {
    if (this.current.day !== today()) this.current = this.empty();
  }

  get requestsToday(): number {
    this.roll();
    return this.current.requests;
  }

  countRequest(): void {
    this.roll();
    this.current.requests++;
    this.save();
  }

  record(u: UsageRecord): void {
    this.roll();
    this.current.inputTokens += u.inputTokens;
    this.current.outputTokens += u.outputTokens;
    const m = (this.current.byModel[u.model] ??= { inputTokens: 0, outputTokens: 0 });
    m.inputTokens += u.inputTokens;
    m.outputTokens += u.outputTokens;
    this.save();
    console.log(`[usage] ${u.model} in=${u.inputTokens} out=${u.outputTokens} (today: ${this.current.requests} req)`);
  }

  summary(): Day {
    this.roll();
    return { ...this.current };
  }

  private save(): void {
    if (!this.file) return;
    try {
      mkdirSync(join(this.file, ".."), { recursive: true });
      writeFileSync(this.file, JSON.stringify(this.current, null, 2));
    } catch (err) {
      console.warn("[usage] could not persist usage:", (err as Error).message);
    }
  }
}
