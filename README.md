<div align="center">

# 🛡 TrimForge 3D

**360° İnteraktif 3D Minecraft Zırh Standı, Oyuncu Skini & Demirci Masası Zırh Süsleme Stüdyosu**

[![Canlı Demo](https://img.shields.io/badge/Canlı_Demo-Siteyi_Aç-3ee3dc?style=for-the-badge&logo=github)](https://lurall.github.io/minecraft-armor-trims/)
[![Minecraft](https://img.shields.io/badge/Minecraft-1.21.9+_/_2026-44a846?style=for-the-badge)](https://www.minecraft.net/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-b366eb?style=for-the-badge&logo=threedotjs)](https://threejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffffff?style=for-the-badge)](./LICENSE)

<br />

<img src="docs/screenshots/hero-studio-v4.png" alt="TrimForge 3D — Minecraft 3D Zırh Atölyesi" width="100%" />

</div>

---

## ✨ Neler Yapabilirsin?

### 🪵 360° Zırh Standı & 🧑 Kendi Skininde Dene
- Fare veya dokunmatik ekranla **360° döndür**, soldaki **`Ön / Yan / Arka`** tuşlarıyla tek tıkla açı değiştir, **5 poz** ve **7 pikselli Minecraft biyom teması** *(gerçek saatli Köy, Karlı Dağ, Okyanus, Lush Caves, Deep Dark, Nether, End)* arasında geçiş yap.
- **`🪵 Stand ↔ 🧑 Skin`** anahtarıyla Minecraft kullanıcı adını yazıp aktif skinini çek veya `64×64` / `64×32` **`.png`** yükle *(4px Klasik / 3px İnce Alex kol + 2. katman)*.

<p align="center">
  <img src="docs/screenshots/player-skin-v4.png" alt="3D Oyuncu Skini Modu (Lurall)" width="88%" />
</p>

### 🛡 Resmi 2026 Zırhlar, 18 Süsleme & Gerçek Sesler
- **8 Resmi Zırh:** Netherit, Elmas, Altın, Demir, **Bakır (1.21.9+)**, Zincir, Deri *(17 boya)* ve Kaplumbağa Kabuğu — sürükle-bırak veya tek tıkla **Tam Set**.
- **18 Süsleme × 11 Maden:** Reçine *(Resin)* dahil tüm resmi süslemeler, canlı arama kutusu (`🔍`), mouse ile üzerine gelince **oyun içi bulunma yeri & çoğaltma bloğu** tooltip'i ve her zırh/maden/şablona özel **gerçek Minecraft `.ogg` sesleri**.
- **Piksel-Maskeli Büyü Parıltısı:** `✦ Büyü` yalnızca zırh piksellerinde parlar; çıplak kol/bilek veya vizöre taşmaz.

<p align="center">
  <img src="docs/screenshots/copper-armor-v4.png" alt="2026 Bakır Zırh ve Resmi Süslemeler" width="88%" />
</p>

### ⚔ Pelerin Dokulu 3D Elitra, Silahlar & Kalkanlar
- **7 Resmi Mojang Pelerini:** *MineCon 2011 Creeper, 15. Yıl Creeper, Migrator, Kiraz Çiçeği, Pancape, Vanilla, Follower* — pelerin seçiliyken **Elitra** açıldığında pelerinin özel kanat dokusu otomatik olarak Elitra'ya geçer.
- **Elde Aksesuar:** 3D **Kılıçlar** *(Bakır Kılıç dahil)*, **Netherit Balta**, **Topuz (Mace)**, **3D Üç Dişli Mızrak** ve resmi dokulu **Klasik / Kraliyet / Nether / End Kalkanları**.

<p align="center">
  <img src="docs/screenshots/cherry-elytra-v4.png" alt="Kiraz Çiçeği Pelerinli 3D Elitra" width="88%" />
</p>

### 🎴 1600×900 Yatay & 900×1600 Dikey (Story) Vitrin Kartı PNG
- Tek tıkla **Şeffaf PNG** *(YouTube thumbnail / profil için)*, **1600×900 Yatay (16:9)** veya **900×1600 Dikey (9:16 Instagram Story)** Vitrin Kartı PNG indir — skin adı, şablona özel süslemeli zırh simgeleri, `MCZ-...` kodu ve tarih otomatik yerleşir.

<p align="center">
  <img src="docs/screenshots/showcase-card-v4.png" alt="TrimForge 3D — 1600x900 Vitrin Kartı PNG Örneği" width="88%" />
</p>

### 📱 Mobil Uyumlu & PWA
- Telefonlarda otomatik 3 sekmeli (`🛡 Zırhlar | ✦ Süsleme | ★ Setler`) dikey düzene geçer, GPU/pil optimizasyonludur ve **Ana Ekrana Ekle (PWA)** ile uygulama gibi kurulabilir.

<p align="center">
  <img src="docs/screenshots/mobile-view-v4.png" alt="Mobil Telefon Görünümü" width="320" />
</p>

---

## 🧰 Araçlar & Kısayollar

| Özellik | Detay |
| :--- | :--- |
| **💾 8 Kayıt Slotu & `MCZ-` Kodu** | Tasarımlarını tarayıcıda sakla veya ~23 karakterlik `MCZ-...` kodu / `?kod=` linkiyle paylaş. |
| **📷 Şeffaf & Vitrin Kartı PNG** | Arka plansız **Şeffaf PNG** *(thumbnail için)* veya skin adı, zırh/süsleme dökümü, `MCZ-` kodu ve tarihli **1600×900 Vitrin Kartı PNG** indir. |
| **</> 1.21.5+ Komut & Survival** | `1.21.5+ (equipment)` ve `1.21–1.21.4 (ArmorItems)` `/summon` komutu + otomatik Hayatta Kalma malzeme hesaplayıcısı. |
| **🌐 TR / EN • ↶ Ctrl+Z • ? Rehber** | Tek tık Türkçe/İngilizce geçişi, geri/ileri alma geçmişi, 16 Hazır Efsane Set ve 5 adımlı görselli rehber. |

---

## 🚀 Yerel Çalıştırma

```bash
git clone https://github.com/Lurall/minecraft-armor-trims.git
cd minecraft-armor-trims
npm install
npm run dev
```

---

## 📬 İletişim & Lisans

- **Discord:** `Lurall` • **E-Posta:** `bbilgicc@gmail.com`
- **Teknoloji & Varlıklar:** [Three.js](https://threejs.org/) • [Vite](https://vitejs.dev/) • `misode/mcmeta` • `mcasset.cloud` • `textures.minecraft.net`

> **NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**

[MIT Lisansı](./LICENSE) © 2026 Lurall
