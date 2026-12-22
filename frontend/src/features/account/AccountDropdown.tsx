import {
  useEffect,
  useRef,
  lazy,
  Suspense,
  useState,
  type ReactElement,
} from "react";
import { Menu, Modal, Popover, Skeleton, type MenuProps } from "antd";
import { useAuth } from "../auth/hooks/useAuth";
import { isStaffRole } from "../../shared/utils/navigation";
import "./account.css";

const ShippingForm = lazy(() =>
  import("./ShippingForm").then((m) => ({ default: m.ShippingForm })),
);
const PasswordForm = lazy(() =>
  import("./PasswordForm").then((m) => ({ default: m.PasswordForm })),
);
const StaffProfile = lazy(() =>
  import("./StaffProfile").then((m) => ({ default: m.StaffProfile })),
);

export function AccountDropdown({
  children,
  items,
}: {
  children: ReactElement;
  items: MenuProps["items"];
}) {
  const { user } = useAuth();
  const [panel, setPanel] = useState<"menu" | "profile" | "password" | null>(
    null,
  );
  const menuRef = useRef<React.ComponentRef<typeof Menu>>(null);
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (panel === "menu") menuRef.current?.focus({ preventScroll: true });
    else if (panel) dialogRef.current?.focus({ preventScroll: true });
  }, [panel]);
  const staff = isStaffRole(user?.roles);
  const agent = user?.roles?.includes("AGENT");
  const close = () => setPanel(null);
  const title =
    panel === "password"
      ? "Đổi mật khẩu"
      : staff && !agent
        ? "Hồ sơ nội bộ"
        : "Thông tin cá nhân";
  if (!user?.id) return null;
  const menu = (
    <Menu
      ref={menuRef}
      className="account-options"
      items={items}
      selectable={false}
      onClick={({ key }) => {
        if (key === "profile" || key === "password") setPanel(key);
        else close();
      }}
    />
  );
  const form =
    panel === "profile" || panel === "password" ? (
      <section
        ref={dialogRef}
        tabIndex={-1}
        role={agent ? undefined : "dialog"}
        aria-label={title}
        className="account-popover"
        key={user.id}
      >
        {!agent && <h2>{title}</h2>}
        <Suspense fallback={<Skeleton active />}>
          {panel === "password" ? (
            <PasswordForm
              loginPath={staff ? "/staff/login" : "/login"}
              onCancel={close}
            />
          ) : staff ? (
            <StaffProfile onCancel={close} />
          ) : (
            <ShippingForm user={user} onCancel={close} />
          )}
        </Suspense>
      </section>
    ) : null;
  return (
    <>
      <Popover
        placement="bottomRight"
        align={{ overflow: { shiftX: 12, adjustY: true } }}
        trigger="click"
        arrow={false}
        destroyOnHidden
        open={agent ? panel === "menu" : panel !== null}
        onOpenChange={(open) => setPanel(open ? "menu" : null)}
        styles={{ container: { padding: 0, borderRadius: 14 } }}
        content={agent ? menu : (form ?? menu)}
      >
        {children}
      </Popover>
      {agent && (
        <Modal
          centered
          className="agent-account-modal"
          title={title}
          width="min(460px, 90vw)"
          open={form !== null}
          onCancel={close}
          footer={null}
          destroyOnHidden
        >
          {form}
        </Modal>
      )}
    </>
  );
}
