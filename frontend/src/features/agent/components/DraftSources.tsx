import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Modal, Skeleton, Tag } from "antd";
import type { AiCitationDto } from "../../../shared/api/types";
import { agentApi } from "../api/agent.api";

export function DraftSources({ citations }: { citations: AiCitationDto[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const source = citations.find((c) => c.kbChunkId === selected);
  const chunk = useQuery({
    queryKey: ["kb", "chunk", selected],
    queryFn: ({ signal }) => agentApi.getKbChunk(selected!, signal),
    enabled: !!source,
    staleTime: 0,
  });
  const section =
    chunk.data?.versionId === source?.kbVersionId ? chunk.data : undefined;
  const heading = source?.heading || section?.heading;

  return (
    <aside
      aria-label="Nguồn AI"
      className="rounded-lg border border-violet-100 bg-violet-50/70 px-3 py-2 text-xs"
    >
      <div className="mb-1 font-medium text-violet-900">
        Nguồn AI · Chỉ nhân viên thấy
      </div>
      {citations.length === 0 && (
        <span className="text-slate-600">
          AI chưa dẫn nguồn. Hãy kiểm tra thông tin trước khi gửi.
        </span>
      )}
      <div className="max-h-24 overflow-y-auto">
        {citations.map((cit, index) => (
          <button
            key={cit.kbChunkId}
            type="button"
            onClick={() => setSelected(cit.kbChunkId)}
            className="block w-full cursor-pointer truncate border-0 bg-transparent px-0 py-1 text-left text-xs text-blue-800 underline-offset-2 hover:underline focus-visible:underline"
          >
            [{index + 1}]{" "}
            {cit.articleTitle || cit.articleCode || "Tài liệu tham khảo"}
            {cit.heading && " · " + cit.heading}
          </button>
        ))}
      </div>
      <Modal
        centered
        width="min(680px, 90vw)"
        footer={null}
        open={!!source}
        title={source?.articleTitle || source?.articleCode || "Nguồn tham khảo"}
        destroyOnHidden
        onCancel={() => setSelected(null)}
        styles={{
          body: {
            maxHeight: "65dvh",
            overflowY: "auto",
            overflowWrap: "anywhere",
          },
          header: { paddingRight: 28 },
        }}
      >
        {source && (
          <div className="space-y-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              {source.articleCode && <Tag>{source.articleCode}</Tag>}
              {section && (
                <Tag color={section.isActive ? "green" : "red"}>
                  {section.isActive ? "Đang áp dụng" : "Không còn hiệu lực"}
                </Tag>
              )}
            </div>
            {heading && <p className="font-semibold">{heading}</p>}
            {source.excerpt && (
              <blockquote className="m-0 whitespace-pre-wrap rounded-r-lg border-l-4 border-violet-400 bg-violet-50 p-3 leading-6">
                {source.excerpt
                  .replace(/^Nguồn:\s*https?:\/\/\S+.*$/gim, "")
                  .trim()}
              </blockquote>
            )}
            {chunk.isPending ? (
              <Skeleton active paragraph={{ rows: 2 }} />
            ) : chunk.error || !section ? (
              <Alert
                type="warning"
                title="Không tải được nội dung gốc. Hãy kiểm tra tài liệu trước khi gửi."
              />
            ) : (
              <>
                {!section.isActive && (
                  <Alert
                    type="warning"
                    title="Hãy kiểm tra phiên bản mới trước khi trả lời khách."
                  />
                )}
                {section.isActive && source.articleId && (
                  <a
                    href={`/kb/articles/${source.articleId}/versions/${source.kbVersionId}/chunks/${source.kbChunkId}`}
                    target="_blank"
                    rel="opener"
                    className="inline-block font-medium text-blue-700 underline underline-offset-4"
                  >
                    Đọc toàn bộ mục trích dẫn
                  </a>
                )}
              </>
            )}
          </div>
        )}
      </Modal>
    </aside>
  );
}
