import type { Broadcast } from "../lib/messages";
import type { JobStage } from "../types";

/** Broadcasts job progress to the side panel. Missing listeners are fine. */
export function progress(jobId: string, stage: JobStage, message: string): void {
  const msg: Broadcast = { type: "broadcast/progress", jobId, stage, message };
  chrome.runtime.sendMessage(msg).catch(() => undefined);
}
