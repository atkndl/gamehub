Rol ve Hedef: Bu Three.js projesini basit primitif görünümünden çıkarıp modern, stilize low-poly / diorama kalitesine yükselt.

Zorunlu Grafik Kuralları:

Renderer & Ton Eşleme: ACESFilmicToneMapping, outputColorSpace = SRGBColorSpace, PCFSoftShadowMap ve 2048x2048 gölge haritası kullan.
Işıklandırma: PMREMGenerator + RoomEnvironment ile ortam yansıması ekle. Tek yönlü sert ışık yerine sıcak güneş ışığı (DirectionalLight), soğuk gökyüzü/sıcak zemin HemisphereLight ve hafif FogExp2 atmosferi kur.
Prosedürel Materyaller: Hiçbir yüzeyde düz tek renk MeshBasicMaterial veya çıplak MeshStandardMaterial bırakma. CanvasTexture ile çim, asfalt, beton, ahşap sandık ve oluklu metal konteyner için ayrı ayrı noise/bump/roughness dokuları üret.
Stilize Geometri: Düz küp ve küreler yerine IcosahedronGeometry / DodecahedronGeometry üzerinde hafif vertex gürültüsü (displacement) ve flatShading: true kullan. Binalara, konteynerlere ve duvarlara kenar pahları/çerçeve detayları ekle.
Atmosfer & Efektler: Oyun alanını kapatan opak dev beyaz küre bulutları kaldır; yerlerine yarı saydam, yumuşak doku/partikül tabanlı hareketli bulutlar veya sadece zemine düşen hafif bulut gölgeleri ekle.
Dünya İçi UI (Eşya Etiketleri): Yerdeki eşya etiketlerini sadece oyuncu belirli bir mesafeye (ör. < 8 birim) yaklaştığında göster, boyutlarını küçült ve üst üste binmelerini engelleyecek mesafe/yığınlama mantığı kur.
