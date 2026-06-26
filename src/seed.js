const pool = require('./db');

const CATEGORIES = ['Electronics', 'Clothing', 'Home', 'Books', 'Toys', 'Sports', 'Beauty', 'Grocery'];
const TOTAL_PRODUCTS = 200000;
const BATCH_SIZE = 1000;

function randomCategory() {
  return CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
}

function randomPrice() {
  return (Math.random() * 5000 + 1).toFixed(2);
}

function randomPastDate() {
  // spread created_at over the last 60 days, so "newest first" is meaningful
  const now = Date.now();
  const offsetMs = Math.random() * 60 * 24 * 60 * 60 * 1000;
  return new Date(now - offsetMs);
}

async function seed() {
  console.log(`Seeding ${TOTAL_PRODUCTS} products in batches of ${BATCH_SIZE}...`);
  const start = Date.now();

  for (let batchStart = 0; batchStart < TOTAL_PRODUCTS; batchStart += BATCH_SIZE) {
    const values = [];
    const params = [];
    let paramIndex = 1;

    for (let i = 0; i < BATCH_SIZE; i++) {
      const productNum = batchStart + i + 1;
      const name = `Product ${productNum}`;
      const category = randomCategory();
      const price = randomPrice();
      const createdAt = randomPastDate();

      values.push(`($${paramIndex}, $${paramIndex + 1}, $${paramIndex + 2}, $${paramIndex + 3}, $${paramIndex + 3})`);
      params.push(name, category, price, createdAt);
      paramIndex += 4;
    }

    const query = `
      INSERT INTO products (name, category, price, created_at, updated_at)
      VALUES ${values.join(', ')}
    `;

    await pool.query(query, params);

    if ((batchStart / BATCH_SIZE) % 20 === 0) {
      console.log(`Inserted ${batchStart + BATCH_SIZE} / ${TOTAL_PRODUCTS}`);
    }
  }

  const seconds = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`Done in ${seconds}s`);
  await pool.end();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});