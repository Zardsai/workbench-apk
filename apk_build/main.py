"""APK 入口：在手机后台启动工作台 HTTP 服务，并显示访问地址。

由 Buildozer/p4a 打包为 Android 应用。
"""
import os
import sys
import threading

BASE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE)
# Android 上使用应用私有可写目录存放数据
if os.path.exists("/data/data"):
    os.environ["WORKBENCH_DATA_DIR"] = os.path.join(BASE, "data")

from kivy.app import App
from kivy.uix.boxlayout import BoxLayout
from kivy.uix.label import Label
from kivy.uix.button import Button

import database as db
import PythonApplication1 as server


def _pick_chinese_font():
    """优先使用 Android 系统自带的中文字体，避免方块字。"""
    for path in (
        "/system/fonts/NotoSansCJK-Regular.ttc",
        "/system/fonts/NotoSansCJKsc-Regular.otf",
        "/system/fonts/DroidSansFallback.ttf",
    ):
        if os.path.exists(path):
            return path
    return Label.font_name


FONT = _pick_chinese_font()


class WorkbenchApp(App):
    def build(self):
        db.init_db()
        self.server = server.ThreadingHTTPServer(
            ("0.0.0.0", server.PORT), server.WorkbenchHandler
        )
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        ip = server.get_lan_ip() or "请查看手机 WiFi 的 IP"

        root = BoxLayout(orientation="vertical", padding=24, spacing=14)
        root.add_widget(Label(
            text="个人工作台\n服务已启动", font_name=FONT,
            font_size="24sp", size_hint_y=0.28,
        ))
        root.add_widget(Label(
            text="同一 WiFi / 热点下的设备访问：\n\nhttp://" + ip + ":" + str(server.PORT),
            font_name=FONT, font_size="18sp", size_hint_y=0.34,
        ))
        root.add_widget(Label(
            text="请保持此 App 运行；数据保存在手机本地。\n息屏前请点“保持唤醒”。",
            font_name=FONT, font_size="13sp", size_hint_y=0.22,
        ))
        btn = Button(
            text="在本机浏览器打开", font_name=FONT, font_size="16sp",
            size_hint_y=0.16,
        )
        btn.bind(on_press=self._open_browser)
        root.add_widget(btn)
        return root

    def _open_browser(self, _):
        try:
            import webbrowser
            webbrowser.open("http://127.0.0.1:" + str(server.PORT))
        except Exception:
            pass

    def on_stop(self):
        try:
            self.server.shutdown()
        except Exception:
            pass


if __name__ == "__main__":
    WorkbenchApp().run()
