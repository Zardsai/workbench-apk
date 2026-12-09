[app]
title = 个人工作台
package.name = workbench
package.domain = com.zardsai.workbench

source.dir = .
source.include_exts = py,html,css,js,json,db,txt
source.exclude_dirs = bin,build,.buildozer,__pycache__,data

version = 1.0.0
requirements = python3,kivy

orientation = portrait
fullscreen = 0
android.permissions = INTERNET,ACCESS_NETWORK_STATE,WAKE_LOCK

# 使用经过验证的稳定 API 级别，降低构建失败概率
android.api = 33
android.minapi = 21
android.ndk_api = 24

[buildozer]
log_level = 2
warn_on_root = 1
