import mysql from "mysql2/promise";

// Database configs
export const configs = {
    default: {
        host: "localhost",
        user: "root",
        password: "",
        database: "test"
    }
};

// Create connection pool
export function getPoolByName(name) {
    if (!configs[name]) throw new Error(`No DB config found for ${name}`);
    return mysql.createPool(configs[name]);
}
