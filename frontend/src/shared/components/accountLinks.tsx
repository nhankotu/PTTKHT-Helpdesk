import {
  IdcardOutlined,
  LockOutlined,
  ShoppingOutlined,
  UserOutlined,
} from "@ant-design/icons";
import type { MenuProps } from "antd";
import { Link } from "react-router-dom";

export function accountLinks(
  staff: boolean,
  agent = false,
): NonNullable<MenuProps["items"]> {
  const items: MenuProps["items"] = [
    {
      key: "profile",
      icon: staff ? <IdcardOutlined /> : <UserOutlined />,
      label: staff && !agent ? "Hồ sơ nội bộ" : "Thông tin cá nhân",
    },
  ];
  if (!staff)
    items.push({
      key: "orders",
      icon: <ShoppingOutlined />,
      label: <Link to="/tai-khoan">Đơn hàng đã mua</Link>,
    });
  items.push({
    key: "password",
    icon: <LockOutlined />,
    label: "Đổi mật khẩu",
  });
  return items;
}
