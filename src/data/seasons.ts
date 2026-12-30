export type SeasonName = 'spring' | 'summer' | 'autumn' | 'winter';

/** The season on the visitor's own calendar. */
export function seasonOf(date: Date): SeasonName {
  const month = date.getMonth() + 1;
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

type Three = [string, string, string];

export interface Forest {
  trees: Three;
  bushes: [string, string];
  /** Lies on top of trees and bushes. */
  snow?: string;
  /** Middle and dark spots in the leaves, tinted by the tree's own colour. */
  spots: [string, string];
  grass: Three;
  /** Tufts drawn on the ground, and their shadow. */
  tufts: Three;
  tuftShadow: string;
  /** Standing blades of grass. */
  blades: Three;
  /** Beyond the edge of the ground, and behind the page while it loads. */
  beyond: string;
}

export const forests: Record<SeasonName, Forest> = {
  spring: {
    trees: ['#e287ab', '#6aa84c', '#efa6c2'],
    bushes: ['#6db34e', '#d97fa8'],
    spots: ['#dccfd2', '#b3a3a8'],
    grass: ['#74a850', '#82b858', '#8fc45f'],
    tufts: ['#b5dc66', '#9fd05a', '#f7bfd6'],
    tuftShadow: '#639a48',
    blades: ['#9fd05a', '#b9df68', '#7fb850'],
    beyond: '#5b9347',
  },
  summer: {
    trees: ['#4f9a4a', '#3f8552', '#5fa84c'],
    bushes: ['#4b9a46', '#2f7d5a'],
    spots: ['#c4d8c0', '#8fb39a'],
    grass: ['#6d9c4c', '#7aac52', '#84b556'],
    tufts: ['#a3c958', '#96c255', '#b5d669'],
    tuftShadow: '#5b8c47',
    blades: ['#8fbd52', '#a9cf5c', '#6fa04a'],
    beyond: '#4f7f43',
  },
  autumn: {
    trees: ['#d6702a', '#b5432c', '#dfa032'],
    bushes: ['#c2602c', '#948c3e'],
    spots: ['#dcc8b4', '#b39a8f'],
    grass: ['#8f8b46', '#a0974d', '#ada355'],
    tufts: ['#d99a3c', '#c8742f', '#cbb556'],
    tuftShadow: '#7d7439',
    blades: ['#c9a148', '#b98a3c', '#d6b45a'],
    beyond: '#76703a',
  },
  winter: {
    trees: ['#4c7d6b', '#3f6c68', '#5b8a78'],
    bushes: ['#4f8070', '#6d8f8c'],
    snow: '#e6eff5',
    spots: ['#d3dde6', '#a9bac8'],
    grass: ['#b9cad6', '#c8d7e1', '#d6e3ea'],
    tufts: ['#8fa6a0', '#eef4f8', '#a5b9c0'],
    tuftShadow: '#a3b8c6',
    blades: ['#8fa39a', '#a9b9b4', '#dfe9ee'],
    beyond: '#8fa5b3',
  },
};
