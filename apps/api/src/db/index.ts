import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { generateTicketPublicCode } from "../lib/crypto.js";
import * as schema from "./schema.js";

const { Pool } = pg;

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ??
    "postgresql://adestek:adestek_secret@localhost:5432/adestek",
});

export const db = drizzle(pool, { schema });

export async function ensureDatabaseSchema(): Promise<void> {
  await pool.query(`
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";

    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(120) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role VARCHAR(24) NOT NULL DEFAULT 'agent',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS projects (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(120) NOT NULL,
      slug VARCHAR(120) NOT NULL UNIQUE,
      domain VARCHAR(255),
      api_key VARCHAR(128) NOT NULL UNIQUE,
      hmac_secret VARCHAR(128) NOT NULL,
      widget_position VARCHAR(32) NOT NULL DEFAULT 'bottom-right',
      widget_locale VARCHAR(8) NOT NULL DEFAULT 'tr',
      widget_title VARCHAR(80) NOT NULL DEFAULT 'Support',
      widget_greeting TEXT NOT NULL DEFAULT 'Submit a ticket and our support team will respond shortly.',
      hide_branding BOOLEAN NOT NULL DEFAULT FALSE,
      custom_css TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE projects
      ADD COLUMN IF NOT EXISTS widget_locale VARCHAR(8) NOT NULL DEFAULT 'tr';

    CREATE TABLE IF NOT EXISTS customers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      email VARCHAR(255) NOT NULL,
      name VARCHAR(120),
      external_id VARCHAR(128),
      verified BOOLEAN NOT NULL DEFAULT FALSE,
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS customers_project_email_idx
      ON customers (project_id, email);

    CREATE TABLE IF NOT EXISTS tickets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      ticket_number SERIAL NOT NULL,
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      assignee_id UUID REFERENCES users(id) ON DELETE SET NULL,
      subject VARCHAR(240) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'open',
      priority VARCHAR(24) NOT NULL DEFAULT 'normal',
      category VARCHAR(64),
      tags JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS messages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
      sender_type VARCHAR(24) NOT NULL,
      sender_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      sender_name VARCHAR(120) NOT NULL,
      body TEXT NOT NULL,
      is_internal_note BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS canned_responses (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title VARCHAR(120) NOT NULL,
      shortcut VARCHAR(40) NOT NULL UNIQUE,
      body TEXT NOT NULL,
      created_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS webhooks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      secret VARCHAR(128) NOT NULL,
      events JSONB NOT NULL,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      last_status_code INTEGER,
      last_triggered_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key VARCHAR(64) PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS attachments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
      ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE,
      message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
      uploader_type VARCHAR(24) NOT NULL,
      original_name VARCHAR(160) NOT NULL,
      storage_name VARCHAR(120) NOT NULL UNIQUE,
      extension VARCHAR(16) NOT NULL,
      mime_type VARCHAR(128) NOT NULL,
      size_bytes INTEGER NOT NULL,
      sha256 VARCHAR(64) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS attachments_ticket_idx ON attachments (ticket_id);
    CREATE INDEX IF NOT EXISTS attachments_message_idx ON attachments (message_id);

    ALTER TABLE attachments
      ADD COLUMN IF NOT EXISTS internal_request_id UUID;
    ALTER TABLE attachments
      ADD COLUMN IF NOT EXISTS internal_message_id UUID;
    ALTER TABLE attachments
      ADD COLUMN IF NOT EXISTS archived_message_id UUID;
    ALTER TABLE attachments
      ADD COLUMN IF NOT EXISTS is_internal_note BOOLEAN NOT NULL DEFAULT FALSE;

    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'attachments_message_id_fkey'
          AND table_name = 'attachments'
      ) THEN
        ALTER TABLE attachments DROP CONSTRAINT attachments_message_id_fkey;
      END IF;
      ALTER TABLE attachments
        ADD CONSTRAINT attachments_message_id_fkey
        FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE SET NULL;
    END $$;

    CREATE TABLE IF NOT EXISTS ticket_archives (
      ticket_id UUID PRIMARY KEY REFERENCES tickets(id) ON DELETE CASCADE,
      compression VARCHAR(16) NOT NULL DEFAULT 'gzip',
      compressed_data BYTEA NOT NULL,
      original_bytes INTEGER NOT NULL,
      compressed_bytes INTEGER NOT NULL,
      message_count INTEGER NOT NULL,
      archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE tickets
      ADD COLUMN IF NOT EXISTS public_code VARCHAR(24);
    ALTER TABLE tickets
      ADD COLUMN IF NOT EXISTS ip_address VARCHAR(64);
    ALTER TABLE tickets
      ADD COLUMN IF NOT EXISTS client_info JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE tickets
      ADD COLUMN IF NOT EXISTS closed_reason VARCHAR(32);
    ALTER TABLE tickets
      ADD COLUMN IF NOT EXISTS last_customer_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

    CREATE INDEX IF NOT EXISTS tickets_project_ip_idx
      ON tickets (project_id, ip_address);

    CREATE TABLE IF NOT EXISTS banned_ips (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      ip_address VARCHAR(64) NOT NULL UNIQUE,
      reason TEXT,
      banned_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS departments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(100) NOT NULL,
      slug VARCHAR(120) NOT NULL UNIQUE,
      description TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS department_members (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS department_members_dept_user_idx
      ON department_members (department_id, user_id);

    CREATE TABLE IF NOT EXISTS internal_requests (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      request_number SERIAL NOT NULL,
      department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
      requester_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assignee_id UUID REFERENCES users(id) ON DELETE SET NULL,
      linked_ticket_id UUID REFERENCES tickets(id) ON DELETE SET NULL,
      subject VARCHAR(240) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'open',
      priority VARCHAR(24) NOT NULL DEFAULT 'normal',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS internal_requests_dept_idx
      ON internal_requests (department_id);
    CREATE INDEX IF NOT EXISTS internal_requests_ticket_idx
      ON internal_requests (linked_ticket_id);

    CREATE TABLE IF NOT EXISTS internal_messages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      request_id UUID NOT NULL REFERENCES internal_requests(id) ON DELETE CASCADE,
      sender_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      sender_name VARCHAR(120) NOT NULL,
      sender_role VARCHAR(32) NOT NULL DEFAULT 'agent',
      body TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS internal_request_archives (
      request_id UUID PRIMARY KEY REFERENCES internal_requests(id) ON DELETE CASCADE,
      compression VARCHAR(16) NOT NULL DEFAULT 'gzip',
      compressed_data BYTEA NOT NULL,
      original_bytes INTEGER NOT NULL,
      compressed_bytes INTEGER NOT NULL,
      message_count INTEGER NOT NULL,
      archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Backfill cryptographically random public Ticket IDs for any existing rows
  const missingCodes = await pool.query<{ id: string }>(
    `SELECT id FROM tickets WHERE public_code IS NULL`
  );
  for (const row of missingCodes.rows) {
    let assigned = false;
    for (let attempt = 0; attempt < 5 && !assigned; attempt += 1) {
      try {
        await pool.query(
          `UPDATE tickets SET public_code = $1 WHERE id = $2 AND public_code IS NULL`,
          [generateTicketPublicCode(), row.id]
        );
        assigned = true;
      } catch {
        // retry on rare collision
      }
    }
  }

  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS tickets_public_code_idx
      ON tickets (public_code);
    ALTER TABLE tickets
      ALTER COLUMN public_code SET NOT NULL;
  `);
}
