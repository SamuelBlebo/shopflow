export const formatGHS = (minor: number) =>
  'GH\u20B5' + (minor / 100).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const toMinor = (cedis: number) => Math.round(cedis * 100);
