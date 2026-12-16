@echo off
rem tunnel.bat - closes any old tunnel and opens a fresh one.
taskkill /IM kubectl.exe /F >NUL 2>&1
start "SadaqahHub tunnel" cmd /k kubectl port-forward --address 0.0.0.0 deployment/backend 8081:8081