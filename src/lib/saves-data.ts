/** Whether the visitor asked their browser to use less data. */
export const savesData = (): boolean =>
  (navigator as { connection?: { saveData?: boolean } }).connection
    ?.saveData === true;
