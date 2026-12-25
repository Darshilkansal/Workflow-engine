# Automated Order & Invoice Processing Pipeline (IBM Cloud)

An event-driven **workflow engine** project built on **IBM Cloud** that orchestrates a multi-step e-commerce order lifecycle—validation, inventory reservation, payment charging, retry/compensation rollback, PDF invoice generation, and confirmation—using containerized workers and managed cloud services.

## Architecture

```text
[Order Webhook / Event Streams]
               │
               ▼
[Workflow Engine on IBM Cloud Code Engine] ◄──► [Databases for PostgreSQL]
     │         │         │
     ▼         ▼         ▼
[Inventory] [Payment] [Invoice Gen] ────────► [IBM Cloud Object Storage]
```

| Component | IBM Cloud Service | Role |
| :--- | :--- | :--- |
| Workflow Engine | IBM Cloud Code Engine (App) | Hosts the workflow orchestrator container (e.g., Temporal, Camunda, or n8n) |
| Worker Services | IBM Cloud Code Engine (Apps / Functions) | Independent `inventory`, `payment`, and `invoice-generator` handlers |
| State Database | IBM Cloud Databases for PostgreSQL | Persists execution history, timers, and step state |
| Event Trigger | IBM Cloud Event Streams / HTTP Webhook | Starts a workflow run when an order arrives |
| Artifact Storage | IBM Cloud Object Storage (COS) | Stores generated invoice PDFs |

## Project Structure

```text
ibm-cloud-workflow-pipeline/
├── README.md
├── docs/
│   └── architecture.png
├── workflow/
│   └── order-workflow.yaml          # Step definitions, retries, and compensation
├── services/
│   ├── inventory/
│   ├── payment/
│   └── invoice-generator/
└── deploy/
    └── ibmcloud-deploy.sh
```

## Workflow & Failure Handling

1. **Validate & Reserve Stock:** Validates order payload and calls `POST /reserve`.
2. **Charge Payment:** Calls `POST /charge` with a retry policy (3 attempts, exponential backoff).
3. **Compensation (Rollback):** If payment fails after retries, triggers `POST /release-stock` and marks the order failed.
4. **Generate Invoice:** Builds a PDF invoice and uploads it to IBM Cloud Object Storage.
5. **Confirm Order:** Emits a completion event or sends a notification.

## Quickstart (IBM Cloud CLI)

1. Log in and target your resource group and region:
   ```bash
   ibmcloud login
   ibmcloud target -g <your-resource-group> -r <region>
   ```
2. Provision **Databases for PostgreSQL** and **Object Storage** in IBM Cloud, then save their credentials/connection strings.
3. Push your workflow engine and worker images to **IBM Cloud Container Registry**, and deploy them to **IBM Cloud Code Engine**.
4. Send a sample order payload to the trigger endpoint and inspect execution state, retries, and COS output.

## Verification Scenarios

- **Happy path:** Submit a valid order and verify a PDF appears in Object Storage.
- **Retry & rollback:** Force a payment failure and confirm stock is released without orphaned reservations.
- **Crash recovery:** Stop a worker mid-run and verify the workflow resumes from the last completed step.

## Planned Extensions

- **Human-in-the-loop approval:** Pause high-value orders (for example, above ₹50,000 / $500) until approved via webhook.
- **AI enrichment:** Add an IBM watsonx.ai step to flag anomalous orders or summarize notes.
