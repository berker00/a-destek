import {
  boolean,
  customType,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 24 }).notNull().default("agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  domain: varchar("domain", { length: 255 }),
  apiKey: varchar("api_key", { length: 128 }).notNull().unique(),
  hmacSecret: varchar("hmac_secret", { length: 128 }).notNull(),
  widgetPosition: varchar("widget_position", { length: 32 })
    .notNull()
    .default("bottom-right"),
  widgetLocale: varchar("widget_locale", { length: 8 })
    .notNull()
    .default("tr"),
  widgetTitle: varchar("widget_title", { length: 80 }).notNull().default("Support"),
  widgetGreeting: text("widget_greeting")
    .notNull()
    .default("Submit a ticket and our support team will respond shortly."),
  hideBranding: boolean("hide_branding").notNull().default(false),
  customCss: text("custom_css"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 255 }).notNull(),
    name: varchar("name", { length: 120 }),
    externalId: varchar("external_id", { length: 128 }),
    verified: boolean("verified").notNull().default(false),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("customers_project_email_idx").on(table.projectId, table.email),
  ]
);

export const tickets = pgTable("tickets", {
  id: uuid("id").defaultRandom().primaryKey(),
  ticketNumber: serial("ticket_number").notNull(),
  publicCode: varchar("public_code", { length: 24 }).notNull().unique(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  assigneeId: uuid("assignee_id").references(() => users.id, {
    onDelete: "set null",
  }),
  subject: varchar("subject", { length: 240 }).notNull(),
  status: varchar("status", { length: 32 }).notNull().default("open"),
  priority: varchar("priority", { length: 24 }).notNull().default("normal"),
  category: varchar("category", { length: 64 }),
  tags: jsonb("tags").$type<string[]>().default([]).notNull(),
  ipAddress: varchar("ip_address", { length: 64 }),
  clientInfo: jsonb("client_info")
    .$type<Record<string, unknown>>()
    .default({})
    .notNull(),
  closedReason: varchar("closed_reason", { length: 32 }),
  lastCustomerActivityAt: timestamp("last_customer_activity_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const messages = pgTable("messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  ticketId: uuid("ticket_id")
    .notNull()
    .references(() => tickets.id, { onDelete: "cascade" }),
  senderType: varchar("sender_type", { length: 24 }).notNull(),
  senderUserId: uuid("sender_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  senderName: varchar("sender_name", { length: 120 }).notNull(),
  body: text("body").notNull(),
  isInternalNote: boolean("is_internal_note").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const cannedResponses = pgTable("canned_responses", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 120 }).notNull(),
  shortcut: varchar("shortcut", { length: 40 }).notNull().unique(),
  body: text("body").notNull(),
  createdById: uuid("created_by_id").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const webhooks = pgTable("webhooks", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  secret: varchar("secret", { length: 128 }).notNull(),
  events: jsonb("events").$type<string[]>().notNull(),
  active: boolean("active").notNull().default(true),
  lastStatusCode: integer("last_status_code"),
  lastTriggeredAt: timestamp("last_triggered_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const systemSettings = pgTable("system_settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const attachments = pgTable("attachments", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").references(() => projects.id, {
    onDelete: "cascade",
  }),
  ticketId: uuid("ticket_id").references(() => tickets.id, {
    onDelete: "cascade",
  }),
  messageId: uuid("message_id").references(() => messages.id, {
    onDelete: "set null",
  }),
  archivedMessageId: uuid("archived_message_id"),
  isInternalNote: boolean("is_internal_note").notNull().default(false),
  internalRequestId: uuid("internal_request_id"),
  internalMessageId: uuid("internal_message_id"),
  uploaderType: varchar("uploader_type", { length: 24 }).notNull(),
  originalName: varchar("original_name", { length: 160 }).notNull(),
  storageName: varchar("storage_name", { length: 120 }).notNull().unique(),
  extension: varchar("extension", { length: 16 }).notNull(),
  mimeType: varchar("mime_type", { length: 128 }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const departments = pgTable("departments", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const departmentMembers = pgTable(
  "department_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    departmentId: uuid("department_id")
      .notNull()
      .references(() => departments.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("department_members_dept_user_idx").on(
      table.departmentId,
      table.userId
    ),
  ]
);

export const internalRequests = pgTable("internal_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  requestNumber: serial("request_number").notNull(),
  departmentId: uuid("department_id")
    .notNull()
    .references(() => departments.id, { onDelete: "cascade" }),
  requesterId: uuid("requester_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  assigneeId: uuid("assignee_id").references(() => users.id, {
    onDelete: "set null",
  }),
  linkedTicketId: uuid("linked_ticket_id").references(() => tickets.id, {
    onDelete: "set null",
  }),
  subject: varchar("subject", { length: 240 }).notNull(),
  status: varchar("status", { length: 32 }).notNull().default("open"),
  priority: varchar("priority", { length: 24 }).notNull().default("normal"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const internalMessages = pgTable("internal_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  requestId: uuid("request_id")
    .notNull()
    .references(() => internalRequests.id, { onDelete: "cascade" }),
  senderUserId: uuid("sender_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  senderName: varchar("sender_name", { length: 120 }).notNull(),
  senderRole: varchar("sender_role", { length: 32 }).notNull().default("agent"),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const ticketArchives = pgTable("ticket_archives", {
  ticketId: uuid("ticket_id")
    .primaryKey()
    .references(() => tickets.id, { onDelete: "cascade" }),
  compression: varchar("compression", { length: 16 }).notNull().default("gzip"),
  compressedData: bytea("compressed_data").notNull(),
  originalBytes: integer("original_bytes").notNull(),
  compressedBytes: integer("compressed_bytes").notNull(),
  messageCount: integer("message_count").notNull(),
  archivedAt: timestamp("archived_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const internalRequestArchives = pgTable("internal_request_archives", {
  requestId: uuid("request_id")
    .primaryKey()
    .references(() => internalRequests.id, { onDelete: "cascade" }),
  compression: varchar("compression", { length: 16 }).notNull().default("gzip"),
  compressedData: bytea("compressed_data").notNull(),
  originalBytes: integer("original_bytes").notNull(),
  compressedBytes: integer("compressed_bytes").notNull(),
  messageCount: integer("message_count").notNull(),
  archivedAt: timestamp("archived_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const bannedIps = pgTable("banned_ips", {
  id: uuid("id").defaultRandom().primaryKey(),
  ipAddress: varchar("ip_address", { length: 64 }).notNull().unique(),
  reason: text("reason"),
  bannedById: uuid("banned_by_id").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
