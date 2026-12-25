const express = require('express');
const app = express();
app.use(express.json());

let failureSimulationCount = 0;

app.post('/charge', (req, res) => {
    const { orderId, amount } = req.body;
    console.log(`[Payment] Attempting charge of $${amount} for order ${orderId}`);

    // Simulation: Fail twice on specific test orders to demonstrate retry handling
    if (orderId.includes('fail-test') && failureSimulationCount < 2) {
        failureSimulationCount++;
        console.warn(`[Payment] Simulated failure ${failureSimulationCount}/2 for ${orderId}`);
        return res.status(500).json({ error: 'Payment Gateway Timeout' });
    }

    // Actual catastrophic failure simulation for compensation demonstration
    if (orderId.includes('permanent-fail')) {
        return res.status(402).json({ error: 'Insufficient funds / Declined' });
    }

    failureSimulationCount = 0; // reset
    console.log(`[Payment] Success for order ${orderId}`);
    res.status(200).json({ status: 'CHARGED', transactionId: `TXN-${Date.now()}` });
});

app.listen(8082, () => console.log('Payment Service running on port 8082'));