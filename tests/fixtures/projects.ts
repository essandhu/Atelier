import { notchProject } from '@/content/projects/notch';

export const fixtures = {
  /** Without its pictures, so its page is one text. */
  public: { ...notchProject, pictures: undefined },
} as const;
