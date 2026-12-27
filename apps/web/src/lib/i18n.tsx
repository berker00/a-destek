"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type AppLocale = "tr" | "en";

const LOCALE_STORAGE_KEY = "adestek_ui_locale";

export const MESSAGES = {
  tr: {
    common: {
      connecting: "A-Destek sunucusuna bağlanılıyor...",
      apiUnavailable: "API Bağlantısı Kurulamadı",
      retryConnection: "Yeniden Dene",
      selfHosted: "Self-Hosted",
      copy: "Kopyala",
      copied: "Panoya kopyalandı.",
      delete: "Sil",
      refresh: "Yenile",
      unlimited: "Sınırsız",
      enabled: "Etkin",
      disabled: "Kapalı",
      unlocked: "Açık",
      processing: "İşleniyor...",
      signOut: "Çıkış Yap",
    },
    nav: {
      dashboard: "Genel Bakış",
      tickets: "Destek Talepleri",
      internal: "Kurum İçi Destek",
      projects: "Projeler & Entegrasyon",
      team: "Ekip & Şablonlar",
      files: "Dosya & Güvenlik",
      webhooks: "Webhook'lar",
      license: "Lisans & Plan",
      openapi: "OpenAPI Dokümantasyonu",
    },
    headers: {
      dashboardTitle: "Yönetici Kontrol Paneli",
      dashboardSub:
        "Aktif destek talepleri, ekip rolleri, güvenlik ve tüm sistem durumuna anlık genel bakış.",
      ticketsTitle: "Destek Kuyruğu",
      ticketsSub: "Bağlı tüm platformlardan gelen destek taleplerini yönetin.",
      internalTitle: "Kurum İçi Destek & Departmanlar",
      internalSub:
        "Departmanlar arası danışmalar ve iç destek akışları — müşterilere asla görünmez.",
      projectsTitle: "Projeler & Entegrasyonlar",
      projectsSub:
        "Web sitelerini, mobil uygulamaları, arka uç servislerini ve WordPress sitelerini bağlayın.",
      teamTitle: "Ekip & Hazır Yanıtlar",
      teamSub: "Temsilci yönetimi ve standart hızlı yanıt şablonları.",
      filesTitle: "Dosya Paylaşımı & Güvenlik Politikası",
      filesSub:
        "Çift yönlü dosya eklerini açıp kapatın; izin verilen uzantı ve boyut kurallarını yönetin.",
      webhooksTitle: "Webhook'lar & Olay Akışları",
      webhooksSub: "Kriptografik imzalı destek olaylarını dış sistemlere iletin.",
      licenseTitle: "Lisans & Kurumsal Yetkiler",
      licenseSub: "Self-hosted Open-Core sürüm yönetimi ve ömür boyu anahtarlar.",
    },
    status: {
      open: "Açık",
      in_progress: "İşlemde",
      waiting_customer: "Müşteri Bekliyor",
      resolved: "Çözüldü",
      closed: "Kapalı",
    },
    priority: {
      low: "Düşük",
      normal: "Normal",
      high: "Yüksek",
      urgent: "Acil",
    },
    tier: {
      community: "Topluluk",
      pro_lifetime: "Pro Ömür Boyu",
      agency_lifetime: "Ajans Ömür Boyu",
    },
    roles: {
      owner: "Sistem Sahibi",
      admin: "Yönetici",
      agent: "Destek Temsilcisi",
      department_staff: "Departman Personeli",
    } as Record<string, string>,
    dashboard: {
      kpiActiveTickets: "Aktif Talepler",
      kpiUrgentSub: "acil aktif",
      kpiArchivedTickets: "Çözülen & Arşiv",
      kpiLast24hSub: "son 24 saatte yeni",
      kpiInternalActive: "Kurum İçi Aktif",
      kpiDepartmentsSub: "departman",
      kpiTeamUsers: "Ekip Üyeleri",
      kpiAgentsSub: "temsilci",
      kpiCustomers: "Kayıtlı Müşteri",
      kpiVerifiedSub: "HMAC doğrulamalı",
      kpiBannedIps: "Yasaklı IP",
      kpiSecuritySub: "aktif güvenlik kuralı",
      statusBreakdownTitle: "Talep Durum Dağılımı",
      statusBreakdownSub: "Tüm destek kuyruğundaki anlık durum özeti",
      unassignedLabel: "Atanmamış Aktif",
      timedOutLabel: "Zaman Aşımı",
      systemHealthTitle: "Sistem Durumu & Modüller",
      systemHealthSub: "Çalışan bileşenler ve güvenlik politikaları",
      modWelcomeBot: "A-Destek Karşılama Botu",
      modFileSharing: "Dosya Paylaşımı",
      modTimeout: "Otomatik Zaman Aşımı",
      modWebhooks: "Aktif Webhook",
      modProjects: "Bağlı Proje",
      modLicense: "Aktif Lisans",
      recentActiveTitle: "Aktif Destek Talepleri",
      recentActiveEmpty: "Şu an açık müşteri destek talebi bulunmuyor.",
      viewAllTickets: "Tüm Talepler",
      recentInternalTitle: "Aktif Kurum İçi Talepler",
      recentInternalEmpty: "Şu an açık kurum içi departman talebi yok.",
      viewAllInternal: "İç Destek Paneli",
      teamOverviewTitle: "Ekip & Rol Dağılımı",
      teamOverviewSub: "Sistem kullanıcıları ve aktif talep yükleri",
      manageTeam: "Ekibi Yönet",
      activeLoadSuffix: "aktif talep",
      projectsOverviewTitle: "Projeler & Yoğunluk",
      projectsOverviewSub: "Bağlı web siteleri ve talep dağılımı",
      manageProjects: "Projeleri Yönet",
      activeShort: "aktif",
      totalShort: "toplam",
      loadingDashboard: "Sistem özeti yükleniyor...",
    },
    auth: {
      setupSubtitle: "Self-Hosted Kurulum Başlatma",
      loginSubtitle: "Kurumsal Destek Konsolu",
      adminName: "Yönetici Adı",
      adminNamePlaceholder: "Ad Soyad",
      initialProject: "İlk Proje Adı",
      initialProjectPlaceholder: "Örn. Kurumsal Web Portalı",
      email: "E-posta Adresi",
      emailPlaceholder: "yonetici@sirket.com",
      password: "Parola",
      passwordSetupPlaceholder: "En az 8 karakter",
      passwordLoginPlaceholder: "Parolanızı girin",
      initButton: "Çalışma Alanını Başlat",
      signInButton: "Giriş Yap",
      footer: "Open-Core Self-Hosted Destek Altyapısı",
      authFailed: "Kimlik doğrulama başarısız.",
    },
    tickets: {
      kpiTotal: "Toplam Talep",
      kpiOpen: "Açık",
      kpiInProgress: "İşlemde",
      kpiWaiting: "Müşteri Bekliyor",
      kpiUrgent: "Acil Aktif",
      searchPlaceholder: "Ticket ID (TK-...), konu, e-posta, isim veya IP ara...",
      allStatuses: "Tüm Durumlar",
      allPriorities: "Tüm Öncelikler",
      allProjects: "Tüm Projeler",
      queue: "Kuyruk",
      updated: "Güncellendi",
      loadingQueue: "Kuyruk yükleniyor...",
      emptyTitle: "Bu filtreye uygun talep bulunamadı",
      emptyDesc:
        "Talepleri almaya başlamak için gömülebilir widget'ı veya WordPress eklentisini bağlayın.",
      selectTitle: "Konuşmayı incelemek için bir talep seçin",
      selectDesc:
        "Tüm yazışma geçmişi, müşteri doğrulama durumu ve yanıt araçları burada görünür.",
      customerFallback: "Müşteri",
      hmacVerified: "HMAC Doğrulandı",
      unassigned: "Atanmadı",
      internalNote: "Dahili Not",
      agent: "Temsilci",
      customer: "Müşteri",
      publicReply: "Müşteriye Yanıt",
      insertCanned: "Hazır yanıt ekle...",
      internalPlaceholder:
        "Yalnızca destek ekibinizin görebileceği bir dahili not yazın...",
      publicPlaceholder: "Müşteriye yanıtınızı yazın...",
      saveInternal: "Dahili Notu Kaydet",
      sendReply: "Yanıtı Gönder",
      sending: "Gönderiliyor...",
      toastUpdated: "Talep güncellendi.",
      toastNoteSaved: "Dahili not eklendi.",
      toastReplySent: "Yanıt gönderildi.",
      liveConnected: "Canlı Akış",
      liveOffline: "Yeniden Bağlanıyor",
      liveComposingTitle: "Canlı Yeni Talep Taslakları (Henüz Gönderilmedi)",
      liveTypingNow: "Müşteri şu an yazıyor · Canlı Önizleme",
      liveTypingBadge: "Yazıyor...",
      liveNoSubject: "Konu yazılıyor...",
      liveAnonymous: "Ziyaretçi",
      livePreviewLocked: "Canlı Tuş Önizleme (Pro)",
      attachFile: "Dosya Ekle",
      uploadingFile: "Yükleniyor...",
      fileAttached: "Dosya eklendi.",
      askDepartment: "Departmana Sor",
      askDepartmentTitle: "Kurum İçi Departmana Danış (Müşteriye Görünmez)",
      selectDepartment: "Hedef Departman Seçin...",
      noDepartmentsYet:
        "Henüz departman yok. Kurum İçi Destek sekmesinden departman oluşturun.",
      askPlaceholder:
        "Departmana iletmek istediğiniz soruyu yazın (örn. Muhasebe: Bu faturanın iade durumu nedir?)...",
      sendConsultation: "Departmana İlet",
      consultationsTitle: "Kurum İçi Departman Danışmaları",
      consultationSent: "Soru kurum içi departmana iletildi.",
      tabActive: "Aktif Talepler",
      tabArchived: "Çözülen & Arşivlenen",
      actionResolve: "Çözüldü",
      actionClose: "Kapat",
      actionReopen: "Yeniden Aç",
      archivedBannerTitle: "Bu talep kapatıldı ve arşive taşındı.",
      archivedBannerSub:
        "Tüm yazışma geçmişi ve dosya ekleri salt okunur olarak görüntülenebilir.",
      closedComposerNotice:
        "Bu talep kapatıldığı için müşteriye yeni yanıt gönderilemez. Devam etmek isterseniz talebi yeniden açabilirsiniz.",
      savedSpaceLabel: "tasarruf",
      toastArchived: "Talep kapatıldı ve arşive taşındı.",
      toastReopened: "Talep arşivden çıkarılıp yeniden açıldı.",
      backToQueue: "Kuyruğa Dön",
      timedOutBadge: "Zaman Aşımı (5 dk)",
      clientIp: "IP",
      banIp: "IP Yasakla",
      unbanIp: "IP Yasağını Kaldır",
      ipBannedBadge: "IP Yasaklı",
      toastIpBanned: "Müşteri IP adresi yasaklandı.",
      toastIpUnbanned: "IP adresi yasağı kaldırıldı.",
      systemSender: "Sistem",
      botSender: "Bot",
      welcomeBotBtn: "Karşılama Mesajı",
      welcomeBotTitle: "Otomatik Karşılama Mesajı (A-Destek Bot)",
      welcomeBotDesc:
        "Müşteri desteğe bağlandığında A-Destek Bot tarafından otomatik gönderilecek karşılama mesajını yönetin.",
      welcomeBotNameLabel: "Bot Gönderici Adı",
      welcomeBotTrLabel: "Türkçe Karşılama Mesajı (TR)",
      welcomeBotEnLabel: "İngilizce Karşılama Mesajı (EN)",
      welcomeBotSave: "Karşılama Mesajını Kaydet",
      welcomeBotPreview: "Müşteri Önizlemesi",
      toastWelcomeSaved: "Karşılama mesajı kaydedildi.",
    },
    internal: {
      tabRequests: "İç Talepler & Danışmalar",
      tabDepartments: "Departmanlar & Personel",
      newRequestBtn: "Yeni İç Talep",
      createReqTitle: "Departmana Yeni İç Talep Aç",
      departmentLabel: "Departman",
      subjectPlaceholder: "Konu (örn. Fatura #4021 iade onayı)",
      bodyPlaceholder: "Departman personeline iletilecek detayları yazın...",
      submitRequest: "İç Talep Gönder",
      allDepartments: "Tüm Departmanlar",
      allStatuses: "Tüm Durumlar",
      statusOpen: "Açık",
      statusInProgress: "İnceleniyor",
      statusAnswered: "Yanıtlandı",
      statusClosed: "Kapatıldı",
      emptyRequests: "Henüz kurum içi talep veya departman danışması yok.",
      selectRequestTitle: "İncelemek için bir kurum içi talep seçin",
      selectRequestSub:
        "Departman içi yazışmalar yalnızca kurum içi personel arasında kalır, harici müşteriye iletilmez.",
      internalOnlyBadge: "Sadece Kurum İçi · Müşteriye Kapalı",
      linkedCustomerTicket: "Bağlı Müşteri Talebi (Salt Okunur Bağlam)",
      requesterLabel: "Talep Eden Personel",
      replyPlaceholder: "Destek personeline kurum içi yanıtınızı yazın...",
      sendInternalReply: "İç Yanıt Gönder",
      createDeptTitle: "Yeni Departman Oluştur",
      createDeptSub:
        "Muhasebe, Hukuk veya Teknik gibi iç departmanlar tanımlayın ve personel atayın.",
      deptQuotaLabel: "departman",
      deptNamePlaceholder: "Departman Adı (örn. Muhasebe)",
      deptDescPlaceholder: "Kısa açıklama (isteğe bağlı)",
      createDeptBtn: "Departman Oluştur",
      assignStaffPlaceholder: "Personel seçip ata...",
      assignBtn: "Ata",
      noMembers: "Bu departmana henüz personel atanmadı.",
      toastDeptCreated: "Departman oluşturuldu.",
      toastDeptDeleted: "Departman silindi.",
      toastMemberAssigned: "Personel departmana atandı.",
      toastMemberRemoved: "Personel departmandan çıkarıldı.",
      toastReqCreated: "Kurum içi talep oluşturuldu.",
      toastReplySent: "Kurum içi yanıt gönderildi.",
      toastStatusUpdated: "İç talep durumu güncellendi.",
      tabActive: "Aktif Talepler",
      tabArchived: "Arşivlenenler",
      actionCloseArchive: "Kapat & Arşivle",
      actionReopen: "Yeniden Aç",
      archivedBannerTitle: "Bu kurum içi talep kapatıldı ve arşive taşındı.",
      archivedBannerSub:
        "Tüm kurum içi yazışmalar ve dosya ekleri salt okunur olarak görüntülenebilir.",
      closedComposerNotice:
        "Bu kurum içi talep kapatıldığı için yeni yanıt gönderilemez. Devam etmek isterseniz yeniden açabilirsiniz.",
      toastArchived: "Kurum içi talep kapatıldı ve arşive taşındı.",
      toastReopened: "Kurum içi talep arşivden çıkarılıp yeniden açıldı.",
    },
    files: {
      masterTitle: "Dosya Paylaşımı Ana Anahtarı",
      masterDesc:
        "Kapatıldığında hem müşteri widget'ında hem de destek panelinde yeni dosya yüklemeleri tamamen durdurulur.",
      customerTitle: "Müşteri Dosya Yükleme (Widget)",
      customerDesc:
        "Müşterilerin yeni talep açarken veya yanıt verirken dosya ekleyebilmesine izin verir.",
      agentTitle: "Temsilci Dosya Yükleme (Panel)",
      agentDesc:
        "Destek ekibinin taleplere dosya ve ekran görüntüsü eklemesine izin verir.",
      maxSizeLabel: "Maksimum Dosya Boyutu",
      extensionsTitle: "İzin Verilen Güvenli Uzantılar",
      extensionsDesc:
        "Yalnızca sistem tarafından güvenlik onaylı uzantılar seçilebilir. Çalıştırılabilir dosyalar (.exe, .php, .sh, .js, .html, .svg) kalıcı olarak engellenir.",
      saveButton: "Güvenlik Politikasını Kaydet",
      saving: "Kaydediliyor...",
      toastSaved: "Dosya paylaşım ayarları kaydedildi.",
      securityTitle: "Aktif Dosya Güvenlik Katmanları",
      securityPoints: [
        "Magic-Byte İmza Doğrulaması: Uzantısı değiştirilmiş sahte dosyalar (örn. .png yapılmış script/exe) gerçek dosya başlığına bakılarak reddedilir.",
        "Dosya Adı & Çift Uzantı Koruması: Path traversal (../), Unicode BiDi taklit karakterleri ve .php.png gibi çift uzantılar otomatik engellenir.",
        "İzole UUID Depolama & Sandbox Başlıkları: Dosyalar diskte rastgele UUID adıyla tutulur; indirmelerde nosniff ve sandbox CSP zorunlu uygulanır.",
      ],
      bannedIpsTitle: "Yasaklı IP Adresleri",
      bannedIpsDesc:
        "Yasaklanan IP adresleri destek widget'ı üzerinden yeni talep açamaz veya mesaj gönderemez.",
      ipPlaceholder: "IP adresi (örn. 203.0.113.42)",
      banReasonPlaceholder: "Yasaklama nedeni (isteğe bağlı)",
      banButton: "IP Yasakla",
      unbanButton: "Yasağı Kaldır",
      noBannedIps: "Henüz yasaklanmış IP adresi bulunmuyor.",
      toastIpBanned: "IP adresi yasaklandı.",
      toastIpUnbanned: "IP yasağı kaldırıldı.",
    },
    projects: {
      createTitle: "Yeni Web Sitesi veya Uygulama Bağla",
      createSub:
        "Her proje kendine ait API anahtarı, HMAC kimlik gizli anahtarı ve widget yapılandırması alır.",
      projectsQuota: "proje",
      namePlaceholder: "Proje Adı (örn. Kurumsal Site)",
      domainPlaceholder: "Alan Adı (isteğe bağlı, örn. app.site.com)",
      widgetTitlePlaceholder: "Widget Başlığı",
      widgetLangLabel: "Widget Dili",
      createButton: "Proje Oluştur",
      creating: "Oluşturuluyor...",
      rotateKeys: "Anahtarları Yenile",
      publicKey: "Açık Proje Anahtarı",
      hmacSecret: "HMAC Kimlik Gizli Anahtarı",
      widgetLanguageTitle: "Varsayılan Widget Dili",
      widgetLanguageDesc:
        "Bu projeye bağlı sitelerde gömülebilir destek ekranının açılış dilini belirler",
      whiteLabelTitle: "White-Label Widget",
      whiteLabelDesc: '"A-Destek altyapısı" alt bilgisini gizle',
      customCssTitle: "Özel Widget CSS",
      customCssDesc: "Proje bazlı Shadow DOM stil değişkenlerini özelleştir",
      snippetsTitle: "Entegrasyon Kodları",
      tabScript: "HTML Widget",
      tabWordpress: "WordPress",
      tabSdk: "JS / TS SDK",
      tabCurl: "REST / cURL",
      toastCreated: "Proje oluşturuldu.",
      toastWhiteLabel: "White-label ayarı güncellendi.",
      toastLocaleUpdated: "Widget varsayılan dili güncellendi.",
      toastRotated: "API ve HMAC anahtarları yenilendi.",
      toastDeleted: "Proje silindi.",
    },
    team: {
      title: "Destek Ekibi & Koltuk Yönetimi",
      subtitle: "Bu konsola erişen yöneticileri ve destek temsilcilerini yönetin.",
      seats: "koltuk",
      agentName: "Temsilci Adı",
      agentEmail: "temsilci@sirket.com",
      tempPassword: "Geçici Parola",
      roleAgent: "Temsilci",
      roleAdmin: "Yönetici",
      roleDeptStaff: "Departman Personeli (Sadece İç Destek)",
      addAgent: "Temsilci Ekle",
      removeAgent: "Temsilciyi kaldır",
      cannedTitle: "Hazır Yanıt Şablonları",
      cannedSub: "Her talep ekranında tek tıkla kullanılabilen standart yanıtlar.",
      templateTitle: "Şablon Başlığı (örn. İade Politikası)",
      shortcutPlaceholder: "Kısayol (örn. iade-politikasi)",
      bodyPlaceholder: "Şablon mesaj metni...",
      saveTemplate: "Şablonu Kaydet",
      emptyCanned: "Henüz kayıtlı hazır yanıt şablonu yok.",
      toastAgentAdded: "Temsilci eklendi.",
      toastAgentRemoved: "Temsilci kaldırıldı.",
      toastCannedSaved: "Hazır yanıt kaydedildi.",
      toastCannedDeleted: "Şablon silindi.",
    },
    webhooks: {
      title: "İmzalı Giden Webhook'lar",
      subtitle:
        "Slack, Discord, n8n veya herhangi bir sunucuya HMAC-SHA256 imzalı anlık olaylar gönderin.",
      endpoints: "uç nokta",
      urlPlaceholder: "https://api.siteniz.com/hooks/a-destek",
      registerButton: "Uç Nokta Kaydet",
      activeEndpoints: "Aktif Uç Noktalar",
      empty: "Henüz kayıtlı webhook uç noktası yok.",
      toastCreated: "Webhook uç noktası kaydedildi.",
      toastDeleted: "Webhook silindi.",
    },
    license: {
      activeEdition: "Aktif Sürüm",
      perpetual: "ÖMÜR BOYU / SÜRESİZ",
      removeKey: "Anahtarı Kaldır",
      licensee: "Lisans Sahibi",
      communityUser: "Topluluk Self-Hosted Kullanıcısı",
      licenseId: "Lisans Kimliği",
      verificationMethod: "Doğrulama Yöntemi",
      ed25519Offline: "Ed25519 + admin.adestek.atlasyazilim.org",
      authorityLabel: "Lisans Otoritesi",
      instanceIdLabel: "Kurulum Kimliği (Instance ID)",
      onlineStatusLabel: "Çevrimiçi Durum",
      lastVerifiedLabel: "Son Doğrulama",
      syncNow: "Şimdi Doğrula",
      syncing: "Doğrulanıyor...",
      toastSynced: "Lisans durumu merkezi sunucuyla doğrulandı.",
      remoteStatusMap: {
        unlicensed: "Topluluk",
        active: "Doğrulandı (Aktif)",
        grace_period: "Çevrimdışı Tolerans",
        revoked: "İptal Edildi",
        suspended: "Askıya Alındı",
        deleted: "Silindi",
        activation_limit_exceeded: "Aktivasyon Limiti Aşıldı",
        domain_mismatch: "Alan Adı Uyumsuz",
        invalid: "Geçersiz Anahtar",
        unreachable: "Sunucuya Erişilemedi",
      } as Record<string, string>,
      expiration: "Geçerlilik Süresi",
      neverLifetime: "Süresiz (Ömür Boyu)",
      openSourceCore: "Açık Kaynak Çekirdek",
      quotaProjects: "Projeler",
      quotaAgents: "Temsilciler",
      quotaWebhooks: "Webhook'lar",
      quotaDepartments: "Departmanlar",
      activationEyebrow: "Ömür Boyu Lisans Aktivasyonu",
      activationTitle: "Tüm Self-Hosted Özelliklerinin Kilidini Açın",
      activationDesc:
        "Kriptografik olarak imzalanmış A-Destek Pro Ömür Boyu veya Ajans Ömür Boyu anahtarınızı aşağıya yapıştırın. Doğrulama Ed25519 imzası ve admin.adestek.atlasyazilim.org üzerinden anlık yapılır.",
      activateButton: "Ömür Boyu Anahtarı Etkinleştir",
      verifying: "İmza Doğrulanıyor...",
      matrixTitle: "Özellik Yetkilendirme Matrisi",
      matrixDesc:
        "Çekirdek destek motoru, API, widget, SDK'lar ve temel WordPress eklentisi MIT açık kaynaklıdır. Gelişmiş modüller ömür boyu anahtarla anında açılır.",
      toastActivated: "Ömür boyu lisans doğrulandı ve etkinleştirildi.",
      toastDeactivated: "Lisans kaldırıldı. Topluluk sürümüne geçildi.",
      features: {
        white_label: {
          label: "White-Label Widget & Portal",
          description:
            "Gömülebilir widget ve portallardaki A-Destek markalamasını kaldırır.",
        },
        live_typing_preview: {
          label: "Canlı Müşteri Tuş Vuruşu Önizleme",
          description:
            "Müşterilerin yazdığı mesajları ve henüz göndermedikleri talep taslaklarını harf harf anlık izleyin.",
        },
        unlimited_webhooks: {
          label: "Sınırsız İmzalı Webhook",
          description:
            "Slack, Discord veya özel uç noktalara sınırsız HMAC imzalı olay gönderir.",
        },
        email_bridge: {
          label: "Gelen & Giden E-posta Köprüsü",
          description:
            "Gelen e-postaları talebe dönüştürür ve yanıtları e-posta üzerinden sürdürür.",
        },
        ai_assistant: {
          label: "AI Destek Asistanı (BYOK)",
          description:
            "OpenAI, Gemini veya Ollama ile otomatik sınıflandırma, özet ve yanıt önerisi.",
        },
        sla_automation: {
          label: "SLA Politikaları & Otomasyon",
          description:
            "Yanıt süresi hedefleri, eskalasyon tetikleyicileri ve otomatik yönlendirme.",
        },
        knowledge_base: {
          label: "Bilgi Bankası & Yardım Merkezi",
          description:
            "Widget içine entegre aranabilir self-servis dokümantasyon yayınlar.",
        },
        custom_css: {
          label: "Özel Widget CSS Enjeksiyonu",
          description:
            "Shadow DOM widget içinde tam marka ve stil değişkeni özelleştirmesi.",
        },
        woocommerce_pro: {
          label: "WooCommerce Sipariş Bağlamı",
          description:
            "WordPress destek taleplerinde müşteri sipariş ve abonelik geçmişini gösterir.",
        },
        sso_saml: {
          label: "Kurumsal SSO / SAML",
          description:
            "SAML 2.0 ve OIDC kimlik sağlayıcıları üzerinden destek ekibi tekil oturum açma.",
        },
        audit_logs: {
          label: "Uyumluluk Denetim Kayıtları",
          description:
            "Temsilci işlemleri, lisans değişiklikleri ve proje güncellemeleri için değişmez kayıt.",
        },
      } as Record<string, { label: string; description: string }>,
    },
  },
  en: {
    common: {
      connecting: "Connecting to A-Destek...",
      apiUnavailable: "API Connection Unavailable",
      retryConnection: "Retry Connection",
      selfHosted: "Self-Hosted",
      copy: "Copy",
      copied: "Copied to clipboard.",
      delete: "Delete",
      refresh: "Refresh",
      unlimited: "Unlimited",
      enabled: "Enabled",
      disabled: "Disabled",
      unlocked: "Unlocked",
      processing: "Processing...",
      signOut: "Sign Out",
    },
    nav: {
      dashboard: "Dashboard",
      tickets: "Tickets",
      internal: "Internal Desk",
      projects: "Projects & Embed",
      team: "Team & Templates",
      files: "Files & Security",
      webhooks: "Webhooks",
      license: "License & Plan",
      openapi: "OpenAPI Reference",
    },
    headers: {
      dashboardTitle: "Admin Overview",
      dashboardSub:
        "Real-time visibility into active tickets, team roles, security, and platform status.",
      ticketsTitle: "Support Queue",
      ticketsSub: "Manage incoming tickets across all connected platforms.",
      internalTitle: "Internal Desk & Departments",
      internalSub:
        "Staff-to-department consultations and internal requests — never visible to external customers.",
      projectsTitle: "Projects & Integrations",
      projectsSub:
        "Connect websites, mobile apps, backend services, and WordPress sites.",
      teamTitle: "Team & Canned Responses",
      teamSub: "Seat administration and standardized support reply templates.",
      filesTitle: "File Sharing & Security Policy",
      filesSub:
        "Enable or disable bidirectional attachments and enforce strict extension and size rules.",
      webhooksTitle: "Webhooks & Event Streams",
      webhooksSub: "Dispatch cryptographically signed ticket events externally.",
      licenseTitle: "License & Enterprise Entitlements",
      licenseSub: "Self-hosted Open-Core edition management and lifetime keys.",
    },
    status: {
      open: "Open",
      in_progress: "In Progress",
      waiting_customer: "Waiting",
      resolved: "Resolved",
      closed: "Closed",
    },
    priority: {
      low: "Low",
      normal: "Normal",
      high: "High",
      urgent: "Urgent",
    },
    tier: {
      community: "Community",
      pro_lifetime: "Pro Lifetime",
      agency_lifetime: "Agency Lifetime",
    },
    roles: {
      owner: "System Owner",
      admin: "Administrator",
      agent: "Support Agent",
      department_staff: "Department Staff",
    } as Record<string, string>,
    dashboard: {
      kpiActiveTickets: "Active Tickets",
      kpiUrgentSub: "urgent active",
      kpiArchivedTickets: "Resolved & Archived",
      kpiLast24hSub: "new in last 24h",
      kpiInternalActive: "Internal Active",
      kpiDepartmentsSub: "departments",
      kpiTeamUsers: "Team Members",
      kpiAgentsSub: "agents",
      kpiCustomers: "Customers",
      kpiVerifiedSub: "HMAC verified",
      kpiBannedIps: "Banned IPs",
      kpiSecuritySub: "blocked addresses",
      statusBreakdownTitle: "Ticket Status Breakdown",
      statusBreakdownSub: "Live distribution across the support queue",
      unassignedLabel: "Unassigned Active",
      timedOutLabel: "Timed Out",
      systemHealthTitle: "System Health & Modules",
      systemHealthSub: "Active subsystems and security policies",
      modWelcomeBot: "A-Destek Welcome Bot",
      modFileSharing: "File Sharing",
      modTimeout: "Inactivity Timeout",
      modWebhooks: "Active Webhooks",
      modProjects: "Connected Projects",
      modLicense: "Active License",
      recentActiveTitle: "Active Support Tickets",
      recentActiveEmpty: "There are no active customer tickets right now.",
      viewAllTickets: "View All Tickets",
      recentInternalTitle: "Active Internal Requests",
      recentInternalEmpty: "No active internal department consultations.",
      viewAllInternal: "Open Internal Desk",
      teamOverviewTitle: "Team & Role Distribution",
      teamOverviewSub: "Console users and active assigned ticket load",
      manageTeam: "Manage Team",
      activeLoadSuffix: "active",
      projectsOverviewTitle: "Projects & Traffic",
      projectsOverviewSub: "Connected sites and ticket distribution",
      manageProjects: "Manage Projects",
      activeShort: "active",
      totalShort: "total",
      loadingDashboard: "Loading system overview...",
    },
    auth: {
      setupSubtitle: "Self-Hosted Instance Initialization",
      loginSubtitle: "Enterprise Support Console",
      adminName: "Administrator Name",
      adminNamePlaceholder: "Full name",
      initialProject: "Initial Project Name",
      initialProjectPlaceholder: "e.g. Corporate Web Portal",
      email: "Email Address",
      emailPlaceholder: "admin@company.com",
      password: "Password",
      passwordSetupPlaceholder: "Minimum 8 characters",
      passwordLoginPlaceholder: "Enter password",
      initButton: "Initialize Workspace",
      signInButton: "Sign In",
      footer: "Open-Core Self-Hosted Support Infrastructure",
      authFailed: "Authentication failed.",
    },
    tickets: {
      kpiTotal: "Total Tickets",
      kpiOpen: "Open",
      kpiInProgress: "In Progress",
      kpiWaiting: "Waiting Customer",
      kpiUrgent: "Urgent Active",
      searchPlaceholder: "Search Ticket ID (TK-...), subject, email, name, or IP...",
      allStatuses: "All Statuses",
      allPriorities: "All Priorities",
      allProjects: "All Projects",
      queue: "Queue",
      updated: "Updated",
      loadingQueue: "Loading queue...",
      emptyTitle: "No tickets match this filter",
      emptyDesc:
        "Embed the widget or connect the WordPress plugin to start receiving requests.",
      selectTitle: "Select a ticket to inspect conversation",
      selectDesc:
        "Full thread history, customer verification status, and reply tools appear here.",
      customerFallback: "Customer",
      hmacVerified: "HMAC Verified",
      unassigned: "Unassigned",
      internalNote: "Internal Note",
      agent: "Agent",
      customer: "Customer",
      publicReply: "Public Reply",
      insertCanned: "Insert canned response...",
      internalPlaceholder:
        "Write an internal note visible only to your support team...",
      publicPlaceholder: "Write a response to the customer...",
      saveInternal: "Save Internal Note",
      sendReply: "Send Reply",
      sending: "Sending...",
      toastUpdated: "Ticket updated.",
      toastNoteSaved: "Internal note added.",
      toastReplySent: "Reply sent.",
      liveConnected: "Live Stream",
      liveOffline: "Reconnecting",
      liveComposingTitle: "Live New Ticket Drafts (Not Submitted Yet)",
      liveTypingNow: "Customer typing now · Live Preview",
      liveTypingBadge: "Typing...",
      liveNoSubject: "Typing subject...",
      liveAnonymous: "Visitor",
      livePreviewLocked: "Live Keystrokes (Pro)",
      attachFile: "Attach File",
      uploadingFile: "Uploading...",
      fileAttached: "File attached.",
      askDepartment: "Ask Department",
      askDepartmentTitle: "Internal Department Consultation (Hidden from Customer)",
      selectDepartment: "Select Target Department...",
      noDepartmentsYet:
        "No departments configured yet. Create one in Internal Desk.",
      askPlaceholder:
        "Write your internal question for the department (e.g. Accounting: Please verify refund status)...",
      sendConsultation: "Send to Department",
      consultationsTitle: "Internal Department Consultations",
      consultationSent: "Question sent to internal department.",
      tabActive: "Active Tickets",
      tabArchived: "Resolved & Archived",
      actionResolve: "Resolve",
      actionClose: "Close",
      actionReopen: "Reopen",
      archivedBannerTitle: "This ticket is closed and archived.",
      archivedBannerSub:
        "The full conversation history and attachments remain available in read-only mode.",
      closedComposerNotice:
        "This ticket is closed and cannot receive customer replies. Reopen it if further communication is required.",
      savedSpaceLabel: "saved",
      toastArchived: "Ticket closed and moved to archive.",
      toastReopened: "Ticket restored from archive and reopened.",
      backToQueue: "Back to Queue",
      timedOutBadge: "Timed Out (5m)",
      clientIp: "IP",
      banIp: "Ban IP",
      unbanIp: "Unban IP",
      ipBannedBadge: "IP Banned",
      toastIpBanned: "Customer IP address banned.",
      toastIpUnbanned: "IP address ban removed.",
      systemSender: "System",
      botSender: "Bot",
      welcomeBotBtn: "Welcome Message",
      welcomeBotTitle: "Automated Welcome Message (A-Destek Bot)",
      welcomeBotDesc:
        "Configure the automated greeting sent by A-Destek Bot whenever a customer connects to support.",
      welcomeBotNameLabel: "Bot Sender Name",
      welcomeBotTrLabel: "Turkish Welcome Message (TR)",
      welcomeBotEnLabel: "English Welcome Message (EN)",
      welcomeBotSave: "Save Welcome Message",
      welcomeBotPreview: "Customer Preview",
      toastWelcomeSaved: "Welcome message saved.",
    },
    internal: {
      tabRequests: "Internal Requests",
      tabDepartments: "Departments & Staff",
      newRequestBtn: "New Internal Request",
      createReqTitle: "Open New Internal Request to Department",
      departmentLabel: "Department",
      subjectPlaceholder: "Subject (e.g. Invoice #4021 refund verification)",
      bodyPlaceholder: "Write details for the department team...",
      submitRequest: "Submit Internal Request",
      allDepartments: "All Departments",
      allStatuses: "All Statuses",
      statusOpen: "Open",
      statusInProgress: "In Progress",
      statusAnswered: "Answered",
      statusClosed: "Closed",
      emptyRequests: "No internal requests or consultations yet.",
      selectRequestTitle: "Select an internal request to view thread",
      selectRequestSub:
        "Department conversations stay strictly between internal staff and are never exposed to customers.",
      internalOnlyBadge: "Internal Only · Hidden from Customer",
      linkedCustomerTicket: "Linked Customer Ticket (Read-Only Context)",
      requesterLabel: "Requested By",
      replyPlaceholder: "Write your internal response back to the support staff...",
      sendInternalReply: "Send Internal Reply",
      createDeptTitle: "Create Internal Department",
      createDeptSub:
        "Define back-office departments such as Accounting, Legal, or Engineering and assign staff.",
      deptQuotaLabel: "departments",
      deptNamePlaceholder: "Department Name (e.g. Accounting)",
      deptDescPlaceholder: "Short description (optional)",
      createDeptBtn: "Create Department",
      assignStaffPlaceholder: "Select staff member to assign...",
      assignBtn: "Assign",
      noMembers: "No staff members assigned to this department yet.",
      toastDeptCreated: "Department created.",
      toastDeptDeleted: "Department deleted.",
      toastMemberAssigned: "Staff member assigned to department.",
      toastMemberRemoved: "Staff member removed from department.",
      toastReqCreated: "Internal request created.",
      toastReplySent: "Internal reply sent.",
      toastStatusUpdated: "Internal request updated.",
      tabActive: "Active Requests",
      tabArchived: "Archived",
      actionCloseArchive: "Close & Archive",
      actionReopen: "Reopen",
      archivedBannerTitle: "This internal request is closed and archived.",
      archivedBannerSub:
        "All internal messages and attachments remain available in read-only mode.",
      closedComposerNotice:
        "This internal request is closed and cannot receive new replies. Reopen it to continue.",
      toastArchived: "Internal request closed and moved to archive.",
      toastReopened: "Internal request restored from archive and reopened.",
    },
    files: {
      masterTitle: "Master File Sharing Switch",
      masterDesc:
        "When disabled, all new file uploads are immediately blocked in both the customer widget and admin console.",
      customerTitle: "Customer File Uploads (Widget)",
      customerDesc:
        "Allow customers to attach validated files when opening or replying to tickets.",
      agentTitle: "Agent File Uploads (Console)",
      agentDesc:
        "Allow support agents to send screenshots and documents in ticket replies.",
      maxSizeLabel: "Maximum File Size",
      extensionsTitle: "Allowed Safe File Extensions",
      extensionsDesc:
        "Only system-vetted non-executable formats can be enabled. Dangerous types (.exe, .php, .sh, .js, .html, .svg) are permanently blocked.",
      saveButton: "Save Security Policy",
      saving: "Saving...",
      toastSaved: "File sharing settings saved.",
      securityTitle: "Active Upload Security Defenses",
      securityPoints: [
        "Magic-Byte Signature Inspection: Spoofed extensions (e.g. a script or binary renamed to .png/.pdf) are rejected by inspecting binary headers.",
        "Filename & Double-Extension Hardening: Path traversal (../), Unicode BiDi spoofing characters, and double extensions like .php.png are blocked.",
        "UUID Disk Isolation & Sandbox Headers: Files are stored under random UUID names and served strictly with nosniff and sandbox CSP headers.",
      ],
      bannedIpsTitle: "Banned IP Addresses",
      bannedIpsDesc:
        "Banned IP addresses are blocked from opening tickets or sending messages through support widgets.",
      ipPlaceholder: "IP address (e.g. 203.0.113.42)",
      banReasonPlaceholder: "Ban reason (optional)",
      banButton: "Ban IP",
      unbanButton: "Unban",
      noBannedIps: "No IP addresses are currently banned.",
      toastIpBanned: "IP address banned.",
      toastIpUnbanned: "IP ban removed.",
    },
    projects: {
      createTitle: "Connect New Website or Application",
      createSub:
        "Each project receives an isolated API key, HMAC identity secret, and embeddable widget configuration.",
      projectsQuota: "projects",
      namePlaceholder: "Project Name (e.g. SaaS App)",
      domainPlaceholder: "Domain (optional, e.g. app.site.com)",
      widgetTitlePlaceholder: "Widget Title",
      widgetLangLabel: "Widget Language",
      createButton: "Create Project",
      creating: "Creating...",
      rotateKeys: "Rotate Keys",
      publicKey: "Public Project Key",
      hmacSecret: "HMAC Identity Secret",
      widgetLanguageTitle: "Default Widget Language",
      widgetLanguageDesc:
        "Sets the default language for the embeddable widget on connected websites",
      whiteLabelTitle: "White-Label Widget",
      whiteLabelDesc: 'Hide "Powered by A-Destek" footer',
      customCssTitle: "Custom Widget CSS",
      customCssDesc: "Override Shadow DOM tokens per project",
      snippetsTitle: "Integration Snippets",
      tabScript: "HTML Widget",
      tabWordpress: "WordPress",
      tabSdk: "JS / TS SDK",
      tabCurl: "REST / cURL",
      toastCreated: "Project created.",
      toastWhiteLabel: "White-label setting updated.",
      toastLocaleUpdated: "Default widget language updated.",
      toastRotated: "API Key and HMAC Secret rotated.",
      toastDeleted: "Project deleted.",
    },
    team: {
      title: "Support Team & Seat Allocation",
      subtitle: "Manage administrators and support agents accessing this console.",
      seats: "seats",
      agentName: "Agent Name",
      agentEmail: "agent@company.com",
      tempPassword: "Temporary Password",
      roleAgent: "Agent",
      roleAdmin: "Admin",
      roleDeptStaff: "Department Staff (Internal Only)",
      addAgent: "Add Agent",
      removeAgent: "Remove agent",
      cannedTitle: "Canned Responses",
      cannedSub: "Reusable response templates available inside every ticket thread.",
      templateTitle: "Template Title (e.g. Refund Policy)",
      shortcutPlaceholder: "Shortcut (e.g. refund-policy)",
      bodyPlaceholder: "Message body...",
      saveTemplate: "Save Template",
      emptyCanned: "No canned responses configured yet.",
      toastAgentAdded: "Agent added.",
      toastAgentRemoved: "Agent removed.",
      toastCannedSaved: "Canned response saved.",
      toastCannedDeleted: "Template deleted.",
    },
    webhooks: {
      title: "Outgoing Signed Webhooks",
      subtitle:
        "Deliver real-time HMAC-SHA256 signed payloads to Slack, Discord, n8n, or any backend service.",
      endpoints: "endpoints",
      urlPlaceholder: "https://api.yourdomain.com/hooks/a-destek",
      registerButton: "Register Endpoint",
      activeEndpoints: "Active Endpoints",
      empty: "No webhooks registered yet.",
      toastCreated: "Webhook endpoint registered.",
      toastDeleted: "Webhook deleted.",
    },
    license: {
      activeEdition: "Active Edition",
      perpetual: "PERPETUAL / LIFETIME",
      removeKey: "Remove Key",
      licensee: "Licensee",
      communityUser: "Community Self-Hosted User",
      licenseId: "License ID",
      verificationMethod: "Verification Method",
      ed25519Offline: "Ed25519 + admin.adestek.atlasyazilim.org",
      authorityLabel: "License Authority",
      instanceIdLabel: "Instance ID",
      onlineStatusLabel: "Authority Status",
      lastVerifiedLabel: "Last Verified",
      syncNow: "Verify Now",
      syncing: "Verifying...",
      toastSynced: "License status synchronized with authority.",
      remoteStatusMap: {
        unlicensed: "Community",
        active: "Verified (Active)",
        grace_period: "Offline Grace Window",
        revoked: "Revoked",
        suspended: "Suspended",
        deleted: "Deleted",
        activation_limit_exceeded: "Activation Limit Reached",
        domain_mismatch: "Domain Mismatch",
        invalid: "Invalid Key",
        unreachable: "Authority Unreachable",
      } as Record<string, string>,
      expiration: "Expiration",
      neverLifetime: "Never (Lifetime)",
      openSourceCore: "Open-Source Core",
      quotaProjects: "Projects",
      quotaAgents: "Agents",
      quotaWebhooks: "Webhooks",
      quotaDepartments: "Departments",
      activationEyebrow: "Lifetime License Activation",
      activationTitle: "Unlock All Self-Hosted Capabilities",
      activationDesc:
        "Paste your cryptographically signed A-Destek Pro Lifetime or Agency Lifetime key below. Verified via Ed25519 signature and admin.adestek.atlasyazilim.org.",
      activateButton: "Activate Lifetime Key",
      verifying: "Verifying Signature...",
      matrixTitle: "Feature Entitlement Matrix",
      matrixDesc:
        "Core ticket engine, API, widget, SDKs, and base WordPress plugin are MIT open-source. Advanced modules unlock instantaneously with a lifetime key.",
      toastActivated: "Lifetime license verified and activated.",
      toastDeactivated: "License removed. Reverted to Community Edition.",
      features: {} as Record<string, { label: string; description: string }>,
    },
  },
};

export type Dictionary = (typeof MESSAGES)["en"];

interface I18nContextValue {
  locale: AppLocale;
  setLocale: (next: AppLocale) => void;
  t: Dictionary;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "tr",
  setLocale: () => {},
  t: MESSAGES.tr,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>("tr");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === "tr" || saved === "en") {
        setLocaleState(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // ignore
    }
  }, []);

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: MESSAGES[locale] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}

export function LanguageSwitcher() {
  const { locale, setLocale } = useI18n();
  return (
    <div
      className="inline-flex rounded border border-zinc-200 bg-zinc-50 p-0.5 font-mono text-[11px]"
      role="group"
      aria-label="Language"
    >
      <button
        type="button"
        onClick={() => setLocale("tr")}
        className={`rounded px-2 py-0.5 font-semibold transition-colors ${
          locale === "tr"
            ? "bg-zinc-950 text-white"
            : "text-zinc-500 hover:text-zinc-950"
        }`}
      >
        TR
      </button>
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`rounded px-2 py-0.5 font-semibold transition-colors ${
          locale === "en"
            ? "bg-zinc-950 text-white"
            : "text-zinc-500 hover:text-zinc-950"
        }`}
      >
        EN
      </button>
    </div>
  );
}
