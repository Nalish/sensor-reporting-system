
import { Pool } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 3,
  
});

console.log("DATABASE_URL exists:", !!process.env.DATABASE_URL);