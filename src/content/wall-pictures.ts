import { profile } from '@/content/profile';

/** A framed profile picture that opens the profile it comes from. */
export interface WallPicture {
  id: 'linkedin' | 'github';
  name: string;
  href: string;
  /** Saved copy of the picture. The initials show if it is missing. */
  image: string;
}

const hrefOf = (label: string): string => {
  const link = profile.contacts.links.find((l) => l.label === label);
  if (!link) throw new Error(`profile.ts has no ${label} link`);
  return link.href;
};

/** Left to right, above the pinboard. */
export const wallPictures: readonly WallPicture[] = [
  {
    id: 'linkedin',
    name: 'LinkedIn',
    href: hrefOf('LinkedIn'),
    image: '/scene/linkedin.jpg',
  },
  {
    id: 'github',
    name: 'GitHub',
    href: hrefOf('GitHub'),
    image: '/scene/avatar.jpg',
  },
];
