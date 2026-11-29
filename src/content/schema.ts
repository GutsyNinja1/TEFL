import { z } from 'zod';

export type Mode = 'lesson' | 'solo' | 'parent' | 'print';

export const HomeworkKind = z.enum(['solo', 'parent']);

const activityBase = {
  id: z.string().min(1),
  homework: z.array(HomeworkKind),
  /** Spoken aloud to the child (solo/lesson). */
  instructionEn: z.string().min(1),
  /** Turkish instruction for parents; required when homework includes 'parent'. */
  instructionTr: z.string().min(1).optional(),
  printable: z.boolean(),
};


/** A picture is a ChatGPT image path, or an emoji placeholder until images exist. */
const picture = { image: z.string().min(1).optional(), emoji: z.string().min(1).optional() };
const hasPicture = (p: { image?: string; emoji?: string }) => Boolean(p.image || p.emoji);

export const PictureMatchSchema = z.object({
  ...activityBase,
  type: z.literal('pictureMatch'),
  pairs: z
    .array(
      z.object({ word: z.string().min(1), ...picture }).refine(hasPicture, {
        message: 'each pair needs an image or an emoji',
      }),
    )
    .min(1),
});

export const MissingLettersSchema = z.object({
  ...activityBase,
  type: z.literal('missingLetters'),
  words: z
    .array(
      z
        .object({ word: z.string().min(1), hide: z.array(z.number().int().min(0)).min(1), ...picture })
        .refine(hasPicture, { message: 'each word needs an image or an emoji' })
        .refine((w) => w.hide.every((i) => i < w.word.length && w.word[i] !== ' '), {
          message: 'hide index must point at a letter inside the word',
          path: ['hide'],
        }),
    )
    .min(1),
});

export const GrammarChoiceSchema = z.object({
  ...activityBase,
  type: z.literal('grammarChoice'),
  items: z
    .array(
      z
        .object({ sentence: z.string().min(1), options: z.array(z.string().min(1)).min(2), answer: z.string().min(1) })
        .refine((i) => i.sentence.includes('___'), { message: 'sentence needs a "___" blank', path: ['sentence'] })
        .refine((i) => i.options.includes(i.answer), { message: 'answer must be one of the options', path: ['answer'] }),
    )
    .min(1),
});

export const ReadingQuestionsSchema = z.object({
  ...activityBase,
  type: z.literal('readingQuestions'),
  text: z.string().min(1),
  /** Harder words with their Turkish meaning, shown under the text. */
  glossary: z.array(z.object({ word: z.string().min(1), tr: z.string().min(1) })).optional(),
  questions: z
    .array(
      z
        .object({ q: z.string().min(1), options: z.array(z.string().min(1)).min(2).optional(), answer: z.string().min(1) })
        .refine((q) => !q.options || q.options.includes(q.answer), {
          message: 'answer must be one of the options',
          path: ['answer'],
        }),
    )
    .min(1),
});

export const CrosswordSchema = z.object({
  ...activityBase,
  type: z.literal('crossword'),
  /** `clue` is the emoji placeholder; `image` replaces it once the ChatGPT picture exists. */
  words: z
    .array(
      z.object({
        word: z.string().regex(/^[A-Za-z]+$/, 'crossword words are single words of letters only'),
        clue: z.string().min(1),
        image: z.string().min(1).optional(),
      }),
    )
    .min(2),
});

export const WritingSchema = z.object({
  ...activityBase,
  type: z.literal('writing'),
  /** What the child writes about (English). */
  prompt: z.string().min(1),
  /** An example answer for the teacher/parent; never shown on the printed page. */
  model: z.string().min(1).optional(),
  /** Number of ruled lines to write on. */
  lines: z.number().int().min(1).max(20),
});

const MapPrepositionsObject = z.object({
  ...activityBase,
  type: z.literal('mapPrepositions'),
  /** An image path for the scene, or 'grid' for a plain grid with emoji landmarks. */
  scene: z.string().min(1),
  /** Fixed things drawn on the scene (table, bed…); percent positions. */
  landmarks: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        emoji: z.string().min(1),
        image: z.string().min(1).optional(),
        x: z.number(),
        y: z.number(),
      }),
    )
    .optional(),
  /** `emoji` stays as the fallback; `image` is the ChatGPT picture once it exists. */
  objects: z
    .array(z.object({ id: z.string().min(1), label: z.string().min(1), emoji: z.string().min(1), image: z.string().min(1).optional() }))
    .min(1),
  /** Drop places; x/y are percent of the scene. */
  slots: z.array(z.object({ id: z.string().min(1), x: z.number().min(0).max(100), y: z.number().min(0).max(100) })).min(1),
  tasks: z.array(z.object({ say: z.string().min(1), objectId: z.string().min(1), slotId: z.string().min(1) })).min(1),
});

type MapRefs = Pick<z.infer<typeof MapPrepositionsObject>, 'objects' | 'slots' | 'tasks'>;
/** Task sentences whose object or slot does not exist in the activity. */
const badMapTasks = (a: MapRefs) =>
  a.tasks.filter((t) => !a.objects.some((o) => o.id === t.objectId) || !a.slots.some((s) => s.id === t.slotId));

/** Standalone schema (with reference checks). Inside a unit the same check runs in UnitSchema's superRefine. */
export const MapPrepositionsSchema = MapPrepositionsObject.superRefine((a, ctx) => {
  for (const t of badMapTasks(a)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['tasks'], message: `task "${t.say}" names an unknown object or slot` });
  }
});

export const ActivitySchema = z.discriminatedUnion('type', [
  PictureMatchSchema,
  MissingLettersSchema,
  MapPrepositionsObject,
  GrammarChoiceSchema,
  ReadingQuestionsSchema,
  CrosswordSchema,
  WritingSchema,
]);
export type Activity = z.infer<typeof ActivitySchema>;
export type ActivityType = Activity['type'];

export const LessonSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  goals: z.array(z.string()),
  activities: z.array(ActivitySchema),
});
export type Lesson = z.infer<typeof LessonSchema>;

export const UnitSchema = z
  .object({
    id: z.string().min(1),
    book: z.union([z.literal(1), z.literal(2)]),
    order: z.number().int(),
    title: z.string().min(1),
    theme: z.string().min(1),
    ready: z.boolean(),
    lessons: z.array(LessonSchema),
  })
  .superRefine((unit, ctx) => {
    const seen = new Set<string>();
    unit.lessons.forEach((lesson, li) => {
      lesson.activities.forEach((a, ai) => {
        const path = ['lessons', li, 'activities', ai];
        if (a.homework.includes('parent') && !a.instructionTr) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [...path, 'instructionTr'],
            message: `activity "${a.id}" is parent homework but has no instructionTr`,
          });
        }
        if (seen.has(a.id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [...path, 'id'],
            message: `duplicate activity id "${a.id}"`,
          });
        }
        if (a.type === 'mapPrepositions') {
          for (const t of badMapTasks(a)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: [...path, 'tasks'],
              message: `activity "${a.id}": task "${t.say}" names an unknown object or slot`,
            });
          }
        }
        seen.add(a.id);
      });
    });
  });
export type Unit = z.infer<typeof UnitSchema>;

export const BookSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  units: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      order: z.number().int(),
      ready: z.boolean(),
    }),
  ),
});
export type Book = z.infer<typeof BookSchema>;
