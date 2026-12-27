export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const WIDGET_URL =
  process.env.NEXT_PUBLIC_WIDGET_URL ?? `${API_URL}/widget/a-destek.js`;

const TOKEN_STORAGE_KEY = "adestek_auth_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data.error ?? "REQUEST_FAILED",
      data.message ?? `Request failed (${res.status})`
    );
  }
  return data as T;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "agent" | "department_staff";
}

export interface LicenseStateDto {
  tier: "community" | "pro_lifetime" | "agency_lifetime";
  isLicensed: boolean;
  isLifetime: boolean;
  licenseId: string | null;
  licensee: string | null;
  email: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  allowedDomains?: string[];
  maxActivations?: number | null;
  features: string[];
  limits: {
    maxProjects: number | null;
    maxAgents: number | null;
    maxWebhooks: number | null;
    maxDepartments: number | null;
  };
}

export interface LicenseVerificationDto {
  authorityUrl: string;
  instanceId: string;
  domain: string;
  remoteStatus:
    | "unlicensed"
    | "active"
    | "grace_period"
    | "revoked"
    | "suspended"
    | "deleted"
    | "activation_limit_exceeded"
    | "domain_mismatch"
    | "invalid"
    | "unreachable";
  lastVerifiedAt: string | null;
  leaseExpiresAt: string | null;
  activeInstances: number | null;
  maxActivations: number | null;
  message: string | null;
}

export interface FeatureStatusDto {
  key: string;
  label: string;
  description: string;
  minimumTier: "pro_lifetime" | "agency_lifetime";
  enabled: boolean;
}

export interface LicenseResponseDto {
  license: LicenseStateDto;
  verification?: LicenseVerificationDto;
  features: FeatureStatusDto[];
  usage: {
    projects: number;
    agents: number;
    webhooks: number;
    departments: number;
  };
}

export interface DepartmentMemberDto {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface DepartmentDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  members: DepartmentMemberDto[];
  createdAt: string;
}

export interface InternalRequestListItemDto {
  id: string;
  requestNumber: number;
  subject: string;
  status: "open" | "in_progress" | "answered" | "closed";
  priority: string;
  linkedTicketId: string | null;
  linkedTicket: { id: string; ticketNumber: number; subject: string } | null;
  department: { id: string; name: string; slug: string };
  requester: { id: string; name: string; email: string; role: string };
  messageCount: number;
  lastMessage: { senderName: string; body: string; createdAt: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface InternalMessageDto {
  id: string;
  requestId: string;
  senderUserId: string | null;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string;
  attachments?: AttachmentDto[];
}

export interface LinkedTicketMessageDto {
  id: string;
  senderType: string;
  senderName: string;
  body: string;
  isInternalNote: boolean;
  createdAt: string;
  attachments: AttachmentDto[];
}

export interface InternalRequestDetailDto {
  id: string;
  requestNumber: number;
  subject: string;
  status: "open" | "in_progress" | "answered" | "closed";
  priority: string;
  assigneeId: string | null;
  linkedTicketId: string | null;
  linkedTicket: {
    id: string;
    ticketNumber: number;
    subject: string;
    status: string;
    projectName: string;
    customerName: string | null;
    customerEmail: string;
    messages: LinkedTicketMessageDto[];
  } | null;
  department: { id: string; name: string; slug: string };
  requester: { id: string; name: string; email: string; role: string };
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDto {
  id: string;
  name: string;
  slug: string;
  domain: string | null;
  apiKey: string;
  hmacSecret: string;
  widgetPosition: "bottom-right" | "bottom-left";
  widgetLocale: "tr" | "en";
  widgetTitle: string;
  widgetGreeting: string;
  hideBranding: boolean;
  customCss: string | null;
  createdAt: string;
}

export interface ArchiveMetaDto {
  compression: string;
  originalBytes: number;
  compressedBytes: number;
  messageCount: number;
  savedPercent: number;
  archivedAt?: string;
}

export interface ClientTelemetryDto {
  ipAddress?: string;
  userAgent?: string;
  browser?: string;
  os?: string;
  acceptLanguage?: string | null;
  referrer?: string | null;
  pageUrl?: string | null;
  timezone?: string | null;
  screen?: string | null;
}

export interface BannedIpDto {
  id: string;
  ipAddress: string;
  reason: string | null;
  bannedById: string | null;
  createdAt: string;
}

export interface TicketListItemDto {
  id: string;
  ticketNumber: number;
  publicCode: string;
  subject: string;
  status: string;
  priority: string;
  category: string | null;
  tags: string[];
  ipAddress?: string | null;
  closedReason?: string | null;
  createdAt: string;
  updatedAt: string;
  project: { id: string; name: string; slug: string };
  customer: { id: string; name: string | null; email: string; verified: boolean };
  assignee: { id: string; name: string; email: string } | null;
  archive?: ArchiveMetaDto | null;
}

export interface AttachmentDto {
  id: string;
  originalName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
}

export interface FileSharingConfigDto {
  enabled: boolean;
  allowCustomerUploads: boolean;
  allowAgentUploads: boolean;
  maxFileSizeMb: number;
  allowedExtensions: string[];
}

export interface WelcomeMessageConfigDto {
  enabled: boolean;
  botName: string;
  messageTr: string;
  messageEn: string;
}

export async function uploadAgentFile(file: File): Promise<AttachmentDto> {
  const token = getStoredToken();
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${API_URL}/v1/uploads`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: fd,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data.error ?? "UPLOAD_FAILED",
      data.message ?? `Upload failed (${res.status})`
    );
  }
  return (data as { attachment: AttachmentDto }).attachment;
}

export function getAgentAttachmentUrl(id: string, download = false): string {
  const token = getStoredToken() ?? "";
  const qs = new URLSearchParams({ token });
  if (download) qs.set("download", "1");
  return `${API_URL}/v1/attachments/${id}/download?${qs.toString()}`;
}

export interface TicketMessageDto {
  id: string;
  ticketId: string;
  senderType: "customer" | "agent" | "bot" | "system";
  senderName: string;
  body: string;
  isInternalNote: boolean;
  createdAt: string;
  attachments?: AttachmentDto[];
}

export interface TicketDetailDto extends TicketListItemDto {
  ipAddress?: string | null;
  clientInfo?: ClientTelemetryDto | null;
  closedReason?: string | null;
  lastCustomerActivityAt?: string | null;
  isIpBanned?: boolean;
  project: { id: string; name: string; slug: string; domain: string | null };
  customer: {
    id: string;
    name: string | null;
    email: string;
    externalId: string | null;
    verified: boolean;
    metadata: Record<string, unknown>;
  };
}

export interface CannedResponseDto {
  id: string;
  title: string;
  shortcut: string;
  body: string;
  createdAt: string;
}

export interface WebhookDto {
  id: string;
  projectId: string;
  url: string;
  secret: string;
  events: string[];
  active: boolean;
  lastStatusCode: number | null;
  lastTriggeredAt: string | null;
  createdAt: string;
}

export interface DashboardOverviewDto {
  tickets: {
    total: number;
    active: number;
    archived: number;
    open: number;
    inProgress: number;
    waitingCustomer: number;
    resolved: number;
    closed: number;
    urgentActive: number;
    unassignedActive: number;
    timedOut: number;
    createdLast24h: number;
  };
  internal: {
    total: number;
    active: number;
    archived: number;
    open: number;
    inProgress: number;
    answered: number;
    departmentsCount: number;
  };
  users: {
    total: number;
    byRole: {
      owner: number;
      admin: number;
      agent: number;
      department_staff: number;
    };
    members: Array<{
      id: string;
      name: string;
      email: string;
      role: string;
      activeTicketCount: number;
      createdAt: string;
    }>;
  };
  security: {
    totalCustomers: number;
    verifiedCustomers: number;
    bannedIpsCount: number;
    fileSharingEnabled: boolean;
    welcomeBotEnabled: boolean;
    inactivityTimeoutMinutes: number;
  };
  platform: {
    projectsCount: number;
    webhooksCount: number;
    activeWebhooksCount: number;
    cannedResponsesCount: number;
    licenseTier: string;
    projects: Array<{
      id: string;
      name: string;
      domain: string | null;
      widgetLocale: string;
      activeTickets: number;
      totalTickets: number;
    }>;
  };
  recentActiveTickets: Array<{
    id: string;
    publicCode: string;
    subject: string;
    status: string;
    priority: string;
    ipAddress: string | null;
    updatedAt: string;
    projectName: string;
    customerName: string | null;
    customerEmail: string;
    assigneeName: string | null;
  }>;
  recentActiveInternal: Array<{
    id: string;
    requestNumber: number;
    subject: string;
    status: string;
    priority: string;
    updatedAt: string;
    departmentName: string;
    requesterName: string;
  }>;
}
