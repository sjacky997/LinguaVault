export const POS_SEPARATOR = '、';

/** Splits a stored POS value such as "名詞、動詞" into unique positions. */
export function parsePositions(value: string | undefined): string[] {
  if (!value) return [];
  const seen = new Set<string>();
  const positions: string[] = [];
  for (const part of value.split(POS_SEPARATOR)) {
    const text = part.trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    positions.push(text);
  }
  return positions;
}

/**
 * Formats selected positions in the template's canonical order so the same
 * selection always produces the same entry key.
 */
export function formatPositions(values: string[], order: string[] = []): string {
  const unique: string[] = [];
  for (const value of values) {
    const text = value.trim();
    if (text && !unique.includes(text)) unique.push(text);
  }
  if (order.length === 0 || unique.length === 0) return unique.join(POS_SEPARATOR);
  const rank = new Map(order.map((value, index) => [value, index] as const));
  return [...unique]
    .sort((a, b) => {
      const rankA = rank.get(a);
      const rankB = rank.get(b);
      if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
      if (rankA !== undefined) return -1;
      if (rankB !== undefined) return 1;
      return 0;
    })
    .join(POS_SEPARATOR);
}
