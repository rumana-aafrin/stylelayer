import { DesignSystemFetchRequestSchema, type DesignSystemFetchResponse } from "../../src/ai/schema";
import { DesignSystemManifestSchema } from "../../src/design-system/manifest";
import type { AppContext } from "../app";
import { fetchText, FetchError, loadStylesheets } from "../lib/fetchSafe";
import { HttpError } from "../lib/http";

/** Loads a design-system manifest and its stylesheets on the extension's behalf (no CORS, no page CSP involvement). */
export async function handleDesignSystemFetch(_ctx: AppContext, body: unknown): Promise<DesignSystemFetchResponse> {
  const parsed = DesignSystemFetchRequestSchema.safeParse(body);
  if (!parsed.success) throw new HttpError(400, "Invalid design-system request", "invalid_request");
  try {
    let manifest = null;
    if (parsed.data.manifestUrl) {
      const raw = await fetchText(parsed.data.manifestUrl, "application/json");
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        throw new HttpError(422, "The manifest isn't valid JSON.", "invalid_manifest");
      }
      const m = DesignSystemManifestSchema.safeParse(json);
      if (!m.success) {
        const issue = m.error.issues[0];
        throw new HttpError(422, `The manifest doesn't match the StyleLayer format: ${issue?.path.join(".")} ${issue?.message}`, "invalid_manifest");
      }
      manifest = m.data;
    }
    const urls = [...(manifest?.stylesheets ?? []), ...parsed.data.stylesheetUrls].slice(0, 10);
    const { css, allowedOrigins } = urls.length ? await loadStylesheets(urls) : { css: "", allowedOrigins: [] };
    return { manifest, stylesheet: css, allowedOrigins };
  } catch (err) {
    if (err instanceof FetchError) throw new HttpError(502, err.message, "fetch_failed");
    throw err;
  }
}
