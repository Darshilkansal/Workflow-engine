# Automated Order & Invoice Processing Pipeline

An event-driven microservices workflow engine that orchestrates a multi-step e-commerce order lifecycle—validation, inventory reservation, payment charging, PDF invoice generation, and PostgreSQL state persistence—containerized with Docker Compose for local development.

## Architecture

```text
[Order Webhook] ──► workflow (8080)
                      ├──► inventory (8081)          # Stock validation & reservation
                      ├──► payment (8082)            # Payment processing
                      ├──► invoice-generator (8083)  # PDF invoice generation (mock local upload)
                      └──► postgres (5432)           # Workflow state & order payload persistence```

## Services

| Service | Port | Responsibility |
| :--- | :--- | :--- |
| `workflow` | `8080` | Orchestrates order steps, exposes `/order-webhook` and `/workflow-status/:orderId` |
| `inventory` | `8081` | Checks and reserves requested stock |
| `payment` | `8082` | Processes order payment |
| `invoice-generator` | `8083` | Generates PDF invoices using `pdfkit` (returns a mock local URL for credential-free runs) |
| `postgres` | `5432` | Stores order workflow state, current step, payload, and timestamps |

## Quick Start (Local Docker Compose)

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running

### 1. Clone and start the stack
```bash
git clone [https://github.com/Darshilkansal/Workflow-engine.git](https://github.com/Darshilkansal/Workflow-engine.git)
cd Workflow-engine
docker compose up -d --build
```

### 2. Trigger a test order (`ORD-1003`)
**PowerShell:**
```powershell
Invoke-RestMethod -Uri "http://localhost:8080/order-webhook" -Method POST -ContentType "application/json" -Body '{"orderId":"ORD-1003","itemId":"ITEM-101","quantity":1,"amount":55000}'
```

**Expected response:**
```text
status    orderId  invoice
------    -------  -------
COMPLETED ORD-1003 local://invoices/ORD-1003.pdf
```

### 3. Verify saved state in PostgreSQL
```powershell
Invoke-RestMethod -Uri "http://localhost:8080/workflow-status/ORD-1003" -Method GET
```

### 4. Stop the stack
```powershell
docker compose down
```

## Notes
- In local mode, `invoice-generator` skips IBM Cloud Object Storage (`S3Client`) uploads so the full pipeline runs without cloud credentials or billing.
-
