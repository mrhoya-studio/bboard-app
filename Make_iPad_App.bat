@echo off
REM B-Board iPad app (.ipa) builder - uploads this folder to your GitHub and builds on GitHub macOS. First run asks GitHub login in the browser.
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\make_ipa.ps1"
