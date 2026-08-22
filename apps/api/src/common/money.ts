/** Money is ALWAYS an integer in pesewas. 4500 === GH₵45.00. Never a float. */
export const toMinor = (cedis: number) => Math.round(cedis * 100);
export const fromMinor = (minor: number) => minor / 100;
export const formatGHS = (minor: number) =>
  'GH\u20B5' + (minor / 100).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
