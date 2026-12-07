<div align="center">

# OPİFEX JOİNNER

**Çoklu Token Discord Ses Kanalı Bağlayıcı (Node.js & Python)**

![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)
![Disclaimer](https://img.shields.io/badge/Ama%C3%A7-E%C4%9Fitim%20%26%20Test-8B5CF6?style=for-the-badge)
[![Opifex](https://img.shields.io/badge/Web-opifex.com.tr-7C3AED?style=for-the-badge)](https://opifex.com.tr/)

</div>

---

> [!CAUTION]
> ### Yasal Uyarı & Sorumluluk Reddi (Disclaimer)
>
> - **Bu proje yalnızca eğitim ve araştırma amaçlı (for educational purposes only) geliştirilmiştir.**
> - Kullanıcı hesaplarını (*user token / selfbot*) üçüncü parti yazılımlarla otomatikleştirmek **Discord Hizmet Şartları'na (Terms of Service - ToS)** açıkça aykırıdır ve **yasaktır**.
> - Bu aracın Discord üzerinde kullanılması hesabınızın uyarılmasına, kısıtlanmasına veya **kalıcı olarak kapatılmasına (ban/termination)** yol açabilir.
> - Yazılımın kullanımından doğabilecek her türlü risk ve yasal/hesap sorumluluğu **tamamen kullanıcıya aittir**. Geliştirici hiçbir şekilde sorumluluk kabul etmez.
> - **Token Güvenliği:** Hesap tokenlerinizi asla başkalarıyla paylaşmayın ve herkese açık (*public*) GitHub depolarına yüklemeyin.

---

## Önizleme

<div align="center">
  <img src="preview.svg" alt="OPİFEX JOİNNER Terminal Önizleme" width="100%" />
</div>

## Özellikler

- **Çift Çalışma Modu (Otomatik & Etkileşimli):**
  - `config.js` içindeki `accounts` listesi doluysa soru sormadan tüm hesapları doğrudan kendi kanallarına bağlar.
  - `config.js` boşsa terminal üzerinden adet belirterek/sınırsız token girişi veya `tokens.txt` dosyasından okuma seçeneklerini sunar.
- **Hesap Bazlı Ayrı Kanal ID:** Her token için farklı bir ses kanalı ID'si veya tüm hesaplar için tek bir kanal ID'si tanımlayabilirsiniz.
- **Otomatik Sunucu (Guild) Algılama:** Girilen kanal ID'sinden sunucu bilgisini otomatik olarak çeker.
- **Ses Durumu Kontrolü:** Mikrofon (`selfMute`) ve kulaklık (`selfDeaf`) durumlarını toplu olarak ayarlayabilirsiniz.
- **Otomatik Yeniden Bağlanma & Temiz Çıkış:** Bağlantı koptuğunda veya hesap kanaldan çıkarıldığında otomatik yeniden bağlanır; `Ctrl+C` ile tüm hesaplar kanaldan temiz biçimde ayrılır.
- **Bağımlılıksız Node.js Sürümü:** Node.js v22+ yerleşik `WebSocket` desteği sayesinde `npm install` gerekmeden çalışır.

## Dosya Yapısı

| Dosya | Açıklama |
| :--- | :--- |
| `opifex_joinner.js` | Node.js sürümü (ek paket gerektirmez) |
| `opifex_joinner.py` | Python sürümü (`aiohttp` + `asyncio`) |
| `OPIFEX_JOINNER.bat` | Windows için tek tıkla Node.js başlatıcı |
| `config.js` | Token, kanal ID ve mute/deaf yapılandırma dosyası |
| `package.json` | Proje bilgileri ve `npm start` betiği |

## Kurulum & Çalıştırma

### Node.js Sürümü (Önerilen)

- **Gereksinim:** Node.js v22 veya üzeri
- Windows'ta `OPIFEX_JOINNER.bat` dosyasına çift tıklayabilir veya terminalden çalıştırabilirsiniz:

```bash
node opifex_joinner.js
```

### Python Sürümü

- **Gereksinim:** Python 3.10+ ve `aiohttp`

```bash
pip install aiohttp
python opifex_joinner.py
```

## `config.js` Yapılandırması

`config.js` dosyasındaki `accounts` dizisini doldurduğunuzda program soru sormadan doğrudan başlatılır:

```js
module.exports = {
  // Mikrofon ve kulaklık durumu (true = kapalı, false = açık)
  selfMute: true,
  selfDeaf: true,

  // channelId boş bırakılan hesaplar için varsayılan kanal ID (isteğe bağlı)
  defaultChannelId: "",

  accounts: [
    { token: "BURAYA_TOKEN_1", channelId: "BURAYA_SES_KANAL_ID_1" },
    { token: "BURAYA_TOKEN_2", channelId: "BURAYA_SES_KANAL_ID_2" },
  ],
};
```

`accounts: []` boş bırakıldığında program açılışta token giriş yöntemini ve kanal ID'lerini terminalden sorar.

---

> [!WARNING]
> Bu depoyu çatallarken (*fork*) veya yerel olarak düzenlerken `config.js` ya da `tokens.txt` içine kendi tokenlerinizi yazdıysanız, değişiklikleri kesinlikle herkese açık bir depoya göndermeyin (`git push`).

## Lisans

Bu proje [MIT Lisansı](LICENSE) ile lisanslanmıştır.

---

<div align="center">

⚡ **[Opifex](https://opifex.com.tr/)** tarafından geliştirildi · Daha fazla proje ve araç için **[opifex.com.tr](https://opifex.com.tr/)** adresini ziyaret edin.

</div>
