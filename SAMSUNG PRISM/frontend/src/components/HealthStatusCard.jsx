import React from "react";
import { Card, CardContent } from "@mui/material";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";

export default function HealthStatusCard({ title, value, unit, chartData }) {
  return (
    <Card style={{ background: "var(--secondary-bg)", color: "var(--text-light)", borderRadius: "12px", padding: "10px" }}>
      <CardContent>
        <h3 style={{ color: "var(--accent)", marginBottom: "10px" }}>{title}</h3>
        <h2>{value} <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>{unit}</span></h2>
        <div style={{ height: "120px", marginTop: "10px" }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <XAxis dataKey="time" hide />
              <YAxis hide />
              <Tooltip />
              <Line type="monotone" dataKey="val" stroke="#9b59b6" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
