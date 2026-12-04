@echo off
REM AyurGarbha - AyurParam server + ngrok (double-click to start)
cd /d C:\ayur\server
call venv\Scripts\activate
start "AyurParam server" cmd /k python server.py
timeout /t 8 >nul
start "ngrok tunnel" cmd /k C:\ayur\ngrok.exe http --url=dollar-faceless-supplier.ngrok-free.dev 127.0.0.1:8787
echo.
echo Dono window khul gayi. Server me "model ready" aane tak 1-2 minute ruko.
echo Band karne ke liye dono window me Ctrl+C dabao ya window band karo.
pause
