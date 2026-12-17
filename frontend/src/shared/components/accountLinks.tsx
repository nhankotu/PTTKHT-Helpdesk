import {
  IdcardOutlined,
  LockOutlined,
  ShoppingOutlined,
  UserOutlined,
} from "@ant-design/icons";
import type { MenuProps } from "antd";
import { Link } from "react-router-dom";

export function accountLinks(staff: boolean): NonNullable<MenuProps["items"]> {
  const base = staff ? "/staff/profile" : "/tai-khoan";
  const items: MenuProps["items"] = [
    {
      key: "profile",
      icon: staff ? <IdcardOutlined /> : <UserOutlined />,
      label: (
        <Link to={base}>{staff ? "Hồ sơ nội bộ" : "Thông tin cá nhân"}</Link>
      ),
    },
  ];
  if (!staff)
    items.push({
      key: "orders",
      icon: <ShoppingOutlined />,
      label: <Link to="/tai-khoan?tab=orders">Đơn hàng đã mua</Link>,
    });
  items.push({
    key: "password",
    icon: <LockOutlined />,
    label: <Link to={base + "?tab=password"}>Đổi mật khẩu</Link>,
  });
  return items;
}
