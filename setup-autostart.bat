@echo off
echo 正在设置游戏时间记录服务器开机自启动...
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

REM 设置任务计划
echo 正在创建开机自启动任务...
schtasks /create /tn "GameTimeRecordServer" /tr "C:\Users\huangzhuofei\Documents\proj\GameTimeRecord\start-server.bat" /sc onstart /ru "SYSTEM" /f

if %errorLevel% == 0 (
    echo.
    echo ✅ 开机自启动设置成功！
    echo.
    echo 任务名称: GameTimeRecordServer
    echo 启动文件: C:\Users\huangzhuofei\Documents\proj\GameTimeRecord\start-server.bat
    echo.
    echo 下次开机时服务器将自动启动
    echo 访问地址见 start-server.bat 运行后命令行提示（本机多为 http://localhost:7727）
    echo.
    echo 如需取消自启动，请运行: schtasks /delete /tn "GameTimeRecordServer" /f
) else (
    echo.
    echo ❌ 设置失败，请检查权限或手动设置
)

echo.
pause 