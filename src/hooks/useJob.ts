import { useCallback, useEffect, useRef, useState } from "react";
import { createId } from "../lib/ids";
import { sendToBackground, type Broadcast, type JobOutcome, type ReconstructJob, type TransformJob } from "../lib/messages";
import type { JobStage } from "../types";

export interface JobState {
  stage: JobStage | "idle";
  message: string;
  warnings: string[];
  outcome: JobOutcome | null;
}

const IDLE: JobState = { stage: "idle", message: "", warnings: [], outcome: null };

/** Runs AI jobs in the background worker and mirrors their progress broadcasts. */
export function useJob() {
  const [state, setState] = useState<JobState>(IDLE);
  const current = useRef<string | null>(null);

  useEffect(() => {
    const onMessage = (msg: Broadcast) => {
      if (msg?.type === "broadcast/progress" && msg.jobId === current.current) {
        setState((s) => ({ ...s, stage: msg.stage, message: msg.message }));
      }
    };
    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }, []);

  const finish = (outcome: JobOutcome | undefined) => {
    current.current = null;
    const o = outcome ?? { stage: "failed" as const, message: "The background worker didn't respond. Try again." };
    setState({ stage: o.stage, message: o.message, warnings: o.warnings ?? [], outcome: o });
    return o;
  };

  const transform = useCallback(async (job: Omit<TransformJob, "jobId">) => {
    const jobId = createId();
    current.current = jobId;
    setState({ stage: "submitted", message: "Request submitted", warnings: [], outcome: null });
    return finish(await sendToBackground({ type: "bg/transform", job: { ...job, jobId } }).catch(() => undefined));
  }, []);

  const reconstruct = useCallback(async (job: Omit<ReconstructJob, "jobId">) => {
    const jobId = createId();
    current.current = jobId;
    setState({ stage: "submitted", message: "Request submitted", warnings: [], outcome: null });
    return finish(await sendToBackground({ type: "bg/reconstruct", job: { ...job, jobId } }).catch(() => undefined));
  }, []);

  const report = useCallback((stage: JobState["stage"], message: string) => setState({ stage, message, warnings: [], outcome: null }), []);
  const reset = useCallback(() => setState(IDLE), []);
  const busy = ["submitted", "analysing", "generating", "applying"].includes(state.stage);

  return { state, busy, transform, reconstruct, report, reset };
}
