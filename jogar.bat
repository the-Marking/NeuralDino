@echo off
chcp 65001 >nul
title Dino IA - servidor
cd /d "%~dp0"

rem ============================================================
rem  JOGAR.BAT - liga o servidor do Dino IA e abre o jogo
rem  Uso:
rem    jogar.bat            -> abre index.html (modo solo)
rem    jogar.bat vs         -> abre index.html?vs (voce x bot)
rem    jogar.bat treino     -> abre a aba de treino ao vivo
rem  Para desligar: feche a janela minimizada "Dino IA - servidor"
rem ============================================================

set "PAGINA=/index.html"
if /I "%~1"=="vs" set "PAGINA=/index.html?vs"
if /I "%~1"=="treino" set "PAGINA=/index.html?aba=treino"

rem --- Acha um Python disponivel (python, py -3 ou python3) ---
set "PYTHON="
where python >nul 2>&1 && set "PYTHON=python"
if not defined PYTHON where py >nul 2>&1 && set "PYTHON=py -3"
if not defined PYTHON where python3 >nul 2>&1 && set "PYTHON=python3"
rem Fallback: Python do Thonny (instalado fora do PATH nesta maquina)
if not defined PYTHON if exist "%LOCALAPPDATA%\Programs\Thonny\python.exe" set "PYTHON="%LOCALAPPDATA%\Programs\Thonny\python.exe""

if not defined PYTHON (
    echo.
    echo  [ERRO] Python nao encontrado no PATH.
    echo  O servidor do jogo precisa de Python 3.
    echo  Instale em https://www.python.org/downloads/
    echo  marcando a opcao "Add python.exe to PATH" e rode de novo.
    echo.
    pause
    exit /b 1
)

rem --- Se a porta 8000 ja estiver ocupada, o servidor ja esta no ar ---
netstat -ano | findstr /R /C:":8000 .*LISTENING" >nul 2>&1
if not errorlevel 1 (
    echo Servidor ja estava ligado - abrindo o jogo...
    start "" "http://localhost:8000%PAGINA%"
    exit /b 0
)

rem --- Sobe o servidor (servir.py: sem cache, porta 8000) minimizado ---
echo Ligando o servidor do Dino IA...
start "Dino IA - servidor" /min %PYTHON% servir.py

rem --- Espera o servidor responder antes de abrir o navegador ---
set /A "TENTATIVAS=0"
:aguarda
set /A "TENTATIVAS+=1"
timeout /t 1 /nobreak >nul
netstat -ano | findstr /R /C:":8000 .*LISTENING" >nul 2>&1
if errorlevel 1 if %TENTATIVAS% LSS 10 goto aguarda

start "" "http://localhost:8000%PAGINA%"

echo.
echo  Pronto! O jogo abriu no navegador.
echo  O servidor continua rodando na janela minimizada
echo  "Dino IA - servidor" - feche ela para desligar.
echo.
exit /b 0
