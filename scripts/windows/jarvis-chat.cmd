@echo off
rem Abre el chat de Jarvis en una ventana de consola.
rem El acceso directo "Jarvis" del escritorio apunta a este archivo.
title Jarvis
chcp 65001 >nul
set PYTHONWARNINGS=ignore
set PYTHONIOENCODING=utf-8
set JARVIS_SKIP_MODEL_PICK=1
cd /d "%~dp0..\.."
".venv\Scripts\jarvis.exe" chat
if errorlevel 1 pause
