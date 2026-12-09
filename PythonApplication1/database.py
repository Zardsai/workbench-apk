"""本地数据存储层：用 SQLite 持久化工作台的全部数据。"""
import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
# 允许通过环境变量覆盖数据目录（Android 上改为可写的 app 私有目录）
DATA_DIR = Path(os.environ["WORKBENCH_DATA_DIR"]) if os.environ.get("WORKBENCH_DATA_DIR") else (BASE_DIR / "data")
DB_PATH = DATA_DIR / "workbench.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    data TEXT NOT NULL,
    item_date TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category);
CREATE INDEX IF NOT EXISTS idx_items_date ON items(item_date);

CREATE TABLE IF NOT EXISTS checkins (
    date TEXT NOT NULL,
    module TEXT NOT NULL,
    PRIMARY KEY (date, module)
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS snapshots (
    date TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL
);
"""

DEFAULT_SETTINGS = {
    "obsidian_vault": r"D:\Zardsai\model\python\26.12.06 obsidian",
    "weather_city": "天津",
    "keywords": "天津津门虎,海上石油平台,结构工程",
    "exam_name": "二级注册结构工程师",
    "exam_date": "",
}


def _now():
    return datetime.now().isoformat(timespec="seconds")


@contextmanager
def _conn():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(str(DB_PATH))
    c.row_factory = sqlite3.Row
    try:
        yield c
        c.commit()
    except Exception:
        c.rollback()
        raise
    finally:
        c.close()


def init_db():
    with _conn() as c:
        c.executescript(SCHEMA)
        for k, v in DEFAULT_SETTINGS.items():
            c.execute("INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)", (k, v))


def list_items(category, limit=1000):
    with _conn() as c:
        rows = c.execute(
            "SELECT * FROM items WHERE category=? ORDER BY id DESC LIMIT ?",
            (category, limit),
        ).fetchall()
    return [_row_to_item(r) for r in rows]


def get_item(iid):
    with _conn() as c:
        r = c.execute("SELECT * FROM items WHERE id=?", (iid,)).fetchone()
    return _row_to_item(r) if r else None


def _row_to_item(r):
    d = json.loads(r["data"])
    d["id"] = r["id"]
    d["_date"] = r["item_date"]
    d["_created"] = r["created_at"]
    return d


def add_item(category, data, item_date=None):
    item_date = item_date or datetime.now().strftime("%Y-%m-%d")
    with _conn() as c:
        cur = c.execute(
            "INSERT INTO items(category,data,item_date,created_at) VALUES(?,?,?,?)",
            (category, json.dumps(data, ensure_ascii=False), item_date, _now()),
        )
        return cur.lastrowid


def update_item(iid, data, item_date=None):
    with _conn() as c:
        if item_date:
            c.execute(
                "UPDATE items SET data=?, item_date=?, updated_at=? WHERE id=?",
                (json.dumps(data, ensure_ascii=False), item_date, _now(), iid),
            )
        else:
            c.execute(
                "UPDATE items SET data=?, updated_at=? WHERE id=?",
                (json.dumps(data, ensure_ascii=False), _now(), iid),
            )


def delete_item(iid):
    with _conn() as c:
        c.execute("DELETE FROM items WHERE id=?", (iid,))


def get_all_items():
    with _conn() as c:
        rows = c.execute("SELECT * FROM items ORDER BY id").fetchall()
    result = []
    for r in rows:
        d = json.loads(r["data"])
        d.update({
            "id": r["id"],
            "category": r["category"],
            "item_date": r["item_date"],
            "created_at": r["created_at"],
        })
        result.append(d)
    return result


def toggle_checkin(date, module):
    with _conn() as c:
        exists = c.execute(
            "SELECT 1 FROM checkins WHERE date=? AND module=?", (date, module)
        ).fetchone()
        if exists:
            c.execute("DELETE FROM checkins WHERE date=? AND module=?", (date, module))
            return False
        c.execute("INSERT INTO checkins(date,module) VALUES(?,?)", (date, module))
        return True


def get_checkins(date):
    with _conn() as c:
        rows = c.execute("SELECT module FROM checkins WHERE date=?", (date,)).fetchall()
    return [r["module"] for r in rows]


def get_checkin_history():
    with _conn() as c:
        rows = c.execute("SELECT date, module FROM checkins ORDER BY date DESC").fetchall()
    result = {}
    for r in rows:
        result.setdefault(r["date"], []).append(r["module"])
    return result


def get_settings():
    with _conn() as c:
        rows = c.execute("SELECT key,value FROM settings").fetchall()
    return {r["key"]: r["value"] for r in rows}


def save_settings(values):
    with _conn() as c:
        for k, v in values.items():
            c.execute(
                "INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)", (k, str(v))
            )


def save_snapshot(date):
    payload = {
        "date": date,
        "items": get_all_items(),
        "checkins": get_checkins(date),
        "generated_at": _now(),
    }
    with _conn() as c:
        c.execute(
            "INSERT OR REPLACE INTO snapshots(date,data,created_at) VALUES(?,?,?)",
            (date, json.dumps(payload, ensure_ascii=False), _now()),
        )


def list_snapshots():
    with _conn() as c:
        rows = c.execute(
            "SELECT date, created_at FROM snapshots ORDER BY date DESC"
        ).fetchall()
    return [{"date": r["date"], "created_at": r["created_at"]} for r in rows]


def get_snapshot(date):
    with _conn() as c:
        row = c.execute("SELECT data FROM snapshots WHERE date=?", (date,)).fetchone()
    return json.loads(row["data"]) if row else None
