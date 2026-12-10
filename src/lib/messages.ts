/**
 * Typed message protocol between the side panel, background worker and content scripts.
 */
import type { DistractionCandidate, JobStage, OperationKind, PageContext, RenderReport, Scope, TransformMode } from "../types";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string; code?: string };

// ---------- side panel / background → content ----------
export type ContentRequest =
  | { type: "content/ping" }
  | { type: "content/getPageContext" }
  | { type: "content/report" }
  | { type: "content/detectDistractions" }
  | { type: "content/startPicker" }
  | { type: "content/stopPicker" }
  | { type: "content/previewOperations"; operations: { op: OperationKind; selector: string }[] }
  | { type: "content/clearPreview" };

export interface ContentResponses {
  "content/ping": { ok: true; domain: string };
  "content/getPageContext": PageContext;
  "content/report": RenderReport;
  "content/detectDistractions": DistractionCandidate[];
  "content/startPicker": { ok: true };
  "content/stopPicker": { ok: true };
  "content/previewOperations": { matched: number };
  "content/clearPreview": { ok: true };
}

export function sendToTab<M extends ContentRequest>(tabId: number, message: M): Promise<ContentResponses[M["type"]]> {
  return chrome.tabs.sendMessage(tabId, message);
}

// ---------- side panel / content → background ----------
export interface TransformJob {
  jobId: string;
  tabId: number;
  prompt: string;
  mode: TransformMode;
  scope: Scope;
  /** Restrict the change to one element (picker "Change appearance"). */
  targetSelector?: string;
  /** Replace this transformation instead of adding (Reapply / refine). */
  replaceId?: string;
}

export interface ReconstructJob {
  jobId: string;
  tabId: number;
  prompt: string;
  scope: Scope;
  replaceId?: string;
}

export interface JobOutcome {
  stage: Extract<JobStage, "success" | "failed" | "no-changes" | "unsupported">;
  message: string;
  transformationId?: string;
  report?: RenderReport;
  warnings?: string[];
}

export type BackgroundRequest =
  | { type: "bg/transform"; job: TransformJob }
  | { type: "bg/reconstruct"; job: ReconstructJob }
  | { type: "bg/backendStatus" }
  | { type: "bg/testDesignSystem" }
  | { type: "bg/usage" }
  | { type: "bg/ensureAccess"; tabId: number }
  // Sent by the in-page picker (sender.tab identifies the page; payload never names a domain).
  | { type: "bg/pickerSaveRule"; operations: { op: OperationKind; selector: string }[]; label: string; scope: "domain" | "page" }
  | { type: "bg/pickerAiChange"; selector: string; prompt: string }
  | { type: "bg/pickerClosed" };

export interface BackendStatus {
  provider: string;
  model: string;
  designSystemMcp: { configured: boolean; name: string | null };
  limits: { perMinute: number; perDay: number };
}

export interface UsageSummary {
  day: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  limitPerDay: number;
}

export interface BackgroundResponses {
  "bg/transform": JobOutcome;
  "bg/reconstruct": JobOutcome;
  "bg/backendStatus": Result<BackendStatus>;
  "bg/testDesignSystem": Result<{ components: string[]; source: string }>;
  "bg/usage": Result<UsageSummary>;
  "bg/ensureAccess": Result<{ injected: boolean }>;
  "bg/pickerSaveRule": Result<{ id: string }>;
  "bg/pickerAiChange": JobOutcome;
  "bg/pickerClosed": { ok: true };
}

export function sendToBackground<M extends BackgroundRequest>(message: M): Promise<BackgroundResponses[M["type"]]> {
  return chrome.runtime.sendMessage(message);
}

// ---------- background → side panel broadcasts ----------
export type Broadcast =
  | { type: "broadcast/progress"; jobId: string; stage: JobStage; message: string }
  | { type: "broadcast/pickerClosed" };
