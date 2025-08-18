import express from "express";
import { getPoolByName } from "../lib/mysql.js";
const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const pool = getPoolByName("default");

    // Example: Fetch last 10 queries from MySQL processlist
    const [rows] = await pool.query("SHOW FULL PROCESSLIST");

    res.json({
      logs: rows.slice(0, 10) // Limit to 10
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch logs" });
  }
});

export default router;
