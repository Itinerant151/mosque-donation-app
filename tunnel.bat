@echo off
title SadaqahHub tunnel - leave this window open
:loop
echo Opening tunnel to the backend...
kubectl port-forward --address 0.0.0.0 deployment/backend 8081:8081
echo Tunnel dropped. Reconnecting in 3 seconds...
timeout /t 3 /nobreak >nul
goto loop