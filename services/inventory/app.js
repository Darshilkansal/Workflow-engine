const express = require('express');
const app = express();
app.use(express.json());

// Mock in-memory inventory
const inventory = { "ITEM-101": 50 };

app.post('/reserve', (req, res) => {
    const { orderId, itemId, quantity } = req.body;
    console.log(`[Inventory] Checking stock for order ${orderId}`);
    if (inventory[itemId] && inventory[itemId] >= quantity) {
        inventory[itemId] -= quantity;
        console.log(`[Inventory] Reserved ${quantity} of ${itemId}. Remaining: ${inventory[itemId]}`);
        return res.status(200).json({ status: 'RESERVED', orderId });
    }
    return res.status(400).json({ status: 'OUT_OF_STOCK', orderId });
});

app.post('/release', (req, res) => {
    const { orderId, itemId, quantity } = req.body;
    inventory[itemId] = (inventory[itemId] || 0) + quantity;
    console.log(`[Inventory] Released ${quantity} of ${itemId}. Current: ${inventory[itemId]}`);
    res.status(200).json({ status: 'RELEASED', orderId });
});

app.listen(8081, () => console.log('Inventory Service running on port 8081'));