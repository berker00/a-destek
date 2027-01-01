"use strict";(()=>{var C=Object.defineProperty;var A=(r,c,e)=>c in r?C(r,c,{enumerable:!0,configurable:!0,writable:!0,value:e}):r[c]=e;var l=(r,c,e)=>A(r,typeof c!="symbol"?c+"":c,e);var $={tr:{defaultTitle:"Destek",defaultGreeting:"Destek talebinizi iletin, ekibimiz en k\u0131sa s\xFCrede yan\u0131tlas\u0131n.",emailLabel:"E-posta Adresi",emailPlaceholder:"ornek@sirket.com",nameLabel:"Ad Soyad",namePlaceholder:"Ad\u0131n\u0131z ve soyad\u0131n\u0131z",subjectLabel:"Konu",subjectPlaceholder:"Talebinizin k\u0131sa \xF6zeti",priorityLabel:"\xD6ncelik",messageLabel:"Mesaj",messagePlaceholder:"Sorunuzu veya ya\u015Fad\u0131\u011F\u0131n\u0131z sorunu detayl\u0131ca yaz\u0131n...",submitTicket:"Talep Olu\u015Ftur",submitting:"G\xF6nderiliyor...",replyPlaceholder:"Yan\u0131t\u0131n\u0131z\u0131 yaz\u0131n...",sendReply:"G\xF6nder",sending:"G\xF6nderiliyor...",loadingSession:"Destek oturumu kontrol ediliyor...",poweredBy:"A-Destek altyap\u0131s\u0131",closeAria:"Kapat",openAria:"Deste\u011Fi a\xE7",errSubmit:"Talep olu\u015Fturulamad\u0131.",errReply:"Yan\u0131t g\xF6nderilemedi.",agentTyping:"yaz\u0131yor...",supportAgentFallback:"Destek ekibi",attachFile:"Dosya Ekle",uploadingFile:"Y\xFCkleniyor...",errUpload:"Dosya y\xFCklenemedi.",ticketClosedTitle:"Bu destek talebi kapat\u0131lm\u0131\u015Ft\u0131r",ticketClosedDesc:"Konu\u015Fma sonland\u0131r\u0131ld\u0131. Ba\u015Fka bir konuda deste\u011Fe ihtiyac\u0131n\u0131z varsa yeni talep olu\u015Fturabilirsiniz.",ticketTimedOutTitle:"Talep zaman a\u015F\u0131m\u0131na u\u011Frad\u0131",ticketTimedOutDesc:"5 dakika boyunca mesaj g\xF6nderilmedi\u011Fi i\xE7in bu talep otomatik olarak kapat\u0131ld\u0131.",openNewTicketCta:"Yeni Talep Olu\u015Ftur",ipBannedTitle:"Destek eri\u015Fimi k\u0131s\u0131tland\u0131",ipBannedDesc:"IP adresiniz g\xFCvenlik politikalar\u0131 kapsam\u0131nda destek sistemine eri\u015Fimden men edilmi\u015Ftir.",saveTicketIdHint:"Destek takibi i\xE7in Ticket ID'nizi kaydetmeyi unutmay\u0131n.",ticketIdLabel:"Ticket ID",copyId:"Kopyala",copiedId:"Kopyaland\u0131",countdownWarningPrefix:"Hareketsizlik nedeniyle talebiniz",countdownWarningSuffix:"i\xE7inde otomatik kapanacakt\u0131r.",priorities:{low:"D\xFC\u015F\xFCk",normal:"Normal",high:"Y\xFCksek",urgent:"Acil"},statuses:{open:"A\xE7\u0131k",in_progress:"\u0130\u015Flemde",waiting_customer:"Yan\u0131t Bekliyor",resolved:"\xC7\xF6z\xFCld\xFC",closed:"Kapal\u0131"}},en:{defaultTitle:"Support",defaultGreeting:"Submit a ticket and our support team will respond shortly.",emailLabel:"Email Address",emailPlaceholder:"you@company.com",nameLabel:"Full Name",namePlaceholder:"Your name",subjectLabel:"Subject",subjectPlaceholder:"Brief summary of your request",priorityLabel:"Priority",messageLabel:"Message",messagePlaceholder:"Describe your question or issue in detail...",submitTicket:"Submit Ticket",submitting:"Submitting...",replyPlaceholder:"Write your message...",sendReply:"Send",sending:"Sending...",loadingSession:"Checking support session...",poweredBy:"Powered by A-Destek",closeAria:"Close",openAria:"Open support",errSubmit:"Failed to submit ticket.",errReply:"Failed to send reply.",agentTyping:"is typing...",supportAgentFallback:"Support agent",attachFile:"Attach File",uploadingFile:"Uploading...",errUpload:"File upload failed.",ticketClosedTitle:"This support ticket has been closed",ticketClosedDesc:"This conversation has ended. Open a new ticket if you need further assistance.",ticketTimedOutTitle:"Ticket timed out",ticketTimedOutDesc:"This ticket was automatically closed after 5 minutes of inactivity.",openNewTicketCta:"Create New Ticket",ipBannedTitle:"Support access restricted",ipBannedDesc:"Your IP address has been restricted from accessing this support channel.",saveTicketIdHint:"Remember to save your Ticket ID for future reference.",ticketIdLabel:"Ticket ID",copyId:"Copy",copiedId:"Copied",countdownWarningPrefix:"Due to inactivity, your ticket will close in",countdownWarningSuffix:"automatically.",priorities:{low:"Low",normal:"Normal",high:"High",urgent:"Urgent"},statuses:{open:"Open",in_progress:"In Progress",waiting_customer:"Waiting",resolved:"Resolved",closed:"Closed"}}};function x(r){if(!r)return null;let c=r.trim().toLowerCase();return c==="tr"||c.startsWith("tr-")?"tr":c==="en"||c.startsWith("en-")?"en":null}var g={messageSquare:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',close:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',arrowLeft:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>',plus:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>',send:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',inbox:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',shield:'<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg>',paperclip:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',fileText:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>',download:'<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',eye:'<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>',archive:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/></svg>',ban:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>',copy:'<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',check:'<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',clock:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',bot:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg>'},M=`
:host {
  all: initial;
  font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  color: #09090b;
  -webkit-text-size-adjust: 100%;
  touch-action: manipulation;
  --bg: #ffffff;
  --bg-subtle: #fafafa;
  --bg-muted: #f4f4f5;
  --ink: #09090b;
  --ink-muted: #71717a;
  --border: #e4e4e7;
  --border-strong: #d4d4d8;
}

* { box-sizing: border-box; }

.ad-launcher {
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 2147483000;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 16px;
  border-radius: 6px;
  border: 1px solid #09090b;
  background: #09090b;
  color: #ffffff;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: -0.01em;
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
  transition: background 0.15s ease, transform 0.15s ease;
}
.ad-launcher.left { right: auto; left: 20px; }
.ad-launcher:hover { background: #27272a; }

.ad-panel {
  position: fixed;
  bottom: 76px;
  right: 20px;
  z-index: 2147483001;
  width: 380px;
  max-width: calc(100vw - 32px);
  height: 540px;
  max-height: calc(100vh - 108px);
  display: flex;
  flex-direction: column;
  background: var(--bg);
  border: 1px solid #27272a;
  border-radius: 6px;
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.18);
  overflow: hidden;
}
.ad-panel.left { right: auto; left: 20px; }
.ad-panel.inline {
  position: relative;
  bottom: auto;
  right: auto;
  left: auto;
  width: 100%;
  max-width: 100%;
  height: 580px;
  max-height: none;
  box-shadow: none;
  border: 1px solid var(--border-strong);
}

.ad-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  background: #09090b;
  color: #ffffff;
  border-bottom: 1px solid #27272a;
}
.ad-header-title {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.ad-header-sub {
  font-size: 11px;
  color: #a1a1aa;
  margin-top: 2px;
}
.ad-header-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ad-lang-switch {
  display: inline-flex;
  border: 1px solid #27272a;
  border-radius: 4px;
  overflow: hidden;
}
.ad-lang-btn {
  padding: 4px 7px;
  border: none;
  background: transparent;
  color: #a1a1aa;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  cursor: pointer;
}
.ad-lang-btn.active {
  background: #ffffff;
  color: #09090b;
}
.ad-lang-btn:hover:not(.active) {
  color: #ffffff;
}
.ad-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 4px;
  border: 1px solid #27272a;
  background: transparent;
  color: #e4e4e7;
  cursor: pointer;
}
.ad-icon-btn:hover { background: #27272a; color: #ffffff; }

.ad-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-bottom: 1px solid var(--border);
  background: var(--bg-subtle);
}
.ad-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 12px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--ink-muted);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.ad-tab.active {
  color: var(--ink);
  border-bottom-color: #09090b;
  background: var(--bg);
}

.ad-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px;
  background: var(--bg);
}

.ad-thread-shell {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg);
}
.ad-thread-head {
  flex-shrink: 0;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-subtle);
}
.ad-thread-hint {
  margin-top: 5px;
  font-size: 11px;
  color: #52525b;
  line-height: 1.35;
}
.ad-ticket-id-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ad-ticket-id-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  font-weight: 600;
  color: #09090b;
  letter-spacing: 0.03em;
}
.ad-copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border: 1px solid var(--border-strong);
  border-radius: 3px;
  background: #ffffff;
  color: #3f3f46;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  cursor: pointer;
}
.ad-copy-btn:hover {
  border-color: #09090b;
  color: #09090b;
}
.ad-countdown-banner {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px;
  border-top: 1px solid #27272a;
  background: #09090b;
  color: #ffffff;
  font-size: 11px;
  line-height: 1.35;
}
.ad-countdown-timer {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-weight: 700;
  padding: 1px 5px;
  border: 1px solid #52525b;
  border-radius: 3px;
  background: #18181b;
}
.ad-messages-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 12px 10px;
  background: #fafafa;
}
#ad-messages-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ad-reply-dock {
  flex-shrink: 0;
  padding: 10px 14px 12px;
  border-top: 1px solid var(--border);
  background: #ffffff;
}
.ad-reply-dock .ad-textarea {
  min-height: 58px;
  max-height: 110px;
}
.ad-banned-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 10px;
  padding: 40px 20px;
  color: #27272a;
}
.ad-banned-title {
  font-size: 14px;
  font-weight: 600;
  color: #09090b;
}
.ad-banned-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: #52525b;
}

.ad-field { margin-bottom: 12px; }
.ad-label {
  display: block;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #52525b;
  margin-bottom: 5px;
}
.ad-input, .ad-textarea, .ad-select {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  background: #ffffff;
  color: var(--ink);
  font-family: inherit;
  font-size: 14px;
  touch-action: manipulation;
}
@media (max-width: 1024px), (pointer: coarse), (hover: none) {
  .ad-input, .ad-textarea, .ad-select {
    font-size: 16px;
    line-height: 1.4;
  }
}
@media (max-width: 640px) {
  .ad-panel:not(.inline) {
    right: 12px;
    left: 12px;
    bottom: 72px;
    width: auto;
    max-width: none;
    height: min(540px, calc(100dvh - 92px));
    max-height: calc(100dvh - 92px);
  }
}
.ad-select {
  appearance: none;
  -webkit-appearance: none;
  padding-right: 30px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%2352525b' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  cursor: pointer;
}
.ad-closed-box {
  margin-top: 14px;
  padding: 14px;
  border: 1px solid #27272a;
  border-radius: 4px;
  background: #f4f4f5;
  color: #09090b;
}
.ad-closed-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
}
.ad-closed-desc {
  margin: 6px 0 10px;
  font-size: 11px;
  line-height: 1.5;
  color: #52525b;
}
.ad-input:focus, .ad-textarea:focus, .ad-select:focus {
  outline: none;
  border-color: #09090b;
}
.ad-textarea { resize: vertical; min-height: 92px; }

.ad-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 9px 14px;
  border: 1px solid #09090b;
  border-radius: 4px;
  background: #09090b;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.ad-btn:hover { background: #27272a; }
.ad-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.ad-btn-ghost {
  background: #ffffff;
  color: #09090b;
  border-color: var(--border-strong);
}
.ad-btn-ghost:hover { background: var(--bg-muted); }

.ad-alert {
  padding: 8px 10px;
  border: 1px solid #09090b;
  background: var(--bg-muted);
  color: #09090b;
  font-size: 12px;
  border-radius: 4px;
  margin-bottom: 12px;
}

.ad-ticket-card {
  width: 100%;
  text-align: left;
  padding: 12px;
  margin-bottom: 8px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: #ffffff;
  cursor: pointer;
}
.ad-ticket-card:hover { border-color: #09090b; background: var(--bg-subtle); }
.ad-ticket-meta {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--ink-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.ad-ticket-subject {
  margin-top: 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink);
}
.ad-badge {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 3px;
  border: 1px solid #27272a;
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.ad-msg {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: fit-content;
  min-width: 110px;
  max-width: 86%;
  padding: 8px 11px;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.45;
  word-break: break-word;
}
.ad-msg.customer {
  align-self: flex-end;
  background: #09090b;
  color: #ffffff;
}
.ad-msg.agent {
  align-self: flex-start;
  background: #ffffff;
  border: 1px solid var(--border);
  color: var(--ink);
}
.ad-msg.bot {
  align-self: flex-start;
  background: #f4f4f5;
  border: 1px solid #d4d4d8;
  color: var(--ink);
}
.ad-bot-sender {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 600;
  color: #09090b;
}
.ad-bot-pill {
  display: inline-block;
  padding: 1px 4px;
  border-radius: 3px;
  background: #09090b;
  color: #ffffff;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.05em;
}
.ad-msg.system {
  align-self: stretch;
  width: 100%;
  max-width: 100%;
  background: var(--bg-muted);
  border: 1px dashed var(--border-strong);
  color: #52525b;
  font-size: 11px;
  text-align: center;
}
.ad-msg-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 10px;
  opacity: 0.72;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.ad-msg-body {
  white-space: pre-wrap;
  word-break: break-word;
}

.ad-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 14px;
  border-top: 1px solid var(--border);
  background: var(--bg-subtle);
  font-size: 10px;
  color: var(--ink-muted);
}
.ad-footer-version {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  color: #71717a;
}
.ad-footer-powered {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 9.5px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #71717a;
}
.ad-powered-logo {
  height: 17px;
  width: auto;
  object-fit: contain;
  display: inline-block;
  flex-shrink: 0;
}
.ad-empty {
  text-align: center;
  padding: 28px 12px;
  color: var(--ink-muted);
  font-size: 12px;
}

.ad-typing-bar {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  margin-top: 4px;
  margin-bottom: 4px;
  border: 1px dashed #a1a1aa;
  border-radius: 4px;
  background: #fafafa;
  color: #27272a;
  font-size: 11px;
  font-weight: 500;
}
.ad-dots {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.ad-dots span {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #09090b;
  animation: ad-pulse 1.2s infinite ease-in-out;
}
.ad-dots span:nth-child(2) { animation-delay: 0.2s; }
.ad-dots span:nth-child(3) { animation-delay: 0.4s; }
@keyframes ad-pulse {
  0%, 80%, 100% { opacity: 0.2; transform: scale(0.85); }
  40% { opacity: 1; transform: scale(1); }
}

.ad-upload-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.ad-upload-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  background: #ffffff;
  color: var(--ink);
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
}
.ad-upload-btn:hover { border-color: #09090b; background: var(--bg-muted); }
.ad-upload-hint {
  font-size: 10px;
  color: var(--ink-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.ad-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.ad-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  background: var(--bg-subtle);
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--ink);
}
.ad-chip button {
  border: none;
  background: transparent;
  color: var(--ink-muted);
  cursor: pointer;
  padding: 0;
  display: inline-flex;
}
.ad-chip button:hover { color: #09090b; }

.ad-attachments {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}
.ad-att-card {
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.08);
}
.ad-msg.agent .ad-att-card {
  border-color: var(--border-strong);
  background: #ffffff;
}
.ad-att-img-btn {
  display: block;
  width: 100%;
  padding: 0;
  border: none;
  background: transparent;
  cursor: zoom-in;
}
.ad-att-img {
  display: block;
  width: 100%;
  max-height: 150px;
  object-fit: cover;
  border-bottom: 1px solid rgba(128, 128, 128, 0.2);
}
.ad-att-link {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: inherit;
  text-decoration: none;
}
.ad-att-link:hover { text-decoration: underline; }
.ad-att-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ad-lightbox {
  position: fixed;
  inset: 0;
  z-index: 2147483600;
  display: flex;
  flex-direction: column;
  background: rgba(9, 9, 11, 0.92);
}
.ad-lightbox-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 18px;
  background: #09090b;
  border-bottom: 1px solid #27272a;
  color: #ffffff;
}
.ad-lightbox-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}
.ad-lightbox-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ad-lightbox-dl {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid #3f3f46;
  border-radius: 4px;
  background: #18181b;
  color: #ffffff;
  font-size: 11px;
  font-weight: 500;
  text-decoration: none;
}
.ad-lightbox-dl:hover { border-color: #a1a1aa; }
.ad-lightbox-stage {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  overflow: auto;
}
.ad-att-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.ad-att-inspect-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  padding: 0;
  text-align: left;
}
.ad-att-inspect-btn:hover { text-decoration: underline; }
.ad-att-dl-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  border: 1px solid rgba(128, 128, 128, 0.35);
  border-radius: 3px;
  color: inherit;
  text-decoration: none;
}
.ad-att-dl-icon:hover { border-color: currentColor; }
.ad-lightbox-stage img {
  max-width: 90vw;
  max-height: 82vh;
  object-fit: contain;
  border: 1px solid #27272a;
  border-radius: 4px;
  background: #18181b;
}
.ad-lightbox-pdf {
  width: 90vw;
  max-width: 960px;
  height: 82vh;
  border: 1px solid #27272a;
  border-radius: 4px;
  background: #ffffff;
}
.ad-lightbox-box {
  width: 90vw;
  max-width: 900px;
  max-height: 82vh;
  overflow: auto;
  border: 1px solid #27272a;
  border-radius: 4px;
  background: #ffffff;
  color: #09090b;
}
.ad-lightbox-pre {
  margin: 0;
  padding: 20px;
  background: #18181b;
  color: #f4f4f5;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
}
.ad-lightbox-doc {
  padding: 24px 28px;
  font-size: 13px;
  line-height: 1.65;
}
.ad-lightbox-doc p { margin: 0 0 12px; }
.ad-lightbox-table {
  width: 100%;
  border-collapse: collapse;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
}
.ad-lightbox-table th {
  position: sticky;
  top: 0;
  background: #09090b;
  color: #ffffff;
  padding: 8px 10px;
  text-align: left;
  border-bottom: 1px solid #27272a;
}
.ad-lightbox-table td {
  padding: 7px 10px;
  border-bottom: 1px solid #f4f4f5;
  border-right: 1px solid #f4f4f5;
}
`;function T(r){return r<1024?`${r} B`:r<1024*1024?`${(r/1024).toFixed(1)} KB`:`${(r/(1024*1024)).toFixed(2)} MB`}function I(r){return["png","jpg","jpeg","webp","gif"].includes(r.toLowerCase())}var E=new Set(["Support","Destek"]),z=new Set(["Submit a ticket and our support team will respond shortly.","Destek talebinizi iletin, ekibimiz en k\u0131sa s\xFCrede yan\u0131tlas\u0131n."]);function i(r){return r.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}var S=class extends HTMLElement{constructor(){super();l(this,"shadow");l(this,"config",null);l(this,"locale","tr");l(this,"userLockedLocale",!1);l(this,"remote",{name:"A-Destek",widgetPosition:"bottom-right",widgetLocale:"tr",widgetTitle:"Destek",widgetGreeting:"Destek talebinizi iletin, ekibimiz en k\u0131sa s\xFCrede yan\u0131tlas\u0131n.",hideBranding:!1,customCss:null,liveTypingPreview:!1,ipBanned:!1,inactivityTimeoutMinutes:5,fileSharing:{enabled:!1,maxFileSizeMb:5,allowedExtensions:[]}});l(this,"isOpen",!1);l(this,"checkingSession",!1);l(this,"ipBanned",!1);l(this,"email","");l(this,"customerName","");l(this,"activeTicket",null);l(this,"activeMessages",[]);l(this,"agentTypingName",null);l(this,"ticketStream",null);l(this,"pendingAttachments",[]);l(this,"uploading",!1);l(this,"lightbox",null);l(this,"notice",null);l(this,"busy",!1);l(this,"copiedTicketId",!1);l(this,"serverClockOffsetMs",0);l(this,"countdownTimer",null);l(this,"timeoutRecheckScheduled",!1);l(this,"sessionId");l(this,"typingTimer",null);l(this,"lastTypingSentAt",0);this.shadow=this.attachShadow({mode:"open"}),this.sessionId=typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`ad_${Date.now()}_${Math.random().toString(36).slice(2,10)}`}configure(e){if(this.config=e,e.locale)this.locale=e.locale,this.userLockedLocale=!0;else try{let t=x(window.localStorage.getItem("adestek_widget_locale"));t&&(this.locale=t,this.userLockedLocale=!0)}catch{}e.customer?.email&&(this.email=e.customer.email),e.customer?.name&&(this.customerName=e.customer.name),e.mode==="inline"?(this.isOpen=!0,this.bootstrapSession()):this.fetchRemoteConfig(),this.render()}setLocale(e){this.locale=e,this.userLockedLocale=!0;try{window.localStorage.setItem("adestek_widget_locale",e)}catch{}this.render()}open(){this.isOpen=!0,this.render(),this.bootstrapSession()}disconnectedCallback(){this.disconnectTicketStream(),this.stopCountdownTimer()}close(){this.config?.mode!=="inline"&&(this.clearLiveTyping(this.activeTicket?.id??null),this.disconnectTicketStream(),this.stopCountdownTimer(),this.isOpen=!1,this.render())}syncServerClock(e){if(!e)return;let t=Date.parse(e);Number.isNaN(t)||(this.serverClockOffsetMs=t-Date.now())}stopCountdownTimer(){this.countdownTimer&&(clearInterval(this.countdownTimer),this.countdownTimer=null),this.timeoutRecheckScheduled=!1}getRemainingInactivitySeconds(){if(!this.activeTicket||this.activeTicket.status==="closed"||this.activeTicket.status==="resolved")return null;let e=this.activeTicket.lastCustomerActivityAt??this.activeTicket.updatedAt,t=Date.parse(e);if(Number.isNaN(t))return null;let n=(this.remote.inactivityTimeoutMinutes??5)*60*1e3,a=Date.now()+this.serverClockOffsetMs,o=t+n-a;return Math.max(0,Math.ceil(o/1e3))}renderCountdownMarkup(){let e=this.getRemainingInactivitySeconds();if(e===null||e>60)return"";let t=String(Math.floor(e/60)).padStart(2,"0"),n=String(e%60).padStart(2,"0"),a=this.t();return`
      <div class="ad-countdown-banner">
        ${g.clock}
        <span>${i(a.countdownWarningPrefix)} <span class="ad-countdown-timer">${t}:${n}</span> ${i(a.countdownWarningSuffix)}</span>
      </div>
    `}updateCountdownSlot(){let e=this.shadow.querySelector("#ad-countdown-slot");if(!e)return;let t=this.renderCountdownMarkup();e.innerHTML!==t&&(e.innerHTML=t),this.getRemainingInactivitySeconds()===0&&!this.timeoutRecheckScheduled&&this.activeTicket&&(this.timeoutRecheckScheduled=!0,setTimeout(()=>{this.activeTicket&&this.activeTicket.status!=="closed"&&this.activeTicket.status!=="resolved"&&this.loadActiveIpTicket().then(()=>{this.activeTicket||this.render()})},3500))}startCountdownTimer(){this.stopCountdownTimer(),!(!this.activeTicket||this.activeTicket.status==="closed"||this.activeTicket.status==="resolved")&&(this.updateCountdownSlot(),this.countdownTimer=setInterval(()=>{this.updateCountdownSlot()},1e3))}t(){return $[this.locale]}async bootstrapSession(){this.checkingSession=!0,this.notice=null,this.render(),await this.fetchRemoteConfig(),this.ipBanned||await this.loadActiveIpTicket(),this.checkingSession=!1,this.render(),this.scrollMessagesToBottom(),this.focusReplyBox()}disconnectTicketStream(){this.ticketStream&&(this.ticketStream.close(),this.ticketStream=null),this.agentTypingName=null}connectTicketStream(e){if(this.disconnectTicketStream(),!this.config)return;let t=new URLSearchParams({apiKey:this.config.projectKey}),n=`${this.config.apiUrl.replace(/\/$/,"")}/v1/public/tickets/${encodeURIComponent(e)}/stream?${t.toString()}`,a=new EventSource(n);this.ticketStream=a,a.onmessage=o=>{try{let d=JSON.parse(o.data);if(d.type==="agent_typing")this.agentTypingName=d.isTyping?d.agentName:null,this.patchLiveThreadDom(!0);else if(d.type==="new_message")this.activeMessages.some(s=>s.id===d.message.id)||(this.activeMessages=[...this.activeMessages,d.message]),d.message.senderType==="agent"&&(this.agentTypingName=null),this.patchLiveThreadDom(!0);else if(d.type==="ticket_status"&&this.activeTicket){let p=this.activeTicket.status==="closed"||this.activeTicket.status==="resolved",s=d.status==="closed"||d.status==="resolved";this.activeTicket={...this.activeTicket,status:d.status,closedReason:d.reason??this.activeTicket.closedReason??null},p!==s?(this.agentTypingName=null,s&&(this.disconnectTicketStream(),this.stopCountdownTimer()),this.render(),this.scrollMessagesToBottom()):this.patchLiveThreadDom(!1)}}catch{}}}scrollMessagesToBottom(){requestAnimationFrame(()=>{let e=this.shadow.querySelector(".ad-messages-scroll");e&&(e.scrollTop=e.scrollHeight)})}focusReplyBox(){typeof window<"u"&&window.matchMedia?.("(pointer: coarse)").matches||requestAnimationFrame(()=>{this.shadow.querySelector('form[data-form="reply"] textarea[name="body"]')?.focus({preventScroll:!0})})}pushLiveTyping(e,t=!1){if(!this.config||!this.remote.liveTypingPreview||this.ipBanned)return;let n=()=>{if(!this.config)return;this.lastTypingSentAt=Date.now();let o=`${this.config.apiUrl.replace(/\/$/,"")}/v1/public/live-typing`;fetch(o,{method:"POST",keepalive:!e.isTyping,headers:{"Content-Type":"application/json","X-ADestek-Key":this.config.projectKey},body:JSON.stringify({sessionId:this.sessionId,...e})}).catch(()=>{})};if(this.typingTimer&&(clearTimeout(this.typingTimer),this.typingTimer=null),t||!e.isTyping){n();return}let a=Date.now()-this.lastTypingSentAt;a>=90?n():this.typingTimer=setTimeout(n,90-a)}clearLiveTyping(e){this.pushLiveTyping({ticketId:e,draftText:"",isTyping:!1},!0)}async api(e,t){if(!this.config)throw new Error("Widget not configured.");let n=`${this.config.apiUrl.replace(/\/$/,"")}${e}`,a=await fetch(n,{...t,headers:{"Content-Type":"application/json","X-ADestek-Key":this.config.projectKey,...t?.headers??{}}}),o=await a.json().catch(()=>({}));if(a.status===403&&o.error==="IP_BANNED")throw this.ipBanned=!0,this.disconnectTicketStream(),this.render(),new Error(this.t().ipBannedDesc);if(!a.ok){let d=new Error(o.message??`Request failed (${a.status})`);throw d.code=o.error,d}return o}async fetchRemoteConfig(){try{let e=await this.api("/v1/public/config");this.remote=e.project,this.ipBanned=!!e.project.ipBanned;let t=x(e.project.widgetLocale);!this.userLockedLocale&&t&&(this.locale=t)}catch{}}async loadActiveIpTicket(){try{let e=await this.api("/v1/public/active-ticket");this.syncServerClock(e.serverNow),typeof e.inactivityTimeoutMinutes=="number"&&(this.remote.inactivityTimeoutMinutes=e.inactivityTimeoutMinutes),e.ticket?(this.activeTicket=e.ticket,this.activeMessages=e.messages,e.ticket.customerEmail&&(this.email=e.ticket.customerEmail),e.ticket.customerName&&(this.customerName=e.ticket.customerName),this.connectTicketStream(e.ticket.id),this.startCountdownTimer()):(this.activeTicket=null,this.activeMessages=[],this.disconnectTicketStream(),this.stopCountdownTimer())}catch{}}getPublicAttachmentUrl(e,t=!1){if(!this.config)return"#";let n=new URLSearchParams({apiKey:this.config.projectKey});return t&&n.set("download","1"),`${this.config.apiUrl.replace(/\/$/,"")}/v1/public/attachments/${encodeURIComponent(e)}?${n.toString()}`}async uploadFile(e){if(this.config){this.uploading=!0,this.notice=null,this.renderUploadArea();try{let t=new FormData;t.append("file",e);let n=`${this.config.apiUrl.replace(/\/$/,"")}/v1/public/uploads`,a=await fetch(n,{method:"POST",headers:{"X-ADestek-Key":this.config.projectKey},body:t}),o=await a.json().catch(()=>({}));if(a.status===403&&o.error==="IP_BANNED"){this.ipBanned=!0,this.render();return}if(!a.ok)throw new Error(o.message??this.t().errUpload);let d=o.attachment;this.pendingAttachments=[...this.pendingAttachments,d]}catch(t){this.notice=t instanceof Error?t.message:this.t().errUpload}finally{this.uploading=!1,this.renderUploadArea()}}}renderPendingChipsMarkup(){return this.pendingAttachments.length===0?"":`
      <div class="ad-chips">
        ${this.pendingAttachments.map(e=>`
          <span class="ad-chip">
            ${g.paperclip}
            <span>${i(e.originalName)}</span>
            <button type="button" data-remove-att="${i(e.id)}" aria-label="Remove">${g.close}</button>
          </span>
        `).join("")}
      </div>
    `}renderUploadControlsMarkup(){let e=this.remote.fileSharing;if(!e||!e.enabled)return"";let t=this.t(),n=e.allowedExtensions.map(a=>`.${a}`).join(",");return`
      <div class="ad-upload-row">
        <input type="file" data-file-input style="display:none;" accept="${i(n)}" />
        <button type="button" class="ad-upload-btn" data-action="pick-file" ${this.uploading||this.pendingAttachments.length>=5?"disabled":""}>
          ${g.paperclip} ${i(this.uploading?t.uploadingFile:t.attachFile)}
        </button>
        <span class="ad-upload-hint">Max ${e.maxFileSizeMb} MB</span>
      </div>
      ${this.renderPendingChipsMarkup()}
    `}renderUploadArea(){let e=this.shadow.querySelector("#ad-notice-slot");e&&(e.innerHTML=this.notice?`<div class="ad-alert">${i(this.notice)}</div>`:"");let t=this.shadow.querySelector("#ad-upload-slot");t&&(t.innerHTML=this.renderUploadControlsMarkup(),this.bindUploadEvents())}async openFileInspector(e){let t=this.getPublicAttachmentUrl(e.id,!1),n=this.getPublicAttachmentUrl(e.id,!0);this.lightbox={id:e.id,previewUrl:t,downloadUrl:n,name:e.originalName,extension:e.extension,size:T(e.sizeBytes),loading:!0,error:null,inspection:null},this.renderLightboxOverlay();try{let a=await this.api(`/v1/public/attachments/${encodeURIComponent(e.id)}/inspect`);this.lightbox&&this.lightbox.id===e.id&&(this.lightbox={...this.lightbox,loading:!1,inspection:a.inspection},this.renderLightboxOverlay())}catch(a){this.lightbox&&this.lightbox.id===e.id&&(this.lightbox={...this.lightbox,loading:!1,error:a instanceof Error?a.message:"Inspection failed."},this.renderLightboxOverlay())}}closeLightbox(){this.lightbox=null,this.renderLightboxOverlay()}renderLightboxBodyMarkup(){let e=this.lightbox;if(!e)return"";if(e.loading){let n=this.locale==="tr"?"Dosya g\xFCvenli bi\xE7imde inceleniyor...":"Inspecting file safely...";return`<div style="color:#d4d4d8;font-family:monospace;font-size:12px;">${i(n)}</div>`}if(e.error)return`<div style="color:#f4f4f5;font-size:12px;">${i(e.error)}</div>`;let t=e.inspection;if(!t)return"";if(t.kind==="image")return`<img src="${i(e.previewUrl)}" alt="${i(e.name)}" data-stop-prop />`;if(t.kind==="pdf")return`<iframe class="ad-lightbox-pdf" src="${i(e.previewUrl)}" title="${i(e.name)}" data-stop-prop></iframe>`;if(t.kind==="text"||t.kind==="json")return`<div class="ad-lightbox-box" data-stop-prop><pre class="ad-lightbox-pre">${i(t.content)}</pre></div>`;if(t.kind==="document")return`<div class="ad-lightbox-box ad-lightbox-doc" data-stop-prop>${t.paragraphs.length===0?`<p style="color:#71717a;">${this.locale==="tr"?"Belgede metin bulunamad\u0131.":"No readable text found."}</p>`:t.paragraphs.map(a=>`<p>${i(a)}</p>`).join("")}</div>`;if(t.kind==="table"){let n=t.headers.map((o,d)=>`<th>${i(o||`Col ${d+1}`)}</th>`).join(""),a=t.rows.map(o=>`<tr>${o.map(d=>`<td>${i(d)}</td>`).join("")}</tr>`).join("");return`<div class="ad-lightbox-box" data-stop-prop><table class="ad-lightbox-table"><thead><tr>${n}</tr></thead><tbody>${a}</tbody></table></div>`}if(t.kind==="archive"){let n=t.entries.map(d=>`<tr><td>${i(d.name)}</td><td>${d.isDirectory?"DIR":i(T(d.uncompressedSize))}</td></tr>`).join(""),a=this.locale==="tr"?"Ar\u015Fiv Dosyas\u0131":"Archive Entry",o=this.locale==="tr"?"Boyut":"Size";return`<div class="ad-lightbox-box" data-stop-prop><table class="ad-lightbox-table"><thead><tr><th>${a}</th><th>${o}</th></tr></thead><tbody>${n}</tbody></table></div>`}return""}renderLightboxMarkup(){if(!this.lightbox)return"";let e=this.locale==="tr"?"\u0130ndir":"Download";return`
      <div class="ad-lightbox" data-action="lightbox-backdrop">
        <div class="ad-lightbox-bar" data-stop-prop>
          <div class="ad-lightbox-meta">
            <span style="padding:2px 6px;border:1px solid #3f3f46;border-radius:3px;text-transform:uppercase;font-size:10px;">.${i(this.lightbox.extension)}</span>
            <span>${i(this.lightbox.name)}</span>
            <span style="color:#a1a1aa;">${i(this.lightbox.size)}</span>
          </div>
          <div class="ad-lightbox-actions">
            <a class="ad-lightbox-dl" href="${i(this.lightbox.downloadUrl)}">
              ${g.download} ${i(e)}
            </a>
            <button type="button" class="ad-icon-btn" data-action="lightbox-close" aria-label="Close">
              ${g.close}
            </button>
          </div>
        </div>
        <div class="ad-lightbox-stage">
          ${this.renderLightboxBodyMarkup()}
        </div>
      </div>
    `}renderLightboxOverlay(){let e=this.shadow.querySelector("#ad-lightbox-slot");e&&(e.innerHTML=this.renderLightboxMarkup(),this.bindLightboxEvents())}bindLightboxEvents(){this.shadow.querySelector('[data-action="lightbox-backdrop"]')?.addEventListener("click",()=>this.closeLightbox()),this.shadow.querySelectorAll("[data-stop-prop]").forEach(n=>{n.addEventListener("click",a=>a.stopPropagation())}),this.shadow.querySelector('[data-action="lightbox-close"]')?.addEventListener("click",()=>this.closeLightbox())}bindImagePreviewTriggers(){this.shadow.querySelectorAll("[data-inspect-att-id]").forEach(e=>{e.addEventListener("click",()=>{let t=e.getAttribute("data-inspect-att-id");if(t)for(let n of this.activeMessages){let a=n.attachments?.find(o=>o.id===t);if(a){this.openFileInspector(a);return}}})})}renderMessagesMarkup(){let e=this.locale==="tr"?"tr-TR":"en-US";return this.activeMessages.map(t=>{let n=t.attachments&&t.attachments.length>0?`<div class="ad-attachments">${t.attachments.map(s=>{let u=this.getPublicAttachmentUrl(s.id,!1),h=this.getPublicAttachmentUrl(s.id,!0),b=T(s.sizeBytes);return`
                    <div class="ad-att-card">
                      ${I(s.extension)?`<button type="button" class="ad-att-img-btn" data-inspect-att-id="${i(s.id)}"><img class="ad-att-img" src="${i(u)}" alt="${i(s.originalName)}" /></button>`:""}
                      <div class="ad-att-row">
                        <button type="button" class="ad-att-inspect-btn" data-inspect-att-id="${i(s.id)}">
                          ${g.fileText}
                          <span class="ad-att-name">${i(s.originalName)}</span>
                          <span>${i(b)}</span>
                          ${g.eye}
                        </button>
                        <a class="ad-att-dl-icon" href="${i(h)}" aria-label="Download">
                          ${g.download}
                        </a>
                      </div>
                    </div>
                  `}).join("")}</div>`:"",a=t.senderType==="customer"?"customer":t.senderType==="system"?"system":t.senderType==="bot"?"bot":"agent",o=t.senderType==="bot"?`<span class="ad-bot-sender">${g.bot}<span>${i(t.senderName)}</span><span class="ad-bot-pill">BOT</span></span>`:`<span>${i(t.senderName)}</span>`,d=t.senderType==="system"?"":`<div class="ad-msg-head">${o}<span>${i(new Date(t.createdAt).toLocaleString(e))}</span></div>`,p=t.body?`<div class="ad-msg-body">${i(t.body)}</div>`:"";return`<div class="ad-msg ${a}">${d}${p}${n}</div>`}).join("")}renderTypingMarkup(){if(!this.agentTypingName)return"";let e=this.t(),t=this.agentTypingName||e.supportAgentFallback;return`
      <div class="ad-typing-bar">
        <span class="ad-dots"><span></span><span></span><span></span></span>
        <span>${i(t)} ${i(e.agentTyping)}</span>
      </div>
    `}patchLiveThreadDom(e=!1){let t=this.shadow.querySelector("#ad-messages-container");t&&(t.innerHTML=this.renderMessagesMarkup(),this.bindImagePreviewTriggers());let n=this.shadow.querySelector("#ad-agent-typing");n&&(n.innerHTML=this.renderTypingMarkup());let a=this.shadow.querySelector("#ad-ticket-status");if(a&&this.activeTicket){let o=this.t();a.textContent=o.statuses[this.activeTicket.status]??this.activeTicket.status}e&&this.scrollMessagesToBottom()}render(){let e=this.t(),n=(this.config?.position??this.remote.widgetPosition??"bottom-right")==="bottom-left",a=this.config?.mode==="inline",o=E.has(this.remote.widgetTitle)?e.defaultTitle:this.remote.widgetTitle,d=z.has(this.remote.widgetGreeting)?e.defaultGreeting:this.remote.widgetGreeting,p=this.remote.customCss?this.remote.customCss.replace(/<\/\s*style/gi,"").replace(/<\s*script/gi,"").replace(/@import\b[^;]*;?/gi,"").replace(/expression\s*\(/gi,"").replace(/javascript\s*:/gi,""):"",s=p?`<style>${p}</style>`:"",u="";if(this.ipBanned)u=`
        <div class="ad-body">
          <div class="ad-banned-box">
            ${g.ban}
            <div class="ad-banned-title">${i(e.ipBannedTitle)}</div>
            <p class="ad-banned-desc">${i(e.ipBannedDesc)}</p>
          </div>
        </div>
      `;else if(this.checkingSession&&!this.activeTicket)u=`
        <div class="ad-body">
          <div class="ad-empty">${i(e.loadingSession)}</div>
        </div>
      `;else if(this.activeTicket){let f=e.statuses[this.activeTicket.status]??this.activeTicket.status,w=this.activeTicket.status==="closed"||this.activeTicket.status==="resolved",v=this.activeTicket.closedReason==="timeout",m=w?`
          <div class="ad-reply-dock">
            <div class="ad-closed-box" style="margin-top:0;">
              <div class="ad-closed-head">
                ${g.archive}
                <span>${i(v?e.ticketTimedOutTitle:e.ticketClosedTitle)}</span>
              </div>
              <p class="ad-closed-desc">${i(v?e.ticketTimedOutDesc:e.ticketClosedDesc)}</p>
              <button type="button" class="ad-btn" data-action="start-new-ticket">
                ${g.plus} ${i(e.openNewTicketCta)}
              </button>
            </div>
          </div>
        `:`
          <div class="ad-reply-dock">
            <div id="ad-notice-slot">${this.notice?`<div class="ad-alert">${i(this.notice)}</div>`:""}</div>
            <form data-form="reply">
              <div class="ad-field" style="margin-bottom:8px;">
                <textarea name="body" class="ad-textarea" placeholder="${i(e.replyPlaceholder)}"></textarea>
              </div>
              <div id="ad-upload-slot">${this.renderUploadControlsMarkup()}</div>
              <button type="submit" class="ad-btn" ${this.busy?"disabled":""}>
                ${g.send} ${i(this.busy?e.sending:e.sendReply)}
              </button>
            </form>
          </div>
        `,k=this.activeTicket.publicCode??this.activeTicket.id.slice(0,8).toUpperCase();u=`
        <div class="ad-thread-shell">
          <div class="ad-thread-head">
            <div class="ad-ticket-meta">
              <div class="ad-ticket-id-wrap">
                <span class="ad-ticket-id-code">${i(k)}</span>
                <button type="button" class="ad-copy-btn" data-action="copy-ticket-id">
                  ${this.copiedTicketId?g.check:g.copy}
                  <span>${i(this.copiedTicketId?e.copiedId:e.copyId)}</span>
                </button>
              </div>
              <span id="ad-ticket-status" class="ad-badge">${i(f)}</span>
            </div>
            <div class="ad-ticket-subject">${i(this.activeTicket.subject)}</div>
            <div class="ad-thread-hint">${i(e.saveTicketIdHint)}</div>
          </div>
          <div class="ad-messages-scroll">
            <div id="ad-messages-container">${this.renderMessagesMarkup()}</div>
            <div id="ad-agent-typing">${this.renderTypingMarkup()}</div>
          </div>
          <div id="ad-countdown-slot">${this.renderCountdownMarkup()}</div>
          ${m}
        </div>
      `}else u=`
        <div class="ad-body">
          <div id="ad-notice-slot">${this.notice?`<div class="ad-alert">${i(this.notice)}</div>`:""}</div>
          <p style="margin:0 0 14px;font-size:12px;color:#52525b;line-height:1.45;">
            ${i(d)}
          </p>
          <form data-form="create">
            <div class="ad-field">
              <label class="ad-label">${i(e.emailLabel)}</label>
              <input name="email" type="email" required class="ad-input" value="${i(this.email)}" placeholder="${i(e.emailPlaceholder)}" ${this.config?.customer?.email?"readonly":""} />
            </div>
            <div class="ad-field">
              <label class="ad-label">${i(e.nameLabel)}</label>
              <input name="name" type="text" class="ad-input" value="${i(this.customerName)}" placeholder="${i(e.namePlaceholder)}" />
            </div>
            <div class="ad-field">
              <label class="ad-label">${i(e.subjectLabel)}</label>
              <input name="subject" type="text" required minlength="3" class="ad-input" placeholder="${i(e.subjectPlaceholder)}" />
            </div>
            <div class="ad-field">
              <label class="ad-label">${i(e.priorityLabel)}</label>
              <select name="priority" class="ad-select">
                <option value="normal" selected>${i(e.priorities.normal)}</option>
                <option value="low">${i(e.priorities.low)}</option>
                <option value="high">${i(e.priorities.high)}</option>
                <option value="urgent">${i(e.priorities.urgent)}</option>
              </select>
            </div>
            <div class="ad-field">
              <label class="ad-label">${i(e.messageLabel)}</label>
              <textarea name="body" required class="ad-textarea" placeholder="${i(e.messagePlaceholder)}"></textarea>
            </div>
            <div id="ad-upload-slot">${this.renderUploadControlsMarkup()}</div>
            <button type="submit" class="ad-btn" ${this.busy?"disabled":""}>
              ${g.send} ${i(this.busy?e.submitting:e.submitTicket)}
            </button>
          </form>
        </div>
      `;let h=this.isOpen?`
        <div class="ad-panel ${n?"left":""} ${a?"inline":""}">
          <div class="ad-header">
            <div>
              <div class="ad-header-title">${i(o)}</div>
              <div class="ad-header-sub">${i(this.remote.name)}</div>
            </div>
            <div class="ad-header-actions">
              <div class="ad-lang-switch" role="group" aria-label="Language">
                <button type="button" class="ad-lang-btn ${this.locale==="tr"?"active":""}" data-set-locale="tr">TR</button>
                <button type="button" class="ad-lang-btn ${this.locale==="en"?"active":""}" data-set-locale="en">EN</button>
              </div>
              ${a?"":`<button type="button" class="ad-icon-btn" data-action="close" aria-label="${i(e.closeAria)}">${g.close}</button>`}
            </div>
          </div>

          ${u}

          ${this.config?.hideBranding||this.remote.hideBranding?"":`<div class="ad-footer">
                  <span class="ad-footer-version">A-Destek v0.1.0</span>
                  <span class="ad-footer-powered">
                    <span>Powered by</span>
                    ${this.config?`<img class="ad-powered-logo" src="${i(this.config.apiUrl.replace(/\/$/,""))}/brand/atlas-software.png" alt="Atlas Software" />`:"Atlas Software"}
                  </span>
                </div>`}
        </div>
      `:"",b=a?"":`
        <button type="button" class="ad-launcher ${n?"left":""}" data-action="toggle" aria-label="${i(e.openAria)}">
          ${this.isOpen?g.close:g.messageSquare}
          <span>${i(o)}</span>
        </button>
      `;this.shadow.innerHTML=`<style>${M}</style>${s}${h}${b}<div id="ad-lightbox-slot">${this.renderLightboxMarkup()}</div>`,this.bindEvents(),this.activeTicket&&this.scrollMessagesToBottom()}bindEvents(){this.shadow.querySelector('[data-action="toggle"]')?.addEventListener("click",()=>{this.isOpen?this.close():this.open()}),this.shadow.querySelector('[data-action="close"]')?.addEventListener("click",()=>this.close()),this.shadow.querySelector('[data-action="start-new-ticket"]')?.addEventListener("click",()=>{this.disconnectTicketStream(),this.stopCountdownTimer(),this.pendingAttachments=[],this.activeTicket=null,this.activeMessages=[],this.notice=null,this.render()});let a=this.shadow.querySelector('[data-action="copy-ticket-id"]');a?.addEventListener("click",()=>{let p=this.activeTicket?.publicCode??this.activeTicket?.id.slice(0,8).toUpperCase();p&&(navigator.clipboard?.writeText(p).catch(()=>{}),this.copiedTicketId=!0,a.innerHTML=`${g.check}<span>${i(this.t().copiedId)}</span>`,setTimeout(()=>{this.copiedTicketId=!1;let s=this.shadow.querySelector('[data-action="copy-ticket-id"]');s&&(s.innerHTML=`${g.copy}<span>${i(this.t().copyId)}</span>`)},1800))}),this.bindUploadEvents(),this.bindImagePreviewTriggers(),this.bindLightboxEvents(),this.shadow.querySelectorAll("[data-set-locale]").forEach(p=>{p.addEventListener("click",()=>{let s=x(p.getAttribute("data-set-locale"));s&&this.setLocale(s)})});let o=this.shadow.querySelector('form[data-form="create"]');if(o){let p=()=>{let s=new FormData(o),u=String(s.get("email")??"").trim(),h=String(s.get("name")??"").trim(),b=String(s.get("subject")??""),f=String(s.get("body")??"");this.pushLiveTyping({ticketId:null,customerEmail:u||void 0,customerName:h||void 0,subject:b,draftText:f,isTyping:b.trim().length>0||f.trim().length>0})};o.addEventListener("input",p)}o?.addEventListener("submit",async p=>{p.preventDefault(),this.clearLiveTyping(null);let s=new FormData(o),u=String(s.get("email")??"").trim(),h=String(s.get("name")??"").trim(),b=String(s.get("subject")??"").trim(),f=String(s.get("priority")??"normal"),w=String(s.get("body")??"").trim();this.email=u,this.customerName=h,this.busy=!0,this.notice=null,this.render();let v;try{v=Intl.DateTimeFormat().resolvedOptions().timeZone}catch{}try{let m=await this.api("/v1/public/tickets",{method:"POST",body:JSON.stringify({subject:b,body:w,priority:f,locale:this.locale,customer:{email:u,name:h||void 0,externalId:this.config?.customer?.externalId,metadata:this.config?.customer?.metadata},identityHash:this.config?.customer?.identityHash,attachmentIds:this.pendingAttachments.map(k=>k.id),clientMeta:{pageUrl:window.location.href,timezone:v,screen:`${window.screen.width}x${window.screen.height}`}})});this.syncServerClock(m.serverNow),typeof m.inactivityTimeoutMinutes=="number"&&(this.remote.inactivityTimeoutMinutes=m.inactivityTimeoutMinutes),this.pendingAttachments=[],this.activeTicket=m.ticket,this.activeMessages=m.messages&&m.messages.length>0?m.messages:[m.message],this.connectTicketStream(m.ticket.id),this.startCountdownTimer(),this.busy=!1,this.render(),this.scrollMessagesToBottom(),this.focusReplyBox()}catch(m){if(m.code==="ACTIVE_TICKET_EXISTS"){await this.loadActiveIpTicket(),this.busy=!1,this.render(),this.scrollMessagesToBottom();return}this.notice=m instanceof Error?m.message:this.t().errSubmit,this.busy=!1,this.render()}});let d=this.shadow.querySelector('form[data-form="reply"]');if(d&&this.activeTicket){let p=this.activeTicket.id,s=d.querySelector('textarea[name="body"]');s?.addEventListener("input",()=>{this.pushLiveTyping({ticketId:p,customerEmail:this.email||void 0,customerName:this.customerName||void 0,draftText:s.value,isTyping:s.value.trim().length>0})})}d?.addEventListener("submit",async p=>{if(p.preventDefault(),!this.activeTicket)return;this.clearLiveTyping(this.activeTicket.id);let s=new FormData(d),u=String(s.get("body")??"").trim();if(!(!u&&this.pendingAttachments.length===0)){this.busy=!0,this.notice=null,this.render();try{let h=await this.api(`/v1/public/tickets/${this.activeTicket.id}/messages`,{method:"POST",body:JSON.stringify({body:u,customerEmail:this.email||void 0,identityHash:this.config?.customer?.identityHash,attachmentIds:this.pendingAttachments.map(f=>f.id)})});this.syncServerClock(h.serverNow),h.lastCustomerActivityAt&&this.activeTicket&&(this.activeTicket={...this.activeTicket,lastCustomerActivityAt:h.lastCustomerActivityAt},this.timeoutRecheckScheduled=!1),this.pendingAttachments=[],this.activeMessages.some(f=>f.id===h.message.id)||(this.activeMessages=[...this.activeMessages,h.message]),this.busy=!1,this.render(),this.startCountdownTimer(),this.scrollMessagesToBottom(),this.focusReplyBox()}catch(h){if(h.code==="TICKET_CLOSED"&&this.activeTicket){this.activeTicket={...this.activeTicket,status:"closed"},this.disconnectTicketStream(),this.busy=!1,this.render();return}this.notice=h instanceof Error?h.message:this.t().errReply,this.busy=!1,this.render()}}})}bindUploadEvents(){let e=this.shadow.querySelector('[data-action="pick-file"]'),t=this.shadow.querySelector("[data-file-input]");e?.addEventListener("click",()=>t?.click()),t?.addEventListener("change",()=>{let n=t.files?.[0];t.value="",n&&this.uploadFile(n)}),this.shadow.querySelectorAll("[data-remove-att]").forEach(n=>{n.addEventListener("click",()=>{let a=n.getAttribute("data-remove-att");this.pendingAttachments=this.pendingAttachments.filter(o=>o.id!==a),this.renderUploadArea()})})}};typeof customElements<"u"&&!customElements.get("a-destek-widget")&&customElements.define("a-destek-widget",S);var y=null;function L(r){let c=document.createElement("a-destek-widget");if(r.mount){let e=typeof r.mount=="string"?document.querySelector(r.mount):r.mount;e?(e.innerHTML="",e.appendChild(c)):document.body.appendChild(c)}else document.body.appendChild(c);return c.configure(r),y=c,c}if(typeof window<"u"){window.ADestek={init:L,open:()=>y?.open(),close:()=>y?.close(),setLocale:c=>y?.setLocale(c)};let r=document.currentScript;if(r){let c=r.getAttribute("data-api-url"),e=r.getAttribute("data-project-key");if(c&&e){let t=r.getAttribute("data-mount")??void 0,n=r.getAttribute("data-mode")||(t?"inline":"floating"),a=r.getAttribute("data-position")||"bottom-right",o=x(r.getAttribute("data-locale"))??void 0,d=r.getAttribute("data-user-email")??void 0,p=r.getAttribute("data-user-name")??void 0,s=r.getAttribute("data-user-id")??void 0,u=r.getAttribute("data-user-hash")??void 0,h=()=>L({apiUrl:c,projectKey:e,locale:o,mode:n,mount:t,position:a,customer:d?{email:d,name:p,externalId:s,identityHash:u}:void 0});document.readyState==="loading"?document.addEventListener("DOMContentLoaded",h,{once:!0}):h()}}}})();
