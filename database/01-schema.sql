\connect shop
CREATE SCHEMA shop;
CREATE SCHEMA reporting;

CREATE TABLE shop.products (
  sku text PRIMARY KEY,
  name text NOT NULL,
  cost integer NOT NULL CHECK (cost > 0),
  price integer NOT NULL CHECK (price > 0),
  on_hand integer NOT NULL CHECK (on_hand >= 0),
  reserved integer NOT NULL DEFAULT 0 CHECK (reserved >= 0 AND reserved <= on_hand),
  reorder_at integer NOT NULL CHECK (reorder_at >= 0)
);
CREATE TABLE shop.suppliers (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE shop.offers (
  supplier_id text REFERENCES shop.suppliers,
  sku text REFERENCES shop.products,
  unit_price integer NOT NULL CHECK (unit_price > 0),
  min_quantity integer NOT NULL CHECK (min_quantity > 0),
  lead_days integer NOT NULL CHECK (lead_days > 0),
  PRIMARY KEY (supplier_id, sku)
);
CREATE TABLE shop.expenses (
  id text PRIMARY KEY,
  expense_date date NOT NULL,
  category text NOT NULL,
  description text NOT NULL,
  amount integer NOT NULL CHECK (amount > 0)
);
CREATE TABLE shop.budgets (
  month date NOT NULL,
  category text NOT NULL,
  amount integer NOT NULL CHECK (amount > 0),
  PRIMARY KEY (month, category)
);
CREATE TABLE shop.sales (
  id text PRIMARY KEY,
  sold_on date NOT NULL,
  sku text NOT NULL REFERENCES shop.products,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price integer NOT NULL CHECK (unit_price > 0),
  unit_cost integer NOT NULL CHECK (unit_cost > 0)
);
CREATE TABLE shop.invoices (
  id text PRIMARY KEY,
  supplier_id text NOT NULL REFERENCES shop.suppliers,
  due_on date NOT NULL,
  amount integer NOT NULL CHECK (amount > 0),
  paid boolean NOT NULL DEFAULT false
);
CREATE TABLE shop.customers (id text PRIMARY KEY, label text NOT NULL);
CREATE TABLE shop.customer_orders (
  id text PRIMARY KEY DEFAULT ('SO-' || gen_random_uuid()::text),
  customer_id text NOT NULL REFERENCES shop.customers,
  sku text NOT NULL REFERENCES shop.products,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price integer NOT NULL CHECK (unit_price > 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE shop.purchase_orders (
  id text PRIMARY KEY DEFAULT ('PO-' || gen_random_uuid()::text),
  supplier_id text NOT NULL REFERENCES shop.suppliers,
  sku text NOT NULL REFERENCES shop.products,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price integer NOT NULL CHECK (unit_price > 0),
  status text NOT NULL DEFAULT 'ordered' CHECK (status IN ('ordered', 'received')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE shop.reports (
  id text PRIMARY KEY DEFAULT ('REPORT-' || gen_random_uuid()::text),
  month date NOT NULL,
  title text NOT NULL,
  notes text NOT NULL,
  evidence jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE shop.review_tasks (
  id text PRIMARY KEY DEFAULT ('TASK-' || gen_random_uuid()::text),
  title text NOT NULL,
  notes text NOT NULL,
  expense_id text REFERENCES shop.expenses,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE shop.approval_receipts (
  approval_id uuid PRIMARY KEY,
  receipt jsonb NOT NULL
);

CREATE VIEW reporting.expenses AS
  SELECT expense_date, category, description, amount FROM shop.expenses;
CREATE VIEW reporting.sales AS
  SELECT s.sold_on, s.sku, p.name AS product, s.quantity,
         s.unit_price * s.quantity AS revenue, (s.unit_price - s.unit_cost) * s.quantity AS gross_profit
  FROM shop.sales s JOIN shop.products p USING (sku);
CREATE VIEW reporting.stock AS
  SELECT sku, name, price, on_hand, reserved, on_hand - reserved AS available, reorder_at
  FROM shop.products;

GRANT USAGE ON SCHEMA reporting TO shop_sql, shop_reader;
GRANT SELECT ON reporting.expenses, reporting.sales, reporting.stock TO shop_sql, shop_reader;
GRANT USAGE ON SCHEMA shop TO shop_reader, shop_writer;
GRANT SELECT ON shop.products, shop.suppliers, shop.offers, shop.expenses, shop.budgets,
  shop.sales, shop.invoices, shop.customers, shop.customer_orders, shop.purchase_orders,
  shop.reports, shop.review_tasks TO shop_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA shop TO shop_writer;
GRANT INSERT ON shop.customer_orders, shop.purchase_orders, shop.reports, shop.review_tasks,
  shop.approval_receipts TO shop_writer;
GRANT UPDATE (price, on_hand, reserved) ON shop.products TO shop_writer;
GRANT UPDATE (status) ON shop.purchase_orders, shop.customer_orders TO shop_writer;
