\connect shop
INSERT INTO shop.products VALUES
  ('RICE-2KG', 'Rice 2 kg', 280, 390, 6, 0, 12),
  ('FLOUR-2KG', 'Flour 2 kg', 140, 195, 25, 0, 10),
  ('OIL-1L', 'Cooking oil 1 L', 178, 235, 8, 0, 10),
  ('SOAP-4PK', 'Soap 4 pack', 105, 160, 30, 2, 9)
ON CONFLICT DO NOTHING;
INSERT INTO shop.suppliers VALUES
  ('SUP-EAST', 'East Market Wholesale'), ('SUP-WEST', 'West Market Supplies')
ON CONFLICT DO NOTHING;
INSERT INTO shop.offers VALUES
  ('SUP-EAST', 'RICE-2KG', 280, 24, 2),
  ('SUP-WEST', 'RICE-2KG', 295, 12, 4),
  ('SUP-EAST', 'OIL-1L', 178, 12, 2)
ON CONFLICT DO NOTHING;
INSERT INTO shop.expenses VALUES
  ('EXP-OCT-1', '2026-10-03', 'Stock', 'October wholesale stock', 55000),
  ('EXP-OCT-2', '2026-10-28', 'Wages', 'October payroll', 28500),
  ('EXP-OCT-3', '2026-10-01', 'Rent', 'October shop rent', 18000),
  ('EXP-OCT-4', '2026-10-23', 'Utilities', 'October utilities', 5500),
  ('EXP-NOV-1', '2026-11-05', 'Stock', 'Dry goods', 42000),
  ('EXP-NOV-2', '2026-11-12', 'Stock', 'Beverages', 18000),
  ('EXP-NOV-3', '2026-11-20', 'Stock', 'Household goods', 6000),
  ('EXP-NOV-4', '2026-11-28', 'Wages', 'November payroll', 30000),
  ('EXP-NOV-5', '2026-11-01', 'Rent', 'November shop rent', 18000),
  ('EXP-NOV-6', '2026-11-24', 'Utilities', 'Power and water', 6000)
ON CONFLICT DO NOTHING;
INSERT INTO shop.budgets VALUES
  ('2026-10-01', 'Stock', 60000), ('2026-10-01', 'Wages', 30000),
  ('2026-10-01', 'Rent', 18000), ('2026-10-01', 'Utilities', 5500),
  ('2026-11-01', 'Stock', 60000), ('2026-11-01', 'Wages', 30000),
  ('2026-11-01', 'Rent', 18000), ('2026-11-01', 'Utilities', 5500)
ON CONFLICT DO NOTHING;
INSERT INTO shop.sales VALUES
  ('SALE-01','2026-10-07','RICE-2KG',32,385,275),
  ('SALE-02','2026-10-12','FLOUR-2KG',25,195,140),
  ('SALE-03','2026-10-19','OIL-1L',16,230,175),
  ('SALE-04','2026-10-26','SOAP-4PK',12,160,105),
  ('SALE-05','2026-11-04','RICE-2KG',42,390,280),
  ('SALE-06','2026-11-11','FLOUR-2KG',38,195,140),
  ('SALE-07','2026-11-18','OIL-1L',24,235,178),
  ('SALE-08','2026-11-26','SOAP-4PK',17,160,105)
ON CONFLICT DO NOTHING;
INSERT INTO shop.invoices VALUES
  ('INV-101','SUP-EAST','2026-12-12',15500,false),
  ('INV-102','SUP-WEST','2026-12-04',8900,false),
  ('INV-103','SUP-WEST','2026-11-29',6000,true)
ON CONFLICT DO NOTHING;
INSERT INTO shop.customers VALUES ('CUST-001','Neighbourhood customer'), ('CUST-002','Community kitchen')
ON CONFLICT DO NOTHING;
INSERT INTO shop.customer_orders (id, customer_id, sku, quantity, unit_price)
VALUES ('SO-DEMO-01','CUST-002','SOAP-4PK',2,160) ON CONFLICT DO NOTHING;
