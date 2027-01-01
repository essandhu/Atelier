import { describe, expect, it } from 'vitest';
import { breakLines } from '@/scene/hero-book/typeset';

// One unit per character keeps the expected breaks easy to count.
const measure = (text: string): number => text.length;

describe('breakLines', () => {
  it('fills each line without going over its width', () => {
    const lines = breakLines('aa bb cc dd ee', measure, () => 5);
    expect(lines.map((l) => l.words.join(' '))).toEqual([
      'aa bb',
      'cc dd',
      'ee',
    ]);
  });

  it('leaves room on the first lines for a large initial', () => {
    const lines = breakLines('aa bb cc dd', measure, (i) => (i === 0 ? 2 : 8));
    expect(lines.map((l) => l.words.join(' '))).toEqual(['aa', 'bb cc dd']);
  });

  it('marks only the last line as unstretched', () => {
    const lines = breakLines('aa bb cc', measure, () => 2);
    expect(lines.map((l) => l.isLast)).toEqual([false, false, true]);
  });

  it('puts a word wider than the page on its own line', () => {
    const lines = breakLines('a wwwwwwwww b', measure, () => 3);
    expect(lines.map((l) => l.words.join(' '))).toEqual([
      'a',
      'wwwwwwwww',
      'b',
    ]);
  });

  it('sets nothing for empty text', () => {
    expect(breakLines('  ', measure, () => 5)).toEqual([]);
  });
});
