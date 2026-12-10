import { normalizeTransformPlan } from "../../src/ai/normalize";
import { TransformPlanSchema, TransformRequestSchema } from "../../src/ai/schema";
import type { AppContext } from "../app";
import { HttpError } from "../lib/http";
import { transformPrompt, TRANSFORM_SYSTEM } from "../prompts/transform";

export async function handleTransform(ctx: AppContext, body: unknown) {
  const parsed = TransformRequestSchema.safeParse(body);
  if (!parsed.success) throw new HttpError(400, `Invalid request: ${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}`, "invalid_request");
  const req = parsed.data;

  const result = await ctx.provider.generate({ system: TRANSFORM_SYSTEM, prompt: transformPrompt(req), schema: TransformPlanSchema });
  ctx.usage.record(result.usage);

  // Server-side validation + sanitisation before anything leaves the backend.
  const n = normalizeTransformPlan(result.data);
  const plan = {
    ...result.data,
    css: n.css,
    tokens: result.data.tokens.slice(0, 40), // re-validated by the extension (sanitizeVariable)
    operations: n.operations,
  };
  return { plan, usage: result.usage };
}
