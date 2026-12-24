@echo off
rem deploy.bat - rebuilds the backend, restarts it in Kubernetes and opens the tunnel.
rem Run it after you change anything in the backend folder or in k8s\backend.yaml.

rem Work from the folder this file is in (the project root), so the paths below always work
cd /d "%~dp0"

echo [1/5] Building the backend image from the code in the backend folder...
docker build -t sadaqahhub-backend:latest backend
if errorlevel 1 goto failed

echo [2/5] Closing any old tunnel, which also frees port 8081...
taskkill /IM kubectl.exe /F >NUL 2>&1

echo [3/5] Applying the settings and replacing the running backend...
kubectl apply -f k8s\backend.yaml
if errorlevel 1 goto failed
kubectl rollout restart deployment backend
if errorlevel 1 goto failed
rem This waits until the new pod is ready and the old pod is gone
kubectl rollout status deployment backend --timeout=180s
if errorlevel 1 goto failed

echo [4/5] Opening a new tunnel in its own window. Leave that window open.
start "SadaqahHub tunnel" cmd /k kubectl port-forward --address 0.0.0.0 deployment/backend 8081:8081

echo [5/5] Waiting for the backend to answer...
set tries=0
:wait
curl -s -f -m 3 -o NUL http://localhost:8081/api/campaigns
if not errorlevel 1 goto ready
set /a tries+=1
if %tries% geq 30 goto failed
timeout /t 2 /nobreak >NUL
goto wait

:ready
echo.
echo Done. The backend is running and the tunnel is open.
goto end

:failed
echo.
echo Something went wrong. Read the messages above and tell me what the last lines say.

:end
pause