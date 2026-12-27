import { z } from "zod";

export const SUPPORTED_LOCALES = ["tr", "en"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

/**
 * Hard-coded safe file extension ceiling.
 * Executables, scripts, HTML, and SVG are intentionally excluded to prevent XSS/RCE.
 */
export const SAFE_FILE_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "pdf",
  "txt",
  "csv",
  "json",
  "md",
  "zip",
  "docx",
  "xlsx",
] as const;
export type SafeFileExtension = (typeof SAFE_FILE_EXTENSIONS)[number];

export const DEFAULT_ALLOWED_EXTENSIONS: readonly SafeFileExtension[] = [
  "png",
  "jpg",
  "jpeg",
  "webp",
  "pdf",
  "txt",
  "zip",
];

export interface FileSharingConfig {
  enabled: boolean;
  allowCustomerUploads: boolean;
  allowAgentUploads: boolean;
  maxFileSizeMb: number;
  allowedExtensions: SafeFileExtension[];
}

export const fileSharingConfigSchema = z.object({
  enabled: z.boolean(),
  allowCustomerUploads: z.boolean(),
  allowAgentUploads: z.boolean(),
  maxFileSizeMb: z.number().int().min(1).max(25),
  allowedExtensions: z.array(z.enum(SAFE_FILE_EXTENSIONS)).min(1),
});

export const TICKET_STATUSES = [
  "open",
  "in_progress",
  "waiting_customer",
  "resolved",
  "closed",
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const USER_ROLES = ["owner", "admin", "agent", "department_staff"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const INTERNAL_REQUEST_STATUSES = [
  "open",
  "in_progress",
  "answered",
  "closed",
] as const;
export type InternalRequestStatus = (typeof INTERNAL_REQUEST_STATUSES)[number];

export const MESSAGE_SENDER_TYPES = ["customer", "agent", "bot", "system"] as const;
export type MessageSenderType = (typeof MESSAGE_SENDER_TYPES)[number];

export interface WelcomeMessageConfig {
  enabled: boolean;
  botName: string;
  messageTr: string;
  messageEn: string;
}

export const welcomeMessageConfigSchema = z.object({
  enabled: z.boolean(),
  botName: z.string().trim().min(1).max(80).default("A-Destek Bot"),
  messageTr: z.string().trim().max(2000),
  messageEn: z.string().trim().max(2000),
});

export const LICENSE_TIERS = [
  "community",
  "pro_lifetime",
  "agency_lifetime",
] as const;
export type LicenseTier = (typeof LICENSE_TIERS)[number];

export const FEATURE_KEYS = [
  "white_label",
  "live_typing_preview",
  "custom_css",
  "unlimited_webhooks",
  "email_bridge",
  "ai_assistant",
  "sla_automation",
  "knowledge_base",
  "woocommerce_pro",
  "sso_saml",
  "audit_logs",
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export interface TierLimits {
  maxProjects: number | null;
  maxAgents: number | null;
  maxWebhooks: number | null;
  maxDepartments: number | null;
}

export interface FeatureMeta {
  key: FeatureKey;
  label: string;
  description: string;
  minimumTier: Exclude<LicenseTier, "community">;
}

export const FEATURE_CATALOG: readonly FeatureMeta[] = [
  {
    key: "white_label",
    label: "White-Label Widget & Portal",
    description: "Remove A-Destek branding from embeddable widgets and portals.",
    minimumTier: "pro_lifetime",
  },
  {
    key: "live_typing_preview",
    label: "Live Customer Keystroke Preview",
    description: "Watch customer messages and new ticket drafts live character-by-character before submission.",
    minimumTier: "pro_lifetime",
  },
  {
    key: "unlimited_webhooks",
    label: "Unlimited Signed Webhooks",
    description: "Dispatch unlimited HMAC-signed event webhooks to Slack, Discord, or custom endpoints.",
    minimumTier: "pro_lifetime",
  },
  {
    key: "email_bridge",
    label: "Inbound & Outbound Email Bridge",
    description: "Convert incoming emails to tickets and continue threads directly via email.",
    minimumTier: "pro_lifetime",
  },
  {
    key: "ai_assistant",
    label: "AI Support Assistant (BYOK)",
    description: "Auto-triage, ticket summarization, and suggested replies with OpenAI, Gemini, or Ollama.",
    minimumTier: "pro_lifetime",
  },
  {
    key: "sla_automation",
    label: "SLA Policies & Automation Rules",
    description: "Define response targets, escalation triggers, and automated ticket routing.",
    minimumTier: "pro_lifetime",
  },
  {
    key: "knowledge_base",
    label: "Knowledge Base & Help Center",
    description: "Publish searchable self-service documentation integrated into your support widget.",
    minimumTier: "pro_lifetime",
  },
  {
    key: "custom_css",
    label: "Custom Widget CSS Injection",
    description: "Full monochrome and brand token overrides inside the Shadow DOM widget.",
    minimumTier: "agency_lifetime",
  },
  {
    key: "woocommerce_pro",
    label: "WooCommerce Order Context",
    description: "Display customer order history and subscription data inside WordPress support tickets.",
    minimumTier: "agency_lifetime",
  },
  {
    key: "sso_saml",
    label: "Enterprise SSO / SAML",
    description: "Single sign-on for support teams via SAML 2.0 and OIDC identity providers.",
    minimumTier: "agency_lifetime",
  },
  {
    key: "audit_logs",
    label: "Compliance Audit Logs",
    description: "Immutable activity logs for agent actions, license updates, and project changes.",
    minimumTier: "agency_lifetime",
  },
] as const;

export const TIER_FEATURES: Record<LicenseTier, readonly FeatureKey[]> = {
  community: [],
  pro_lifetime: [
    "white_label",
    "live_typing_preview",
    "unlimited_webhooks",
    "email_bridge",
    "ai_assistant",
    "sla_automation",
    "knowledge_base",
  ],
  agency_lifetime: [
    "white_label",
    "live_typing_preview",
    "custom_css",
    "unlimited_webhooks",
    "email_bridge",
    "ai_assistant",
    "sla_automation",
    "knowledge_base",
    "woocommerce_pro",
    "sso_saml",
    "audit_logs",
  ],
};

export const TIER_LIMITS: Record<LicenseTier, TierLimits> = {
  community: {
    maxProjects: 1,
    maxAgents: 3,
    maxWebhooks: 1,
    maxDepartments: 1,
  },
  pro_lifetime: {
    maxProjects: 5,
    maxAgents: null,
    maxWebhooks: null,
    maxDepartments: 10,
  },
  agency_lifetime: {
    maxProjects: null,
    maxAgents: null,
    maxWebhooks: null,
    maxDepartments: null,
  },
};

export const WEBHOOK_EVENTS = [
  "ticket.created",
  "ticket.updated",
  "ticket.replied",
  "ticket.closed",
] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

export const setupSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  projectName: z.string().min(2).max(100).default("Default Project"),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const createAgentSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.enum(["admin", "agent", "department_staff"]).default("agent"),
});

export const createDepartmentSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(300).optional().nullable(),
});

export const assignDepartmentMemberSchema = z.object({
  userId: z.string().uuid(),
});

export const createInternalRequestSchema = z.object({
  departmentId: z.string().uuid(),
  linkedTicketId: z.string().uuid().optional().nullable(),
  subject: z.string().min(3).max(200),
  body: z.string().min(1).max(10000),
  priority: z.enum(TICKET_PRIORITIES).default("normal"),
});

export const updateInternalRequestSchema = z.object({
  status: z.enum(INTERNAL_REQUEST_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
});

export const internalMessageSchema = z.object({
  body: z.string().max(10000).default(""),
  attachmentIds: z.array(z.string().uuid()).max(5).optional(),
});

export const createProjectSchema = z.object({
  name: z.string().min(2).max(100),
  domain: z.string().max(255).optional().nullable(),
  widgetPosition: z.enum(["bottom-right", "bottom-left"]).default("bottom-right"),
  widgetLocale: z.enum(SUPPORTED_LOCALES).default("tr"),
  widgetTitle: z.string().min(1).max(80).default("Destek"),
  widgetGreeting: z
    .string()
    .min(1)
    .max(240)
    .default("Destek talebinizi iletin, ekibimiz en kısa sürede yanıtlasın."),
  hideBranding: z.boolean().default(false),
  customCss: z.string().max(10000).optional().nullable(),
});

export const updateProjectSchema = createProjectSchema.partial();

export const publicCreateTicketSchema = z.object({
  subject: z.string().min(3).max(200),
  body: z.string().min(1).max(10000),
  priority: z.enum(TICKET_PRIORITIES).default("normal"),
  category: z.string().max(64).optional().nullable(),
  customer: z.object({
    email: z.string().email(),
    name: z.string().min(1).max(120).optional(),
    externalId: z.string().max(128).optional(),
    metadata: z.record(z.unknown()).optional(),
  }),
  identityHash: z.string().optional(),
  locale: z.enum(SUPPORTED_LOCALES).optional(),
  attachmentIds: z.array(z.string().uuid()).max(5).optional(),
  clientMeta: z
    .object({
      pageUrl: z.string().max(500).optional(),
      timezone: z.string().max(64).optional(),
      screen: z.string().max(32).optional(),
    })
    .optional(),
});

export const publicReplyTicketSchema = z.object({
  body: z.string().max(10000).default(""),
  customerEmail: z.string().email().optional(),
  identityHash: z.string().optional(),
  locale: z.enum(SUPPORTED_LOCALES).optional(),
  attachmentIds: z.array(z.string().uuid()).max(5).optional(),
});

export const agentReplySchema = z.object({
  body: z.string().max(10000).default(""),
  isInternalNote: z.boolean().default(false),
  attachmentIds: z.array(z.string().uuid()).max(5).optional(),
});

export const updateTicketSchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  category: z.string().max(64).nullable().optional(),
  tags: z.array(z.string().min(1).max(32)).max(15).optional(),
});

export const createCannedResponseSchema = z.object({
  title: z.string().min(2).max(100),
  shortcut: z.string().min(1).max(32).regex(/^[a-z0-9_-]+$/),
  body: z.string().min(1).max(5000),
});

export const createWebhookSchema = z.object({
  projectId: z.string().uuid(),
  url: z.string().url(),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1),
  active: z.boolean().default(true),
});

export const activateLicenseSchema = z.object({
  licenseKey: z.string().min(10).max(4096),
});
