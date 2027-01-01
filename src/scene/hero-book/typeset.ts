export interface SetLine {
  words: string[];
  /** True for the last line of a paragraph, which is not stretched. */
  isLast: boolean;
}

/**
 * Breaks a paragraph into lines. `widthOf` gives the room on each line, so the
 * first few can be shorter beside a large initial.
 */
export const breakLines = (
  text: string,
  measure: (text: string) => number,
  widthOf: (line: number) => number,
): SetLine[] => {
  const lines: SetLine[] = [];
  let words: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = [...words, word];
    if (words.length > 0 && measure(longer.join(' ')) > widthOf(lines.length)) {
      lines.push({ words, isLast: false });
      words = [word];
    } else {
      words = longer;
    }
  }
  if (words.length > 0) lines.push({ words, isLast: true });
  return lines;
};
