import { addTransformation } from "../storage/profiles";
import type { Preset } from "../transformations/presets";
import type { Scope, Transformation, TransformationSource } from "../types";

export function applyPreset(domain: string, preset: Preset, scope: Scope, source: TransformationSource = "preset"): Promise<Transformation> {
  return addTransformation(domain, {
    source,
    mode: preset.mode,
    presetId: preset.id,
    title: preset.name,
    prompt: preset.name,
    summary: preset.description,
    scope,
    css: preset.css,
    variables: preset.variables,
    htmlFilters: preset.htmlFilters,
    operations: [],
    classMappings: [],
    features: preset.features,
  });
}
