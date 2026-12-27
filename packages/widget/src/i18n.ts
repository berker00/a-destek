export type WidgetLocale = "tr" | "en";

export interface WidgetStrings {
  defaultTitle: string;
  defaultGreeting: string;
  emailLabel: string;
  emailPlaceholder: string;
  nameLabel: string;
  namePlaceholder: string;
  subjectLabel: string;
  subjectPlaceholder: string;
  priorityLabel: string;
  messageLabel: string;
  messagePlaceholder: string;
  submitTicket: string;
  submitting: string;
  replyPlaceholder: string;
  sendReply: string;
  sending: string;
  loadingSession: string;
  poweredBy: string;
  closeAria: string;
  openAria: string;
  errSubmit: string;
  errReply: string;
  agentTyping: string;
  supportAgentFallback: string;
  attachFile: string;
  uploadingFile: string;
  errUpload: string;
  ticketClosedTitle: string;
  ticketClosedDesc: string;
  ticketTimedOutTitle: string;
  ticketTimedOutDesc: string;
  openNewTicketCta: string;
  ipBannedTitle: string;
  ipBannedDesc: string;
  saveTicketIdHint: string;
  ticketIdLabel: string;
  copyId: string;
  copiedId: string;
  countdownWarningPrefix: string;
  countdownWarningSuffix: string;
  priorities: Record<string, string>;
  statuses: Record<string, string>;
}

export const WIDGET_DICTIONARY: Record<WidgetLocale, WidgetStrings> = {
  tr: {
    defaultTitle: "Destek",
    defaultGreeting:
      "Destek talebinizi iletin, ekibimiz en kısa sürede yanıtlasın.",
    emailLabel: "E-posta Adresi",
    emailPlaceholder: "ornek@sirket.com",
    nameLabel: "Ad Soyad",
    namePlaceholder: "Adınız ve soyadınız",
    subjectLabel: "Konu",
    subjectPlaceholder: "Talebinizin kısa özeti",
    priorityLabel: "Öncelik",
    messageLabel: "Mesaj",
    messagePlaceholder: "Sorunuzu veya yaşadığınız sorunu detaylıca yazın...",
    submitTicket: "Talep Oluştur",
    submitting: "Gönderiliyor...",
    replyPlaceholder: "Yanıtınızı yazın...",
    sendReply: "Gönder",
    sending: "Gönderiliyor...",
    loadingSession: "Destek oturumu kontrol ediliyor...",
    poweredBy: "A-Destek altyapısı",
    closeAria: "Kapat",
    openAria: "Desteği aç",
    errSubmit: "Talep oluşturulamadı.",
    errReply: "Yanıt gönderilemedi.",
    agentTyping: "yazıyor...",
    supportAgentFallback: "Destek ekibi",
    attachFile: "Dosya Ekle",
    uploadingFile: "Yükleniyor...",
    errUpload: "Dosya yüklenemedi.",
    ticketClosedTitle: "Bu destek talebi kapatılmıştır",
    ticketClosedDesc:
      "Konuşma sonlandırıldı. Başka bir konuda desteğe ihtiyacınız varsa yeni talep oluşturabilirsiniz.",
    ticketTimedOutTitle: "Talep zaman aşımına uğradı",
    ticketTimedOutDesc:
      "5 dakika boyunca mesaj gönderilmediği için bu talep otomatik olarak kapatıldı.",
    openNewTicketCta: "Yeni Talep Oluştur",
    ipBannedTitle: "Destek erişimi kısıtlandı",
    ipBannedDesc:
      "IP adresiniz güvenlik politikaları kapsamında destek sistemine erişimden men edilmiştir.",
    saveTicketIdHint: "Destek takibi için Ticket ID'nizi kaydetmeyi unutmayın.",
    ticketIdLabel: "Ticket ID",
    copyId: "Kopyala",
    copiedId: "Kopyalandı",
    countdownWarningPrefix: "Hareketsizlik nedeniyle talebiniz",
    countdownWarningSuffix: "içinde otomatik kapanacaktır.",
    priorities: {
      low: "Düşük",
      normal: "Normal",
      high: "Yüksek",
      urgent: "Acil",
    },
    statuses: {
      open: "Açık",
      in_progress: "İşlemde",
      waiting_customer: "Yanıt Bekliyor",
      resolved: "Çözüldü",
      closed: "Kapalı",
    },
  },
  en: {
    defaultTitle: "Support",
    defaultGreeting:
      "Submit a ticket and our support team will respond shortly.",
    emailLabel: "Email Address",
    emailPlaceholder: "you@company.com",
    nameLabel: "Full Name",
    namePlaceholder: "Your name",
    subjectLabel: "Subject",
    subjectPlaceholder: "Brief summary of your request",
    priorityLabel: "Priority",
    messageLabel: "Message",
    messagePlaceholder: "Describe your question or issue in detail...",
    submitTicket: "Submit Ticket",
    submitting: "Submitting...",
    replyPlaceholder: "Write your message...",
    sendReply: "Send",
    sending: "Sending...",
    loadingSession: "Checking support session...",
    poweredBy: "Powered by A-Destek",
    closeAria: "Close",
    openAria: "Open support",
    errSubmit: "Failed to submit ticket.",
    errReply: "Failed to send reply.",
    agentTyping: "is typing...",
    supportAgentFallback: "Support agent",
    attachFile: "Attach File",
    uploadingFile: "Uploading...",
    errUpload: "File upload failed.",
    ticketClosedTitle: "This support ticket has been closed",
    ticketClosedDesc:
      "This conversation has ended. Open a new ticket if you need further assistance.",
    ticketTimedOutTitle: "Ticket timed out",
    ticketTimedOutDesc:
      "This ticket was automatically closed after 5 minutes of inactivity.",
    openNewTicketCta: "Create New Ticket",
    ipBannedTitle: "Support access restricted",
    ipBannedDesc:
      "Your IP address has been restricted from accessing this support channel.",
    saveTicketIdHint: "Remember to save your Ticket ID for future reference.",
    ticketIdLabel: "Ticket ID",
    copyId: "Copy",
    copiedId: "Copied",
    countdownWarningPrefix: "Due to inactivity, your ticket will close in",
    countdownWarningSuffix: "automatically.",
    priorities: {
      low: "Low",
      normal: "Normal",
      high: "High",
      urgent: "Urgent",
    },
    statuses: {
      open: "Open",
      in_progress: "In Progress",
      waiting_customer: "Waiting",
      resolved: "Resolved",
      closed: "Closed",
    },
  },
};

export function normalizeLocale(
  value: string | null | undefined
): WidgetLocale | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  if (v === "tr" || v.startsWith("tr-")) return "tr";
  if (v === "en" || v.startsWith("en-")) return "en";
  return null;
}
