// config/databases.js — list of monitored MySQL databases
// TODO: put your real host/user/password/db here
const configs = [
  { name: "orders-db",  host: "127.0.0.1", port: 3306, user: "root", password: "password", database: "orders"  },
  { name: "billing-db", host: "127.0.0.1", port: 3307, user: "root", password: "password", database: "billing" }
];

export default configs;
