"""Idempotent Railway MySQL demo-data seeder for CellphoneHUST Helpdesk.

Populates test accounts, support team, routing rules, published Knowledge Base
articles/chunks (including CellphoneS policies), and 8 demo tickets spanning all
7 statuses, 5 channels, SLA events, notifications, and CSAT ratings.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timedelta, timezone
import getpass
import json
import os
from pathlib import Path
import re
import sys
from typing import Any

import pymysql
from pymysql.cursors import DictCursor

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_ENV_FILE = ROOT / ".env.railway"
CELLPHONES_ARTICLES_PATH = ROOT / "data" / "cellphones" / "kb" / "articles.jsonl"

DEFAULT_TEST_PASSWORD = "Password123!"
# Generated & verified with org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder
DEFAULT_BCRYPT_HASH = "$2a$10$mAM5iAZ.OnWBE9L4Mgypue3rrEZNyKiTPf82tbQScCv4a3ah/3NHW"

REQUIRED_TABLES = (
    "flyway_schema_history",
    "app_user",
    "role",
    "user_role",
    "support_team",
    "team_member",
    "channel",
    "channel_account",
    "category",
    "customer",
    "customer_identity",
    "conversation",
    "routing_rule",
    "classification_result",
    "assignment_history",
    "sla_policy",
    "sla_policy_target",
    "kb_article",
    "kb_version",
    "kb_chunk",
    "ticket",
    "ticket_message",
    "ticket_event",
    "ticket_sla",
    "sla_pause",
    "sla_event",
    "notification",
    "satisfaction_rating",
)


def load_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ('"', "'"):
            value = value[1:-1]
        values[key] = value
    return values


def resolve_connection_config(args: argparse.Namespace) -> dict[str, Any]:
    file_env = load_env_file(Path(args.env_file))

    def pick(cli_val: Any, *keys: str, default: str = "") -> str:
        if cli_val is not None and str(cli_val) != "":
            return str(cli_val)
        for key in keys:
            val = os.environ.get(key)
            if val is not None and val != "":
                return val
        for key in keys:
            val = file_env.get(key)
            if val is not None and val != "":
                return val
        return default

    host = pick(args.host, "RAILWAY_DB_HOST", "MYSQLHOST", default="turntable.proxy.rlwy.net")
    port_raw = pick(args.port, "RAILWAY_DB_PORT", "MYSQLPORT", default="38548")
    database = pick(args.database, "RAILWAY_DB_NAME", "MYSQLDATABASE", default="railway")
    user = pick(args.user, "RAILWAY_DB_USER", "MYSQLUSER", default="root")
    password = pick(args.password, "RAILWAY_DB_PASSWORD", "MYSQLPASSWORD", default="")

    try:
        port = int(port_raw)
    except ValueError as exc:
        raise ValueError(f"Port không hợp lệ: {port_raw!r}") from exc

    if not password:
        password = getpass.getpass(f"Nhập mật khẩu MySQL cho {user}@{host}:{port}/{database}: ")
    if not password:
        raise ValueError("Chưa có mật khẩu Railway MySQL (RAILWAY_DB_PASSWORD).")

    return {
        "host": host,
        "port": port,
        "database": database,
        "user": user,
        "password": password,
    }


def split_kb_chunks(title: str, content: str) -> list[dict[str, Any]]:
    """Match KnowledgeBaseService.buildAndSaveChunks() chunking rules."""
    blocks = re.split(r"\r?\n\s*\r?\n", content.strip())
    chunks: list[dict[str, Any]] = []
    index = 0
    for block in blocks:
        trimmed = block.strip()
        if not trimmed:
            continue
        heading = title
        if trimmed.startswith("#"):
            first_line = trimmed.splitlines()[0]
            heading = re.sub(r"^#+\s*", "", first_line).strip() or title
        token_estimate = max(1, len(re.split(r"\s+", trimmed)))
        chunks.append(
            {
                "chunk_index": index,
                "heading": heading[:250],
                "content": trimmed,
                "token_count": token_estimate,
            }
        )
        index += 1
    if not chunks:
        chunks.append(
            {
                "chunk_index": 0,
                "heading": title[:250],
                "content": content.strip(),
                "token_count": 1,
            }
        )
    return chunks


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def check_preflight(cur: DictCursor) -> tuple[bool, list[str]]:
    cur.execute("SHOW TABLES")
    existing_tables = {next(iter(row.values())).lower() for row in cur.fetchall()}
    missing = [t for t in REQUIRED_TABLES if t.lower() not in existing_tables]
    if missing:
        return False, [
            "Database trên Railway chưa có đủ bảng Flyway (thiếu: " + ", ".join(missing) + ").",
            "Hãy để Spring Boot Backend khởi động và chạy Flyway migration (V1..V7) trước khi seed.",
            "LƯU Ý: Không import thủ công V1__init_helpdesk_schema.sql vì spring.flyway.baseline-on-migrate=false.",
        ]

    cur.execute("SELECT COUNT(*) AS cnt FROM flyway_schema_history WHERE success = 1")
    fw_count = int(cur.fetchone()["cnt"])
    if fw_count == 0:
        return False, [
            "Bảng flyway_schema_history chưa ghi nhận migration nào thành công.",
            "Hãy khởi động Backend trên Railway trước để Flyway chạy V1..V7.",
        ]

    problems: list[str] = []
    for table_name in ("role", "category", "channel", "channel_account", "sla_policy", "sla_policy_target"):
        cur.execute(f"SELECT COUNT(*) AS cnt FROM `{table_name}`")
        if int(cur.fetchone()["cnt"]) == 0:
            problems.append(f"Bảng master data `{table_name}` đang rỗng (V2__seed_master_data.sql chưa chạy).")

    if problems:
        problems.append("Hãy kiểm tra trạng thái Flyway V2 trên Backend Railway trước khi chạy seed.")
        return False, problems
    return True, []


def print_status_report(cur: DictCursor) -> None:
    cur.execute(
        "SELECT version, description, success, installed_on "
        "FROM flyway_schema_history ORDER BY installed_rank ASC"
    )
    migrations = cur.fetchall()
    print("\n=== Flyway Migrations ===")
    for m in migrations:
        status = "OK" if m["success"] else "FAIL"
        print(f"  V{m['version']} [{status}] - {m['description']}")

    tables = (
        "app_user",
        "support_team",
        "team_member",
        "customer",
        "routing_rule",
        "kb_article",
        "kb_version",
        "kb_chunk",
        "ticket",
        "ticket_message",
        "ticket_sla",
        "sla_event",
        "notification",
        "satisfaction_rating",
    )
    print("\n=== Số lượng bản ghi hiện tại ===")
    for table in tables:
        cur.execute(f"SELECT COUNT(*) AS cnt FROM `{table}`")
        print(f"  {table:<22}: {cur.fetchone()['cnt']}")


def print_users_report(cur: DictCursor) -> None:
    cur.execute(
        """
        SELECT
            u.id,
            u.email,
            u.full_name,
            u.is_available,
            GROUP_CONCAT(DISTINCT r.code ORDER BY r.code SEPARATOR ',') AS roles,
            GROUP_CONCAT(DISTINCT st.code ORDER BY st.code SEPARATOR ',') AS teams
        FROM app_user u
        LEFT JOIN user_role ur ON ur.user_id = u.id
        LEFT JOIN role r ON r.id = ur.role_id
        LEFT JOIN team_member tm ON tm.user_id = u.id
        LEFT JOIN support_team st ON st.id = tm.team_id
        GROUP BY u.id, u.email, u.full_name, u.is_available
        ORDER BY FIELD(roles, 'ADMIN', 'SUPERVISOR', 'AGENT', 'CUSTOMER'), u.id
        """
    )
    rows = cur.fetchall()
    print("\n=== Danh sách tài khoản hiện có ===")
    for r in rows:
        avail = "avail=1" if r["is_available"] else "avail=0"
        teams = r["teams"] or "-"
        print(f"  [{r['roles'] or '-':<10}] {r['email']:<30} | {r['full_name']} | {avail} | teams={teams}")


def migrate_local_domain_to_test(cur: DictCursor, now: datetime, stats: dict[str, int]) -> None:
    """Chuyển đổi các bản ghi @helpdesk.local hiện có sang @helpdesk.test mà không làm đứt khóa ngoại."""
    cur.execute("SELECT id, email FROM app_user WHERE LOWER(email) LIKE %s", ("%@helpdesk.local",))
    for row in cur.fetchall():
        old_email = row["email"]
        new_email = old_email[: -len("@helpdesk.local")] + "@helpdesk.test"
        cur.execute("SELECT id FROM app_user WHERE LOWER(email) = LOWER(%s)", (new_email,))
        if not cur.fetchone():
            cur.execute(
                "UPDATE app_user SET email = %s, updated_at = %s WHERE id = %s",
                (new_email, now, row["id"]),
            )
            stats["emails_migrated"] += 1

    cur.execute("SELECT id, email FROM customer WHERE LOWER(email) LIKE %s", ("%@helpdesk.local",))
    for row in cur.fetchall():
        old_email = row["email"]
        new_email = old_email[: -len("@helpdesk.local")] + "@helpdesk.test"
        cur.execute(
            "UPDATE customer SET email = %s, updated_at = %s WHERE id = %s",
            (new_email, now, row["id"]),
        )
        stats["emails_migrated"] += 1

    cur.execute(
        "UPDATE channel_account SET display_name = %s WHERE display_name = %s",
        ("support@helpdesk.test", "support@helpdesk.local"),
    )


def ensure_user(
    cur: DictCursor,
    *,
    full_name: str,
    email: str,
    phone: str,
    role_id: int,
    is_available: bool,
    now: datetime,
    stats: dict[str, int],
) -> int:
    cur.execute("SELECT id FROM app_user WHERE LOWER(email) = LOWER(%s)", (email,))
    row = cur.fetchone()
    if row:
        user_id = int(row["id"])
        stats["users_existing"] += 1
    else:
        cur.execute(
            """
            INSERT INTO app_user (
                full_name, email, password_hash, phone,
                is_active, is_available, token_version, created_at, updated_at
            ) VALUES (%s, %s, %s, %s, TRUE, %s, 0, %s, %s)
            """,
            (full_name, email, DEFAULT_BCRYPT_HASH, phone, is_available, now, now),
        )
        user_id = int(cur.lastrowid)
        stats["users_created"] += 1

    cur.execute(
        "INSERT IGNORE INTO user_role (user_id, role_id, assigned_at) VALUES (%s, %s, %s)",
        (user_id, role_id, now),
    )
    return user_id


def ensure_customer(
    cur: DictCursor,
    *,
    user_id: int,
    full_name: str,
    email: str,
    phone: str,
    now: datetime,
) -> int:
    cur.execute("SELECT id FROM customer WHERE user_id = %s", (user_id,))
    row = cur.fetchone()
    if row:
        return int(row["id"])
    cur.execute(
        """
        INSERT INTO customer (user_id, full_name, email, phone, is_verified, created_at, updated_at)
        VALUES (%s, %s, %s, %s, TRUE, %s, %s)
        """,
        (user_id, full_name, email, phone, now, now),
    )
    return int(cur.lastrowid)


def ensure_support_team(
    cur: DictCursor,
    *,
    code: str,
    name: str,
    supervisor_id: int,
    member_ids: list[int],
    now: datetime,
    stats: dict[str, int],
) -> int:
    cur.execute("SELECT id FROM support_team WHERE code = %s", (code,))
    row = cur.fetchone()
    if row:
        team_id = int(row["id"])
        stats["teams_existing"] += 1
    else:
        cur.execute(
            """
            INSERT INTO support_team (code, name, supervisor_id, is_active, created_at)
            VALUES (%s, %s, %s, TRUE, %s)
            """,
            (code, name, supervisor_id, now),
        )
        team_id = int(cur.lastrowid)
        stats["teams_created"] += 1

    for uid in member_ids:
        cur.execute(
            "INSERT IGNORE INTO team_member (team_id, user_id, joined_at) VALUES (%s, %s, %s)",
            (team_id, uid, now),
        )
    return team_id


def ensure_routing_rules(
    cur: DictCursor,
    *,
    categories: dict[str, int],
    team_ids: dict[str, int],
    stats: dict[str, int],
) -> None:
    specs = [
        ("ORDER", "SUPPORT_ORDER", True),
        ("PAYMENT", "SUPPORT_ORDER", True),
        ("TECHNICAL", "SUPPORT_TECH", True),
        ("ACCOUNT", "SUPPORT_GENERAL", True),
        ("OTHER", "SUPPORT_GENERAL", False),
    ]
    for code, team_code, auto_assign in specs:
        cat_id = categories[code]
        target_team_id = team_ids[team_code]
        cur.execute(
            "SELECT id, team_id, auto_assign_enabled FROM routing_rule WHERE category_id = %s AND is_active = TRUE",
            (cat_id,),
        )
        existing = cur.fetchone()
        if existing:
            if int(existing["team_id"]) != target_team_id or bool(existing["auto_assign_enabled"]) != auto_assign:
                cur.execute(
                    """
                    UPDATE routing_rule
                    SET team_id = %s, auto_assign_enabled = %s
                    WHERE id = %s
                    """,
                    (target_team_id, auto_assign, int(existing["id"])),
                )
                stats["rules_updated"] = stats.get("rules_updated", 0) + 1
            else:
                stats["rules_existing"] += 1
            continue
        cur.execute(
            """
            INSERT INTO routing_rule (category_id, team_id, confidence_threshold, auto_assign_enabled, is_active)
            VALUES (%s, %s, 0.7500, %s, TRUE)
            """,
            (cat_id, target_team_id, auto_assign),
        )
        stats["rules_created"] += 1


def ensure_kb_article(
    cur: DictCursor,
    *,
    article_code: str,
    category_id: int | None,
    access_scope: str,
    allow_auto_reply: bool,
    title: str,
    summary: str,
    content: str,
    status: str,
    created_by: int,
    reviewed_by: int | None,
    now: datetime,
    stats: dict[str, int],
) -> None:
    code = article_code.strip().upper()
    cur.execute("SELECT id FROM kb_article WHERE article_code = %s", (code,))
    if cur.fetchone():
        stats["kb_existing"] += 1
        return

    cur.execute(
        """
        INSERT INTO kb_article (
            article_code, category_id, access_scope, allow_auto_reply,
            current_published_version_id, created_by, created_at, updated_at
        ) VALUES (%s, %s, %s, %s, NULL, %s, %s, %s)
        """,
        (code, category_id, access_scope, allow_auto_reply, created_by, now, now),
    )
    article_id = int(cur.lastrowid)

    published_at = now if status == "PUBLISHED" else None
    reviewer = reviewed_by if status == "PUBLISHED" else None

    cur.execute(
        """
        INSERT INTO kb_version (
            article_id, version_number, title, summary, content, status,
            created_by, reviewed_by, review_note, published_at, archived_at,
            created_at, updated_at
        ) VALUES (%s, 1, %s, %s, %s, %s, %s, %s, NULL, %s, NULL, %s, %s)
        """,
        (
            article_id,
            title.strip(),
            summary,
            content.strip(),
            status,
            created_by,
            reviewer,
            published_at,
            now,
            now,
        ),
    )
    version_id = int(cur.lastrowid)

    if status == "PUBLISHED":
        cur.execute(
            "UPDATE kb_article SET current_published_version_id = %s, updated_at = %s WHERE id = %s",
            (version_id, now, article_id),
        )
        chunks = split_kb_chunks(title.strip(), content.strip())
        for chunk in chunks:
            cur.execute(
                """
                INSERT INTO kb_chunk (
                    version_id, chunk_index, heading, content, token_count,
                    embedding_ref, is_active, indexed_at
                ) VALUES (%s, %s, %s, %s, %s, NULL, TRUE, %s)
                """,
                (
                    version_id,
                    chunk["chunk_index"],
                    chunk["heading"],
                    chunk["content"],
                    chunk["token_count"],
                    now,
                ),
            )
            stats["chunks_created"] += 1

    stats["kb_created"] += 1


def load_cellphones_kb_articles(categories: dict[str, int]) -> list[dict[str, Any]]:
    if not CELLPHONES_ARTICLES_PATH.is_file():
        return []
    items: list[dict[str, Any]] = []
    for line in CELLPHONES_ARTICLES_PATH.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        raw = json.loads(line)
        items.append(
            {
                "article_code": raw["articleCode"],
                "category_id": raw.get("categoryId") or categories["ORDER"],
                "access_scope": raw.get("accessScope", "PUBLIC"),
                "allow_auto_reply": bool(raw.get("allowAutoReply", False)),
                "title": raw["title"],
                "summary": raw.get("summary", ""),
                "content": raw["content"],
                "status": "PUBLISHED",
            }
        )
    return items


def upsert_customer_identity(
    cur: DictCursor,
    *,
    customer_id: int,
    channel_account_id: int,
    external_user_id: str,
    display_name: str,
    created_at: datetime,
) -> int:
    cur.execute(
        """
        SELECT id FROM customer_identity
        WHERE channel_account_id = %s AND external_user_id = %s
        """,
        (channel_account_id, external_user_id),
    )
    row = cur.fetchone()
    if row:
        return int(row["id"])
    cur.execute(
        """
        INSERT INTO customer_identity (
            customer_id, channel_account_id, external_user_id, display_name, created_at
        ) VALUES (%s, %s, %s, %s, %s)
        """,
        (customer_id, channel_account_id, external_user_id, display_name, created_at),
    )
    return int(cur.lastrowid)


def upsert_conversation(
    cur: DictCursor,
    *,
    channel_account_id: int,
    customer_identity_id: int,
    external_thread_id: str,
    started_at: datetime,
) -> int:
    cur.execute(
        """
        SELECT id FROM conversation
        WHERE channel_account_id = %s AND external_thread_id = %s
        """,
        (channel_account_id, external_thread_id),
    )
    row = cur.fetchone()
    if row:
        return int(row["id"])
    cur.execute(
        """
        INSERT INTO conversation (
            channel_account_id, customer_identity_id, external_thread_id, started_at, updated_at
        ) VALUES (%s, %s, %s, %s, %s)
        """,
        (channel_account_id, customer_identity_id, external_thread_id, started_at, started_at),
    )
    return int(cur.lastrowid)


def seed_demo_tickets(
    cur: DictCursor,
    *,
    users: dict[str, int],
    customers: dict[str, dict[str, Any]],
    team_id: int,
    categories: dict[str, int],
    channels: dict[str, dict[str, int]],
    sla_targets: dict[tuple[str, str], dict[str, Any]],
    now: datetime,
    stats: dict[str, int],
) -> None:
    admin_id = users["admin@helpdesk.test"]
    supervisor_id = users["supervisor@helpdesk.test"]
    agent_an = users["agent.an@helpdesk.test"]
    agent_binh = users["agent.binh@helpdesk.test"]

    cust_quan = customers["customer@helpdesk.test"]
    cust_lan = customers["customer.lan@helpdesk.test"]

    tickets = [
        {
            "code": "HD-2026-DEMO01",
            "channel": "WEB_FORM",
            "category": "OTHER",
            "customer": cust_quan,
            "team_id": None,
            "agent_id": None,
            "subject": "Hỏi thông tin chương trình thu cũ đổi mới tại cửa hàng Hà Nội",
            "description": "Mình muốn hỏi cửa hàng có hỗ trợ thu cũ đổi mới iPhone 13 lên iPhone 16 Pro vào cuối tuần không ạ?",
            "status": "NEW",
            "priority": "NORMAL",
            "version": 0,
            "created_ago": timedelta(minutes=35),
            "classification": ("OTHER", 0.4500, "REVIEW_REQUIRED", "Độ tin cậy thấp (0.4500 < 0.7500), chuyển hàng chờ Supervisor."),
            "messages": [
                ("CUSTOMER", "INBOUND", "PUBLIC", False, cust_quan["user_id"], timedelta(minutes=35),
                 "Mình muốn hỏi cửa hàng có hỗ trợ thu cũ đổi mới iPhone 13 lên iPhone 16 Pro vào cuối tuần không ạ?"),
            ],
            "fr_sla": {"status": "RUNNING", "completed_delta": None, "breached_delta": None, "event": None},
            "res_sla": {"status": "RUNNING", "completed_delta": None, "breached_delta": None, "event": None},
        },
        {
            "code": "HD-2026-DEMO02",
            "channel": "WEB_FORM",
            "category": "ORDER",
            "customer": cust_quan,
            "team_id": team_id,
            "agent_id": agent_an,
            "subject": "Yêu cầu đổi trả iPhone 16 Pro Max mua online bị lỗi mic",
            "description": "Đơn hàng online của mình nhận được 10 ngày trước bị rè mic khi gọi điện. Cho mình hỏi điều kiện đổi trả sản phẩm điện thoại mới và gửi trả qua chuyển phát như thế nào?",
            "status": "ASSIGNED",
            "priority": "HIGH",
            "version": 1,
            "created_ago": timedelta(minutes=52),
            "classification": ("ORDER", 0.8700, "APPLIED", None),
            "auto_assign": True,
            "messages": [
                ("CUSTOMER", "INBOUND", "PUBLIC", False, cust_quan["user_id"], timedelta(minutes=52),
                 "Đơn hàng online của mình nhận được 10 ngày trước bị rè mic khi gọi điện. Cho mình hỏi điều kiện đổi trả sản phẩm điện thoại mới và gửi trả qua chuyển phát như thế nào?"),
            ],
            "fr_sla": {"status": "RUNNING", "completed_delta": None, "breached_delta": None, "event": ("WARNING", agent_an, timedelta(minutes=4))},
            "res_sla": {"status": "RUNNING", "completed_delta": None, "breached_delta": None, "event": None},
        },
        {
            "code": "HD-2026-DEMO03",
            "channel": "LIVE_CHAT",
            "category": "PAYMENT",
            "customer": cust_quan,
            "team_id": team_id,
            "agent_id": agent_an,
            "subject": "Đã chuyển khoản thanh toán VietQR hơn 20 phút nhưng đơn vẫn chờ xác nhận",
            "description": "Mình vừa quét mã VietQR thanh toán đơn hàng phụ kiện 2.450.000đ nhưng trạng thái đơn hàng vẫn chưa chuyển sang đã thanh toán.",
            "status": "IN_PROGRESS",
            "priority": "URGENT",
            "version": 2,
            "created_ago": timedelta(hours=5),
            "classification": ("PAYMENT", 0.9100, "APPLIED", None),
            "auto_assign": True,
            "messages": [
                ("CUSTOMER", "INBOUND", "PUBLIC", False, cust_quan["user_id"], timedelta(hours=5),
                 "Mình vừa quét mã VietQR thanh toán đơn hàng phụ kiện 2.450.000đ nhưng trạng thái đơn hàng vẫn chưa chuyển sang đã thanh toán."),
                ("AGENT", "OUTBOUND", "PUBLIC", False, agent_an, timedelta(hours=4, minutes=52),
                 "Chào anh Quân, hệ thống thường đối soát giao dịch VietQR trong 5–15 phút. Em đã tiếp nhận kiểm tra giao dịch và phối hợp kế toán đối soát mã tham chiếu cho anh ạ."),
                ("AGENT", "INTERNAL", "INTERNAL", False, agent_an, timedelta(hours=4, minutes=45),
                 "Ghi chú nội bộ: Đã gửi mã tra soát sang bộ phận kế toán lúc 15 phút trước, đang chờ sao kê ngân hàng phản hồi."),
            ],
            "fr_sla": {"status": "COMPLETED", "completed_delta": timedelta(minutes=8), "breached_delta": None, "event": None},
            "res_sla": {"status": "RUNNING", "completed_delta": None, "breached_delta": timedelta(hours=4, minutes=5), "event": ("BREACH", supervisor_id, timedelta(minutes=55))},
        },
        {
            "code": "HD-2026-DEMO04",
            "channel": "EMAIL",
            "category": "ORDER",
            "customer": cust_lan,
            "team_id": team_id,
            "agent_id": agent_binh,
            "subject": "Giao hàng màn hình kích thước lớn và xuất hóa đơn VAT công ty",
            "description": "Công ty mình đặt mua 2 màn hình máy tính 32 inch tổng giá trị 18 triệu, cần giao ngoại thành Hà Nội và xuất hóa đơn VAT cho công ty.",
            "status": "WAITING_CUSTOMER",
            "priority": "NORMAL",
            "version": 3,
            "created_ago": timedelta(days=1, hours=3),
            "classification": ("ORDER", 0.8700, "APPLIED", None),
            "auto_assign": True,
            "messages": [
                ("CUSTOMER", "INBOUND", "PUBLIC", False, cust_lan["user_id"], timedelta(days=1, hours=3),
                 "Công ty mình đặt mua 2 màn hình máy tính 32 inch tổng giá trị 18 triệu, cần giao ngoại thành Hà Nội và xuất hóa đơn VAT cho công ty."),
                ("AGENT", "OUTBOUND", "PUBLIC", False, agent_binh, timedelta(days=1, hours=2, minutes=20),
                 "Chào chị Lan, với đơn hàng từ 5 triệu cần xuất hóa đơn VAT công ty, chị vui lòng thanh toán chuyển khoản từ tài khoản công ty và gửi giúp em mã số thuế + email nhận hóa đơn điện tử nhé."),
            ],
            "fr_sla": {"status": "COMPLETED", "completed_delta": timedelta(minutes=40), "breached_delta": None, "event": None},
            "res_sla": {"status": "PAUSED", "completed_delta": None, "breached_delta": None, "pause_delta": timedelta(days=1, hours=2, minutes=20), "event": None},
        },
        {
            "code": "HD-2026-DEMO05",
            "channel": "WEB_FORM",
            "category": "ACCOUNT",
            "customer": cust_quan,
            "team_id": team_id,
            "agent_id": agent_an,
            "subject": "Không đăng nhập được tài khoản Smember sau khi đổi mật khẩu",
            "description": "Mình vừa đặt lại mật khẩu tài khoản nhưng nhập mật khẩu mới vẫn báo khóa tạm thời.",
            "status": "RESOLVED",
            "priority": "NORMAL",
            "version": 3,
            "resolution_code": "ACCOUNT_UNLOCKED",
            "resolved_ago": timedelta(hours=3),
            "created_ago": timedelta(hours=14),
            "classification": ("ACCOUNT", 0.8800, "APPLIED", None),
            "auto_assign": True,
            "messages": [
                ("CUSTOMER", "INBOUND", "PUBLIC", False, cust_quan["user_id"], timedelta(hours=14),
                 "Mình vừa đặt lại mật khẩu tài khoản nhưng nhập mật khẩu mới vẫn báo khóa tạm thời."),
                ("AGENT", "OUTBOUND", "PUBLIC", False, agent_an, timedelta(hours=13, minutes=30),
                 "Em đã mở khóa phiên đăng nhập cho tài khoản của anh và gửi liên kết đặt lại mật khẩu mới. Anh vui lòng kiểm tra và xác nhận giúp em nhé."),
            ],
            "fr_sla": {"status": "COMPLETED", "completed_delta": timedelta(minutes=30), "breached_delta": None, "event": None},
            "res_sla": {"status": "COMPLETED", "completed_delta": timedelta(hours=11), "breached_delta": None, "event": None},
            "csat": {"score": None, "comment": None, "sent_ago": timedelta(hours=3), "submitted_ago": None},
        },
        {
            "code": "HD-2026-DEMO06",
            "channel": "FACEBOOK",
            "category": "TECHNICAL",
            "customer": cust_lan,
            "team_id": team_id,
            "agent_id": agent_binh,
            "subject": "Lỗi 500 khi áp mã giảm giá thành viên trên trang thanh toán",
            "description": "Mình chọn thanh toán giỏ hàng laptop và bấm áp dụng mã SVIP thì màn hình báo lỗi kỹ thuật 500.",
            "status": "CLOSED",
            "priority": "HIGH",
            "version": 4,
            "resolution_code": "FIXED_BY_GUIDE",
            "resolved_ago": timedelta(days=2, hours=20),
            "closed_ago": timedelta(days=2, hours=14),
            "created_ago": timedelta(days=3, hours=2),
            "classification": ("TECHNICAL", 0.8600, "APPLIED", None),
            "auto_assign": True,
            "messages": [
                ("CUSTOMER", "INBOUND", "PUBLIC", False, cust_lan["user_id"], timedelta(days=3, hours=2),
                 "Mình chọn thanh toán giỏ hàng laptop và bấm áp dụng mã SVIP thì màn hình báo lỗi kỹ thuật 500."),
                ("AGENT", "OUTBOUND", "PUBLIC", False, agent_binh, timedelta(days=3, hours=1, minutes=45),
                 "Cảm ơn chị đã báo lỗi. Kỹ thuật đã làm mới phiên giỏ hàng và hỗ trợ áp mã ưu đãi trực tiếp trên đơn hàng của chị thành công rồi ạ."),
                ("CUSTOMER", "INBOUND", "PUBLIC", False, cust_lan["user_id"], timedelta(days=2, hours=15),
                 "Mình đã đặt hàng thành công rồi, cảm ơn bạn hỗ trợ rất nhanh!"),
            ],
            "fr_sla": {"status": "COMPLETED", "completed_delta": timedelta(minutes=15), "breached_delta": None, "event": None},
            "res_sla": {"status": "COMPLETED", "completed_delta": timedelta(hours=6), "breached_delta": None, "event": None},
            "csat": {"score": 5, "comment": "Hỗ trợ cực kỳ nhanh và nhiệt tình.", "sent_ago": timedelta(days=2, hours=20), "submitted_ago": timedelta(days=2, hours=14)},
        },
        {
            "code": "HD-2026-DEMO07",
            "channel": "ZALO",
            "category": "PAYMENT",
            "customer": cust_quan,
            "team_id": team_id,
            "agent_id": agent_an,
            "subject": "Xin gửi lại hóa đơn điện tử đơn hàng đồng hồ thông minh",
            "description": "Mình mua Apple Watch tuần trước nhưng chưa thấy file hóa đơn VAT gửi về email.",
            "status": "CLOSED",
            "priority": "NORMAL",
            "version": 4,
            "resolution_code": "INVOICE_RESENT",
            "resolved_ago": timedelta(days=3, hours=13),
            "closed_ago": timedelta(days=3, hours=7),
            "created_ago": timedelta(days=4, hours=1),
            "classification": ("PAYMENT", 0.9100, "APPLIED", None),
            "auto_assign": True,
            "messages": [
                ("CUSTOMER", "INBOUND", "PUBLIC", False, cust_quan["user_id"], timedelta(days=4, hours=1),
                 "Mình mua Apple Watch tuần trước nhưng chưa thấy file hóa đơn VAT gửi về email."),
                ("AGENT", "OUTBOUND", "PUBLIC", False, agent_an, timedelta(days=4, minutes=35),
                 "Em đã gửi lại bản PDF hóa đơn điện tử qua email đăng ký của anh rồi ạ. Anh kiểm tra hộp thư đến hoặc thư mục Quảng cáo giúp em nhé."),
            ],
            "fr_sla": {"status": "COMPLETED", "completed_delta": timedelta(minutes=25), "breached_delta": None, "event": None},
            "res_sla": {"status": "COMPLETED", "completed_delta": timedelta(hours=12), "breached_delta": None, "event": None},
            "csat": {"score": 4, "comment": "Đã nhận được hóa đơn đầy đủ.", "sent_ago": timedelta(days=3, hours=13), "submitted_ago": timedelta(days=3, hours=7)},
        },
        {
            "code": "HD-2026-DEMO08",
            "channel": "WEB_FORM",
            "category": "OTHER",
            "customer": cust_lan,
            "team_id": team_id,
            "agent_id": agent_binh,
            "subject": "Yêu cầu kiểm tra trùng đơn đặt nhầm số lượng",
            "description": "Mình bấm nhầm gửi trùng yêu cầu hỗ trợ, nhờ hủy giúp ticket này.",
            "status": "CANCELLED",
            "priority": "LOW",
            "version": 2,
            "cancel_reason": "Khách hàng xác nhận gửi trùng yêu cầu và đề nghị hủy ticket.",
            "created_ago": timedelta(days=2, hours=10),
            "classification": ("OTHER", 0.4500, "REVIEW_REQUIRED", "Chuyển điều phối và hủy theo yêu cầu khách hàng."),
            "messages": [
                ("CUSTOMER", "INBOUND", "PUBLIC", False, cust_lan["user_id"], timedelta(days=2, hours=10),
                 "Mình bấm nhầm gửi trùng yêu cầu hỗ trợ, nhờ hủy giúp ticket này."),
            ],
            "fr_sla": {"status": "CANCELLED", "completed_delta": None, "breached_delta": None, "event": None},
            "res_sla": {"status": "CANCELLED", "completed_delta": None, "breached_delta": None, "event": None},
        },
    ]

    for item in tickets:
        cur.execute("SELECT id FROM ticket WHERE ticket_code = %s", (item["code"],))
        if cur.fetchone():
            stats["tickets_existing"] += 1
            continue

        created_at = now - item["created_ago"]
        resolved_at = (now - item["resolved_ago"]) if "resolved_ago" in item else None
        closed_at = (now - item["closed_ago"]) if "closed_ago" in item else None
        updated_at = closed_at or resolved_at or created_at

        chan_info = channels[item["channel"]]
        channel_id = chan_info["channel_id"]
        channel_account_id = chan_info["account_id"]
        cust = item["customer"]

        ident_id = upsert_customer_identity(
            cur,
            customer_id=cust["id"],
            channel_account_id=channel_account_id,
            external_user_id=f"demo-ext-{cust['id']}-{item['channel'].lower()}",
            display_name=cust["full_name"],
            created_at=created_at,
        )
        conv_id = upsert_conversation(
            cur,
            channel_account_id=channel_account_id,
            customer_identity_id=ident_id,
            external_thread_id=f"demo-thread-{item['code'].lower()}",
            started_at=created_at,
        )

        cat_id = categories[item["category"]]
        cur.execute(
            """
            INSERT INTO ticket (
                ticket_code, conversation_id, customer_id, parent_ticket_id,
                channel_id, category_id, team_id, assigned_agent_id,
                subject, description, status, priority,
                resolution_code, cancel_reason, resolved_at, closed_at,
                created_at, updated_at, version
            ) VALUES (%s, %s, %s, NULL, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                item["code"],
                conv_id,
                cust["id"],
                channel_id,
                cat_id,
                item["team_id"],
                item["agent_id"],
                item["subject"],
                item["description"],
                item["status"],
                item["priority"],
                item.get("resolution_code"),
                item.get("cancel_reason"),
                resolved_at,
                closed_at,
                created_at,
                updated_at,
                item["version"],
            ),
        )
        ticket_id = int(cur.lastrowid)
        stats["tickets_created"] += 1

        # Messages
        for idx, (sender_type, direction, visibility, is_auto_ack, sender_uid, offset, body) in enumerate(item["messages"]):
            msg_time = created_at if idx == 0 else min(now, offset if isinstance(offset, datetime) else (now - offset))
            if msg_time < created_at:
                msg_time = created_at
            ext_msg_id = f"demo-msg-{item['code'].lower()}-{idx + 1}" if direction == "INBOUND" else None
            cur.execute(
                """
                INSERT INTO ticket_message (
                    conversation_id, ticket_id, sender_user_id, sender_type,
                    direction, visibility, is_auto_ack, external_message_id,
                    body, delivery_status, occurred_at, created_at
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'SENT', %s, %s)
                """,
                (
                    conv_id,
                    ticket_id,
                    sender_uid,
                    sender_type,
                    direction,
                    visibility,
                    is_auto_ack,
                    ext_msg_id,
                    body,
                    msg_time,
                    msg_time,
                ),
            )

        # Classification result
        cls_cat_code, conf, outcome, failure_reason = item["classification"]
        cur.execute(
            """
            INSERT INTO classification_result (
                ticket_id, suggested_category_id, confidence, model_version,
                outcome, failure_reason, created_at
            ) VALUES (%s, %s, %s, 'heuristic-demo-v1', %s, %s, %s)
            """,
            (ticket_id, categories[cls_cat_code], conf, outcome, failure_reason, created_at),
        )

        # Ticket events
        cur.execute(
            """
            INSERT INTO ticket_event (
                ticket_id, actor_id, action_type, field_name, old_value, new_value, reason, created_at
            ) VALUES (%s, NULL, 'CREATED', 'status', NULL, 'NEW', 'Tiếp nhận ticket mẫu', %s)
            """,
            (ticket_id, created_at),
        )

        # Assignment history + assignment notification
        if item["team_id"] is not None and item["agent_id"] is not None:
            is_auto = bool(item.get("auto_assign", False))
            source = "AUTO" if is_auto else "MANUAL"
            assigned_by = None if is_auto else admin_id
            cur.execute(
                """
                INSERT INTO assignment_history (
                    ticket_id, category_id, team_id, agent_id, assigned_by,
                    assignment_source, reason, assigned_at
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    ticket_id,
                    cat_id,
                    item["team_id"],
                    item["agent_id"],
                    assigned_by,
                    source,
                    "Phân bổ dữ liệu demo",
                    created_at,
                ),
            )
            assign_id = int(cur.lastrowid)
            cur.execute(
                """
                INSERT INTO notification (
                    recipient_id, ticket_id, sla_event_id, assignment_history_id,
                    delivery_status, created_at, sent_at, read_at
                ) VALUES (%s, %s, NULL, %s, 'SENT', %s, %s, NULL)
                """,
                (item["agent_id"], ticket_id, assign_id, created_at, created_at),
            )

        if item["status"] != "NEW":
            actor = item["agent_id"] or supervisor_id
            action_type = "CANCELLED" if item["status"] == "CANCELLED" else "STATUS_CHANGE"
            cur.execute(
                """
                INSERT INTO ticket_event (
                    ticket_id, actor_id, action_type, field_name, old_value, new_value, reason, created_at
                ) VALUES (%s, %s, %s, 'status', 'NEW', %s, %s, %s)
                """,
                (ticket_id, actor, action_type, item["status"], item.get("cancel_reason") or "Cập nhật trạng thái demo", updated_at),
            )

        # SLA records (FIRST_RESPONSE & RESOLUTION)
        for metric, spec in (("FIRST_RESPONSE", item["fr_sla"]), ("RESOLUTION", item["res_sla"])):
            tgt = sla_targets[(item["priority"], metric)]
            target_seconds = int(tgt["target_seconds"])
            deadline_at = created_at + timedelta(seconds=target_seconds)
            completed_at = (created_at + spec["completed_delta"]) if spec.get("completed_delta") else None
            breached_at = (created_at + spec["breached_delta"]) if spec.get("breached_delta") else None

            cur.execute(
                """
                INSERT INTO ticket_sla (
                    ticket_id, policy_target_id, metric, target_seconds, warning_ratio,
                    started_at, deadline_at, completed_at, tracking_status, breached_at
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    ticket_id,
                    tgt["target_id"],
                    metric,
                    target_seconds,
                    tgt["warning_ratio"],
                    created_at,
                    deadline_at,
                    completed_at,
                    spec["status"],
                    breached_at,
                ),
            )
            ticket_sla_id = int(cur.lastrowid)

            if metric == "RESOLUTION" and spec["status"] == "PAUSED":
                paused_at = now - spec["pause_delta"]
                cur.execute(
                    """
                    INSERT INTO sla_pause (ticket_sla_id, paused_at, resumed_at, reason)
                    VALUES (%s, %s, NULL, 'WAITING_CUSTOMER')
                    """,
                    (ticket_sla_id, paused_at),
                )

            if spec.get("event"):
                ev_type, recipient_id, ev_ago = spec["event"]
                ev_time = now - ev_ago
                cur.execute(
                    """
                    INSERT INTO sla_event (ticket_sla_id, event_type, created_at)
                    VALUES (%s, %s, %s)
                    """,
                    (ticket_sla_id, ev_type, ev_time),
                )
                sla_event_id = int(cur.lastrowid)
                cur.execute(
                    """
                    INSERT INTO notification (
                        recipient_id, ticket_id, sla_event_id, assignment_history_id,
                        delivery_status, created_at, sent_at, read_at
                    ) VALUES (%s, %s, %s, NULL, 'SENT', %s, %s, NULL)
                    """,
                    (recipient_id, ticket_id, sla_event_id, ev_time, ev_time),
                )

        # CSAT
        if "csat" in item:
            csat = item["csat"]
            sent_at = now - csat["sent_ago"]
            submitted_at = (now - csat["submitted_ago"]) if csat["submitted_ago"] is not None else None
            cur.execute(
                """
                INSERT INTO satisfaction_rating (
                    ticket_id, customer_id, score, comment, sent_at, submitted_at
                ) VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (ticket_id, cust["id"], csat["score"], csat["comment"], sent_at, submitted_at),
            )


def run_seed(cur: DictCursor) -> dict[str, int]:
    now = utc_now()
    stats = {
        "emails_migrated": 0,
        "users_created": 0,
        "users_existing": 0,
        "teams_created": 0,
        "teams_existing": 0,
        "rules_created": 0,
        "rules_existing": 0,
        "kb_created": 0,
        "kb_existing": 0,
        "chunks_created": 0,
        "tickets_created": 0,
        "tickets_existing": 0,
    }

    migrate_local_domain_to_test(cur, now, stats)

    cur.execute("SELECT id, code FROM role")
    roles = {row["code"]: int(row["id"]) for row in cur.fetchall()}

    cur.execute("SELECT id, code FROM category")
    categories = {row["code"]: int(row["id"]) for row in cur.fetchall()}

    cur.execute(
        """
        SELECT c.id AS channel_id, c.code AS channel_code, ca.id AS account_id
        FROM channel c
        JOIN channel_account ca ON ca.channel_id = c.id AND ca.is_active = TRUE
        WHERE c.is_active = TRUE
        ORDER BY ca.id ASC
        """
    )
    channels: dict[str, dict[str, int]] = {}
    for row in cur.fetchall():
        channels.setdefault(
            row["channel_code"],
            {"channel_id": int(row["channel_id"]), "account_id": int(row["account_id"])},
        )

    cur.execute(
        """
        SELECT sp.priority, spt.id AS target_id, spt.metric, spt.target_seconds, spt.warning_ratio
        FROM sla_policy sp
        JOIN sla_policy_target spt ON spt.policy_id = sp.id
        WHERE sp.is_active = TRUE
        """
    )
    sla_targets = {
        (row["priority"], row["metric"]): {
            "target_id": int(row["target_id"]),
            "target_seconds": int(row["target_seconds"]),
            "warning_ratio": row["warning_ratio"],
        }
        for row in cur.fetchall()
    }

    # 1. Users & Customers (1 ADMIN, 3 SUPERVISOR, 6 AGENT, 8 CUSTOMER)
    user_specs = [
        ("Quản trị viên", "admin@helpdesk.test", "0900000001", "ADMIN", False),
        ("Lê Quốc Bảo (Supervisor)", "supervisor@helpdesk.test", "0900000002", "SUPERVISOR", True),
        ("Nguyễn Thu Hà (Supervisor Kỹ thuật)", "supervisor.ha@helpdesk.test", "0900000012", "SUPERVISOR", True),
        ("Đỗ Hải Nam (Supervisor Đơn hàng)", "supervisor.nam@helpdesk.test", "0900000013", "SUPERVISOR", True),
        ("Nguyễn Văn An (Agent)", "agent.an@helpdesk.test", "0900000003", "AGENT", True),
        ("Phạm Thanh Bình (Agent 2)", "agent.binh@helpdesk.test", "0900000006", "AGENT", True),
        ("Trần Mai Chi (Agent 3)", "agent.chi@helpdesk.test", "0900000021", "AGENT", True),
        ("Vũ Tiến Dũng (Agent 4)", "agent.dung@helpdesk.test", "0900000022", "AGENT", True),
        ("Bùi Quang Huy (Agent 5)", "agent.huy@helpdesk.test", "0900000023", "AGENT", True),
        ("Đặng Thùy Linh (Agent 6 - Offline)", "agent.linh@helpdesk.test", "0900000024", "AGENT", False),
        ("Trần Minh Quân (Customer)", "customer@helpdesk.test", "0900000004", "CUSTOMER", False),
        ("Hoàng Thị Lan (Customer 2)", "customer.lan@helpdesk.test", "0900000007", "CUSTOMER", False),
        ("Nguyễn Đức Minh (Customer 3)", "customer.minh@helpdesk.test", "0900000031", "CUSTOMER", False),
        ("Lê Huyền Trang (Customer 4)", "customer.trang@helpdesk.test", "0900000032", "CUSTOMER", False),
        ("Phạm Anh Tuấn (Customer 5)", "customer.tuan@helpdesk.test", "0900000033", "CUSTOMER", False),
        ("Võ Bảo Ngọc (Customer 6)", "customer.ngoc@helpdesk.test", "0900000034", "CUSTOMER", False),
        ("Đinh Gia Khánh (Customer 7)", "customer.khanh@helpdesk.test", "0900000035", "CUSTOMER", False),
        ("Phan Mai Phương (Customer 8)", "customer.phuong@helpdesk.test", "0900000036", "CUSTOMER", False),
    ]
    users: dict[str, int] = {}
    customers: dict[str, dict[str, Any]] = {}
    for full_name, email, phone, role_code, available in user_specs:
        uid = ensure_user(
            cur,
            full_name=full_name,
            email=email,
            phone=phone,
            role_id=roles[role_code],
            is_available=available,
            now=now,
            stats=stats,
        )
        users[email] = uid
        if role_code == "CUSTOMER":
            cid = ensure_customer(cur, user_id=uid, full_name=full_name, email=email, phone=phone, now=now)
            customers[email] = {"id": cid, "user_id": uid, "full_name": full_name, "email": email}

    # 2. Support Teams & Members
    team_general_id = ensure_support_team(
        cur,
        code="SUPPORT_GENERAL",
        name="Nhóm Hỗ trợ Chung",
        supervisor_id=users["supervisor@helpdesk.test"],
        member_ids=[
            users["supervisor@helpdesk.test"],
            users["agent.an@helpdesk.test"],
            users["agent.binh@helpdesk.test"],
            users["agent.chi@helpdesk.test"],
            users["agent.dung@helpdesk.test"],
        ],
        now=now,
        stats=stats,
    )
    team_tech_id = ensure_support_team(
        cur,
        code="SUPPORT_TECH",
        name="Nhóm Kỹ thuật & Bảo hành",
        supervisor_id=users["supervisor.ha@helpdesk.test"],
        member_ids=[
            users["supervisor.ha@helpdesk.test"],
            users["agent.dung@helpdesk.test"],
            users["agent.huy@helpdesk.test"],
        ],
        now=now,
        stats=stats,
    )
    team_order_id = ensure_support_team(
        cur,
        code="SUPPORT_ORDER",
        name="Nhóm Đơn hàng & Thanh toán",
        supervisor_id=users["supervisor.nam@helpdesk.test"],
        member_ids=[
            users["supervisor.nam@helpdesk.test"],
            users["agent.chi@helpdesk.test"],
            users["agent.linh@helpdesk.test"],
        ],
        now=now,
        stats=stats,
    )

    # 3. Routing Rules
    ensure_routing_rules(
        cur,
        categories=categories,
        team_ids={
            "SUPPORT_GENERAL": team_general_id,
            "SUPPORT_TECH": team_tech_id,
            "SUPPORT_ORDER": team_order_id,
        },
        stats=stats,
    )

    # 4. Knowledge Base (CellphoneS + Demo Helpdesk)
    kb_specs: list[dict[str, Any]] = load_cellphones_kb_articles(categories)
    kb_specs.extend(
        [
            {
                "article_code": "KB-PAY-CHUYEN-KHOAN",
                "category_id": categories["PAYMENT"],
                "access_scope": "PUBLIC",
                "allow_auto_reply": True,
                "title": "Hướng dẫn kiểm tra chuyển khoản thanh toán chưa kích hoạt",
                "summary": "Quy trình đối soát giao dịch chuyển khoản ngân hàng hoặc VietQR trong 5 đến 15 phút.",
                "content": (
                    "## Kiểm tra giao dịch chuyển khoản\n"
                    "Giao dịch chuyển khoản hợp lệ qua VietQR hoặc Internet Banking sẽ được hệ thống đối soát và kích hoạt tự động trong vòng 5 đến 15 phút.\n\n"
                    "## Khi quá 15 phút chưa xác nhận\n"
                    "Nếu quá 15 phút đơn hàng vẫn ở trạng thái chờ thanh toán, khách hàng vui lòng cung cấp ảnh chụp biên lai giao dịch và mã tham chiếu ngân hàng để nhân viên kiểm tra thủ công."
                ),
                "status": "PUBLISHED",
                "created_by": users["agent.an@helpdesk.test"],
                "reviewed_by": users["supervisor@helpdesk.test"],
            },
            {
                "article_code": "KB-ACC-MAT-KHAU",
                "category_id": categories["ACCOUNT"],
                "access_scope": "PUBLIC",
                "allow_auto_reply": True,
                "title": "Hướng dẫn khôi phục mật khẩu và mở khóa tài khoản đăng nhập",
                "summary": "Các bước đặt lại mật khẩu an toàn và xử lý khi tài khoản bị khóa tạm thời.",
                "content": (
                    "## Đặt lại mật khẩu tài khoản\n"
                    "Khách hàng chọn chức năng Quên mật khẩu trên trang đăng nhập và nhập email đã đăng ký để nhận liên kết khôi phục có hiệu lực trong 15 phút.\n\n"
                    "## Mở khóa tài khoản nhập sai nhiều lần\n"
                    "Nếu nhập sai mật khẩu quá 5 lần liên tiếp, tài khoản sẽ tạm khóa 15 phút để bảo mật. Sau thời gian này có thể đăng nhập lại hoặc liên hệ nhân viên hỗ trợ mở khóa."
                ),
                "status": "PUBLISHED",
                "created_by": users["agent.an@helpdesk.test"],
                "reviewed_by": users["supervisor@helpdesk.test"],
            },
            {
                "article_code": "KB-INT-HOAN-TIEN",
                "category_id": categories["PAYMENT"],
                "access_scope": "INTERNAL_AGENT",
                "allow_auto_reply": False,
                "title": "[Nội bộ] Quy trình kiểm tra hoàn tiền qua cổng thanh toán",
                "summary": "Tài liệu nội bộ hướng dẫn Agent đối soát mã giao dịch trước khi chuyển kế toán hoàn tiền.",
                "content": (
                    "## Bước 1: Kiểm tra mã giao dịch trên cổng trung gian\n"
                    "Agent kiểm tra trạng thái settled của giao dịch trên VNPay, Alepay hoặc Onepay trước khi tạo phiếu hoàn tiền.\n\n"
                    "## Bước 2: Chuyển xử lý kế toán\n"
                    "Ghi chú nội bộ kèm mã đơn hàng, số tiền và ảnh biên lai; tuyệt đối không cam kết thời gian hoàn tiền cố định khi chưa có xác nhận từ kế toán."
                ),
                "status": "PUBLISHED",
                "created_by": users["supervisor@helpdesk.test"],
                "reviewed_by": users["supervisor@helpdesk.test"],
            },
            {
                "article_code": "KB-DRAFT-BAO-HANH",
                "category_id": categories["TECHNICAL"],
                "access_scope": "PUBLIC",
                "allow_auto_reply": False,
                "title": "Quy trình tiếp nhận bảo hành phần cứng thiết bị di động",
                "summary": "Bài viết đang chờ Supervisor duyệt xuất bản cho luồng kiểm thử UC06.",
                "content": (
                    "## Tiếp nhận bảo hành\n"
                    "Khách hàng mang máy kèm hóa đơn mua hàng hoặc số điện thoại mua hàng đến trung tâm bảo hành ủy quyền hoặc cửa hàng CellphoneS gần nhất để kiểm tra tình trạng phần cứng."
                ),
                "status": "IN_REVIEW",
                "created_by": users["agent.an@helpdesk.test"],
                "reviewed_by": None,
            },
        ]
    )

    for kb in kb_specs:
        ensure_kb_article(
            cur,
            article_code=kb["article_code"],
            category_id=kb["category_id"],
            access_scope=kb["access_scope"],
            allow_auto_reply=kb["allow_auto_reply"],
            title=kb["title"],
            summary=kb["summary"],
            content=kb["content"],
            status=kb["status"],
            created_by=kb.get("created_by", users["agent.an@helpdesk.test"]),
            reviewed_by=kb.get("reviewed_by", users["supervisor@helpdesk.test"]),
            now=now,
            stats=stats,
        )

    # 5. Demo Tickets
    seed_demo_tickets(
        cur,
        users=users,
        customers=customers,
        team_id=team_id,
        categories=categories,
        channels=channels,
        sla_targets=sla_targets,
        now=now,
        stats=stats,
    )
    return stats


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Seed dữ liệu test/demo an toàn (idempotent) vào Railway MySQL."
    )
    parser.add_argument("--env-file", default=str(DEFAULT_ENV_FILE), help="Đường dẫn file .env.railway")
    parser.add_argument("--host", help="Railway MySQL host (ghi đè env)")
    parser.add_argument("--port", type=int, help="Railway MySQL port (mặc định 38548)")
    parser.add_argument("--database", help="Tên database trên Railway (mặc định railway)")
    parser.add_argument("--user", help="Database user (mặc định root)")
    parser.add_argument("--password", help="Database password (nếu bỏ trống sẽ đọc từ env hoặc hỏi)")
    parser.add_argument(
        "--check-only",
        action="store_true",
        help="Chỉ kiểm tra kết nối, Flyway migration và đếm số bản ghi (không ghi dữ liệu).",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    try:
        cfg = resolve_connection_config(args)
    except ValueError as exc:
        print(f"Lỗi cấu hình: {exc}", file=sys.stderr)
        return 1

    print(f"Đang kết nối tới {cfg['user']}@{cfg['host']}:{cfg['port']}/{cfg['database']} ...")
    try:
        conn = pymysql.connect(
            host=cfg["host"],
            port=cfg["port"],
            user=cfg["user"],
            password=cfg["password"],
            database=cfg["database"],
            charset="utf8mb4",
            cursorclass=DictCursor,
            autocommit=False,
            connect_timeout=15,
            read_timeout=30,
            write_timeout=30,
        )
    except pymysql.MySQLError as exc:
        print(f"Không kết nối được Railway MySQL: {exc}", file=sys.stderr)
        return 1

    try:
        with conn.cursor() as cur:
            cur.execute("SET NAMES utf8mb4")
            cur.execute("SET time_zone = '+00:00'")

            ok, errors = check_preflight(cur)
            if not ok:
                print("\n[CHƯA SẴN SÀNG SEED]", file=sys.stderr)
                for msg in errors:
                    print(f"  - {msg}", file=sys.stderr)
                return 1

            if args.check_only:
                print_status_report(cur)
                print_users_report(cur)
                return 0

            stats = run_seed(cur)
        conn.commit()
    except Exception as exc:
        conn.rollback()
        print(f"Seed thất bại, đã rollback toàn bộ transaction: {exc}", file=sys.stderr)
        return 1
    finally:
        conn.close()

    # Re-open brief read-only check to print post-seed counts
    conn2 = pymysql.connect(
        host=cfg["host"],
        port=cfg["port"],
        user=cfg["user"],
        password=cfg["password"],
        database=cfg["database"],
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=True,
        connect_timeout=15,
        read_timeout=30,
    )
    try:
        with conn2.cursor() as cur:
            print("\n=== Kết quả Seed ===")
            print(f"  Email đổi đuôi: {stats['emails_migrated']} bản ghi (@helpdesk.local -> @helpdesk.test)")
            print(
                f"  Users         : +{stats['users_created']} mới, {stats['users_existing']} đã có "
                f"(mật khẩu chung: {DEFAULT_TEST_PASSWORD})"
            )
            print(f"  Support Team  : +{stats['teams_created']} mới, {stats['teams_existing']} đã có")
            print(f"  Routing Rules : +{stats['rules_created']} mới, {stats['rules_existing']} đã có")
            print(
                f"  KB Articles   : +{stats['kb_created']} mới, {stats['kb_existing']} đã có "
                f"(+{stats['chunks_created']} chunks)"
            )
            print(f"  Demo Tickets  : +{stats['tickets_created']} mới, {stats['tickets_existing']} đã có")
            print_status_report(cur)
            print_users_report(cur)
    finally:
        conn2.close()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
