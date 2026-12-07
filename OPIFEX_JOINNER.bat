@echo off
chcp 65001 >nul 2>&1
title OPİFEX JOİNNER - Çoklu Token Ses Kanalı Bağlayıcı
node "%~dp0opifex_joinner.js"
pause
