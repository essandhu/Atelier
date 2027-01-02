import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { MAX_BOOKS } from '@/scene/project-books/stack-config';
import {
  loadExperience,
  loadProfile,
  loadProjects,
  loadSkills,
} from '@/data/loaders/projects';

describe('content schemas', () => {
  it('loads the profile', () => {
    const profile = loadProfile();
    expect(profile.githubUsername.length).toBeGreaterThan(0);
    expect(profile.name.length).toBeGreaterThan(0);
  });

  it('parses every project', () => {
    const projects = loadProjects();
    expect(projects.length).toBeGreaterThanOrEqual(1);
    for (const project of projects) {
      expect(project.id).toBeTruthy();
      expect(['cloth', 'leather', 'paper', 'wax']).toContain(
        project.spine.material,
      );
    }
  });

  it('has every picture and clip, in the size the page keeps free', async () => {
    for (const { pictures } of loadProjects()) {
      if (!pictures) continue;
      const { demo, how, outcome } = pictures;
      for (const ending of ['.mp4', '.webm']) {
        expect(existsSync(`public${demo.video}${ending}`)).toBe(true);
      }
      for (const ending of ['.mp4', '.webm', '.webp']) {
        expect(existsSync(`public${demo.card}${ending}`)).toBe(true);
      }
      for (const picture of [demo, ...how, ...(outcome ? [outcome] : [])]) {
        const { width, height } = await sharp(
          `public${picture.src}`,
        ).metadata();
        expect([picture.src, width, height]).toEqual([
          picture.src,
          picture.width,
          picture.height,
        ]);
      }
    }
  });

  it('parses every skill', () => {
    const skills = loadSkills();
    expect(skills.length).toBeGreaterThanOrEqual(1);
    for (const skill of skills) {
      if (skill.years !== undefined) {
        expect(skill.years).toBeGreaterThanOrEqual(0);
      }
      expect([
        'frontend',
        'creative3d',
        'backend',
        'tooling',
        'product',
      ]).toContain(skill.category);
    }
  });

  it('links skills only to projects that exist', () => {
    const ids = loadProjects().map((project) => project.id);
    for (const skill of loadSkills()) {
      for (const id of skill.relatedProjectIds) expect(ids).toContain(id);
    }
  });

  it('has a place on the desk for every project', () => {
    expect(loadProjects().length - 1).toBeLessThanOrEqual(MAX_BOOKS);
  });

  it('parses the experience list (empty in P1 is OK)', () => {
    const entries = loadExperience();
    expect(Array.isArray(entries)).toBe(true);
  });
});
