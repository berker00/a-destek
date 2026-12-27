export interface ADestekClientOptions {
  apiUrl: string;
  projectKey: string;
  fetchImpl?: typeof fetch;
}

export interface CreateTicketInput {
  subject: string;
  body: string;
  priority?: "low" | "normal" | "high" | "urgent";
  category?: string;
  customer: {
    email: string;
    name?: string;
    externalId?: string;
    metadata?: Record<string, unknown>;
  };
  identityHash?: string;
}

export interface TicketRecord {
  id: string;
  ticketNumber: number;
  publicCode?: string;
  subject: string;
  status: string;
  priority: string;
  category: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TicketMessageRecord {
  id: string;
  senderType: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export class ADestekClient {
  private readonly apiUrl: string;
  private readonly projectKey: string;
  private readonly fetcher: typeof fetch;

  constructor(options: ADestekClientOptions) {
    this.apiUrl = options.apiUrl.replace(/\/$/, "");
    this.projectKey = options.projectKey;
    this.fetcher = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await this.fetcher(`${this.apiUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "X-ADestek-Key": this.projectKey,
        ...(init?.headers ?? {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (data as { message?: string }).message ??
          `A-Destek API error (${res.status})`
      );
    }
    return data as T;
  }

  public getConfig() {
    return this.request<{
      project: {
        name: string;
        widgetPosition: string;
        widgetLocale: "tr" | "en";
        widgetTitle: string;
        widgetGreeting: string;
        hideBranding: boolean;
        customCss: string | null;
        liveTypingPreview: boolean;
        ipBanned?: boolean;
        inactivityTimeoutMinutes?: number;
      };
    }>("/v1/public/config");
  }

  public getActiveTicket() {
    return this.request<{
      ticket: TicketRecord | null;
      messages: TicketMessageRecord[];
      inactivityTimeoutMinutes: number;
    }>("/v1/public/active-ticket");
  }

  public createTicket(input: CreateTicketInput) {
    return this.request<{
      ticket: TicketRecord;
      message: TicketMessageRecord;
    }>("/v1/public/tickets", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public listCustomerTickets(email: string, identityHash?: string) {
    const qs = new URLSearchParams({ email });
    if (identityHash) qs.set("identityHash", identityHash);
    return this.request<{ tickets: TicketRecord[]; verified: boolean }>(
      `/v1/public/tickets?${qs.toString()}`
    );
  }

  public getCustomerTicket(ticketId: string, email: string) {
    const qs = new URLSearchParams({ email });
    return this.request<{
      ticket: TicketRecord;
      messages: TicketMessageRecord[];
    }>(`/v1/public/tickets/${encodeURIComponent(ticketId)}?${qs.toString()}`);
  }

  public replyToTicket(
    ticketId: string,
    customerEmail: string,
    body: string,
    identityHash?: string
  ) {
    return this.request<{ message: TicketMessageRecord }>(
      `/v1/public/tickets/${encodeURIComponent(ticketId)}/messages`,
      {
        method: "POST",
        body: JSON.stringify({ body, customerEmail, identityHash }),
      }
    );
  }
}
