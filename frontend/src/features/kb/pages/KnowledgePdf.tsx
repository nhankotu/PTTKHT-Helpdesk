import { useCallback, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Skeleton } from "antd";
import manifest from "../pdfPages.json";

async function matches(content: string, sha256: string) {
  const bytes = new TextEncoder().encode(content);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return (
    Array.from(new Uint8Array(hash), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("") === sha256
  );
}

export function KnowledgePdf({
  code,
  content,
  index,
  children,
}: {
  code?: string;
  content: string;
  index?: number;
  children: ReactNode;
}) {
  const doc =
    code && Object.hasOwn(manifest, code)
      ? manifest[code as keyof typeof manifest]
      : undefined;
  const section = index === undefined ? undefined : doc?.sections[index];
  const [text, setText] = useState(false);
  const [failed, setFailed] = useState(false);
  const target = useRef<HTMLDivElement | null>(null);
  const focusSection = useCallback((node: HTMLDivElement | null) => {
    target.current = node;
    node?.scrollIntoView({ block: "start" });
  }, []);
  const check = useQuery({
    queryKey: ["kb", "pdf", doc?.sha256, content],
    enabled: !!doc && !!crypto.subtle,
    queryFn: () => (doc ? matches(content, doc.sha256) : false),
    retry: false,
    staleTime: Infinity,
  });
  if (check.isLoading) return <Skeleton active />;
  if (!doc || !check.data || (index !== undefined && !section)) return children;
  const path = `/kb/${code}`;
  return (
    <>
      <div
        className={`sticky ${section ? "top-[84px]" : "top-0"} z-10 flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white py-2`}
      >
        {section && !text && !failed && (
          <Button
            type="link"
            onClick={() => target.current?.scrollIntoView({ block: "start" })}
          >
            Đoạn AI trích dẫn · Trang {section.page}/{doc.pageCount}
          </Button>
        )}
        <Button
          href={`${path}.pdf#page=${section?.page ?? 1}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Mở PDF
        </Button>
        <Button href={`${path}.pdf`} download>
          Tải PDF
        </Button>
        {!failed && (
          <Button type="text" onClick={() => setText(!text)}>
            {text ? "Xem PDF" : "Đọc văn bản"}
          </Button>
        )}
      </div>
      {text || failed ? (
        children
      ) : (
        <div className="space-y-3 bg-slate-100 p-2">
          {Array.from({ length: doc.pageCount }, (_, i) => (
            <div
              key={i}
              className="relative aspect-[210/297] bg-white shadow-sm"
            >
              <img
                className="h-full w-full"
                src={`${path}-${i + 1}.webp`}
                alt={`${code} · Trang ${i + 1} trên ${doc.pageCount}`}
                onError={() => setFailed(true)}
              />
              {section?.page === i + 1 && (
                <div
                  ref={focusSection}
                  role="region"
                  aria-label="Đoạn AI trích dẫn"
                  className="pointer-events-none absolute inset-x-[5%] scroll-mt-48 rounded-lg border-2 border-violet-500 bg-violet-500/10"
                  style={{
                    top: `${section.top}%`,
                    height: `${section.end - section.top}%`,
                  }}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
