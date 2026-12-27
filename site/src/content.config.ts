import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const weeks = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/weeks' }),
  schema: z.object({
    week: z.number(),
    section: z.enum(['understand', 'apply', 'create']),
    title: z.string(),
    kind: z.enum(['Lecture', 'Guest lecture', 'Applied session', 'Project']),
    summary: z.string(),
    skills: z.array(z.string()),
    // true when the page summarizes a finished slide deck
    slides: z.boolean().default(false),
  }),
});

export const collections = { weeks };
