# \# SadaqahHub on Kubernetes

# 

# Runs on Docker Desktop's Kubernetes. Two apps:

# 

# | File | What it holds |

# |---|---|

# | `postgres.yaml` | the storage claim (`postgres-data`, 1Gi), the Postgres Deployment with health checks, and its Service |

# | `backend.yaml` | the backend Deployment with startup, readiness and liveness probes, and the `backend` Service |

# 

# The backend answers on port 8081. The probes use Spring Boot Actuator

# (`/actuator/health/liveness` and `/actuator/health/readiness`).

# 

# \## The secret (never committed)

# 

# The password and the Paystack key live in a cluster secret called `sadaqahhub-secrets`.

# It already exists. To create it on a fresh cluster:

# 

# ```

# kubectl create secret generic sadaqahhub-secrets ^

# &#x20; --from-literal=DB\_PASSWORD=your-database-password ^

# &#x20; --from-literal=PAYSTACK\_SECRET\_KEY=your-paystack-key

# ```

# 

# \## Everyday use

# 

# ```

# deploy.bat

# ```

# 

# builds the image, restarts the backend and opens the tunnel on port 8081.

# 

# \## Applying changes to these files

# 

# 1\. Build the image first, so the new health endpoints exist: `deploy.bat`

# 2\. One time only, switch Postgres to stop-then-start updates:

# &#x20;  ```

# &#x20;  kubectl patch deployment postgres --type merge -p "{\\"spec\\":{\\"strategy\\":{\\"type\\":\\"Recreate\\",\\"rollingUpdate\\":null}}}"

# &#x20;  ```

# 3\. Apply: `kubectl apply -f k8s/`

# 4\. Watch it settle: `kubectl rollout status deployment/backend`, then `kubectl get pods`

# 

# If the backend rollout gets stuck, the old pod keeps serving. Look at

# `kubectl logs deployment/backend --tail=40`, then go back with

# `kubectl rollout undo deployment/backend`.

# 

# \## Checking health

# 

# With the tunnel open: http://localhost:8081/actuator/health/readiness should show `{"status":"UP"}`.

