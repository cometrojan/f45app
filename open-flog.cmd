@echo off
title F-LOG
cd /d "%~dp0"
node tools\local.mjs --open
if errorlevel 1 pause
