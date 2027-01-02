export interface Profile {
  name: string;
  role: string;
  positioning: string;
  location: string;
  githubUsername: string;
  contacts: {
    email: string;
    links: Array<{ label: string; href: string }>;
    resumeUrl?: string;
  };
}

export const profile: Profile = {
  name: 'Erick Sandhu',
  role: 'Software Developer',
  positioning:
    'I build component libraries, design systems and full-stack apps, with a focus on accessible front-end work. I also build tools that use AI and computer vision.',
  location: 'Texas, United States',
  // Phase 1 acceptance test pulls live 90-day contributions for this account.
  githubUsername: process.env.GITHUB_USERNAME ?? 'essandhu',
  contacts: {
    email: 'essandhu22@gmail.com',
    links: [
      { label: 'GitHub', href: 'https://github.com/essandhu' },
      { label: 'LinkedIn', href: 'https://linkedin.com/in/erick-sandhu' },
      { label: 'Website', href: 'https://ericksandhu.dev' },
    ],
  },
};
