export const languages = ["en", "ur", "ps"] as const;
export type Language = (typeof languages)[number];
export type Translation = Record<Language, string>;

export const metadataFields = ["artisan", "region", "tradition", "culturalContext", "sourceAttribution"] as const;
export type MetadataField = (typeof metadataFields)[number];
export type ReviewStatus = "draft" | "reviewed";
export type GuideMetadata = Record<MetadataField, string> & { reviewStatus: ReviewStatus };
export const emptyMetadata: GuideMetadata = {
  artisan: "", region: "", tradition: "", culturalContext: "", sourceAttribution: "", reviewStatus: "draft",
};

export type GuideStep = {
  timestampSeconds: number;
  title: Translation;
  instruction: Translation;
  basis: "observed" | "inferred";
  evidence: Translation;
  why: Translation;
};

type AnalysisGuide = {
  title: Translation;
  overview: Translation;
  tools: Translation[];
  materials: Translation[];
  safety: Translation[];
  safetyEvidence: Translation[];
  mistakes: Translation[];
  gaps: Translation[];
  steps: GuideStep[];
};

// Existing IndexedDB records predate the separate footage-based safety notes.
export type Guide = Omit<AnalysisGuide, "safetyEvidence"> & { safetyEvidence?: Translation[]; metadata: GuideMetadata };
export const guideLists = ["tools", "materials", "safetyEvidence", "safety", "mistakes", "gaps"] as const;

const textSchema = { type: "string" };
const translationSchema = {
  type: "object",
  properties: { en: textSchema, ur: textSchema, ps: textSchema },
  required: languages,
};
// Keep the generation schema simple enough for Gemini's constrained decoder.
// The application validator below enforces list sizes and timestamp bounds.
const listSchema = { type: "array", items: translationSchema };
const guideProperties = {
  title: translationSchema,
  overview: translationSchema,
  tools: listSchema,
  materials: listSchema,
  safety: listSchema,
  safetyEvidence: listSchema,
  mistakes: listSchema,
  gaps: listSchema,
  steps: {
    type: "array",
    items: {
      type: "object",
      properties: {
        timestampSeconds: { type: "number" },
        title: translationSchema,
        instruction: translationSchema,
        basis: { type: "string", enum: ["observed", "inferred"] },
        evidence: translationSchema,
        why: translationSchema,
      },
      required: ["timestampSeconds", "title", "instruction", "basis", "evidence", "why"],
    },
  },
};

export const guideResponseSchema = {
  type: "object",
  properties: {
    isCraft: { type: "boolean" },
    guide: { anyOf: [{ type: "object", properties: guideProperties, required: Object.keys(guideProperties) }, { type: "null" }] },
  },
  required: ["isCraft", "guide"],
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTranslation(value: unknown): value is Translation {
  return isObject(value) && languages.every((language) => {
    const text = value[language];
    return typeof text === "string" && text.trim().length > 0 && text.length <= 3000;
  }) && /\p{Script=Arabic}/u.test(value.ur as string) && /\p{Script=Arabic}/u.test(value.ps as string);
}

function isTranslationList(value: unknown): value is Translation[] {
  return Array.isArray(value) && value.length <= 15 && value.every(isTranslation);
}

export function readGuideResponse(value: unknown, duration: number): Guide | null {
  if (isObject(value) && value.isCraft === false && value.guide === null) return null;
  if (isObject(value) && value.isCraft === true && isGuide(value.guide, duration)) {
    return { ...value.guide, metadata: { ...emptyMetadata } };
  }
  throw new Error("Invalid Gemini guide");
}

function isGuide(value: unknown, duration: number): value is AnalysisGuide {
  if (!isObject(value) || !isTranslation(value.title) || !isTranslation(value.overview)
    || !guideLists.every((key) => isTranslationList(value[key]))
    || !Array.isArray(value.steps) || value.steps.length < 1 || value.steps.length > 12) return false;

  let previous = -1;
  for (const step of value.steps) {
    if (!isObject(step) || typeof step.timestampSeconds !== "number" || !Number.isFinite(step.timestampSeconds)
      || step.timestampSeconds < 0 || step.timestampSeconds <= previous || step.timestampSeconds >= duration
      || !isTranslation(step.title) || !isTranslation(step.instruction)
      || (step.basis !== "observed" && step.basis !== "inferred")
      || !isTranslation(step.evidence) || !isTranslation(step.why)) return false;
    previous = step.timestampSeconds;
  }
  return true;
}

export function formatTimestamp(seconds: number) {
  const rounded = Math.round(seconds * 1000);
  const minutes = Math.floor(rounded / 60_000);
  const remaining = (rounded % 60_000) / 1000;
  return `${String(minutes).padStart(2, "0")}:${remaining < 10 ? "0" : ""}${remaining}`;
}
