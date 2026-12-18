import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Drawer,
  Input,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  PlusOutlined,
  ReloadOutlined,
  TeamOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { apiErrorMessage } from "../../../shared/api/client";
import { referenceApi } from "../../../shared/api/reference.api";
import type { RoleCode, TeamDto } from "../../../shared/api/types";
import type { UserProfile } from "../../auth/api/auth.api";
import { useAuth } from "../../auth/hooks/useAuth";
import { adminApi } from "../api/admin.api";

const ALL_ROLES: RoleCode[] = ["CUSTOMER", "AGENT", "SUPERVISOR", "ADMIN"];

function AdminUsersTeamsContent() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.roles?.includes("ADMIN");
  const isSupervisor = user?.roles?.includes("SUPERVISOR");

  const [roleFilter, setRoleFilter] = useState<RoleCode | undefined>();
  const [activeFilter, setActiveFilter] = useState<boolean | undefined>();

  const [userModal, setUserModal] = useState<
    { type: "create" } | { type: "edit"; target: UserProfile } | null
  >(null);
  const [uName, setUName] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uPassword, setUPassword] = useState("");
  const [uPhone, setUPhone] = useState("");
  const [uRoles, setURoles] = useState<RoleCode[]>(["AGENT"]);
  const [uActive, setUActive] = useState(true);
  const [uAvailable, setUAvailable] = useState(true);

  const [teamModal, setTeamModal] = useState<
    { type: "create" } | { type: "edit"; team: TeamDto } | null
  >(null);
  const [tCode, setTCode] = useState("");
  const [tName, setTName] = useState("");
  const [tSupervisorId, setTSupervisorId] = useState<number | undefined>();
  const [tActive, setTActive] = useState(true);

  const [memberTeam, setMemberTeam] = useState<TeamDto | null>(null);
  const [addMemberId, setAddMemberId] = useState<number | undefined>();

  const usersQuery = useQuery({
    queryKey: ["admin", "users", roleFilter, activeFilter],
    queryFn: ({ signal }) =>
      adminApi.listUsers(
        { role: roleFilter, isActive: activeFilter },
        signal,
      ),
  });

  const teamsQuery = useQuery({
    queryKey: ["reference", "teams"],
    queryFn: ({ signal }) => referenceApi.listTeams(signal),
  });

  function refreshAll() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    void queryClient.invalidateQueries({ queryKey: ["reference", "teams"] });
  }

  const saveUserMutation = useMutation({
    mutationFn: async () => {
      if (!userModal) throw new Error("Missing user modal");
      if (userModal.type === "create") {
        return adminApi.createUser({
          fullName: uName.trim(),
          email: uEmail.trim(),
          password: uPassword,
          phone: uPhone.trim() || undefined,
          roles: uRoles,
          available: uAvailable,
        });
      }
      return adminApi.updateUser(userModal.target.id!, {
        fullName: uName.trim(),
        phone: uPhone.trim(),
        active: uActive,
        available: uAvailable,
        roles: uRoles,
      });
    },
    onSuccess: () => {
      setUserModal(null);
      refreshAll();
      void message.success("Đã lưu thông tin tài khoản.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const saveTeamMutation = useMutation({
    mutationFn: async () => {
      if (!teamModal) throw new Error("Missing team modal");
      if (teamModal.type === "create") {
        return adminApi.createTeam({
          code: tCode.trim(),
          name: tName.trim(),
          supervisorId: tSupervisorId!,
        });
      }
      return adminApi.updateTeam(teamModal.team.id, {
        name: tName.trim(),
        supervisorId: tSupervisorId,
        active: tActive,
      });
    },
    onSuccess: () => {
      setTeamModal(null);
      refreshAll();
      void message.success("Đã lưu thông tin nhóm hỗ trợ.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const addMemberMutation = useMutation({
    mutationFn: () => adminApi.addTeamMember(memberTeam!.id, addMemberId!),
    onSuccess: (updated) => {
      setMemberTeam(updated);
      setAddMemberId(undefined);
      refreshAll();
      void message.success("Đã thêm thành viên vào nhóm.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (userId: number) =>
      adminApi.removeTeamMember(memberTeam!.id, userId),
    onSuccess: (updated) => {
      setMemberTeam(updated);
      refreshAll();
      void message.success("Đã xóa thành viên khỏi nhóm.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const userColumns: ColumnsType<UserProfile> = [
    { title: "Họ và tên", dataIndex: "fullName", key: "fullName" },
    { title: "Email", dataIndex: "email", key: "email" },
    {
      title: "Vai trò",
      dataIndex: "roles",
      key: "roles",
      render: (roles: string[]) => (
        <Space wrap size={4}>
          {(roles ?? []).map((r) => (
            <Tag key={r} color="blue">
              {r}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "isActive",
      key: "isActive",
      render: (active: boolean, u) => (
        <Space size={4}>
          <Tag color={active ? "green" : "red"}>
            {active ? "Hoạt động" : "Đã khóa"}
          </Tag>
          {u.isAvailable && <Tag color="cyan">Sẵn sàng</Tag>}
        </Space>
      ),
    },
    ...(isAdmin
      ? [
          {
            title: "Thao tác",
            key: "edit",
            align: "right" as const,
            render: (_: unknown, r: UserProfile) => (
              <Button
                size="small"
                onClick={() => {
                  setUName(r.fullName ?? "");
                  setUEmail(r.email ?? "");
                  setUPassword("");
                  setUPhone(r.phone ?? "");
                  setURoles((r.roles ?? []) as RoleCode[]);
                  setUActive(Boolean(r.isActive));
                  setUAvailable(Boolean(r.isAvailable));
                  setUserModal({ type: "edit", target: r });
                }}
              >
                Chỉnh sửa / Khóa
              </Button>
            ),
          },
        ]
      : []),
  ];

  const teamColumns: ColumnsType<TeamDto> = [
    {
      title: "Mã nhóm",
      dataIndex: "code",
      key: "code",
      render: (c: string) => <Tag color="blue">{c}</Tag>,
    },
    { title: "Tên nhóm", dataIndex: "name", key: "name" },
    {
      title: "Trưởng nhóm (Supervisor)",
      dataIndex: "supervisorName",
      key: "supervisorName",
    },
    {
      title: "Thành viên",
      dataIndex: "memberCount",
      key: "memberCount",
    },
    {
      title: "Trạng thái",
      dataIndex: "isActive",
      key: "isActive",
      render: (a: boolean) =>
        a ? <Tag color="green">Hoạt động</Tag> : <Tag color="red">Ngưng</Tag>,
    },
    {
      title: "Thao tác",
      key: "actions",
      align: "right",
      render: (_, t) => t.supervisorId !== user?.id || !isSupervisor ? null : (
        <Space size="small">
          <Button
            size="small"
            icon={<TeamOutlined />}
            onClick={() => {
              setAddMemberId(undefined);
              setMemberTeam(t);
            }}
          >
            Thành viên
          </Button>
          {isSupervisor && (
            <Button
              size="small"
              onClick={() => {
                setTCode(t.code);
                setTName(t.name);
                setTSupervisorId(t.supervisorId);
                setTActive(t.isActive);
                setTeamModal({ type: "edit", team: t });
              }}
            >
              Sửa
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const allUsers = usersQuery.data ?? [];
  const supervisorCandidates = user && isSupervisor ? [user] : [];
  const currentTeamMembers = memberTeam
    ? allUsers.filter((u) => (u.teamIds ?? []).includes(memberTeam.id))
    : [];
  const addableStaff = memberTeam
    ? allUsers.filter(
        (u) =>
          u.isActive &&
          !(u.teamIds ?? []).includes(memberTeam.id) &&
          (u.roles ?? []).includes("AGENT"),
      )
    : [];

  return (
    <PageShell
      title="Quản lý Tài khoản & Nhóm hỗ trợ"
      subtitle={isSupervisor ? "Tạo tài khoản Agent, thêm vào nhóm chuyên môn rồi gắn loại ticket trong Phân công & Định tuyến." : "Quản trị tài khoản và phân quyền truy cập."}
      extra={
        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            onClick={refreshAll}
            loading={usersQuery.isFetching || teamsQuery.isFetching}
          >
            Làm mới
          </Button>
          {isSupervisor && (
            <>
              <Button
                icon={<PlusOutlined />}
                onClick={() => {
                  setTCode("");
                  setTName("");
                  setTSupervisorId(user?.id);
                  setTActive(true);
                  setTeamModal({ type: "create" });
                }}
              >
                Tạo nhóm mới
              </Button>
              <Button
                type="primary"
                icon={<UserAddOutlined />}
                onClick={() => {
                  setUName("");
                  setUEmail("");
                  setUPassword("");
                  setUPhone("");
                  setURoles(["AGENT"]);
                  setUActive(true);
                  setUAvailable(true);
                  setUserModal({ type: "create" });
                }}
              >
                Tạo tài khoản
              </Button>
            </>
          )}
        </Space>
      }
    >
      <Card>
        <Tabs
          items={[
            {
              key: "users",
              label: `Tài khoản (${allUsers.length})`,
              children: (
                <>
                  <div className="mb-3 flex flex-wrap gap-3">
                    <Select
                      allowClear
                      className="w-44"
                      placeholder="Lọc theo vai trò"
                      value={roleFilter}
                      onChange={setRoleFilter}
                      options={ALL_ROLES.map((r) => ({ value: r, label: r }))}
                    />
                    <Select
                      allowClear
                      className="w-44"
                      placeholder="Trạng thái"
                      value={activeFilter}
                      onChange={setActiveFilter}
                      options={[
                        { value: true, label: "Đang hoạt động" },
                        { value: false, label: "Đã khóa" },
                      ]}
                    />
                  </div>
                  {usersQuery.error && (
                    <Alert
                      className="mb-3"
                      type="error"
                      showIcon
                      title={apiErrorMessage(usersQuery.error)}
                    />
                  )}
                  <Table<UserProfile>
                    rowKey="id"
                    columns={userColumns}
                    dataSource={allUsers}
                    loading={usersQuery.isPending}
                    scroll={{ x: 760 }}
                  />
                </>
              ),
            },
            {
              key: "teams",
              label: `Nhóm hỗ trợ (${(teamsQuery.data ?? []).length})`,
              children: (
                <Table<TeamDto>
                  rowKey="id"
                  columns={teamColumns}
                  dataSource={teamsQuery.data ?? []}
                  loading={teamsQuery.isPending}
                  scroll={{ x: 760 }}
                  pagination={false}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={
          userModal?.type === "create"
            ? "Tạo tài khoản người dùng"
            : "Cập nhật tài khoản"
        }
        open={userModal !== null}
        onCancel={() => setUserModal(null)}
        onOk={() => saveUserMutation.mutate()}
        okText="Lưu tài khoản"
        cancelText="Hủy"
        okButtonProps={{
          disabled:
            !uName.trim() ||
            uRoles.length === 0 ||
            (userModal?.type === "create" &&
              (!uEmail.trim() || uPassword.length < 8)),
          loading: saveUserMutation.isPending,
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Họ và tên *
            </label>
            <Input value={uName} onChange={(e) => setUName(e.target.value)} />
          </div>
          {userModal?.type === "create" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Email *
                </label>
                <Input
                  type="email"
                  value={uEmail}
                  onChange={(e) => setUEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Mật khẩu (tối thiểu 8 ký tự) *
                </label>
                <Input.Password
                  value={uPassword}
                  onChange={(e) => setUPassword(e.target.value)}
                />
              </div>
            </>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Số điện thoại
            </label>
            <Input value={uPhone} onChange={(e) => setUPhone(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Vai trò *
            </label>
            <Select
              mode="multiple"
              className="w-full"
              value={uRoles}
              onChange={(v) => setURoles(v)}
              disabled={!isAdmin}
              options={ALL_ROLES.map((r) => ({ value: r, label: r }))}
            />
          </div>
          {userModal?.type === "edit" && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-700">
                Kích hoạt (Khóa sẽ thu hồi token ngay):
              </span>
              <Switch checked={uActive} onChange={setUActive} />
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-700">
              Sẵn sàng nhận ticket tự động:
            </span>
            <Switch checked={uAvailable} onChange={setUAvailable} />
          </div>
        </div>
      </Modal>

      <Modal
        title={
          teamModal?.type === "create"
            ? "Tạo nhóm hỗ trợ mới"
            : "Cập nhật nhóm hỗ trợ"
        }
        open={teamModal !== null}
        onCancel={() => setTeamModal(null)}
        onOk={() => saveTeamMutation.mutate()}
        okText="Lưu nhóm"
        cancelText="Hủy"
        okButtonProps={{
          disabled:
            !tName.trim() ||
            !tSupervisorId ||
            (teamModal?.type === "create" && !tCode.trim()),
          loading: saveTeamMutation.isPending,
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Mã nhóm *
            </label>
            <Input
              disabled={teamModal?.type === "edit"}
              value={tCode}
              onChange={(e) => setTCode(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Tên nhóm *
            </label>
            <Input value={tName} onChange={(e) => setTName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Supervisor trưởng nhóm *
            </label>
            <Select
              className="w-full"
              value={tSupervisorId}
              onChange={setTSupervisorId}
              options={supervisorCandidates.map((s) => ({
                value: s.id,
                label: `${s.fullName} (${s.email})`,
              }))}
            />
          </div>
          {teamModal?.type === "edit" && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-700">Hoạt động:</span>
              <Switch checked={tActive} onChange={setTActive} />
            </div>
          )}
        </div>
      </Modal>

      <Drawer
        title={
          memberTeam
            ? `Thành viên nhóm · ${memberTeam.name}`
            : "Quản lý thành viên"
        }
        open={memberTeam !== null}
        onClose={() => setMemberTeam(null)}
        size="min(520px, 100vw)"
      >
        {memberTeam && (
          <div className="space-y-4">
            <Space.Compact className="w-full">
              <Select
                className="w-full"
                placeholder="Chọn nhân viên để thêm..."
                value={addMemberId}
                onChange={setAddMemberId}
                options={addableStaff.map((u) => ({
                  value: u.id,
                  label: `${u.fullName} (${u.email})`,
                }))}
              />
              <Button
                type="primary"
                disabled={!addMemberId}
                loading={addMemberMutation.isPending}
                onClick={() => addMemberMutation.mutate()}
              >
                Thêm
              </Button>
            </Space.Compact>

            <div className="space-y-2">
              {currentTeamMembers.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Chưa có thành viên nào hiển thị trong phạm vi nhóm này.
                </p>
              ) : (
                currentTeamMembers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-sm"
                  >
                    <div>
                      <strong>{m.fullName}</strong>
                      <div className="text-xs text-slate-500">{m.email}</div>
                    </div>
                    <Button
                      size="small"
                      danger
                      disabled={m.id === memberTeam.supervisorId}
                      icon={<DeleteOutlined />}
                      loading={
                        removeMemberMutation.isPending &&
                        removeMemberMutation.variables === m.id
                      }
                      onClick={() => {
                        if (m.id !== undefined) {
                          removeMemberMutation.mutate(m.id);
                        }
                      }}
                    >
                      Xóa
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Drawer>
    </PageShell>
  );
}

export function AdminUsersTeamsPage() {
  return (
    <RequireRole allowedRoles={["SUPERVISOR", "ADMIN"]}>
      <AdminUsersTeamsContent />
    </RequireRole>
  );
}
