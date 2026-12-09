# 将工作台源码与前端资源复制到 APK 构建目录（Windows 本地构建用）
$src = Join-Path $PSScriptRoot "..\PythonApplication1\PythonApplication1"
$dst = $PSScriptRoot

Copy-Item -Path (Join-Path $src "*.py") -Destination $dst -Force
Copy-Item -Path (Join-Path $src "templates") -Destination $dst -Recurse -Force
Copy-Item -Path (Join-Path $src "static") -Destination $dst -Recurse -Force

Write-Host "APK 构建目录已准备好：$dst"
