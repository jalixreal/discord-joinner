// ─────────────────────────────────────────────────────────────────
//   OPİFEX JOİNNER - Yapılandırma Dosyası (config.js)
// ─────────────────────────────────────────────────────────────────
// Kullanım:
// 1. Aşağıdaki `accounts` listesine bağlanmasını istediğiniz hesapları ekleyin.
// 2. Her hesap için:
//    - `token`     : Discord hesap tokeninizi tırnak içinde yazın.
//    - `channelId` : Hesabın gireceği ses kanalının ID'sini yazın.
//    - `guildId`   : (İsteğe bağlı) Sunucu ID'si. Boş bırakırsanız otomatik bulunur.
// 3. `accounts` listesi boş bırakılırsa (veya örnek satırlar yorumda kalırsa)
//    program açılışta token ve kanal ID'lerini size terminalden sorar.
// 4. `accounts` listesi doluysa soru sormadan doğrudan kanallara bağlanır.
//
// ⚠️ GÜVENLİK UYARISI:
//    Tokenlerinizi asla herkese açık (public) GitHub depolarına yüklemeyin!
// ─────────────────────────────────────────────────────────────────

module.exports = {
  // Mikrofon ve kulaklık durumu (true = kapalı, false = açık)
  selfMute: true,
  selfDeaf: true,

  // `channelId` alanı boş bırakılan hesaplar için kullanılacak varsayılan Ses Kanalı ID'si (isteğe bağlı)
  defaultChannelId: "",

  // Bağlanacak hesap listesi
  // Örnek:
  // accounts: [
  //   { token: "BURAYA_TOKEN_1", channelId: "BURAYA_SES_KANAL_ID_1" },
  //   { token: "BURAYA_TOKEN_2", channelId: "BURAYA_SES_KANAL_ID_2", guildId: "" },
  // ],
  accounts: [],
};
