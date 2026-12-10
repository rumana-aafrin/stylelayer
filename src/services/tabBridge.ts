/** Side panel → content script calls for the active tab. */
import { sendToBackground, sendToTab, type ContentRequest, type ContentResponses } from "../lib/messages";

export async function callTab<M extends ContentRequest>(tabId: number, message: M): Promise<ContentResponses[M["type"]]> {
  try {
    return await sendToTab(tabId, message);
  } catch {
    // Tabs opened before access was granted (or before an extension reload) have no script yet.
    const res = await sendToBackground({ type: "bg/ensureAccess", tabId });
    if (!res.ok) throw new Error(res.error);
    return sendToTab(tabId, message);
  }
}
