import mysql, { RowDataPacket } from "mysql2/promise";
import { requireStagingConfig, stagingSummary } from "../server/stagingSafety";

const staging = requireStagingConfig();
const connection = await mysql.createConnection(staging.url);

const expectedTables = [
  "users", "password_sessions", "recovery_tokens", "categories", "products", "product_images", "customers", "delivery_zones",
  "orders", "order_items", "payments", "inventory_movements", "store_settings", "promotions", "homepage_sections", "audit_logs",
];
const requiredColumns: Record<string, string[]> = {
  products: ["id", "sku", "quantityInStock", "status"],
  delivery_zones: ["id", "fee", "isActive"],
  orders: ["id", "checkoutRequestKey", "deliveryZoneId", "paymentMethod", "status"],
  order_items: ["orderId", "productId", "quantity"],
  inventory_movements: ["productId", "quantityChange", "reason"],
};
type TableRow = RowDataPacket & { TABLE_NAME: string };
type ColumnRow = RowDataPacket & { COLUMN_NAME: string };
type CountRow = RowDataPacket & { count: number };

try {
  const [tableRows] = await connection.query<TableRow[]>(
    "SELECT TABLE_NAME FROM information_schema.tables WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'",
  );
  const actualTables = new Set(tableRows.map(row => row.TABLE_NAME));
  const missingTables = expectedTables.filter(table => !actualTables.has(table));
  if (missingTables.length) throw new Error(`Missing required tables: ${missingTables.join(", ")}`);

  for (const [table, columns] of Object.entries(requiredColumns)) {
    const [columnRows] = await connection.query<ColumnRow[]>(
      "SELECT COLUMN_NAME FROM information_schema.columns WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?",
      [table],
    );
    const actualColumns = new Set(columnRows.map(row => row.COLUMN_NAME));
    const missingColumns = columns.filter(column => !actualColumns.has(column));
    if (missingColumns.length) throw new Error(`Missing required columns in ${table}: ${missingColumns.join(", ")}`);
  }

  const [indexRows] = await connection.query<CountRow[]>(
    "SELECT COUNT(*) AS count FROM information_schema.statistics WHERE TABLE_SCHEMA = DATABASE()",
  );
  const [foreignKeyRows] = await connection.query<CountRow[]>(
    "SELECT COUNT(*) AS count FROM information_schema.table_constraints WHERE TABLE_SCHEMA = DATABASE() AND CONSTRAINT_TYPE = 'FOREIGN KEY'",
  );
  if (Number(indexRows[0]?.count ?? 0) === 0) throw new Error("No indexes were found");
  if (Number(foreignKeyRows[0]?.count ?? 0) === 0) throw new Error("No foreign keys were found");

  console.log(JSON.stringify({ target: stagingSummary(staging), tableCount: actualTables.size, requiredTableCount: expectedTables.length, indexCount: Number(indexRows[0]?.count ?? 0), foreignKeyCount: Number(foreignKeyRows[0]?.count ?? 0) }));
} finally {
  await connection.end();
}
