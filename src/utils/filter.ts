// Default keyword blacklist for chat filtering
export const DEFAULT_BLOCKED_KEYWORDS = [
  "drop table",
  "hack",
  "exploit",
  "confidential",
  "password",
  "secret_key",
];

export interface FilterResult {
  blocked: boolean;
  matchedKeyword?: string;
  reason?: string;
}

/**
 * Checks if a message contains any blocked keywords
 */
export function checkKeywordFilter(
  text: string,
  blockedKeywords: string[] = DEFAULT_BLOCKED_KEYWORDS
): FilterResult {
  if (!text) return { blocked: false };

  const lower = text.toLowerCase();
  for (const keyword of blockedKeywords) {
    const trimmed = keyword.trim().toLowerCase();
    if (trimmed && lower.includes(trimmed)) {
      return {
        blocked: true,
        matchedKeyword: keyword,
        reason: `Message contains restricted keyword: "${keyword}"`,
      };
    }
  }

  return { blocked: false };
}
