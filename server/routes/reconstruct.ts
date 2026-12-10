import { z } from "zod";
import { ReconstructionPlanSchema, ReconstructRequestSchema } from "../../src/ai/schema";
import { enforceTokens, removedNote, tokenNames } from "../../src/design-system/tokens";
import { sanitizeCss } from "../../src/lib/sanitizeCss";
import type { AppContext } from "../app";
import { HttpError } from "../lib/http";
import { DS_TEST_PROMPT, RECONSTRUCT_SYSTEM, reconstructPrompt } from "../prompts/reconstruct";

/**
 * MCP grounding check: keep only components (and classes) that literally appear
 * in the MCP tool results Claude received. Claims with no evidence are dropped.
 */
export function verifyCatalogue(catalogue: { name: string; classes: string[] }[], toolResults: string[]) {
  const evidence = toolResults.join("\n");
  if (!evidence) return [];
  return catalogue
    .filter((c) => c.name && evidence.includes(c.name))
    .map((c) => ({ name: c.name, classes: c.classes.filter((cls) => cls && evidence.includes(cls)) }))
    .filter((c) => c.classes.length > 0);
}

export async function handleReconstruct(ctx: AppContext, body: unknown) {
  const parsed = ReconstructRequestSchema.safeParse(body);
  if (!parsed.success) throw new HttpError(400, `Invalid request: ${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}`, "invalid_request");
  const req = parsed.data;
  const mcp = req.designSystem.source === "mcp" ? ctx.config.designSystemMcp : undefined;
  if (req.designSystem.source === "mcp" && !mcp) throw new HttpError(400, "No design-system MCP server is configured on the backend (DS_MCP_URL).", "mcp_not_configured");

  const result = await ctx.provider.generate({ system: RECONSTRUCT_SYSTEM, prompt: reconstructPrompt(req), schema: ReconstructionPlanSchema, mcp: mcp ?? undefined });
  ctx.usage.record(result.usage);

  // Token grounding: CSS may only use tokens the design system really defines. Manifest mode
  // checks the manifest's themes; MCP mode accepts a token only if it appears in the tool results.
  const evidence = result.toolResultsText.join("\n");
  const known = req.designSystem.source === "manifest" ? tokenNames(req.designSystem.manifest) : null;
  const tokenCheck = enforceTokens(sanitizeCss(result.data.css), (name) => (known ? known.has(name) : evidence.includes(name)));
  const note = removedNote(tokenCheck.removed, req.designSystem.source === "manifest" ? req.designSystem.manifest.name : "the design system");

  const plan = { ...result.data, css: tokenCheck.css, risks: note ? [...result.data.risks, note] : result.data.risks };
  const verifiedCatalogue = mcp ? verifyCatalogue(result.data.catalogue, result.toolResultsText) : null;
  return { plan, verifiedCatalogue, usage: result.usage };
}

const DsTestSchema = z.object({ components: z.array(z.object({ name: z.string(), classes: z.array(z.string()) })) });

/** Real connectivity test: Claude must call the MCP server, and we only report names found in its results. */
export async function handleDesignSystemTest(ctx: AppContext) {
  const mcp = ctx.config.designSystemMcp;
  if (!mcp) throw new HttpError(400, "No design-system MCP server is configured on the backend (set DS_MCP_URL).", "mcp_not_configured");
  const result = await ctx.provider.generate({ system: "You inspect design systems through MCP tools.", prompt: DS_TEST_PROMPT, schema: DsTestSchema, mcp, maxTokens: 8000 });
  ctx.usage.record(result.usage);
  if (result.toolResultsText.length === 0) {
    throw new HttpError(502, "Claude didn't receive any results from the MCP server, so the connection can't be confirmed.", "mcp_no_results");
  }
  const evidence = result.toolResultsText.join("\n");
  const components = result.data.components.map((c) => c.name).filter((n) => n && evidence.includes(n));
  return { components, source: `mcp:${mcp.name}` };
}
