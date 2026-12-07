@echo off
chcp 65001 >nul 2>&1
title TİER JOINNER - Çoklu Token Ses Kanalı Bağlayıcı
node "%~dp0tier_joinner.js"
pause
