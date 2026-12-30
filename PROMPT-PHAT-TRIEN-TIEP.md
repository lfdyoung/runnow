# 🤖 Prompt Mẫu Để Tiếp Tục Phát Triển Game "Run Now — Đuổi Bắt Tuổi Thơ"

Bạn chỉ cần mở thư mục game trong công cụ AI lập trình (Antigravity, Cursor, Claude Code, Copilot...) rồi copy-paste **Prompt Gốc** bên dưới và điền thêm ý tưởng bạn muốn làm!

---

## 📋 PROMPT GỐC (Copy gửi cho AI để nắm toàn bộ dự án)

```text
Mình đang phát triển tiếp game web "Run Now — Đuổi Bắt Tuổi Thơ" nằm trong thư mục này.
Game viết bằng HTML5 Canvas 2.5D + CSS + Vanilla JavaScript thuần (không cần bundler/build step, dùng namespace `window.RunNow` và thẻ `<script defer>` để mở trực tiếp `index.html` hay host trên GitHub Pages đều chạy).

Cấu trúc hiện tại:
- `index.html` & `css/style.css`: Sảnh chọn chế độ (PvE, PvP Chung Máy, PvP Online), chọn 6 nhân vật, màn hình chơi, HUD, phím ảo mobile.
- `js/constants.js`: Hằng số game (`23x15` ô), 6 nhân vật & kỹ năng (`ti`, `bong`, `teo`, `meo`, `ut`, `vang`), 6 vật phẩm tuổi thơ, 4 biểu cảm, 4 mini-event.
- `js/audio.js`: Web Audio API tổng hợp toàn bộ SFX, nhịp tim khi người đuổi áp sát và nhạc nền ngũ cung.
- `js/maps.js`: 8 bản đồ 2.5D tuổi thơ (`BIOMES`), sinh map tất định theo seed (`seededRng`), kiểm tra thông đường bằng BFS, địa hình tương tác (`BUSH` ẩn thân, `MUD` làm chậm, `PAD` tấm nhún), báo trước 2.8s bằng khung nét đứt khi sắp đổi map.
- `js/renderer.js`: Vẽ nhân vật chibi hoạt hình + chân dung live trong sảnh + hiệu ứng hạt, khói, vòng sóng, viền căng thẳng nhịp tim.
- `js/ai.js`: Bot PvE 3 độ khó (`easy`, `normal`, `hard`) hỗ trợ 1v1 và Sinh Tồn 1v2/1v3.
- `js/net.js` & `js/config.js`: Đồng bộ PvP Online (hỗ trợ cắm WebSocket Server riêng như `server-optional/cloudflare-worker.js`, hoặc tự dự phòng Relay/P2P).
- `js/game.js`: Engine chính (60fps, client-side local movement + lag-compensated `tagClaim`, đổi map đồng bộ 35-byte theo seed).

Hãy đọc nhanh các file trên để nắm kiến trúc, giữ nguyên phong cách code sạch, không làm hỏng chế độ PvE / Local PvP / Online PvP, và kiểm tra cú pháp JS sau khi sửa.

Nhiệm vụ mình muốn bạn làm tiếp là:
[ĐIỀN TÍNH NĂNG BẠN MUỐN THÊM VÀO ĐÂY]
```

---

## 💡 Gợi Ý Các Tính Năng Hay Bạn Có Thể Nhờ AI Làm Tiếp

Copy 1 trong các đoạn dưới dán vào chỗ `[ĐIỀN TÍNH NĂNG...]`:

### 1. Nâng cấp Online lên 3–4 người chơi cùng lúc (Sinh Tồn / Đuổi Bắt Nhóm Bạn)
> Nâng cấp `js/net.js`, `js/game.js` và `server-optional/cloudflare-worker.js` để 1 phòng Online hỗ trợ tối đa 4 người chơi cùng lúc (1 người đuổi vs 3 người chạy, hoặc chế độ Nhiễm Bệnh — ai bị bắt trở thành người đuổi cùng đi săn người còn lại!).

### 2. Nâng cấp đồ họa & cảm giác chơi (Game Feel)
> Nâng cấp thêm đồ họa 2.5D trong `js/maps.js` và `js/renderer.js`: thêm bóng đổ mượt hơn, hiệu ứng dấu chân trên bùn/đất, camera zoom nhẹ khi sắp bị tóm, thêm 4 map tuổi thơ mới (Bãi Biển Chiều Tà, Đồi Diều Gió Lộng, Sân Bóng Đá Bụi, Rạp Chiếu Bóng Làng).

### 3. Thêm hệ thống Skin, Thành Tựu & Bảng Xếp Hạng Lưu Trên Máy
> Thêm hệ thống Xu Tuổi Thơ (thưởng sau mỗi trận) lưu bằng `localStorage`, cửa hàng mở khóa phụ kiện/mũ (Nón cối, Kính râm, Bờm tai thỏ, Khăn rằn...) và bảng thành tựu (ví dụ: "Vua Lách Đỉnh", "Sống Sót 1v3 Khó").

### 4. Tối ưu trải nghiệm Điện Thoại (Mobile-First)
> Chuyển phím D-pad ảo thành cần điều khiển Analog Joystick mượt 360 độ ở góc trái màn hình, hỗ trợ xoay ngang màn hình toàn màn hình (Fullscreen API) và tối ưu giao diện HUD cho màn hình điện thoại nhỏ.

### 5. Tự tạo phòng Công Khai (Quick Match)
> Thêm danh sách phòng đang mở hoặc nút "Ghép Ngẫu Nhiên" trên server WebSocket để người chơi có thể vào chung phòng với người lạ ngoài việc gửi link cho bạn bè.
