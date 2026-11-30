/** Additive schema-version normalizers ensuring older saved drafts and tokens never fail newer UI renderers. */

export interface NormalizedArchetypeTokens {
  schemaVersion: number;
  colors: Record<string, string>;
  fonts: Record<string, string>;
  motionPreset: string;
  extra: Record<string, unknown>;
}

/** Normalize versioned template archetype tokens with backward-compatible additive defaults. */
export function normalizeArchetypeTokens(
  rawTokens: Record<string, unknown> | null | undefined,
  schemaVersion = 1
): NormalizedArchetypeTokens {
  const input = rawTokens && typeof rawTokens === 'object' ? rawTokens : {};
  const colors =
    input.colors && typeof input.colors === 'object'
      ? (input.colors as Record<string, string>)
      : {};
  const fonts =
    input.fonts && typeof input.fonts === 'object'
      ? (input.fonts as Record<string, string>)
      : {};
  const motionPreset = typeof input.motionPreset === 'string' ? input.motionPreset : 'subtle';
  const { colors: _c, fonts: _f, motionPreset: _m, ...rest } = input;

  return {
    schemaVersion,
    colors,
    fonts,
    motionPreset,
    extra: rest,
  };
}

export interface NormalizedSectionConfig {
  sectionKey: string;
  schemaVersion: number;
  enabled: boolean;
  config: Record<string, unknown>;
}

/** Normalize versioned section configuration payloads without mutating historical snapshots. */
export function normalizeSectionConfig(
  sectionKey: string,
  rawConfig: Record<string, unknown> | null | undefined,
  schemaVersion = 1
): NormalizedSectionConfig {
  const input = rawConfig && typeof rawConfig === 'object' ? rawConfig : {};
  const enabled = typeof input.enabled === 'boolean' ? input.enabled : true;

  return {
    sectionKey,
    schemaVersion,
    enabled,
    config: input,
  };
}

