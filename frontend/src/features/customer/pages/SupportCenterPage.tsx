import { useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Drawer,
  Input,
  Result,
  Select,
  Skeleton,
  Space,
  Tag,
} from "antd";
import {
  BookOutlined,
  CustomerServiceOutlined,
  PaperClipOutlined,
  SearchOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { api, apiErrorMessage } from "../../../shared/api/client";
import type { components } from "../../../shared/api/generated/schema";
import type { PageResponse } from "../../../shared/api/types";
import {
  attachmentsApi,
  validateAttachmentFile,
} from "../../../shared/api/attachments.api";
import { referenceApi } from "../../../shared/api/reference.api";
import type {
  KbArticleDetailDto,
  KbVersionDto,
  WebIntakeResponse,
} from "../../../shared/api/types";
import {
  INBOUND_STATUS_META,
  formatDateTime,
  formatFileSize,
} from "../../../shared/utils/format";
import { useAuth } from "../../auth/hooks/useAuth";
import { customerApi } from "../api/customer.api";
import { suggestKbArticles } from "../utils/kbSuggestions";

function getPublishedVersion(article: KbArticleDetailDto): KbVersionDto | null {
  return (
    article.versions.find(
      (v) =>
        v.status === "PUBLISHED",
    ) ?? null
  );
}

export function SupportCenterPage() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialOrderCode = searchParams.get("orderCode")?.trim() ?? "";
  const initialOrderSummary = searchParams.get("summary")?.trim() ?? "";
  const initialSubject =
    searchParams.get("subject") ??
    (initialOrderCode ? `Hỗ trợ đơn hàng ${initialOrderCode}` : "");
  const initialDescription =
    initialOrderCode && initialOrderSummary
      ? `Đơn hàng ${initialOrderCode} (${initialOrderSummary}):\n`
      : "";

  const [kbSearch, setKbSearch] = useState("");
  const [selectedArticle, setSelectedArticle] =
    useState<KbArticleDetailDto | null>(null);

  const [subject, setSubject] = useState(initialSubject);
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [orderCode, setOrderCode] = useState<string | undefined>(
    initialOrderCode || undefined,
  );
  const [description, setDescription] = useState(initialDescription);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [submittedResult, setSubmittedResult] =
    useState<WebIntakeResponse | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID());
  const isCustomer = Boolean(user?.roles?.includes("CUSTOMER"));

  const kbQuery = useQuery({
    queryKey: ["customer", "kb", "public"],
    queryFn: ({ signal }) => customerApi.listPublicKb(0, 50, signal),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });

  const categoriesQuery = useQuery({
    queryKey: ["reference", "categories", "active"],
    queryFn: ({ signal }) => referenceApi.listCategories(true, signal),
    staleTime: 5 * 60 * 1000,
  });

  const purchasesQuery = useQuery({
    queryKey: ["purchases", user?.id, "intake-select"],
    queryFn: async ({ signal }) =>
      (
        await api.get<PageResponse<components["schemas"]["PurchaseDto"]>>(
          "/customer/purchases",
          { params: { page: 0 }, signal },
        )
      ).data,
    enabled: isCustomer,
    staleTime: 60_000,
    retry: false,
  });

  const resolvedCategoryId =
    categoryId ??
    (initialOrderCode
      ? categoriesQuery.data?.find((c) => c.code === "ORDER")?.id
      : undefined);

  const orderOptions = useMemo(() => {
    const items = purchasesQuery.data?.items ?? [];
    const options = items.map((o) => ({
      value: o.orderCode,
      label: `${o.orderCode} — ${o.productSummary}`,
    }));
    if (orderCode && !options.some((o) => o.value === orderCode)) {
      options.unshift({
        value: orderCode,
        label: initialOrderSummary
          ? `${orderCode} — ${initialOrderSummary}`
          : orderCode,
      });
    }
    return options;
  }, [purchasesQuery.data, orderCode, initialOrderSummary]);

  const filteredKb = useMemo(() => {
    const q = kbSearch.trim().toLowerCase();
    return (kbQuery.data?.items ?? [])
      .map((art) => ({ article: art, version: getPublishedVersion(art) }))
      .filter((item): item is { article: KbArticleDetailDto; version: KbVersionDto } => {
        if (!item.version) return false;
        if (!q) return true;
        return (
          item.article.articleCode.toLowerCase().includes(q) ||
          item.version.title.toLowerCase().includes(q) ||
          (item.version.summary ?? "").toLowerCase().includes(q) ||
          item.version.content.toLowerCase().includes(q)
        );
      });
  }, [kbQuery.data, kbSearch]);

  const suggestedKb = useMemo(
    () =>
      suggestKbArticles(
        kbQuery.data?.items ?? [],
        `${subject} ${description}`,
        3,
      ),
    [kbQuery.data, subject, description],
  );

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await customerApi.submitWebRequest(idempotencyKeyRef.current, {
        subject: subject.trim(),
        description: description.trim(),
        categoryId: resolvedCategoryId ?? null,
        orderCode: orderCode?.trim() || null,
        contact: user
          ? null
          : {
              fullName: fullName.trim(),
              email: email.trim(),
              phone: phone.trim() || undefined,
            },
        attachmentIds: [],
      });
      if (isCustomer && pendingFile && res.ticketId) {
        try {
          const msgs = await customerApi.listMyMessages(res.ticketId);
          if (msgs[0]?.id) {
            await attachmentsApi.upload(msgs[0].id, pendingFile);
          }
        } catch (err) {
          void message.warning(
            `Yêu cầu đã được tạo, nhưng tải tệp đính kèm chưa thành công: ${apiErrorMessage(err)}`,
          );
        }
      }
      return res;
    },
    onSuccess: (res) => {
      setFormError(null);
      setPendingFile(null);
      setFileError(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSubmittedResult(res);
      void message.success("Đã tiếp nhận yêu cầu hỗ trợ của bạn.");
    },
    onError: (err) => {
      setFormError(apiErrorMessage(err));
    },
  });

  function handleFileSelected(files: FileList | null) {
    const file = files?.[0] ?? null;
    if (!file) {
      setPendingFile(null);
      setFileError(null);
      return;
    }
    const err = validateAttachmentFile(file);
    if (err) {
      setPendingFile(null);
      setFileError(err);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setFileError(null);
    setPendingFile(file);
  }

  function handleResetForm() {
    idempotencyKeyRef.current = crypto.randomUUID();
    setSubject("");
    setCategoryId(undefined);
    setOrderCode(undefined);
    setDescription("");
    setPendingFile(null);
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setSubmittedResult(null);
    setFormError(null);
  }

  function invalidateDraftKeyIfErrored() {
    if (formError) {
      idempotencyKeyRef.current = crypto.randomUUID();
      setFormError(null);
    }
  }

  const isGuest = !user;
  const guestValid = !isGuest || (fullName.trim().length > 0 && email.trim().length > 0);
  const canSubmit =
    subject.trim().length > 0 &&
    description.trim().length > 0 &&
    guestValid;

  const selectedVersion = selectedArticle
    ? getPublishedVersion(selectedArticle)
    : null;

  return (
    <PageShell
      title="Trung tâm hỗ trợ & Tra cứu hướng dẫn"
      subtitle="Tìm nhanh hướng dẫn tự xử lý hoặc gửi yêu cầu trực tiếp tới đội ngũ CellphoneHUST."
      extra={
        user?.roles?.includes("CUSTOMER") ? (
          <Link to="/yeu-cau-cua-toi">
            <Button type="primary">Xem yêu cầu của tôi</Button>
          </Link>
        ) : null
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Public KB */}
        <div className="min-w-0 lg:col-span-6">
          <Card
            title={
              <Space>
                <BookOutlined />
                <span>Bài viết hướng dẫn công khai</span>
              </Space>
            }
          >
            <Input
              allowClear
              className="mb-4"
              prefix={<SearchOutlined />}
              placeholder="Tìm theo từ khóa (bảo hành, đổi trả, giao hàng, thanh toán)..."
              value={kbSearch}
              onChange={(e) => setKbSearch(e.target.value)}
            />

            {kbQuery.isPending ? (
              <Skeleton active paragraph={{ rows: 5 }} />
            ) : kbQuery.error ? (
              <Alert
                type="error"
                showIcon
                title={apiErrorMessage(kbQuery.error)}
              />
            ) : filteredKb.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Không tìm thấy bài hướng dẫn nào khớp từ khóa.
              </p>
            ) : (
              <div className="overscroll-contain flex max-h-[560px] flex-col gap-3 overflow-y-auto pr-1">
                {filteredKb.map(({ article, version }) => (
                  <button
                    key={article.id}
                    type="button"
                    onClick={() => setSelectedArticle(article)}
                    className="w-full rounded-lg border border-slate-200 bg-white p-3 text-left transition-[background-color,border-color] duration-150 hover:border-[#bd1235] hover:bg-rose-50/30"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <Tag color="blue">{article.articleCode}</Tag>
                      <span className="text-xs text-slate-400">
                        v{version.versionNumber}
                      </span>
                    </div>
                    <div className="font-semibold text-slate-900">
                      {version.title}
                    </div>
                    {version.summary && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {version.summary}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right: Web Intake Form */}
        <div className="min-w-0 lg:col-span-6">
          <Card
            title={
              <Space>
                <CustomerServiceOutlined />
                <span>Gửi yêu cầu hỗ trợ mới</span>
              </Space>
            }
          >
            {submittedResult ? (
              <Result
                status="success"
                title="Yêu cầu hỗ trợ đã được tiếp nhận!"
                subTitle={`Mã yêu cầu: ${submittedResult.ticketCode ?? `#${submittedResult.requestId}`} · Trạng thái: ${INBOUND_STATUS_META[submittedResult.processStatus]?.label ?? submittedResult.processStatus}. Bạn vui lòng chờ nhân viên CellphoneHUST phản hồi trong thời gian sớm nhất.`}
                extra={[
                  submittedResult.ticketId &&
                  user?.roles?.includes("CUSTOMER") ? (
                    <Link
                      key="track"
                      to={`/yeu-cau-cua-toi/${submittedResult.ticketId}`}
                    >
                      <Button type="primary">Theo dõi yêu cầu</Button>
                    </Link>
                  ) : null,
                  <Button key="new" onClick={handleResetForm}>
                    Gửi yêu cầu khác
                  </Button>,
                ]}
              />
            ) : (
              <form
                noValidate
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (canSubmit && !submitMutation.isPending) {
                    submitMutation.mutate();
                  }
                }}
              >
                {formError && (
                  <Alert type="error" showIcon title={formError} />
                )}

                {isGuest && (
                  <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 text-xs font-semibold text-slate-700">
                      Thông tin liên hệ (Khách vãng lai)
                    </div>
                    <div>
                      <label
                        htmlFor="intake-fullname"
                        className="mb-1 block text-xs font-medium text-slate-700"
                      >
                        Họ và tên *
                      </label>
                      <Input
                        id="intake-fullname"
                        value={fullName}
                        onChange={(e) => {
                          invalidateDraftKeyIfErrored();
                          setFullName(e.target.value);
                        }}
                        placeholder="Nguyễn Văn A"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="intake-email"
                        className="mb-1 block text-xs font-medium text-slate-700"
                      >
                        Email nhận phản hồi *
                      </label>
                      <Input
                        id="intake-email"
                        type="email"
                        value={email}
                        onChange={(e) => {
                          invalidateDraftKeyIfErrored();
                          setEmail(e.target.value);
                        }}
                        placeholder="khach@example.com"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="intake-phone"
                        className="mb-1 block text-xs font-medium text-slate-700"
                      >
                        Số điện thoại (tùy chọn)
                      </label>
                      <Input
                        id="intake-phone"
                        value={phone}
                        onChange={(e) => {
                          invalidateDraftKeyIfErrored();
                          setPhone(e.target.value);
                        }}
                        placeholder="0912345678"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="intake-subject"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Tiêu đề yêu cầu *
                  </label>
                  <Input
                    id="intake-subject"
                    maxLength={300}
                    value={subject}
                    onChange={(e) => {
                      invalidateDraftKeyIfErrored();
                      setSubject(e.target.value);
                    }}
                    placeholder="Ví dụ: Cần hỗ trợ kiểm tra bảo hành hoặc đổi trả sản phẩm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="intake-category"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Danh mục vấn đề
                  </label>
                  <Select
                    id="intake-category"
                    allowClear
                    className="w-full"
                    placeholder="Chọn danh mục (hệ thống tự động phân loại nếu để trống)"
                    value={resolvedCategoryId}
                    onChange={(val) => {
                      invalidateDraftKeyIfErrored();
                      setCategoryId(val);
                    }}
                    options={(categoriesQuery.data ?? []).map((c) => ({
                      value: c.id,
                      label: c.name,
                    }))}
                  />
                </div>

                {isCustomer && (
                  <div>
                    <label
                      htmlFor="intake-order"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Đơn hàng liên quan (tùy chọn)
                    </label>
                    <Select
                      id="intake-order"
                      allowClear
                      showSearch
                      optionFilterProp="label"
                      loading={purchasesQuery.isFetching}
                      className="w-full"
                      placeholder="Chọn từ lịch sử mua hàng của bạn"
                      value={orderCode}
                      onChange={(val) => {
                        invalidateDraftKeyIfErrored();
                        setOrderCode(val);
                        if (val && !subject.trim()) {
                          setSubject(`Hỗ trợ đơn hàng ${val}`);
                        }
                        if (val && !categoryId) {
                          const orderCat = categoriesQuery.data?.find(
                            (c) => c.code === "ORDER",
                          );
                          if (orderCat) setCategoryId(orderCat.id);
                        }
                      }}
                      options={orderOptions}
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="intake-description"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Mô tả chi tiết *
                  </label>
                  <Input.TextArea
                    id="intake-description"
                    rows={5}
                    maxLength={10000}
                    value={description}
                    onChange={(e) => {
                      invalidateDraftKeyIfErrored();
                      setDescription(e.target.value);
                    }}
                    placeholder="Mô tả chi tiết vấn đề, mã đơn hàng (nếu có) và mong muốn hỗ trợ..."
                  />
                </div>

                {suggestedKb.length > 0 && (
                  <div
                    role="region"
                    aria-label="Gợi ý hướng dẫn liên quan"
                    className="rounded-lg border border-rose-200 bg-rose-50/40 p-3"
                  >
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                      <BookOutlined aria-hidden="true" />
                      <span>Gợi ý hướng dẫn có thể giúp bạn ngay</span>
                    </div>
                    <div className="flex flex-col gap-2">
                      {suggestedKb.map(({ article, version }) => (
                        <button
                          key={article.id}
                          type="button"
                          onClick={() => setSelectedArticle(article)}
                          className="w-full rounded-md border border-rose-200/80 bg-white px-3 py-2 text-left transition-[background-color,border-color] duration-150 hover:border-[#bd1235] hover:bg-rose-50/40"
                        >
                          <div className="text-sm font-medium text-slate-900">
                            {version.title}
                          </div>
                          {version.summary && (
                            <p className="mb-0 mt-0.5 line-clamp-1 text-xs text-slate-600">
                              {version.summary}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isCustomer ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.docx,.xlsx"
                      onChange={(e) => handleFileSelected(e.target.files)}
                    />
                    <Button
                      size="small"
                      icon={<PaperClipOutlined />}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Đính kèm tệp (≤ 25MB)
                    </Button>
                    {pendingFile && (
                      <Tag
                        closable
                        onClose={() => {
                          setPendingFile(null);
                          if (fileInputRef.current)
                            fileInputRef.current.value = "";
                        }}
                      >
                        {pendingFile.name} ({formatFileSize(pendingFile.size)})
                      </Tag>
                    )}
                    {fileError && (
                      <span className="text-xs text-red-600">{fileError}</span>
                    )}
                  </div>
                ) : (
                  <p className="mb-0 text-xs text-slate-500">
                    Đăng nhập tài khoản khách hàng nếu cần đính kèm ảnh chụp hoặc tài liệu (≤ 25MB).
                  </p>
                )}

                <Button
                  type="primary"
                  htmlType="submit"
                  size="large"
                  block
                  icon={<SendOutlined />}
                  disabled={!canSubmit}
                  loading={submitMutation.isPending}
                >
                  Gửi yêu cầu hỗ trợ
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>

      <Drawer
        title={selectedVersion?.title ?? "Chi tiết bài hướng dẫn"}
        open={selectedArticle !== null}
        onClose={() => setSelectedArticle(null)}
        size="min(600px, 100vw)"
      >
        {selectedArticle && selectedVersion && (
          <div className="space-y-4">
            <Space>
              <Tag color="blue">{selectedArticle.articleCode}</Tag>
              <Tag color="green">Phiên bản v{selectedVersion.versionNumber}</Tag>
              {selectedVersion.publishedAt && (
                <span className="text-xs text-slate-500">
                  Cập nhật: {formatDateTime(selectedVersion.publishedAt)}
                </span>
              )}
            </Space>
            {selectedVersion.summary && (
              <p className="rounded bg-slate-100 p-3 text-sm font-medium text-slate-700">
                {selectedVersion.summary}
              </p>
            )}
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
              {selectedVersion.content}
            </div>
          </div>
        )}
      </Drawer>
    </PageShell>
  );
}
