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

// Type-specific fields are added by later tasks (4–8). Until then, extra
// fields are kept (passthrough) rather than silently stripped.
const activityOf = <T extends string>(type: T) =>
  z.object({ ...activityBase, type: z.literal(type) }).passthrough();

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

export const ActivitySchema = z.discriminatedUnion('type', [
  PictureMatchSchema,
  MissingLettersSchema,
  activityOf('mapPrepositions'),
  activityOf('grammarChoice'),
  activityOf('readingQuestions'),
  activityOf('crossword'),
  activityOf('writing'),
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
