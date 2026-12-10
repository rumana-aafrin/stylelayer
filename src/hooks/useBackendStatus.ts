import { useCallback, useEffect, useState } from "react";
import { sendToBackground, type BackendStatus } from "../lib/messages";

export function useBackendStatus(backendUrl: string) {
  const [status, setStatus] = useState<{ state: "checking" | "online" | "offline"; info: BackendStatus | null; error: string | null }>({
    state: "checking",
    info: null,
    error: null,
  });

  const check = useCallback(async () => {
    setStatus((s) => ({ ...s, state: "checking" }));
    const res = await sendToBackground({ type: "bg/backendStatus" }).catch(() => null);
    if (res?.ok) setStatus({ state: "online", info: res.data, error: null });
    else setStatus({ state: "offline", info: null, error: res && !res.ok ? res.error : "Background worker unavailable" });
  }, []);

  useEffect(() => {
    void check();
  }, [check, backendUrl]);

  return { ...status, check };
}
