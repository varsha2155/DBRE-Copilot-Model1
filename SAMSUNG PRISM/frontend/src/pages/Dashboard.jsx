import React, { useEffect, useState } from "react";
import axios from "axios";

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [optimizing, setOptimizing] = useState(false);
  const API_BASE = "http://localhost:5000/api"; // change if backend hosted

  // Fetch dashboard stats & logs
  const fetchData = async () => {
    try {
      const [dashRes, logsRes] = await Promise.all([
        axios.get(`${API_BASE}/dashboard`),
        axios.get(`${API_BASE}/logs`)
      ]);
      setStats(dashRes.data);
      setLogs(logsRes.data.logs || []);
      setLoading(false);
    } catch (err) {
      console.error("Error fetching data:", err);
    }
  };

  // Run optimization
  const runOptimization = async () => {
    setOptimizing(true);
    try {
      const res = await axios.post(`${API_BASE}/optimization/run`);
      alert(res.data.message);
      fetchData(); // refresh after optimization
    } catch (err) {
      console.error("Optimization error:", err);
    } finally {
      setOptimizing(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000); // auto-refresh every 5s
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return <div className="p-4 text-gray-500">Loading dashboard...</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">📊 DBRE Copilot Dashboard</h1>

      {/* Cards */}
      <div className="grid grid-cols-4 gap-4">
        <Card title="Uptime (seconds)" value={stats.uptime_seconds} />
        <Card title="Databases Tracked" value={stats.databases.length} />
        <Card title="Query Count" value={stats.query_count} />
        <Card title="Optimization Score" value={`${stats.optimization_score}%`} />
      </div>

      {/* Logs Table */}
      <div>
        <h2 className="text-xl font-semibold mb-2">Recent Queries</h2>
        <table className="w-full border border-gray-300">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 border">ID</th>
              <th className="p-2 border">User</th>
              <th className="p-2 border">Host</th>
              <th className="p-2 border">DB</th>
              <th className="p-2 border">Info</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log, idx) => (
              <tr key={idx} className="hover:bg-gray-50">
                <td className="p-2 border">{log.Id}</td>
                <td className="p-2 border">{log.User}</td>
                <td className="p-2 border">{log.Host}</td>
                <td className="p-2 border">{log.db || "-"}</td>
                <td className="p-2 border">{log.Info || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Optimization Button */}
      <button
        onClick={runOptimization}
        disabled={optimizing}
        className={`px-4 py-2 rounded ${
          optimizing ? "bg-gray-400" : "bg-blue-600 hover:bg-blue-700"
        } text-white`}
      >
        {optimizing ? "Optimizing..." : "Run Optimization"}
      </button>
    </div>
  );
}

// Small card component
function Card({ title, value }) {
  return (
    <div className="bg-white p-4 shadow rounded-lg">
      <p className="text-gray-500 text-sm">{title}</p>
      <h3 className="text-2xl font-bold">{value}</h3>
    </div>
  );
}
