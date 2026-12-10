/**
 * The transformation pipeline. Runs in the background worker so it survives the
 * side panel re-rendering and can also be triggered by the in-page picker.
 *
 *   consent → inspect page (content script) → backend/Claude → validate (Zod)
 *   → normalise + sanitise → save to storage (the content script renders it)
 *   → verify on the page → report
 */
import { normalizeMappings, normalizeTransformPlan } from "../ai/normalize";
import { errorMessage } from "../lib/errors";
import { domainFromUrl, pathFromUrl } from "../lib/domain";
import type { JobOutcome, ReconstructJob, TransformJob } from "../lib/messages";
import { sendToTab } from "../lib/messages";
import { sanitizeTokenVariable } from "../lib/sanitizeCss";
import { composeRenderPlan } from "../transformations/compose";
import { addTransformation, findTransformation, getProfiles, replaceTransformation, type NewTransformation } from "../storage/profiles";
import { getSettings } from "../storage/settings";
import type { CssVariable, DesignSystemPayload, PageContext, RenderReport } from "../types";
import { ensureInjected, hasAccess } from "./access";
import { backend, BackendError } from "./backendClient";
import { progress } from "./progress";
import type { DesignSystemManifest } from "../design-system/manifest";
import { enforceTokens, removedNote, tokenNames } from "../design-system/tokens";

interface TabInfo {
  domain: string;
  path: string;
}

async function resolveTab(tabId: number): Promise<TabInfo | JobOutcome> {
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  const domain = domainFromUrl(tab?.url);
  if (!tab?.url || !domain) return { stage: "unsupported", message: "StyleLayer can't change this page (browser pages and the Web Store are off-limits)." };
  if (!(await hasAccess(tab.url))) return { stage: "unsupported", message: `StyleLayer doesn't have access to ${domain} yet. Enable it in the side panel.` };
  return { domain, path: pathFromUrl(tab.url) };
}

async function preflight(jobId: string, tabId: number): Promise<{ info: TabInfo; page: PageContext } | JobOutcome> {
  progress(jobId, "submitted", "Request received");
  const settings = await getSettings();
  if (!settings.aiConsent) {
    return { stage: "failed", message: "AI features are off until you allow StyleLayer to send a page summary to your AI backend (Settings → Privacy)." };
  }
  const info = await resolveTab(tabId);
  if ("stage" in info) return info;
  progress(jobId, "analysing", "Analysing the website…");
  await ensureInjected(tabId);
  const page = await sendToTab(tabId, { type: "content/getPageContext" });
  return { info, page };
}

async function currentCss(domain: string, path: string, excludeId?: string): Promise<string> {
  const { site, global } = await getProfiles(domain);
  const strip = (p: typeof site) => (p && excludeId ? { ...p, transformations: p.transformations.filter((t) => t.id !== excludeId) } : p);
  return composeRenderPlan({ site: strip(site), global: strip(global), path, enabledEverywhere: true }).css.slice(0, 60_000);
}

async function save(domain: string, input: NewTransformation, replaceId?: string): Promise<string> {
  if (replaceId && (await findTransformation(domain, replaceId))) {
    await replaceTransformation(domain, replaceId, input, "reapply");
    return replaceId;
  }
  return (await addTransformation(domain, input)).id;
}

async function verify(tabId: number): Promise<RenderReport | undefined> {
  try {
    return await sendToTab(tabId, { type: "content/report" });
  } catch {
    return undefined;
  }
}

function failure(err: unknown): JobOutcome {
  if (err instanceof BackendError && err.code === "rate_limited") return { stage: "failed", message: err.message };
  return { stage: "failed", message: errorMessage(err) };
}

export async function runTransform(job: TransformJob): Promise<JobOutcome> {
  try {
    const pre = await preflight(job.jobId, job.tabId);
    if ("stage" in pre) return done(job.jobId, pre);
    const { info, page } = pre;

    progress(job.jobId, "generating", "Generating the transformation…");
    const { plan } = await backend.transform({
      prompt: job.prompt,
      mode: job.mode,
      page,
      existingCss: await currentCss(info.domain, info.path, job.replaceId),
      targetSelector: job.targetSelector,
    });

    const result = normalizeTransformPlan(plan);
    // Element-scoped requests may only touch that element.
    const operations = job.targetSelector ? result.operations.filter((o) => o.selector === job.targetSelector) : result.operations;
    if (!result.css.trim() && operations.length === 0 && result.variables.length === 0) {
      return done(job.jobId, {
        stage: "no-changes",
        message: plan.unsupported[0] ? `No changes: ${plan.unsupported[0]}` : "The AI didn't find anything to change for that request.",
      });
    }

    progress(job.jobId, "applying", "Applying changes…");
    const id = await save(
      info.domain,
      {
        source: "ai",
        mode: job.mode,
        title: job.prompt.slice(0, 80),
        prompt: job.prompt,
        summary: result.summary,
        scope: job.scope,
        css: result.css,
        variables: result.variables,
        htmlFilters: [],
        operations,
        classMappings: [],
        features: [],
        details: result.details,
      },
      job.replaceId,
    );
    const report = await verify(job.tabId);
    const warnings = [
      ...result.rejected.map((r) => `Rejected: ${r}`),
      ...(report?.blockedOperations ?? []).map((b) => `Protected ${b.selector}: ${b.reason}`),
      ...result.details.risks.map((r) => `Risk: ${r}`),
    ];
    return done(job.jobId, { stage: "success", message: result.summary, transformationId: id, report, warnings });
  } catch (err) {
    return done(job.jobId, failure(err));
  }
}

function themesFromManifest(manifest: DesignSystemManifest | null): Record<string, CssVariable[]> {
  const themes: Record<string, CssVariable[]> = {};
  for (const theme of manifest?.themes ?? []) {
    themes[theme.name] = Object.entries(theme.tokens)
      .map(([n, v]) => sanitizeTokenVariable(n, v))
      .filter((v): v is CssVariable => v !== null);
  }
  return themes;
}

/** Experimental: rebuild the page with a real design system's components. */
export async function runReconstruct(job: ReconstructJob): Promise<JobOutcome> {
  try {
    const settings = await getSettings();
    const ds = settings.designSystem;
    if (ds.source === "none") return done(job.jobId, { stage: "failed", message: "Connect a design system first (Settings → Design system)." });

    const pre = await preflight(job.jobId, job.tabId);
    if ("stage" in pre) return done(job.jobId, pre);
    const { info, page } = pre;

    progress(job.jobId, "analysing", "Loading the design system…");
    const fetched = await backend.fetchDesignSystem(ds.source === "manifest" ? ds.manifestUrl : undefined, ds.source === "mcp" ? ds.stylesheetUrls : []);
    if (ds.source === "manifest" && !fetched.manifest) throw new Error("The design-system manifest couldn't be loaded.");

    progress(job.jobId, "generating", "Mapping page elements to components…");
    const { plan, verifiedCatalogue } = await backend.reconstruct({
      prompt: job.prompt,
      page,
      designSystem: ds.source === "manifest" ? { source: "manifest", manifest: fetched.manifest! } : { source: "mcp" },
    });

    const { mappings, unmapped } =
      ds.source === "manifest" ? normalizeMappings(plan, { manifest: fetched.manifest! }) : normalizeMappings(plan, { catalogue: verifiedCatalogue ?? [] });
    // Token-styled CSS for elements no component class covers. The backend already checked it;
    // check again here against the manifest (never trust a network response more than needed).
    const known = fetched.manifest ? tokenNames(fetched.manifest) : null;
    const tokenCheck = known ? enforceTokens(plan.css, (n) => known.has(n)) : { css: plan.css, removed: [] };
    const tokenWarning = removedNote(tokenCheck.removed, fetched.manifest?.name ?? "the design system");
    const hasCss = /\{[^{}]*[^\s{}][^{}]*\}/.test(tokenCheck.css); // at least one non-empty rule block

    if (mappings.length === 0 && !hasCss) {
      return done(job.jobId, {
        stage: "no-changes",
        message: "No elements could be confidently mapped to design-system components, so the original page was kept.",
        warnings: unmapped.slice(0, 8).map((u) => `${u.selector}: ${u.reason}`),
      });
    }

    const themes = themesFromManifest(fetched.manifest);
    const activeTheme = plan.theme && themes[plan.theme] ? plan.theme : (Object.keys(themes)[0] ?? null);
    const designSystem: DesignSystemPayload = {
      name: fetched.manifest?.name ?? "Design system (MCP)",
      stylesheet: fetched.stylesheet,
      allowedOrigins: fetched.allowedOrigins,
      themes,
      activeTheme,
      unmapped,
    };

    progress(job.jobId, "applying", "Rendering components…");
    const normalised = normalizeTransformPlan({
      summary: plan.summary,
      tokens: [],
      typography: [],
      colors: [],
      spacing: [],
      layout: [],
      accessibility: [],
      css: tokenCheck.css,
      operations: [],
      risks: plan.risks,
      unsupported: [],
    });
    const id = await save(
      info.domain,
      {
        source: "design-system",
        mode: "design-system",
        title: `Rebuilt with ${designSystem.name}`,
        prompt: job.prompt || "Rebuild this website using my design system",
        summary: plan.summary,
        scope: job.scope,
        css: normalised.css,
        variables: [],
        htmlFilters: [],
        operations: [],
        classMappings: mappings,
        features: [],
        designSystem,
        details: { ...normalised.details, unsupported: unmapped.map((u) => `${u.selector}: ${u.reason}`).slice(0, 12) },
      },
      job.replaceId,
    );
    const report = await verify(job.tabId);
    return done(job.jobId, {
      stage: "success",
      message: `${mappings.length} element group(s) mapped to ${designSystem.name} components${hasCss ? `, other elements styled with ${designSystem.name} tokens` : ""}; ${unmapped.length} kept original.`,
      transformationId: id,
      report,
      warnings: [...(tokenWarning ? [tokenWarning] : []), ...plan.risks.map((r) => `Risk: ${r}`)],
    });
  } catch (err) {
    return done(job.jobId, failure(err));
  }
}

function done(jobId: string, outcome: JobOutcome): JobOutcome {
  progress(jobId, outcome.stage, outcome.message);
  return outcome;
}
