#!/bin/bash
set -e

# 容器内构建脚本：从挂载的项目根目录复制源码到 apk_build 并编译
cd /app

SRC="PythonApplication1/PythonApplication1"
DST="apk_build"

if [ ! -f "$SRC/PythonApplication1.py" ]; then
  echo "错误：未找到 $SRC/PythonApplication1.py，请确认从项目根目录运行。"
  exit 1
fi

echo "==> 复制源码到构建目录"
cp "$SRC"/*.py "$DST"/
cp -r "$SRC/templates" "$DST"/
cp -r "$SRC/static" "$DST"/

echo "==> 开始构建 APK（首次会下载 Android SDK，耗时较长）"
cd "$DST"
buildozer -v android debug

echo "==> 构建完成，APK 位于 apk_build/bin/"
ls -lh bin/*.apk
