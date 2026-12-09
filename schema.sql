-- Cloudflare D1 Schema for Ghalleh Manager (صفدری)

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  product TEXT NOT NULL,
  supplier TEXT DEFAULT '',
  weight REAL NOT NULL DEFAULT 0,
  unit_price REAL NOT NULL DEFAULT 0,
  freight REAL NOT NULL DEFAULT 0,
  labor REAL NOT NULL DEFAULT 0,
  scale REAL NOT NULL DEFAULT 0,
  other_cost REAL NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'paid',
  notes TEXT DEFAULT '',
  recorded_by TEXT DEFAULT 'partner1',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sales (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT DEFAULT '',
  customer_address TEXT DEFAULT '',
  product TEXT NOT NULL,
  weight REAL NOT NULL DEFAULT 0,
  unit_price REAL NOT NULL DEFAULT 0,
  scale_cost REAL NOT NULL DEFAULT 0,
  other_cost REAL NOT NULL DEFAULT 0,
  payment_type TEXT NOT NULL DEFAULT 'cash',
  due_date TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  recorded_by TEXT DEFAULT 'partner1',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL,
  date TEXT NOT NULL,
  amount REAL NOT NULL DEFAULT 0,
  method TEXT DEFAULT 'کارت به کارت',
  note TEXT DEFAULT '',
  recorded_by TEXT DEFAULT 'partner1',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS general_expenses (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  amount REAL NOT NULL DEFAULT 0,
  recorded_by TEXT DEFAULT 'partner1',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Default settings
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('partner1', 'خودم'),
  ('partner2', 'پسرعمو'),
  ('businessName', 'صفدری');
