@echo off
chcp 65001 >nul
setlocal

REM 项目根目录（本脚本位于 apk_build 内）
set "ROOT=%~dp0.."
cd /d "%ROOT%"

echo ============================================================
echo   个人工作台 APK 一键构建
echo ============================================================

where docker >nul 2>&1
if errorlevel 1 (
  echo [错误] 未检测到 Docker，请先安装 Docker Desktop 并启动。
  echo        下载地址: https://www.docker.com/products/docker-desktop/
  pause
  exit /b 1
)

echo [1/3] 检查并构建构建环境镜像（首次较慢）...
docker image inspect workbench-apk-builder >nul 2>&1
if errorlevel 1 (
  docker build -t workbench-apk-builder -f apk_build\Dockerfile apk_build
  if errorlevel 1 goto fail
) else (
  echo       镜像已存在，复用缓存。
)

echo [2/3] 开始构建 APK（首次会下载 Android SDK，请耐心等待）...
docker run --rm -v "%ROOT%:/app" -v workbench-android-sdk:/root/.buildozer -w /app workbench-apk-builder /bin/bash -lc build-in-container.sh
if errorlevel 1 goto fail

echo [3/3] 构建完成！
echo.
echo APK 文件位置：
dir /b apk_build\bin\*.apk 2>nul
echo 完整路径: %ROOT%\apk_build\bin
echo.
echo 把 APK 传到安卓手机安装即可（需允许安装未知来源应用）。
pause
exit /b 0

:fail
echo.
echo [构建失败] 请把上方日志截图发我排查。
pause
exit /b 1
