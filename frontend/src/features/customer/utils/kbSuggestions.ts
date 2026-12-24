import type { KbArticleDetailDto, KbVersionDto } from "../../../shared/api/types";

const STOP_WORDS = new Set([
  "can",
  "giup",
  "em",
  "minh",
  "toi",
  "cho",
  "voi",
  "cua",
  "la",
  "bi",
  "va",
  "khong",
  "duoc",
  "co",
  "nhu",
  "nay",
  "kia",
  "ban",
  "shop",
  "anh",
  "chi",
  "xin",
  "nho",
  "hoi",
  "ve",
  "khi",
  "thi",
  "de",
  "ra",
  "vao",
  "mot",
  "cac",
  "nhung",
  "nhe",
  "gi",
  "sao",
]);

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replaceAll("đ", "d")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getPublishedVersion(article: KbArticleDetailDto): KbVersionDto | null {
  return article.versions.find((v) => v.status === "PUBLISHED") ?? null;
}

export interface SuggestedKbArticle {
  article: KbArticleDetailDto;
  version: KbVersionDto;
}

/**
 * Matches draft ticket text against already-loaded published public KB articles.
 * Uses Vietnamese diacritic-insensitive token scoring without extra network calls.
 */
export function suggestKbArticles(
  articles: KbArticleDetailDto[],
  queryText: string,
  limit = 3,
): SuggestedKbArticle[] {
  if (queryText.trim().length < 3 || limit <= 0) {
    return [];
  }
  const tokens = Array.from(
    new Set(
      normalizeText(queryText)
        .split(" ")
        .filter((token) => token.length >= 2 && !STOP_WORDS.has(token)),
    ),
  );
  if (tokens.length === 0) {
    return [];
  }

  const scored: Array<SuggestedKbArticle & { score: number }> = [];
  for (const article of articles) {
    const version = getPublishedVersion(article);
    if (!version) continue;

    const codeNorm = normalizeText(article.articleCode);
    const titleNorm = normalizeText(version.title);
    const summaryNorm = normalizeText(version.summary ?? "");
    const contentNorm = normalizeText(version.content);

    let score = 0;
    for (const token of tokens) {
      if (titleNorm.includes(token)) score += 4;
      else if (summaryNorm.includes(token)) score += 2;
      else if (codeNorm.includes(token)) score += 3;
      else if (contentNorm.includes(token)) score += 1;
    }

    if (score > 0) {
      scored.push({ article, version, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ article, version }) => ({ article, version }));
}
