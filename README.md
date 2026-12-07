# TİER JOINNER

Birden fazla Discord hesabını (token) aynı anda belirtilen ses kanallarına bağlayıp aktif tutan CLI aracıdır. **Node.js** ve **Python** sürümlerini içerir.

## Özellikler

- **Otomatik veya Etkileşimli Mod**:
  - `config.js` doluysa soru sormadan tüm hesapları doğrudan kendi kanallarına bağlar.
  - `config.js` boşsa terminalden adet belirterek/sınırsız token girişi veya `tokens.txt` okuma seçeneklerini sunar.
- **Her Hesap İçin Ayrı Kanal ID**: Her token için farklı bir ses kanalı ID'si veya tümü için tek bir kanal ID'si belirleyebilirsiniz.
- **Otomatik Sunucu (Guild) Algılama**: Kanal ID'si üzerinden sunucu bilgisini otomatik çeker.
- **Mute / Deaf Ayarları**: Mikrofon (`selfMute`) ve kulaklık (`selfDeaf`) durumunu ayarlayabilirsiniz.
- **Otomatik Yeniden Bağlanma**: Bağlantı koparsa veya hesap kanaldan çıkarılırsa otomatik olarak tekrar bağlanır. `Ctrl+C` ile tüm hesaplar kanaldan temiz şekilde çıkarılır.

## Kurulum & Çalıştırma

### 1. Node.js Sürümü (Önerilen — Ek Paket Gerektirmez)
- **Gereksinim**: Node.js v22+ (yerleşik `WebSocket` desteği)
- Başlatmak için [TiER_JOINNER.bat](TiER_JOINNER.bat) dosyasına çift tıklayın veya terminalde çalıştırın:
  ```bash
  node tier_joinner.js
  ```

### 2. Python Sürümü
- **Gereksinim**: Python 3.10+ ve `aiohttp`
  ```bash
  pip install aiohttp
  python tier_joinner.py
  ```

## `config.js` Yapılandırması

`config.js` dosyasını açıp `accounts` dizisine token ve ses kanalı ID'lerinizi ekleyebilirsiniz:

```js
module.exports = {
  selfMute: true,
  selfDeaf: true,
  defaultChannelId: "",

  accounts: [
    { token: "BURAYA_TOKEN_1", channelId: "BURAYA_SES_KANAL_ID_1" },
    { token: "BURAYA_TOKEN_2", channelId: "BURAYA_SES_KANAL_ID_2" },
  ],
};
```

> **Uyarı:** Kişisel tokenlerinizi kesinlikle herkese açık (public) bir GitHub deposuna göndermeyin.
