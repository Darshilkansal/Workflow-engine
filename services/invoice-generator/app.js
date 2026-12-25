const express = require('express');
const PDFDocument = require('pdfkit');

const app = express();
app.use(express.json());

app.post('/generate', async (req, res) => {
  const { orderId, itemId, quantity, amount } = req.body;
  console.log(`[Invoice] Generating PDF for order ${orderId}`);

  try {
    const doc = new PDFDocument();
    doc.text(`Invoice for Order: ${orderId}`);
    doc.text(`Item: ${itemId} | Qty: ${quantity} | Amount: ${amount}`);
    doc.end();

    console.log(`[Invoice] Local mock upload complete for ${orderId}`);
    return res.status(200).json({
      status: 'INVOICE_GENERATED',
      orderId,
      invoiceUrl: `local://invoices/${orderId}.pdf`
    });
  } catch (err) {
    console.error('[Invoice] Error:', err);
    return res.status(500).json({ status: 'FAILED', error: err.message });
  }
});

app.listen(8083, () => console.log('Invoice Generator running on port 8083'));