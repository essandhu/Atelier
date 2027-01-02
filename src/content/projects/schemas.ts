import { z } from 'zod';
import type { RepositoryFacts } from '@/data/github/types';

/** Files are in public/projects/. Sizes keep the page still while they load. */
const Picture = z.object({
  src: z.string(),
  width: z.number(),
  height: z.number(),
  alt: z.string(),
  title: z.string().optional(),
  caption: z.string().optional(),
});
export type Picture = z.infer<typeof Picture>;

/**
 * Pictures that turn a project's page into a short book. `demo.video` is a
 * path without its ending: an .mp4 and a .webm have to be there. `demo.card` is
 * the same for a small one that always shows the whole window, with a .webp.
 */
const Pictures = z.object({
  demo: Picture.extend({ video: z.string(), card: z.string() }),
  how: z.tuple([Picture, Picture]),
  outcome: Picture.optional(),
});
export type Pictures = z.infer<typeof Pictures>;

export const Project = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  role: z.string(),
  problem: z.string(),
  approach: z.string(),
  stack: z.array(z.string()),
  outcome: z.string(),
  screenshots: z
    .array(
      z.object({
        src: z.string(),
        alt: z.string(),
        caption: z.string().optional(),
      }),
    )
    .default([]),
  /** With these, `approach` holds only what their captions do not say. */
  pictures: Pictures.optional(),
  links: z
    .array(
      z.object({
        label: z.string(),
        href: z.string().url(),
      }),
    )
    .default([]),
  spine: z.object({
    color: z.string(),
    material: z.enum(['cloth', 'leather', 'paper', 'wax']),
    accent: z.boolean().default(false),
  }),
});
// `github` is never written by hand. `withRepositoryFacts` adds it from GitHub.
export type Project = z.infer<typeof Project> & { github?: RepositoryFacts };
