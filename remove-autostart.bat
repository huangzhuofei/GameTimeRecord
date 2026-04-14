@echo off
echo 正在取消游戏时间记录服务器开机自启动...
echo.

REM 检查管理员权限
net session >nul 2>&1
if %errorLevel% == 0 (
    echo 管理员权限检查通过
) else (
    echo 错误：需要管理员权限！
    echo 请右键点击此文件，选择"以管理员身份运行"
    pause
    exit /b 1
)

REM 删除任务计划
echo 正在删除开机自启动任务...
schtasks /delete /tn "GameTimeRecordServer" /f

if %errorLevel% == 0 (
    echo.
    echo ✅ 开机自启动已取消！
    echo.
    echo 服务器将不再在开机时自动启动
    echo 如需重新设置，请运行 setup-autostart.bat
) else (
    echo.
    echo ❌ 取消失败，可能任务不存在或权限不足
)

echo.
pause 