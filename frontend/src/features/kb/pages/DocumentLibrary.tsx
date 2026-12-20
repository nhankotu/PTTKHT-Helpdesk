import { KnowledgePdf } from "./KnowledgePdf";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Grid,
  Input,
  Modal,
  Segmented,
  Table,
  Tag,
} from "antd";
import {
  FileTextOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { apiErrorMessage } from "../../../shared/api/client";
import type { KbAccessScope } from "../../../shared/api/types";
import { PageShell } from "../../../shared/components/PageShell";
import { kbApi, type KbDocument } from "../api/kb.api";

function DocumentLine({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g);
  return parts.map((part, index) => {
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    return link ? (
      <a
        key={index}
        href={link[2]}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-700 underline underline-offset-2"
      >
        {link[1].trim()}
      </a>
    ) : (
      part
    );
  });
}

export function DocumentBody({ content }: { content: string }) {
  return (
    <article className="space-y-3 text-[15px] leading-7 text-slate-800">
      {content.split(/\r?\n/).map((line, index) => {
        if (!line.trim()) return null;
        if (/^#{1,6}\s/.test(line)) {
          return (
            <h3
              key={index}
              className="mt-5 text-base font-semibold text-slate-950"
            >
              {line.replace(/^#{1,6}\s+/, "")}
            </h3>
          );
        }
        return (
          <p key={index} className="whitespace-pre-wrap">
            <DocumentLine text={line} />
          </p>
        );
      })}
    </article>
  );
}

export function DocumentLibrary() {
  const compact = !Grid.useBreakpoint().md;
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<KbAccessScope | "ALL">("ALL");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const filters = {
    page,
    size: 20,
    q: search.trim(),
    scope: scope === "ALL" ? undefined : scope,
  };
  const documents = useQuery({
    queryKey: ["kb", "documents", filters],
    queryFn: ({ signal }) => kbApi.documents(filters, signal),
  });
  const selected = documents.data?.items.find((doc) => doc.id === selectedId);
  return (
    <PageShell
      title="Tài liệu sử dụng"
      subtitle="Chọn tên tài liệu để đọc hướng dẫn và chính sách hỗ trợ khách hàng."
      extra={
        <Button
          icon={<ReloadOutlined />}
          loading={documents.isFetching}
          onClick={() => void documents.refetch()}
        >
          Làm mới
        </Button>
      }
    >
      <Card size={compact ? "small" : "default"}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Input
            allowClear
            className="max-w-md"
            prefix={<SearchOutlined />}
            placeholder="Tìm theo mã hoặc tên tài liệu"
            aria-label="Tìm tài liệu"
            value={search}
            onChange={(e) => {
              setPage(0);
              setSearch(e.target.value);
            }}
          />
          <Segmented<KbAccessScope | "ALL">
            value={scope}
            onChange={(value) => {
              setPage(0);
              setScope(value);
            }}
            options={[
              { label: "Tất cả", value: "ALL" },
              { label: "Công khai", value: "PUBLIC" },
              { label: "Nội bộ", value: "INTERNAL_AGENT" },
            ]}
          />
        </div>
        {documents.error && (
          <Alert
            type="error"
            showIcon
            title={apiErrorMessage(documents.error)}
          />
        )}
        <Table<KbDocument>
          rowKey="id"
          loading={documents.isPending}
          dataSource={documents.data?.items ?? []}
          locale={{ emptyText: "Không tìm thấy tài liệu" }}
          pagination={{
            current: page + 1,
            pageSize: filters.size,
            total: documents.data?.totalElements ?? 0,
            showSizeChanger: false,
            onChange: (next) => setPage(next - 1),
            hideOnSinglePage: true,
          }}
          columns={[
            {
              title: "Mã tài liệu",
              dataIndex: "articleCode",
              width: "22%",
              hidden: compact,
              render: (code) => (
                <span className="break-all text-xs font-medium text-slate-600">
                  {code}
                </span>
              ),
            },
            {
              title: "Tên tài liệu",
              render: (_, doc) => (
                <div className="flex items-start gap-2">
                  <FileTextOutlined
                    aria-hidden
                    className="mt-1 text-base text-blue-600"
                  />
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <button
                      type="button"
                      className="cursor-pointer border-0 bg-transparent p-0 text-left text-sm font-semibold text-blue-700 underline-offset-4 hover:underline focus-visible:underline"
                      onClick={() => setSelectedId(doc.id)}
                    >
                      {doc.title}
                    </button>
                    {compact && (
                      <div className="mt-1 text-xs text-slate-500">
                        {doc.articleCode} · v{doc.versionNumber} ·{" "}
                        {doc.publiclyAvailable ? "Công khai" : "Nội bộ"}
                      </div>
                    )}
                  </div>
                </div>
              ),
            },
            {
              title: "Phiên bản",
              width: 115,
              align: "center",
              hidden: compact,
              render: (_, doc) => <Tag>v{doc.versionNumber}</Tag>,
            },
            {
              title: "Công bố công khai",
              width: 170,
              align: "center",
              hidden: compact,
              render: (_, doc) => (
                <Tag color={doc.publiclyAvailable ? "green" : "default"}>
                  {doc.publiclyAvailable ? "Có" : "Không"}
                </Tag>
              ),
            },
          ]}
        />
      </Card>
      <Modal
        centered
        open={!!selected}
        title={selected?.title}
        onCancel={() => setSelectedId(null)}
        footer={null}
        width="min(940px, 94vw)"
        destroyOnHidden
        styles={{
          body: {
            maxHeight: "75dvh",
            overflowY: "auto",
            overflowWrap: "anywhere",
            paddingRight: 12,
          },
          header: { paddingRight: 28, overflowWrap: "anywhere" },
        }}
      >
        {selected && (
          <div key={selected.id}>
            <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-slate-200 py-3 text-xs text-slate-600">
              <span>{selected.articleCode}</span>
              <Tag>Phiên bản {selected.versionNumber}</Tag>
              <Tag color={selected.publiclyAvailable ? "green" : "gold"}>
                {selected.publiclyAvailable ? "Công khai" : "Nội bộ"}
              </Tag>
            </div>
            <KnowledgePdf
              code={
                selected.publiclyAvailable ? selected.articleCode : undefined
              }
              content={selected.content}
            >
              {selected.summary && (
                <p className="mb-4 rounded-lg bg-slate-50 p-3 leading-6 text-slate-600">
                  {selected.summary}
                </p>
              )}
              <DocumentBody content={selected.content} />
            </KnowledgePdf>
          </div>
        )}
      </Modal>
    </PageShell>
  );
}
