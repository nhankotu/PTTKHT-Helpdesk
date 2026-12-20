import { KnowledgePdf } from "./KnowledgePdf";
import { useCallback, useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Alert, Skeleton, Tag } from "antd";
import { RequireRole } from "../../../shared/components/RequireRole";
import { PageShell } from "../../../shared/components/PageShell";
import { agentApi } from "../../agent/api/agent.api";
import { kbApi } from "../api/kb.api";
import { DocumentBody } from "./DocumentLibrary";

export function CitedDocumentPage() {
  // Same-origin links inherit the tab's sessionStorage. Release the opener once loaded.
  useEffect(() => {
    window.opener = null;
  }, []);
  return (
    <RequireRole allowedRoles={["AGENT", "SUPERVISOR", "ADMIN"]}>
      <PageShell>
        <div className="mx-auto max-w-4xl">
          <Link to="/kb" className="text-sm font-medium">
            ← Tài liệu sử dụng
          </Link>
          <CitedDocument />
        </div>
      </PageShell>
    </RequireRole>
  );
}

function CitedDocument() {
  const params = useParams();
  const articleId = Number(params.articleId);
  const versionId = Number(params.versionId);
  const chunkId = Number(params.chunkId);
  const valid = [articleId, versionId, chunkId].every(
    (id) => Number.isSafeInteger(id) && id > 0,
  );
  const article = useQuery({
    queryKey: ["kb", "article", articleId],
    queryFn: ({ signal }) => kbApi.getArticle(articleId, signal),
    enabled: valid,
    retry: false,
  });
  const chunk = useQuery({
    queryKey: ["kb", "chunk", chunkId],
    queryFn: ({ signal }) => agentApi.getKbChunk(chunkId, signal),
    enabled: valid,
    retry: false,
  });
  const version = article.data?.versions.find(
    (v) =>
      v.id === versionId &&
      v.articleId === articleId &&
      v.status === "PUBLISHED",
  );
  const source = chunk.data;
  // Match the paragraph boundaries used when KnowledgeBaseService builds the chunks.
  const sections =
    version?.content
      .split(/\r?\n\s*\r?\n/)
      .map((block) => block.trim())
      .filter(Boolean) ?? [];
  const matched =
    source?.isActive &&
    source.id === chunkId &&
    source.versionId === versionId &&
    sections[source.chunkIndex] === source.content.trim();
  const highlight = useRef<HTMLElement | null>(null);
  const focusText = useCallback((node: HTMLElement | null) => {
    highlight.current = node;
    node?.scrollIntoView({ block: "start" });
  }, []);
  if (valid && (article.isPending || chunk.isPending))
    return <Skeleton active className="mt-6" />;
  if (!version || !source || !matched || article.error || chunk.error) {
    return (
      <Alert
        className="mt-5"
        showIcon
        type="warning"
        title="Không thể mở đúng đoạn trích dẫn"
        description="Tài liệu có thể đã thay đổi hoặc không còn hiệu lực. Hãy tra cứu bản hiện hành trong Tài liệu sử dụng."
      />
    );
  }

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-8">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Tag>{article.data?.articleCode}</Tag>
        <Tag>Phiên bản {version.versionNumber}</Tag>
      </div>
      <h1 className="mb-6 text-2xl font-semibold">{version.title}</h1>
      <KnowledgePdf
        key={chunkId}
        code={article.data?.articleCode}
        content={version.content}
        index={source.chunkIndex}
      >
        <button
          className="cursor-pointer border-0 bg-transparent text-sm font-medium text-blue-700 hover:underline"
          onClick={() => highlight.current?.scrollIntoView({ block: "start" })}
        >
          Đến đoạn AI trích dẫn
        </button>
        {sections.map((content, index) =>
          index === source.chunkIndex ? (
            <section
              ref={focusText}
              key={index}
              aria-label="Đoạn AI trích dẫn"
              className="my-6 scroll-mt-48 rounded-xl border border-violet-200 bg-violet-50 p-4"
            >
              <div className="text-sm font-semibold text-violet-800">
                Đoạn AI trích dẫn · {article.data?.articleCode} · v
                {version.versionNumber}
              </div>
              <DocumentBody content={content} />
            </section>
          ) : (
            <DocumentBody key={index} content={content} />
          ),
        )}
      </KnowledgePdf>
    </div>
  );
}
