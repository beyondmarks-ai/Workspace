export function watermarkPosition(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0 || seconds % 15 >= 5) return null;
  return Math.floor(seconds / 15) % 3;
}
