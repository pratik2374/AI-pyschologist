const MAX_POINTS = 12;
const MAX_THEMES = 5;

export function toEmotionSeries(newestFirst: { emotionalState: number }[]): number[] {
  return newestFirst
    .slice(0, MAX_POINTS)
    .reverse()
    .map((o) => o.emotionalState * 10);
}

export function toThemeLabel(theme: string): string {
  const words = theme.replace(/_/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function themeFrequency(observations: { themes: string[] }[]): { label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const { themes } of observations) {
    for (const theme of themes) counts.set(theme, (counts.get(theme) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_THEMES)
    .map(([theme, count]) => ({ label: toThemeLabel(theme), count }));
}

export function timesPhrase(count: number): string {
  return count === 1 ? 'came up once' : `came up ${count} times`;
}
