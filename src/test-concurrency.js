const pool = require('./db');

async function insertNewProduct() {
  await pool.query(
    `INSERT INTO products (name, category, price, created_at, updated_at)
     VALUES ($1, $2, $3, now(), now())`,
    ['LATE INSERT', 'Electronics', 99.99]
  );
}

async function main() {
  console.log('Simulating: inserting a brand-new product (newest possible created_at)...');
  await insertNewProduct();
  console.log('Done. Now go re-fetch page 1 in your browser/Postman and confirm:');
  console.log('- The new "LATE INSERT" product appears at the top of page 1');
  console.log('- Your previously-fetched page 2 cursor still returns the SAME page 2 as before');
  await pool.end();
}

main();