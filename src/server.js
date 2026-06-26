require('dotenv').config();
const express = require('express');
const pool = require('./db');

const app = express();

app.get('/products', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const category = req.query.category || null;
    const cursor = req.query.cursor || null; // base64-encoded "createdAt,id"

    let cursorCreatedAt = null;
    let cursorId = null;
    if (cursor) {
      const decoded = Buffer.from(cursor, 'base64').toString('utf-8');
      [cursorCreatedAt, cursorId] = decoded.split('|');
    }

    const params = [];
    let whereClauses = [];

    if (category) {
      params.push(category);
      whereClauses.push(`category = $${params.length}`);
    }

    if (cursor) {
      params.push(cursorCreatedAt);
      params.push(cursorId);
      whereClauses.push(`(created_at, id) < ($${params.length - 1}, $${params.length})`);
    }

    const whereSQL = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';

    params.push(limit);
    const query = `
      SELECT id, name, category, price, created_at, updated_at
      FROM products
      ${whereSQL}
      ORDER BY created_at DESC, id DESC
      LIMIT $${params.length}
    `;

    const result = await pool.query(query, params);
    const rows = result.rows;

    let nextCursor = null;
    if (rows.length === limit) {
      const last = rows[rows.length - 1];
      nextCursor = Buffer.from(`${last.created_at.toISOString()}|${last.id}`).toString('base64');
    }

    res.json({
      data: rows,
      nextCursor,
      limit,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));