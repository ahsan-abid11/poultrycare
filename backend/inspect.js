require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function inspectSchema() {
  try {
    const res = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);
    console.log("=== TABLES ===");
    console.log(res.rows.map(r => r.table_name).join(", "));
    
    // Check columns of one table just to be sure
    const colRes = await pool.query(`
      SELECT table_name, column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'public'
      ORDER BY table_name, ordinal_position;
    `);
    console.log("\n=== COLUMNS ===");
    const grouped = {};
    for (const r of colRes.rows) {
      if (!grouped[r.table_name]) grouped[r.table_name] = [];
      grouped[r.table_name].push(`${r.column_name} (${r.data_type})`);
    }
    for (const t of Object.keys(grouped)) {
      console.log(`Table: ${t}`);
      console.log(`  ${grouped[t].join(', ')}`);
    }
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

inspectSchema();
