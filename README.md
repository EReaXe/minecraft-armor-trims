<div align="center">

# 🛡 Minecraft 3D Zırh Atölyesi (Armor Stand & Trim Studio)

**360° dönebilen interaktif 3D Minecraft Zırh Standı, Oyuncu Skini ve Demirci Masası Zırh Süsleme Stüdyosu**

[![Live Demo](https://img.shields.io/badge/Canlı_Demo-GitHub_Pages-3ee3dc?style=for-the-badge&logo=github)](https://lurall.github.io/minecraft-armor-trims/)
[![Minecraft](https://img.shields.io/badge/Minecraft-1.21.9+_/_2026-44a846?style=for-the-badge)](https://www.minecraft.net/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL_3D-b366eb?style=for-the-badge&logo=threedotjs)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8.x-f5b942?style=for-the-badge&logo=vite)](https://vitejs.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffffff?style=for-the-badge)](./LICENSE)

<br />

<img src="docs/screenshots/hero-studio-v2.png" alt="Minecraft 3D Zırh Atölyesi — Netherit + Elmas Sessizlik + Elitra + Kılıç ve Kalkan" width="100%" />

</div>

---

## ✨ Öne Çıkan Özellikler

### 1. 🪵 360° Zırh Standı & 🧑 Kendi Skininde Deneme
- Fareyle (veya telefonda parmağınla) **360° her açıdan döndürme**, yakınlaşma, **5 farklı poz** *(Klasik, Kahraman, Nöbetçi, Selam, Savaşçı)* ve **4 atmosfer ışığı** *(Demirci Ocağı, Gün Işığı, Nether, End Boşluğu)*.
- Tek tıkla **`🪵 Stand ↔ 🧑 Skin`** geçişi yaparak kendi **Minecraft kullanıcı adınla** skinini çekebilir veya bilgisayardan `64×64` / `64×32` **`.png`** skin yükleyebilirsin *(4px Klasik / 3px İnce Alex kol + 2. katman desteği)*.

<p align="center">
  <img src="docs/screenshots/player-skin-v2.png" alt="3D Oyuncu Skini Modu" width="88%" />
</p>

---

### 2. 🛡 Resmi 2026 Vanilla Zırhlar + Bakır Zırh (Copper Age)
- **8 Resmi Zırh Materyali:** Netherit, Elmas, Altın, Demir, **Bakır (1.21.9+)**, Zincir, Deri *(17 canlı boya)* ve Kaplumbağa Kabuğu.
- Sol envanterden parçaları **sürükleyip doğrudan 3D standa bırak** ya da tek tıkla / **Tam Set** ile hemen kuşan.
- **18 Resmi Süsleme Şablonu × 11 Maden:** *Sessizlik, Muhafız, Göz, Kule, Kaburga, Burun, Gelgit, Sahil, Kumul, Nöbetçi, Sinirbozan, Vahşi, Akış, Cıvata, Yol Bulucu, Yükseltici, Şekillendirici, Ev Sahibi* — **Reçine (Resin)** dahil 11 madenle piksel-piksel işleme.
- **Oyun İçi Bulunma Yeri Tooltip'i:** Her şablonun üzerine mouse ile geldiğinde Minecraft'ta hangi yapıda, hangi şansla bulunduğu ve çoğaltma bloğu anında görünür.
- **Gerçek Oyun İçi `.ogg` Sesleri:** Her zırh materyali, 11 maden ve 18 şablonun tamamı (Warden kalp atışı, End Portalı, Breeze rüzgârı, Vault açılışı, Bakır Zırh kuşanma vb.) kendi gerçek Minecraft sesini çalar.

<p align="center">
  <img src="docs/screenshots/copper-armor-v2.png" alt="2026 Bakır Zırh ve Resmi Süslemeler" width="88%" />
</p>

---

### 3. ⚔ 3D Pelerinler, Pelerin Dokulu Elitra, Silahlar & Kalkanlar
- **7 Resmi Mojang Pelerini:** *MineCon 2011 Creeper, 15. Yıl Creeper, Migrator, Kiraz Çiçeği, Pancape, Vanilla, Follower* — doğrudan `textures.minecraft.net` resmi `64×32` dokularıyla.
- **Pelerinli Elitra:** Bir pelerin seçiliyken **Elitra**'yı açtığında, gerçek Minecraft'taki gibi pelerinin özel kanat dokusu otomatik olarak Elitra kanatlarına geçer!
- **Sağ El & Sol El:** 3D hacimli **Netherit / Elmas / Bakır / Altın / Demir Kılıç**, **Netherit Balta**, **Topuz (Mace)**, **3D Üç Dişli Mızrak** ve resmi dokulu **Klasik / Kraliyet / Nether / End Kalkanları**.

<p align="center">
  <img src="docs/screenshots/cherry-elytra-v2.png" alt="Kiraz Çiçeği Pelerinli 3D Elitra" width="88%" />
</p>

---

### 4. 📱 Telefonlara Özel Mobil Tasarım
- `900px` altı telefon ve tablet ekranlarında otomatik olarak dikey mobil düzene geçer: üstte dokunmatik 360° 3D sahne, ortada **`🛡 Zırhlar | ✦ Süsleme | ★ Setler (16)`** sekmeleri, altta tam ekran dokunmatik envanter.

<p align="center">
  <img src="docs/screenshots/mobile-view-v2.png" alt="Mobil Telefon Responsive Görünümü" width="320" />
</p>

---

### 5. 💾 Kayıt Slotları, `MCZ-...` Tasarım Kodu, Komut & Survival Hesaplayıcı
| Özellik | Açıklama |
| :--- | :--- |
| **💾 8 Kayıt Slotu (`Benim`)** | Tasarımlarına isim verip tarayıcıda kalıcı olarak sakla, tek tıkla geri yükle. |
| **🔗 Kısa Tasarım Kodu (`MCZ-...`)** | ~23 karakterlik paylaşım kodu veya `?kod=MCZ-...` linki ile tasarımını arkadaşlarına gönder. |
| **</> Minecraft Komut Üretici** | **1.21.5+ / 2026 (`equipment:{...}`)** ve **1.21–1.21.4 (`ArmorItems`)** `/summon` komutu *(poz, silah, kalkan, büyü, deri boyası dahil)*. |
| **⛏ Survival Malzeme Hesaplayıcı** | Tasarımı Hayatta Kalma modunda yapmak için gereken tüm külçe, elmas, şablon ve çoğaltma maliyetlerini listeler. |
| **✦ Piksel-Maskeli Büyü Parıltısı** | Büyü parıltısı sadece zırh piksellerinde parlar; çıplak kol/bilek veya vizör boşluğuna taşmaz. |
| **↶ Geri Al / Arama / Rehber** | `Ctrl+Z` / `Ctrl+Y` geçmişi, şablon canlı arama kutusu, PNG indirme ve görselli 5 adımlı ilk giriş rehberi. |

---

## 🚀 Yerel Kurulum ve Çalıştırma

```bash
git clone https://github.com/Lurall/minecraft-armor-trims.git
cd minecraft-armor-trims
npm install
npm run dev
```

Üretim (production) derlemesi için:

```bash
npm run build
npm run preview
```

## 🌐 GitHub Pages ile Canlı Yayınlama

Bu repo otomatik GitHub Pages deploy iş akışını (`.github/workflows/deploy.yml`) içerir:
1. GitHub reponda **Settings → Pages** bölümüne gir.
2. **Build and deployment → Source** seçeneğini **GitHub Actions** yap.
3. `main` dalına her push sonrasında site otomatik olarak **`https://lurall.github.io/minecraft-armor-trims/`** adresinde yayınlanır.

---

## 🛠 Teknoloji & Varlıklar

- **Motor:** [Three.js](https://threejs.org/) + [Vite](https://vitejs.dev/) (Vanilla JS, sıfır framework şişkinliği)
- **Resmi Doku & Ses Kaynakları:** `misode/mcmeta`, `assets.mcasset.cloud`, `textures.minecraft.net`

---

## 📬 İletişim & Geri Bildirim

- **Discord:** `Lurall`
- **E-Posta:** `bbilgicc@gmail.com`

---

## ⚖️ Yasal Uyarı & Lisans

> **NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**  
> Resmi bir Minecraft ürünü değildir. Mojang veya Microsoft tarafından onaylanmamış ya da ilişkili değildir.

Bu proje [MIT Lisansı](./LICENSE) ile lisanslanmıştır. © 2026 Lurall
