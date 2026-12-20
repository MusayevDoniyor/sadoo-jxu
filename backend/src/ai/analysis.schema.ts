import { z } from 'zod';

export const AnalysisResultSchema = z.object({
  detectedLanguage: z.string().default('uz'),
  languageName: z.string().default(''),
  translation: z.string().default(''),
  executiveSummary: z.string().default(''),
  summary: z.string().default(''),
  transcript: z.string().default(''),
  keyPoints: z
    .array(z.any())
    .default([])
    .transform(arr => arr.map(x => (typeof x === 'string' ? x : (x?.point || x?.text || JSON.stringify(x))))),
  learningObjectives: z.array(z.any()).default([]),
  purpose: z.string().default(''),
  complexity: z.string().default("O'rta"),
  definitions: z.array(z.any()).default([]),
  keyTerms: z.array(z.any()).default([]),
  importantTopics: z.array(z.any()).default([]),
  tags: z
    .array(z.any())
    .default([])
    .transform(arr => arr.map(x => String(x?.tag || x || ''))),
  actionItems: z
    .array(z.any())
    .default([])
    .transform(arr => arr.map(x => (typeof x === 'string' ? x : (x?.task || x?.item || JSON.stringify(x))))),
});

export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;

export const analysisSkeleton = JSON.stringify({
  detectedLanguage: 'uz | ru | en | other',
  languageName: 'Oʻzbekcha | Ruscha | Inglizcha | etc.',
  transcript: 'Original speech transcribed verbatim in its native script and correct spelling',
  translation: 'Accurate Uzbek translation if audio is not in Uzbek; empty string if already in Uzbek',
  executiveSummary: '',
  summary: '',
  keyPoints: [],
  actionItems: [],
  learningObjectives: [],
  purpose: '',
  complexity: "O'rta",
  definitions: [],
  keyTerms: [],
  importantTopics: [],
  tags: [],
});
