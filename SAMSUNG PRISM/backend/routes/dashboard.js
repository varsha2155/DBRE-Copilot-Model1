import express from "express";
import { getPoolByName } from "../lib/mysql.js";
const router = express.Router();

// Example: return database health, uptime, query counts, etc.
router.get("/", async (req, res) => {
  try {
    const pool = getPoolByName("default");

    const [rows] = await pool.query("SHOW STATUS LIKE 'Uptime'");
    const uptime = rows.length > 0 ? rows[0].Value : 0;

    const [dbSize] = await pool.query(`
      SELECT table_schema AS db_name,
             ROUND(SUM(data_length + index_length) / 1024 / 1024, 2) AS size_mb
      FROM information_schema.tables
      GROUP BY table_schema
    `);

    res.json({
      uptime_seconds: uptime,
      databases: dbSize,
      query_count: Math.floor(Math.random() * 500), // placeholder
      optimization_score: Math.floor(Math.random() * 100) // placeholder
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch dashboard data" });
  }
});

export default router;
