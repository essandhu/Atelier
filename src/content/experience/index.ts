import type { ExperienceEntry } from '@/content/experience/schemas';
import { paycomExperience } from './paycom';
import { reactAriaExperience } from './react-aria';
import { rtxExperience } from './rtx';
import { windCompetitionExperience } from './wind-competition';

// Most recent first. Undated work goes last.
const experience: ExperienceEntry[] = [
  paycomExperience,
  rtxExperience,
  windCompetitionExperience,
  reactAriaExperience,
];

export default experience;
