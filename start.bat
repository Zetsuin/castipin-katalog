@echo off
title CastipIn Katalog Local Server
echo ==============================================
echo   CastipIn Katalog - Menjalankan Server Lokal
echo ==============================================
echo.
echo Membuka katalog di http://localhost:5173 ...
echo Tekan CTRL + C di jendela ini untuk mematikan server.
echo.

start http://localhost:5173
python -m http.server 5173 --directory frontend
pause
