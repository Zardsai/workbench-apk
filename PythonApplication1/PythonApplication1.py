"""个人工作台 —— 本地 Web 应用入口（仅依赖 Python 标准库）。

启动后自动打开浏览器，数据保存在同目录 data/workbench.db。
"""
import json
import os
import platform
import socket
import subprocess
import threading
import time
import webbrowser
from datetime import datetime
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from socketserver import ThreadingMixIn
from urllib.parse import parse_qs, quote, urlparse
from urllib.request import urlopen

import database as db

BASE_DIR = Path(__file__).resolve().parent
PORT = int(os.environ.get("WORKBENCH_PORT", "8765"))


class ThreadingHTTPServer(ThreadingMixIn, HTTPServer):
    """兼容 Python 3.6（标准库 ThreadingHTTPServer 自 3.7 起提供）。"""
    daemon_threads = True
    # 端口已被占用时必须绑定失败并顺延，避免请求被其他服务接管
    allow_reuse_address = False

# 模块打卡标识（不含总览与数据管理）
CHECKIN_MODULES = [
    "clippings", "review", "reading", "theory",
    "cert", "modeling", "news", "english", "experience", "tools",
]


class WorkbenchHandler(BaseHTTPRequestHandler):
    server_version = "Workbench/1.0"

    def log_message(self, fmt, *args):
        pass

    # ---------- 基础响应工具 ----------
    def _send(self, status, body, content_type="application/json; charset=utf-8"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        elif isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _json_body(self):
        length = int(self.headers.get("Content-Length", 0))
        if not length:
            return {}
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def _serve_file(self, filepath, content_type):
        if not filepath.exists():
            self._send(404, {"error": "缺少文件: " + filepath.name})
            return
        data = filepath.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    # ---------- GET ----------
    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)
        try:
            if path == "/":
                self._serve_file(BASE_DIR / "templates" / "index.html", "text/html; charset=utf-8")
            elif path == "/static/style.css":
                self._serve_file(BASE_DIR / "static" / "style.css", "text/css; charset=utf-8")
            elif path == "/static/app.js":
                self._serve_file(BASE_DIR / "static" / "app.js", "application/javascript; charset=utf-8")
            elif path == "/api/items":
                self._send(200, db.list_items(qs.get("category", [""])[0]))
            elif path == "/api/all":
                self._send(200, db.get_all_items())
            elif path == "/api/checkins":
                date = qs.get("date", [datetime.now().strftime("%Y-%m-%d")])[0]
                self._send(200, {"date": date, "modules": db.get_checkins(date)})
            elif path == "/api/checkin-history":
                self._send(200, db.get_checkin_history())
            elif path == "/api/settings":
                self._send(200, db.get_settings())
            elif path == "/api/weather":
                self._send(200, self._weather())
            elif path == "/api/snapshots":
                self._send(200, db.list_snapshots())
            elif path == "/api/snapshot":
                date = qs.get("date", [datetime.now().strftime("%Y-%m-%d")])[0]
                snap = db.get_snapshot(date)
                self._send(200, snap if snap else {"error": "当天暂无快照"})
            else:
                self._send(404, {"error": "not found"})
        except Exception as e:
            self._send(500, {"error": str(e)})

    # ---------- POST ----------
    def do_POST(self):
        path = urlparse(self.path).path
        try:
            body = self._json_body()
            today = datetime.now().strftime("%Y-%m-%d")
            if path == "/api/items":
                iid = db.add_item(body.get("category"), body.get("data", {}), body.get("date"))
                db.save_snapshot(today)
                self._send(200, {"id": iid, "ok": True})
            elif path == "/api/checkins":
                date = body.get("date", today)
                on = db.toggle_checkin(date, body.get("module"))
                db.save_snapshot(date)
                self._send(200, {"on": on})
            elif path == "/api/settings":
                db.save_settings(body)
                self._send(200, {"ok": True})
            elif path == "/api/tools/run":
                command = body.get("command", "")
                if not command:
                    self._send(200, {"ok": False, "error": "未配置启动命令"})
                    return
                try:
                    subprocess.Popen(command, shell=True, cwd=str(BASE_DIR))
                    self._send(200, {"ok": True})
                except Exception as ex:
                    self._send(200, {"ok": False, "error": str(ex)})
            elif path == "/api/open-path":
                target = Path(body.get("path", ""))
                if target.exists():
                    system = platform.system()
                    try:
                        if system == "Windows":
                            os.startfile(str(target))
                        elif system == "Darwin":
                            subprocess.Popen(["open", str(target)])
                        else:
                            subprocess.Popen(["xdg-open", str(target)])
                        self._send(200, {"ok": True})
                    except Exception as ex:
                        self._send(200, {"ok": False, "error": "无法打开路径: " + str(ex)})
                else:
                    self._send(200, {"ok": False, "error": "路径不存在"})
            elif path == "/api/sync-obsidian":
                self._send(200, self._sync_obsidian())
            elif path == "/api/export":
                db.save_snapshot(today)
                self._send(200, {
                    "exported_at": datetime.now().isoformat(timespec="seconds"),
                    "settings": db.get_settings(),
                    "items": db.get_all_items(),
                    "snapshots": db.list_snapshots(),
                })
            else:
                self._send(404, {"error": "not found"})
        except Exception as e:
            self._send(500, {"error": str(e)})

    # ---------- PUT / DELETE ----------
    def do_PUT(self):
        path = urlparse(self.path).path
        try:
            body = self._json_body()
            if path.startswith("/api/items/"):
                iid = int(path.split("/")[-1])
                db.update_item(iid, body.get("data", {}), body.get("date"))
                db.save_snapshot(datetime.now().strftime("%Y-%m-%d"))
                self._send(200, {"ok": True})
            else:
                self._send(404, {"error": "not found"})
        except Exception as e:
            self._send(500, {"error": str(e)})

    def do_DELETE(self):
        path = urlparse(self.path).path
        try:
            if path.startswith("/api/items/"):
                iid = int(path.split("/")[-1])
                db.delete_item(iid)
                db.save_snapshot(datetime.now().strftime("%Y-%m-%d"))
                self._send(200, {"ok": True})
            else:
                self._send(404, {"error": "not found"})
        except Exception as e:
            self._send(500, {"error": str(e)})

    # ---------- 业务辅助 ----------
    def _sync_obsidian(self):
        settings = db.get_settings()
        vault = settings.get("obsidian_vault", "")
        if not vault or not Path(vault).exists():
            return {"ok": False, "error": "Obsidian 仓库路径无效，请在「数据管理」中检查"}
        target_dir = Path(vault) / "工作台沉淀"
        target_dir.mkdir(parents=True, exist_ok=True)
        target = target_dir / "工作经验汇总.md"
        items = db.list_items("experience", limit=10000)
        lines = ["# 工作经验 / 小知识汇总", "", "> 由个人工作台自动同步 · " + datetime.now().strftime("%Y-%m-%d %H:%M"), ""]
        for it in items:
            lines.append("## " + str(it.get("title", "未命名")))
            lines.append("")
            lines.append("- 分类：" + str(it.get("category", "")))
            lines.append("- 标签：" + str(it.get("tags", "")))
            lines.append("- 记录时间：" + str(it.get("_created", "")))
            lines.append("")
            lines.append(str(it.get("content", "")))
            lines.append("")
        target.write_text("\n".join(lines), encoding="utf-8")
        return {"ok": True, "path": str(target), "count": len(items)}

    def _weather(self):
        settings = db.get_settings()
        city = settings.get("weather_city", "天津") or "天津"
        try:
            geo_url = (
                "https://geocoding-api.open-meteo.com/v1/search?name="
                + quote(city, safe="") + "&count=1&language=zh&format=json"
            )
            with urlopen(geo_url, timeout=6) as r:
                geo = json.loads(r.read().decode("utf-8"))
            loc = geo["results"][0]
            lat, lon = loc["latitude"], loc["longitude"]
            w_url = (
                "https://api.open-meteo.com/v1/forecast?latitude=" + str(lat)
                + "&longitude=" + str(lon)
                + "&daily=weather_code,temperature_2m_max,temperature_2m_min"
                + "&timezone=Asia%2FShanghai&forecast_days=3"
            )
            with urlopen(w_url, timeout=6) as r:
                w = json.loads(r.read().decode("utf-8"))
            daily = w["daily"]
            codes = {
                0: "晴", 1: "多云", 2: "多云", 3: "阴", 45: "雾", 48: "雾",
                51: "小雨", 53: "小雨", 55: "中雨", 61: "小雨", 63: "中雨",
                65: "大雨", 80: "阵雨", 81: "阵雨", 82: "暴雨", 95: "雷阵雨",
                96: "雷阵雨", 99: "雷阵雨",
            }
            days = []
            for i in range(min(2, len(daily["time"]))):
                code = daily["weather_code"][i]
                days.append({
                    "date": daily["time"][i],
                    "desc": codes.get(code, "未知"),
                    "max": daily["temperature_2m_max"][i],
                    "min": daily["temperature_2m_min"][i],
                })
            return {"ok": True, "city": loc.get("name", city), "days": days}
        except Exception as e:
            return {"ok": False, "error": "天气获取失败（可检查网络）", "detail": str(e)}


def get_lan_ip():
    """获取本机在局域网中的 IP（不依赖外网连通）。"""
    s = None
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        if ip and not ip.startswith("127."):
            return ip
    except Exception:
        pass
    finally:
        if s:
            s.close()
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if not ip.startswith("127."):
                return ip
    except Exception:
        pass
    return None


def main():
    db.init_db()
    server = None
    port = PORT
    for candidate in range(PORT, PORT + 20):
        try:
            server = ThreadingHTTPServer(("0.0.0.0", candidate), WorkbenchHandler)
            port = candidate
            break
        except OSError:
            continue
    if server is None:
        print("端口 " + str(PORT) + " 起连续 20 个端口均被占用，请设置 WORKBENCH_PORT 环境变量后重试。")
        return
    url = "http://127.0.0.1:" + str(port)
    lan_ip = get_lan_ip()
    print("=" * 60)
    print("  个人工作台已启动")
    print("  本机访问: " + url)
    if lan_ip:
        print("  同一WiFi/热点下的其他设备访问: http://" + lan_ip + ":" + str(port))
    else:
        print("  未能自动获取局域网IP，请执行 ipconfig(Windows) 或 ifconfig(Termux) 查看IPv4地址")
    if platform.system() == "Windows":
        print("  首次运行若弹出Windows防火墙提示，请勾选“专用网络”并允许访问")
    print("  数据目录: " + str(db.DATA_DIR))
    print("  关闭此窗口即可停止服务")
    print("=" * 60)

    def _open_browser():
        time.sleep(1)
        try:
            webbrowser.open(url)
        except Exception:
            pass

    threading.Thread(target=_open_browser, daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
