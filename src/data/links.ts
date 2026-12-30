export interface Link {
  /** Matches a tent in src/scripts/layout.ts. A link without a tent still shows in the bar. */
  id: string;
  url: string;
  label: string;
  text: string;
}

export const links: Link[] = [
  {
    id: 'portfolio',
    url: 'https://wiklapandu.github.io/portfolio',
    label: 'Portfolio',
    text: 'The big tent. Come in and see my work.',
  },
  {
    id: 'github',
    url: 'https://github.com/wiklapandu',
    label: 'GitHub',
    text: 'The workshop. This is where I keep my code.',
  },
  {
    id: 'linkedin',
    url: 'https://www.linkedin.com/in/wiklapandu',
    label: 'LinkedIn',
    text: 'The guild tent. Let us connect.',
  },
  {
    id: 'medium',
    url: 'https://wiklapandu.medium.com/',
    label: 'Medium',
    text: 'The scribe’s tent. Read what I write.',
  },
  {
    id: 'instagram',
    url: 'https://www.instagram.com/_wiklaa/',
    label: 'Instagram',
    text: 'The market stall. Take a look at my photos.',
  },
];
