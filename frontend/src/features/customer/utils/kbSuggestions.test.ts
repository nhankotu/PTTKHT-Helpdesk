import { describe, expect, it } from "vitest";
import type { KbArticleDetailDto, KbVersionStatus } from "../../../shared/api/types";
import { suggestKbArticles } from "./kbSuggestions";

function makeArticle(
  id: number,
  code: string,
  title: string,
  summary: string,
  content: string,
  status: KbVersionStatus = "PUBLISHED",
): KbArticleDetailDto {
  return {
    id,
    articleCode: code,
    categoryId: 1,
    accessScope: "PUBLIC",
    allowAutoReply: true,
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    versions: [
      {
        id: id * 10,
        articleId: id,
        versionNumber: 1,
        title,
        summary,
        content,
        status,
        createdBy: 1,
        reviewedBy: status === "PUBLISHED" ? 2 : null,
        reviewNote: null,
        publishedAt: status === "PUBLISHED" ? "2026-12-01T00:00:00Z" : null,
        revokedBy: null,
        revokeReason: null,
        archivedAt: null,
        createdAt: "2026-12-01T00:00:00Z",
      },
    ],
  };
}

describe("suggestKbArticles", () => {
  const articles = [
    makeArticle(
      1,
      "CPS-DOI-TRA",
      "Chính sách đổi trả sản phẩm",
      "Hướng dẫn đổi mới trong 30 ngày",
      "Áp dụng khi sản phẩm lỗi nhà sản xuất.",
    ),
    makeArticle(
      2,
      "CPS-GIAO-HANG",
      "Chính sách giao hàng",
      "Thời gian giao hàng toàn quốc",
      "Nếu hàng bị lỗi khi vận chuyển, khách được đổi trả theo quy định.",
    ),
    makeArticle(
      3,
      "KB-DRAFT",
      "Bài nháp đổi trả",
      "Chưa duyệt",
      "Đổi trả thử nghiệm",
      "DRAFT",
    ),
  ];

  it("returns empty array for empty, short, or filler-only input", () => {
    expect(suggestKbArticles(articles, "")).toEqual([]);
    expect(suggestKbArticles(articles, "ab")).toEqual([]);
    expect(suggestKbArticles(articles, "cần giúp mình với")).toEqual([]);
  });

  it("matches Vietnamese queries without diacritics and ignores unpublished articles", () => {
    const result = suggestKbArticles(articles, "chinh sach doi tra");
    expect(result.map((item) => item.article.articleCode)).toEqual([
      "CPS-DOI-TRA",
      "CPS-GIAO-HANG",
    ]);
  });

  it("ranks title matches above body-only matches and respects limit", () => {
    const result = suggestKbArticles(articles, "doi tra", 1);
    expect(result).toHaveLength(1);
    expect(result[0].article.articleCode).toBe("CPS-DOI-TRA");
  });
});
