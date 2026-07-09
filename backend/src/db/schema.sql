-- Run once against your PostgreSQL / Supabase database

CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,
  auth_id     UUID UNIQUE,
  email       TEXT,
  name        TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'patient' CHECK (role IN ('patient', 'manager', 'doctor')),
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rooms (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  created_by  TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS room_members (
  room_id     TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id          TEXT PRIMARY KEY,
  room_id     TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  sender_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL DEFAULT 'text' CHECK (type IN ('text', 'image', 'system')),
  content     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_room_created
  ON messages (room_id, created_at);

-- AI 旁听：辨证报告 & 电子病历
CREATE TABLE IF NOT EXISTS ai_reports (
  id              TEXT PRIMARY KEY,
  room_id         TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  type            TEXT NOT NULL CHECK (type IN ('tcm_reference', 'emr')),
  title           TEXT NOT NULL,
  content         TEXT NOT NULL,
  structured_data JSONB,
  trigger_reason  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_reports_room
  ON ai_reports (room_id, created_at DESC);

-- 房间 AI 旁听状态
CREATE TABLE IF NOT EXISTS room_ai_state (
  room_id                   TEXT PRIMARY KEY REFERENCES rooms(id) ON DELETE CASCADE,
  symptoms_complete         BOOLEAN NOT NULL DEFAULT FALSE,
  tcm_report_generated      BOOLEAN NOT NULL DEFAULT FALSE,
  consultation_status       TEXT NOT NULL DEFAULT 'active' CHECK (consultation_status IN ('active', 'ended')),
  last_analyzed_message_id  TEXT,
  last_patient_message_at   TIMESTAMPTZ,
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Upgrade existing tables (safe to re-run)
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_id UUID UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS created_by TEXT REFERENCES users(id) ON DELETE SET NULL;

-- Demo seed users (legacy demo IDs; Supabase Auth users use UUID as id)
INSERT INTO users (id, name, role) VALUES
  ('ai-observer',  'AI 旁听助手', 'manager'),
  ('demo-patient', '示例患者', 'patient'),
  ('demo-manager', '示例健管师', 'manager'),
  ('demo-doctor',  '廖医师',   'doctor')
ON CONFLICT (id) DO NOTHING;

INSERT INTO rooms (id, title, created_by) VALUES
  ('consultation-1', '在线问诊 · 廖医师', 'demo-doctor'),
  ('consultation-2', '复诊跟进 · 头痛咨询', 'demo-manager'),
  ('consultation-3', '健康档案 · 体检解读', 'demo-doctor')
ON CONFLICT (id) DO NOTHING;

INSERT INTO room_members (room_id, user_id) VALUES
  ('consultation-1', 'demo-patient'),
  ('consultation-1', 'demo-manager'),
  ('consultation-1', 'demo-doctor'),
  ('consultation-2', 'demo-patient'),
  ('consultation-2', 'demo-manager'),
  ('consultation-3', 'demo-patient'),
  ('consultation-3', 'demo-doctor')
ON CONFLICT DO NOTHING;

INSERT INTO messages (id, room_id, sender_id, type, content, created_at) VALUES
  ('seed-1', 'consultation-1', 'demo-manager', 'text', '您好，我是您的专属健管师，廖医师已收到您的问诊申请～', '2026-07-09 09:12:00+08'),
  ('seed-2', 'consultation-1', 'demo-doctor',  'text', '您好，请描述一下您目前的主要症状。',               '2026-07-09 09:13:00+08'),
  ('seed-3', 'consultation-1', 'demo-patient', 'text', '最近一周经常头痛，尤其是下午比较明显。',           '2026-07-09 09:14:00+08'),
  ('seed-4', 'consultation-2', 'demo-manager', 'text', '复诊提醒：请按时记录头痛频率～',                     '2026-07-09 10:00:00+08')
ON CONFLICT (id) DO NOTHING;
