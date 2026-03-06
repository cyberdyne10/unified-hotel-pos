const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const pool = require('./db');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());

// Endpoint to post a charge to a room's folio
app.post('/api/charge', async (req, res) => {
  const { roomNumber, itemId, chargeType, quantity = 1 } = req.body;

  if (!roomNumber || !itemId || !chargeType) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Find the occupied room and active folio
    const folioQuery = `
      SELECT gf.id as folio_id
      FROM hotel_rooms hr
      JOIN guest_folios gf ON hr.id = gf.room_id
      WHERE hr.room_number = $1 AND hr.status = 'occupied' AND gf.is_active = true
    `;
    const folioResult = await client.query(folioQuery, [roomNumber]);

    if (folioResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Occupied room with active folio not found' });
    }

    const folioId = folioResult.rows[0].folio_id;
    let description, amount;

    // 2. Fetch item details and check/deduct inventory if necessary
    if (chargeType === 'restaurant' || chargeType === 'bar') {
      const menuQuery = 'SELECT name, price FROM restaurant_menu WHERE id = $1';
      const menuResult = await client.query(menuQuery, [itemId]);

      if (menuResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Menu item not found' });
      }

      description = menuResult.rows[0].name;
      amount = menuResult.rows[0].price * quantity;

    } else if (chargeType === 'store') {
      // Check inventory
      const inventoryQuery = 'SELECT name, price, stock_quantity FROM store_inventory WHERE id = $1 FOR UPDATE';
      const inventoryResult = await client.query(inventoryQuery, [itemId]);

      if (inventoryResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Store item not found' });
      }

      const item = inventoryResult.rows[0];
      if (item.stock_quantity < quantity) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Insufficient stock' });
      }

      description = item.name;
      amount = item.price * quantity;

      // Deduct inventory
      const updateInventoryQuery = 'UPDATE store_inventory SET stock_quantity = stock_quantity - $1 WHERE id = $2';
      await client.query(updateInventoryQuery, [quantity, itemId]);

    } else {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid charge type. Must be restaurant, bar, or store.' });
    }

    // 3. Add charge to folio
    const chargeQuery = `
      INSERT INTO folio_charges (folio_id, description, amount, charge_type, item_id)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    const chargeResult = await client.query(chargeQuery, [folioId, description, amount, chargeType === 'bar' ? 'bar' : chargeType, itemId]);

    await client.query('COMMIT');
    res.status(201).json({ message: 'Charge added successfully', charge: chargeResult.rows[0] });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error processing charge:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
