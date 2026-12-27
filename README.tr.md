<p align="center">
  <img src="./logo/adestekwithslogan.png" alt="A-Destek — Açık Kaynak Destek ve Ticket Sistemi" width="420" />
</p>

<p align="center">
  <strong>Yeni Nesil, Self-Hosted, Her Yazılım Diline ve Web Sitesine Uyumlu Open-Core Destek ve Ticket Altyapısı</strong>
</p>

<p align="center">
  <a href="./README.md">English</a> &nbsp;|&nbsp; <strong>Türkçe</strong>
</p>

<p align="center">
  <a href="https://adestek.atlasyazilim.org">Tanıtım Sitesi (adestek.atlasyazilim.org)</a>
  &nbsp;&middot;&nbsp;
  <a href="#hızlı-başlangıç-self-hosted-docker">Hızlı Kurulum</a>
  &nbsp;&middot;&nbsp;
  <a href="#tüm-özellikler-ve-kullanım-rehberi">Özellikler &amp; Kullanım</a>
  &nbsp;&middot;&nbsp;
  <a href="#evrensel-entegrasyon-örnekleri">Entegrasyon</a>
  &nbsp;&middot;&nbsp;
  <a href="#güvenlik-mimarisi">Güvenlik</a>
  &nbsp;&middot;&nbsp;
  <a href="#lisanslama-open-core-modeli">Lisanslama</a>
</p>

---

## Genel Bakış

**A-Destek**; kendi sunucunuzda barındırabileceğiniz (self-hosted), her yazılım diline, çerçeveye, mobil uygulamaya ve web sitesine tek adımda bağlanabilen açık çekirdekli (open-core) bir müşteri destek ve kurum içi yardım masası sistemidir. Sıfır bağımlılıklı Shadow DOM widget'ı, resmi WordPress eklentisi, TypeScript/JavaScript SDK'sı ve OpenAPI dokümantasyonlu REST API'si ile birlikte gelir.

Tamamen monokrom kurumsal tasarım anlayışıyla geliştirilen A-Destek, tüm müşteri verilerinin kontrolünü kendi altyapınızda tutmanızı sağlarken, gelişmiş kurumsal modüller için ömür boyu geçerli lisans seçenekleri sunar.

- **Resmi Tanıtım Sitesi:** [https://adestek.atlasyazilim.org](https://adestek.atlasyazilim.org)
- **Lisans Modeli:** Open-Core (MIT Açık Kaynak Çekirdek + İsteğe Bağlı Ömür Boyu Pro / Ajans Lisansları)
- **Çoklu Dil Desteği:** Yönetim Paneli ve Müşteri Widget'ında yerleşik Türkçe (`TR`) ve İngilizce (`EN`)

---

## Mimari ve Proje Yapısı

| Paket / Uygulama | Dizin | Görevi |
| :--- | :--- | :--- |
| **Core API** | [`apps/api`](./apps/api) | Fastify + TypeScript + Drizzle ORM + PostgreSQL + gerçek zamanlı SSE akışları + OpenAPI (`/docs`) + GZIP arşivleme + güvenlik katmanları |
| **Yönetim Paneli** | [`apps/web`](./apps/web) | Monokrom kurumsal Next.js 15 + Tailwind CSS + Lucide Icons konsolu (mobil, tablet ve masaüstü tam uyumlu) |
| **Evrensel Widget** | [`packages/widget`](./packages/widget) | Sıfır bağımlılıklı Shadow DOM Web Component (`a-destek.js`), yüzen destek balonu ve sayfa içi portal modu |
| **JavaScript / TS SDK** | [`packages/sdk-js`](./packages/sdk-js) | Node.js, Edge ve tarayıcılar için evrensel `fetch` tabanlı istemci (`@a-destek/sdk`) |
| **Lisans Motoru** | [`packages/licensing`](./packages/licensing) | Sertleştirilmiş Ed25519 kriptografik doğrulama, alan adı kilidi ve aktivasyon sınırı |
| **Ortak Şemalar** | [`packages/shared`](./packages/shared) | Zod doğrulama şemaları, rol tanımları, güvenli dosya uzantısı listesi ve paket limitleri |
| **WordPress Eklentisi** | [`integrations/wordpress/a-destek-support`](./integrations/wordpress/a-destek-support) | Yönetici ayarları, otomatik HMAC SSO doğrulaması ve `[a_destek_portal]` kısa kodlu resmi eklenti |
| **HTML Demo** | [`examples/html-demo`](./examples/html-demo) | Saf HTML web sitelerinde yüzen widget ve sayfa içi portal kullanım örnekleri |

---

## Tüm Özellikler ve Kullanım Rehberi

Sistemdeki her bir özelliğin ne işe yaradığı ve nasıl kullanıldığı aşağıda adım adım açıklanmıştır.

### 1. Evrensel Gömülebilir Destek Widget'ı (Shadow DOM)
- **Ne işe yarar?** Tek bir `<script>` etiketiyle herhangi bir web sitesine tam özellikli destek ekranı ekler. Shadow DOM izolasyonu sayesinde sitenizin CSS kodlarıyla asla çakışmaz.
- **Öne çıkan davranışlar:**
  - **IP Bazlı Tek Aktif Talep:** Her IP adresi aynı anda yalnızca 1 açık destek talebi yürütebilir. Güvenlik gereği e-posta adresiyle geçmiş talep listeleme kapalıdır; talep kapandığında müşteri eski taleplere erişemez.
  - **Rastgele Ticket ID (`TK-XXXX-XXXX`):** Müşterilere sıralı veritabanı numaraları (`#1`, `#2`) gösterilmez. Her talep kriptografik olarak rastgele benzersiz bir kod alır; tek tıkla kopyalama butonu ve kaydetme hatırlatması sunulur.
  - **En Aşağıdan Başlayan Sohbet ve Sabit Yanıt Kutusu:** Konuşma açıldığında doğrudan son mesaja odaklanır, mesaj balonları içeriğe göre esnek boyutlanır ve yanıt alanı daima altta sabit kalır.
  - **4. Dakikada Canlı Geri Sayım ve 5 Dakikada Otomatik Kapanma:** Müşteri 4 dakika boyunca hareketsiz kalırsa yanıt kutusu üzerinde 1 dakikalık canlı geri sayım şeridi (`00:59` ... `00:00`) belirir. 5. dakikada talep sunucu tarafından otomatik kapatılıp arşive alınır.
  - **Gerçek Zamanlı Çift Yönlü Mesajlaşma:** Temsilcinin gönderdiği mesajlar ve "yazıyor..." göstergesi sayfa yenilenmeden anında müşteriye ulaşır.
  - **TR / EN Dil Seçimi:** Proje ayarlarından veya gömme kodundan varsayılan dil seçilebilir; müşteri widget içinden dili anlık değiştirebilir.

### 2. A-Destek Bot Otomatik Karşılama Mesajı
- **Ne işe yarar?** Müşteri desteğe bağlandığında hem formun üstünde karşılama kartı gösterir hem de ilk talep oluşturulduğu anda konuşmaya **A-Destek Bot** tarafından otomatik karşılama mesajı gönderir.
- **Nasıl kullanılır?** Yönetim panelinde **Destek Talepleri** sekmesinin üst çubuğundaki **Karşılama Mesajı** butonuna tıklayın. Özelliği açıp kapatabilir, bot adını (`A-Destek Bot`) ve Türkçe/İngilizce mesaj metinlerini canlı önizleme ile düzenleyip kaydedebilirsiniz.

### 3. Canlı Müşteri Tuş Vuruşu Önizleme (Pro / Ajans Ömür Boyu)
- **Ne işe yarar?** Müşterinin henüz göndermediği yeni talep taslağını veya açık talebe yazdığı yanıtı harf harf, gerçek zamanlı olarak destek temsilcisinin ekranına aktarır.
- **Nasıl kullanılır?** **Lisans & Plan** ekranından Pro veya Ajans Ömür Boyu lisans anahtarı etkinleştirildiğinde özellik otomatik olarak devreye girer.

### 4. Güvenli Çift Yönlü Dosya Paylaşımı ve 13 Formatlı Uygulama İçi Dosya İnceleyici
- **Ne işe yarar?** Hem müşterilerin hem temsilcilerin güvenli şekilde dosya paylaşmasını ve gönderilen dosyaların bilgisayara indirilmeden doğrudan panel veya widget içinde incelenmesini sağlar.
- **Desteklenen 13 güvenli format:** `png`, `jpg`, `jpeg`, `webp`, `gif`, `pdf`, `txt`, `md`, `json`, `csv`, `xlsx`, `docx`, `zip`.
- **Aktif güvenlik katmanları:**
  - Magic-Byte imza kontrolü (uzantısı değiştirilmiş sahte dosyalar reddedilir).
  - Path traversal (`../`), Unicode BiDi taklit karakterleri ve çift uzantı (`.php.png`) koruması.
  - Çalıştırılabilir ve riskli uzantılar (`.exe`, `.php`, `.sh`, `.js`, `.html`, `.svg`) kalıcı olarak engellenir.
  - Dosyalar diskte rastgele UUID adıyla saklanır; indirildiğinde sistem tarafından yeniden adlandırılır (`adestek-<12hex>.<ext>`) ve `nosniff` + sandbox CSP başlıklarıyla sunulur.
- **Nasıl kullanılır?** Yöneticiler **Dosya & Güvenlik** ekranından dosya paylaşımını açıp kapatabilir, müşteri/temsilci izinlerini, boyut limitini (`1 MB – 25 MB`) ve izin verilen uzantıları yönetebilir. Mesajdaki göz ikonuna tıklayarak dosyayı indirmeden inceleyebilirsiniz.

### 5. Kurum İçi Destek ve Departman Danışma Sistemi
- **Ne işe yarar?** Destek temsilcilerinin bir müşteri sorununu şirket içi departmanlara (örneğin Muhasebe, Hukuk, Teknik) sormasını sağlar; departman içi yazışmalar dış müşteriye asla görünmez.
- **Nasıl kullanılır?**
  1. Yöneticiler **Kurum İçi Destek -> Departmanlar & Personel** sekmesinden departman oluşturur ve ilgili personelleri atar.
  2. Temsilci bir müşteri talebinin içinden **Departmana Sor** butonuna basarak hedef departmana mesaj iletir.
  3. **Departman Personeli** rolündeki kullanıcılar yalnızca kendi departmanlarının iç taleplerini ve bağlı müşteri talebinin salt okunur konuşma + dosya eklerini görür; yalnızca destek temsilcisine yanıt verir.
  4. Tamamlanan iç talepler **Kapat & Arşivle** ile arşivlenebilir ve **Arşivlenenler** sekmesinden incelenip yeniden açılabilir.

### 6. Rol Bazlı Ekranlar ve Yönetici Kontrol Paneli (Dashboard)
- **4 kurumsal rol:**
  - **Sistem Sahibi (`owner`) ve Yönetici (`admin`):** Doğrudan canlı **Yönetici Kontrol Paneli (Genel Bakış)** ekranında açılır. Aktif/arşiv talepler, durum dağılımı, sistem sağlık modülleri, canlı müşteri ve kurum içi kuyruklar, ekip iş yükü ve proje yoğunluğunu tek ekrandan yönetir.
  - **Destek Temsilcisi (`agent`):** Doğrudan **Destek Talepleri** ekranında açılır; Destek Talepleri, Kurum İçi Destek ve Hazır Yanıtlar ekranlarını kullanır (proje gizli anahtarları, webhook'lar ve lisans yönetimi gizlidir).
  - **Departman Personeli (`department_staff`):** Yalnızca atandığı departmanların **Kurum İçi Destek** ekranına erişebilir; müşteri destek kuyruğunu ve canlı müşteri akışlarını göremez.

### 7. Müşteri Telemetrisi ve Tek Tıkla IP Yasaklama (IP Ban)
- **Ne işe yarar?** Her talepte müşterinin IP adresi, tarayıcı/işletim sistemi, ekran çözünürlüğü, dil, saat dilimi ve talebi açtığı sayfa URL'sini toplar.
- **Nasıl kullanılır?** Talep başlığındaki telemetri şeridinden tek tıkla **IP Yasakla / IP Yasağını Kaldır** işlemi yapılabilir. Tüm yasaklı IP'ler **Dosya & Güvenlik** sayfasından yönetilebilir; yasaklı IP'lerin tüm genel widget ve dosya yükleme istekleri anında engellenir (`403 IP_BANNED`).

### 8. Otomatik Sıkıştırılmış Arşivleme
- **Ne işe yarar?** Kapatılan veya çözülen müşteri talepleri ile kapatılan kurum içi talepler arka planda otomatik olarak GZIP Seviye-9 ile sıkıştırılıp arşiv tablosuna taşınır ve sıcak mesaj tablolarından temizlenir.
- **Nasıl kullanılır?** Kapatılan kayıtlar otomatik olarak **Çözülen & Arşivlenen** / **Arşivlenenler** sekmesine geçer. İncelenmek istendiğinde konuşma ve ekler anlık olarak salt okunur çözülür; **Yeniden Aç** ile aktif duruma geri döndürülebilir.

### 9. Anlık Ticket ID Filtreleme
- **Ne işe yarar?** Müşterinin kaydettiği `TK-XXXX-XXXX` kodunu Destek Talepleri arama kutusuna yazdığınızda hem aktif hem arşivlenmiş tüm talepler anlık taranır ve eşleşen talep otomatik olarak sağ panelde açılır.

### 10. İmzalı Giden Webhook'lar (HMAC-SHA256)
- **Ne işe yarar?** `ticket.created`, `ticket.updated`, `ticket.replied` ve `ticket.closed` olaylarını `X-ADestek-Signature: sha256=<hex>` imzasıyla Slack, Discord, n8n veya kendi servislerinize anlık iletir.
- **Nasıl kullanılır?** **Webhook'lar** ekranından hedef URL ve olayları tanımlayın.

### 11. Resmi WordPress Eklentisi
- **Ne işe yarar?** Herhangi bir WordPress sitesini kod yazmadan A-Destek'e bağlar.
- **Nasıl kullanılır?** [`integrations/wordpress/a-destek-support`](./integrations/wordpress/a-destek-support) klasörünü `wp-content/plugins/` içine kopyalayıp etkinleştirin. API URL, Proje Anahtarı, HMAC Gizli Anahtarı ve dili (`tr` / `en`) kaydedin. Oturum açmış WordPress kullanıcıları otomatik HMAC SSO ile doğrulanır; sayfa içi portal için `[a_destek_portal]` kısa kodunu kullanabilirsiniz.

---

## Hızlı Başlangıç (Self-Hosted Docker)

### Gereksinimler
- Docker ve Docker Compose v2
- PostgreSQL (varsayılan `docker-compose.yml` içine dahildir)

### 1. Repoyu Klonlayın ve Ortam Değişkenlerini Ayarlayın

```bash
git clone https://github.com/berker00/a-destek.git
cd a-destek
cp .env.example .env
```

`.env` içinde güçlü ve rastgele bir `JWT_SECRET` tanımlayın (üretim ortamında en az 32 karakter zorunludur):

```bash
openssl rand -hex 48
```

### 2. Servisleri Başlatın

```bash
docker compose up -d --build
```

### 3. Konsola Erişin

- **Yönetim Paneli:** `http://localhost:3000` (boş veritabanında ilk Sistem Sahibi kurulum ekranı otomatik açılır)
- **Core API Sağlık Kontrolü:** `http://localhost:4000/health`
- **OpenAPI / Swagger Dokümantasyonu:** `http://localhost:4000/docs`
- **Gömülebilir Widget Dosyası:** `http://localhost:4000/widget/a-destek.js`

---

## Ortam Değişkenleri Referansı

| Değişken | Zorunlu | Varsayılan | Açıklama |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Evet | — | PostgreSQL bağlantı adresi |
| `JWT_SECRET` | Evet (Üretim) | Geliştirmede rastgele | En az 32 karakterlik güçlü gizli anahtar. Üretimde eksik veya zayıfsa API başlamaz |
| `API_PORT` | Hayır | `4000` | Core API portu |
| `API_HOST` | Hayır | `0.0.0.0` | Core API dinleme adresi |
| `CORS_ORIGINS` | Hayır | `http://localhost:3000,http://localhost:4000` | İzin verilen origin adresleri |
| `TRUST_PROXY` | Hayır | `false` | Yalnızca güvenilen bir ters vekil (Nginx, Caddy, Cloudflare) arkasındayken `true` yapın |
| `APP_URL` | Hayır | `http://localhost:3000` | Kurulumun dış URL'si (alan adı kilitli lisans doğrulaması için) |
| `NEXT_PUBLIC_API_URL` | Evet | `http://localhost:4000` | Web panelinin bağlanacağı Core API adresi |
| `NEXT_PUBLIC_WIDGET_URL` | Hayır | `${NEXT_PUBLIC_API_URL}/widget/a-destek.js` | Entegrasyon kodlarında gösterilen widget adresi |
| `ADESTEK_LICENSE_KEY` | Hayır | — | Başlangıçta otomatik yüklenecek ömür boyu lisans anahtarı |
| `TICKET_INACTIVITY_TIMEOUT_MINUTES` | Hayır | `5` | Müşteri hareketsizliğinde otomatik kapanma süresi (dakika) |

---

## Yerel Geliştirme

```bash
pnpm install
docker compose up -d postgres
cp .env.example .env
pnpm build
pnpm dev
```

Birim testleri ve tip kontrolü:

```bash
pnpm test
pnpm typecheck
```

---

## Evrensel Entegrasyon Örnekleri

### 1. Herhangi Bir Web Sitesi (HTML / React / Vue / Next.js / Shopify)

Yönetim panelindeki **Projeler & Entegrasyon** sayfasından proje anahtarınızı kopyalayıp `</body>` etiketinden önce ekleyin:

```html
<script
  src="https://adestek-api.siteniz.com/widget/a-destek.js"
  data-api-url="https://adestek-api.siteniz.com"
  data-project-key="adk_live_PROJE_ANAHTARINIZ"
  data-locale="tr"
  data-position="bottom-right"
  defer
></script>
```

JavaScript ile kontrol:

```js
window.ADestek?.open();
window.ADestek?.close();
window.ADestek?.setLocale("en");
```

### 2. Sayfa İçi Portal Modu

```html
<div id="destek-portali"></div>
<script
  src="https://adestek-api.siteniz.com/widget/a-destek.js"
  data-api-url="https://adestek-api.siteniz.com"
  data-project-key="adk_live_PROJE_ANAHTARINIZ"
  data-mode="inline"
  data-mount="#destek-portali"
  defer
></script>
```

### 3. JavaScript / TypeScript SDK (`@a-destek/sdk`)

```ts
import { ADestekClient } from "@a-destek/sdk";

const client = new ADestekClient({
  apiUrl: "https://adestek-api.siteniz.com",
  projectKey: "adk_live_PROJE_ANAHTARINIZ",
});

const { ticket } = await client.createTicket({
  subject: "Fatura sorusu",
  body: "#4021 numaralı siparişin faturasını kontrol edebilir misiniz?",
  priority: "normal",
  customer: { email: "musteri@sirket.com", name: "Ahmet Yılmaz" },
});
```

### 4. Herhangi Bir Arka Uç Dili (Python / Go / PHP / Java / C# / cURL)

```bash
curl -X POST https://adestek-api.siteniz.com/v1/public/tickets \
  -H "Content-Type: application/json" \
  -H "X-ADestek-Key: adk_live_PROJE_ANAHTARINIZ" \
  -d '{
    "subject": "API entegrasyon talebi",
    "body": "Arka uç servisinden destek talebi oluşturma testi.",
    "priority": "normal",
    "customer": { "email": "ekip@sirket.com", "name": "Teknik Ekip" }
  }'
```

---

## Güvenlik Mimarisi

A-Destek varsayılan olarak çok katmanlı güvenlik korumalarıyla gelir:

- **Kimlik Doğrulama & Parola Güvenliği:** Her kullanıcı için rastgele tuzlu `scrypt` parola özetleme, sabit zamanlı karşılaştırma (`crypto.timingSafeEqual`) ve üretimde zorunlu güçlü `JWT_SECRET` kontrolü.
- **Sıkı Rol İzolasyonu (RBAC):** Yönetici uç noktalarında `requireAdmin`, temsilci uç noktalarında `requireSupportAgent`, `department_staff` rolü için tam SSE ve kuyruk izolasyonu, yönetici olmayan rollerde proje `hmacSecret` / `apiKey` maskelemesi.
- **Hız Sınırlama (Rate Limiting):** Giriş, ilk kurulum, lisans aktivasyonu, talep açma, mesaj gönderme, dosya yükleme ve canlı yazım akışında IP/hesap bazlı hız koruması.
- **Proxy IP Taklidi Koruması:** `TRUST_PROXY=true` açık olmadığı sürece `X-Forwarded-For` / `X-Real-IP` başlıklarına güvenilmez.
- **Webhook SSRF ve DNS Rebinding Koruması:** Kayıt ve gönderim anında loopback (`127.0.0.0/8`, `::1`), özel iç ağlar (`10/8`, `172.16/12`, `192.168/16`), bulut metadata adresleri (`169.254.169.254`) ve 302 yönlendirmeleri engellenir.
- **Güvenli Dosya Yükleme:** Magic-Byte doğrulaması, güvenli uzantı listesi, dosya adı temizleme, UUID disk izolasyonu, sandbox CSP ve `X-Content-Type-Options: nosniff`.
- **Shadow DOM ve CSS Temizleme:** Özel widget CSS girdileri `<style>` kaçışına ve XSS'e karşı hem sunucu hem istemci tarafında temizlenir.

Güvenlik bildirimleri için [SECURITY.md](./SECURITY.md) dosyasını inceleyebilirsiniz.

---

## Lisanslama (Open-Core Modeli)

A-Destek, açık kaynak **MIT Lisansı** ile isteğe bağlı, Ed25519 kriptografik imzalı ve merkezi otorite doğrulamalı **Ömür Boyu (Lifetime)** kurumsal lisansları birleştiren Open-Core modelini kullanır.

| Özellik | Topluluk (MIT) | Pro Ömür Boyu | Ajans Ömür Boyu |
| :--- | :---: | :---: | :---: |
| Çekirdek Ticket Motoru, REST API, OpenAPI, SDK | Dahil | Dahil | Dahil |
| Gömülebilir Shadow DOM Widget & WordPress Eklentisi | Dahil | Dahil | Dahil |
| A-Destek Bot Karşılama Mesajları & IP Yasaklama | Dahil | Dahil | Dahil |
| Güvenli Dosya Paylaşımı & 13 Formatlı İnceleyici | Dahil | Dahil | Dahil |
| Bağlı Proje Sayısı | 1 | 5 | Sınırsız |
| Destek Ekibi & Personel Sayısı | 3 | Sınırsız | Sınırsız |
| Kurum İçi Departman Sayısı | 1 | 10 | Sınırsız |
| İmzalı Giden Webhook | 1 | Sınırsız | Sınırsız |
| White-Label Widget (Markalama Gizleme) | — | Dahil | Dahil |
| Canlı Müşteri Tuş Vuruşu Önizleme (SSE) | — | Dahil | Dahil |
| Özel Widget CSS Enjeksiyonu | — | — | Dahil |
| Kurumsal & Uyumluluk Modülleri | — | — | Dahil |

- **Topluluk Sürümü:** [MIT Lisansı](./LICENSE) altındadır.
- **Pro ve Ajans Ömür Boyu Modülleri:** [A-Destek Ticari Lisansı](./LICENSE-EE) kapsamındadır.
- **Resmi Tanıtım Sitesi ve Lisans Bilgisi:** [https://adestek.atlasyazilim.org](https://adestek.atlasyazilim.org)

---

## Katkıda Bulunma

Açık kaynak çekirdeğe yönelik hata bildirimleri, iyileştirme önerileri ve Pull Request'ler memnuniyetle karşılanır. Pull Request açmadan önce `pnpm test && pnpm typecheck && pnpm build` komutlarının geçtiğinden emin olun ve monokrom kurumsal tasarım standartlarına (yalnızca Lucide ikonları, varsayılan emoji olmadan) uyun.

---

<p align="center">
  <br />
  <a href="https://adestek.atlasyazilim.org">
    <img src="./logo/atlas-software.png" alt="Atlas Software" width="130" />
  </a>
  <br />
  <sub>A-Destek v0.1.0 &middot; Powered by Atlas Software &middot; <a href="https://adestek.atlasyazilim.org">adestek.atlasyazilim.org</a></sub>
</p>
