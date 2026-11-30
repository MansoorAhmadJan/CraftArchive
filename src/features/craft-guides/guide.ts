export const languages = ["en", "ur", "ps"] as const;
export type Language = (typeof languages)[number];
export type Translation = Record<Language, string>;

export type Guide = {
  title: Translation;
  overview: Translation;
  tools: Translation[];
  materials: Translation[];
  safety: Translation[];
  steps: { timestampSeconds: number; title: Translation; instruction: Translation }[];
};

const textSchema = { type: "string" };
const translationSchema = {
  type: "object",
  properties: { en: textSchema, ur: textSchema, ps: textSchema },
  required: languages,
};
const listSchema = { type: "array", items: translationSchema, maxItems: 15 };
const guideProperties = {
  title: translationSchema,
  overview: translationSchema,
  tools: listSchema,
  materials: listSchema,
  safety: listSchema,
  steps: {
    type: "array",
    maxItems: 12,
    items: {
      type: "object",
      properties: { timestampSeconds: { type: "number", minimum: 0 }, title: translationSchema, instruction: translationSchema },
      required: ["timestampSeconds", "title", "instruction"],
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
  if (isObject(value) && value.isCraft === true && isGuide(value.guide, duration)) return value.guide;
  throw new Error("Invalid Gemini guide");
}

function isGuide(value: unknown, duration: number): value is Guide {
  if (!isObject(value) || !isTranslation(value.title) || !isTranslation(value.overview)
    || !isTranslationList(value.tools) || !isTranslationList(value.materials) || !isTranslationList(value.safety)
    || !Array.isArray(value.steps) || value.steps.length < 1 || value.steps.length > 12) return false;

  let previous = -1;
  for (const step of value.steps) {
    if (!isObject(step) || typeof step.timestampSeconds !== "number" || !Number.isFinite(step.timestampSeconds)
      || step.timestampSeconds < 0 || step.timestampSeconds <= previous || step.timestampSeconds >= duration
      || !isTranslation(step.title) || !isTranslation(step.instruction)) return false;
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
