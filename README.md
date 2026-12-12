# SILKWORM RETRO — Amiga 500 Tribute (Android & Web)

Amiga 500 klasiği **Silkworm**'dan ilham alan, tamamen ücretsiz ve açık kaynaklı 2D retro *shoot 'em up* oyunu.
Hem tarayıcıda hem de **Capacitor** ile **Android APK** olarak çalışır.

## Özellikler
- **İki Oynanabilir Araç:**
  - **H-89 Helikopter:** Serbest uçuş, çift yönlü top (ileri + yere açılı) ve hava-yer roketi.
  - **J-89 Zırhlı Jip:** Hızlı kara sürüşü, düşman mermisi/tankı üzerinden **zıplama** ve otomatik hedef alan uçaksavar taret.
- **AI Ortak (Co-op Destek):** Tek başınıza oynarken diğer aracı yapay zeka kontrol eder.
- **Boss Savaşları:** Bölüm sonlarında *Goose MK-II* ağır helikopteri ve *Iron Crawler* zırhlı kara aracı.
- **Güçlendirmeler:** `[P]` Silah Seviyesi (Lv1-Lv3), `[S]` Kalkan, `[B]` Akıllı Bomba, `[+]` Ekstra Can.
- **Android Dokunmatik Kontroller:** Çoklu dokunma destekli sanal joystick, ateş, zıpla/roket, akıllı bomba ve oto-ateş.
- **Sıfır Harici Ses/Görsel Dosyası:** Tüm 16-bit piksel grafikler ve Amiga tarzı müzik/ses efektleri kodla üretilir — internetsiz çalışır.

---

## 1. Hemen Bilgisayarda veya Telefonda Test Etme

**En hızlı yol (kurulumsuz):**
`www/index.html` dosyasına doğrudan çift tıklayıp tarayıcıda (Chrome/Edge) hemen oynayabilirsiniz!

**Telefondan kablosuz test etmek için (Node.js kuruluysa):**
Klasörde bir terminal (PowerShell) açıp şu komutu çalıştırın:

```powershell
npx serve www -l 3000
```

Ardından tarayıcıda `http://localhost:3000` adresini açın.
Aynı Wi-Fi ağındaki Android telefondan bilgisayarın yerel IP adresiyle (`http://192.168.x.x:3000`) açıp **Chrome menüsünden "Ana ekrana ekle"** derseniz APK bile derlemeden tam ekran uygulama (PWA) gibi oynayabilirsiniz!

---

## 2. Kurulumsuz & Ücretsiz Android APK Oluşturma (GitHub Actions — Önerilen)

Bilgisayarınıza Android Studio veya Node.js kurmadan otomatik APK alabilirsiniz:

1. Ücretsiz bir [GitHub](https://github.com) hesabı açın (veya giriş yapın).
2. Sağ üstten **+ → New repository** diyerek yeni bir depo oluşturun (ör. `silkworm-retro`).
3. Açılan sayfada **"uploading an existing file"** bağlantısına tıklayın.
4. `silkworm-android` klasöründeki **tüm dosya ve klasörleri** (`.github`, `www`, `package.json`, `capacitor.config.json`) sürükleyip bırakın ve **Commit changes** butonuna basın.
5. Deponuzun üst sekmesinden **Actions** sekmesine girin → **Build Android APK** iş akışı otomatik çalışacaktır (~2-3 dakika sürer).
6. Yeşil tik (✔) olunca iş akışına tıklayıp en alttaki **Artifacts** bölümünden **Silkworm-Retro-Android-APK** zip dosyasını indirin.
7. Zip içindeki `app-debug.apk` dosyasını Android telefonunuza atıp kurun!

---

## 3. Bilgisayarda Android APK Oluşturma (Capacitor + Android Studio)

Gereksinimler (tamamı ücretsiz):
- [Node.js](https://nodejs.org/)
- [Android Studio](https://developer.android.com/studio)

Adımlar:

```powershell
# 1. Bağımlılıkları kurun
npm install

# 2. Android projesini oluşturun (ilk seferde bir kez)
npx cap add android

# 3. Web dosyalarını Android projesine aktarın (oyunda değişiklik yaptıkça çalıştırın)
npx cap sync android

# 4. Android Studio'da açın
npx cap open android
```

Android Studio açıldığında üst menüden:
**Build → Build Bundle(s) / APK(s) → Build APK(s)** yolunu izleyin.
Oluşan `app-debug.apk` dosyasını telefonunuza atıp kurabilirsiniz!

> **İpucu (Yatay Ekran Kilidi):** Android'de oyunun her zaman yatay açılması için `android/app/src/main/AndroidManifest.xml` içindeki `<activity>` etiketine `android:screenOrientation="sensorLandscape"` ekleyebilirsiniz.
