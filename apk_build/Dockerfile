# 个人工作台 APK 构建环境
# 基于 Kivy 官方 Buildozer 镜像，已内置 Java / Android SDK / NDK / Python
FROM kivy/buildozer:latest

WORKDIR /app

# 避免每次构建重复下载依赖的提示交互
ENV DEBIAN_FRONTEND=noninteractive

# 入口脚本：准备源码 -> 构建 APK
COPY build-in-container.sh /usr/local/bin/build-in-container.sh
RUN chmod +x /usr/local/bin/build-in-container.sh

CMD ["/bin/bash", "-lc", "build-in-container.sh"]
