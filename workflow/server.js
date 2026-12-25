const express = require('express');
const axios = require('axios');
const { Pool } = require('pg');
const app = express();
app.use(express.json());

// PostgreSQL State Database
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Create state tracking table
pool.query(`
  CREATE TABLE IF NOT EXISTS workflow_runs (
    order_id VARCHAR(100) PRIMARY KEY,
    state VARCHAR(50) NOT NULL,
    current_step VARCHAR(50),
    payload JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`).catch(console.error);

const INVENTORY_URL = process.env.INVENTORY_URL || 'http://localhost:8081';
const PAYMENT_URL = process.env.PAYMENT_URL || 'http://localhost:8082';
const INVOICE_URL = process.env.INVOICE_URL || 'http://localhost:8083';

// Retry helper with exponential backoff
async function retryWithBackoff(fn, retries = 3, delay = 1000) {
    try {
        return await fn();
    } catch (error) {
        if (retries <= 1) throw error;
        console.warn(`Step failed. Retrying in ${delay}ms... (${retries - 1} left)`);
        await new Promise(res => setTimeout(res, delay));
        return retryWithBackoff(fn, retries - 1, delay * 2);
    }
}

app.post('/order-webhook', async (req, res) => {
    const { orderId, itemId, quantity, amount } = req.body;
    console.log(`[Workflow Engine] Initiating workflow for Order: ${orderId}`);

    // 1. Initialize State in PostgreSQL
    await pool.query(
        'INSERT INTO workflow_runs (order_id, state, current_step, payload) VALUES ($1, $2, $3, $4) ON CONFLICT (order_id) DO UPDATE SET state = $2, current_step = $3',
        [orderId, 'STARTED', 'INVENTORY_RESERVATION', JSON.stringify(req.body)]
    );

    try {
        // Step 1: Inventory Reservation
        console.log(`[Step 1] Reserving inventory...`);
        await axios.post(`${INVENTORY_URL}/reserve`, { orderId, itemId, quantity });
        await pool.query('UPDATE workflow_runs SET current_step = $1 WHERE order_id = $2', ['PAYMENT_CHARGING', orderId]);

        // Step 2: Payment Charging (with 3 retries and backoff)
        console.log(`[Step 2] Charging payment...`);
        try {
            await retryWithBackoff(() => axios.post(`${PAYMENT_URL}/charge`, { orderId, amount }), 3, 1000);
            await pool.query('UPDATE workflow_runs SET current_step = $1 WHERE order_id = $2', ['INVOICE_GENERATION', orderId]);
        } catch (paymentError) {
            console.error(`[Failure] Payment failed after retries. Triggering Compensation!`);
            // COMPENSATION / ROLLBACK: Release Inventory
            await pool.query('UPDATE workflow_runs SET state = $1, current_step = $2 WHERE order_id = $3', ['ROLLING_BACK', 'COMPENSATE_INVENTORY', orderId]);
            await axios.post(`${INVENTORY_URL}/release`, { orderId, itemId, quantity });
            await pool.query('UPDATE workflow_runs SET state = $1, current_step = $2 WHERE order_id = $3', ['FAILED', 'COMPENSATED', orderId]);
            return res.status(400).json({ status: 'FAILED_AND_ROLLED_BACK', reason: 'Payment failed' });
        }

        // Step 3: Generate Invoice & Upload to Object Storage
        console.log(`[Step 3] Generating Invoice...`);
        const invoiceRes = await axios.post(`${INVOICE_URL}/generate`, { orderId, itemId, quantity, amount });

        // Step 4: Completion
        await pool.query('UPDATE workflow_runs SET state = $1, current_step = $2 WHERE order_id = $3', ['COMPLETED', 'CONFIRMED', orderId]);
        console.log(`[Workflow Engine] Order ${orderId} successfully completed!`);

        return res.status(200).json({
            status: 'COMPLETED',
            orderId,
            invoice: invoiceRes.data.invoiceUrl
        });

    } catch (err) {
        console.error(`[Fatal Error]`, err.message);
        await pool.query('UPDATE workflow_runs SET state = $1 WHERE order_id = $2', ['CRASHED', orderId]);
        return res.status(500).json({ status: 'CRASHED', error: err.message });
    }
});

// Endpoint to inspect state
app.get('/workflow-status/:orderId', async (req, res) => {
    const result = await pool.query('SELECT * FROM workflow_runs WHERE order_id = $1', [req.params.orderId]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
});

app.listen(8080, () => console.log('Workflow Engine listening on port 8080'));