import { Button } from "antd";
export function FormActions({
  onCancel,
  pending,
}: {
  onCancel: () => void;
  pending: boolean;
}) {
  return (
    <footer className="account-actions">
      <Button htmlType="button" onClick={onCancel} disabled={pending}>
        Hủy
      </Button>
      <Button
        type="primary"
        htmlType="submit"
        aria-label="Lưu"
        aria-busy={pending}
        disabled={pending}
        loading={pending ? { delay: 200 } : false}
      >
        Lưu
      </Button>
    </footer>
  );
}
