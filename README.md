# 🏃 Run Now — Đuổi Bắt Tuổi Thơ

Game đuổi bắt tuổi thơ viết bằng HTML5 Canvas 2.5D + CSS + JavaScript thuần (không cần build, mở trực tiếp `index.html` là chơi được ngay!).

## 📁 Cấu trúc thư mục
- `index.html` — Giao diện chính (Sảnh, chọn chế độ, chọn nhân vật, màn chơi, HUD).
- `css/style.css` — Giao diện & responsive (máy tính + điện thoại).
- `js/constants.js` — Cấu hình game, 6 nhân vật, 6 vật phẩm, biểu cảm, sự kiện.
- `js/audio.js` — Âm thanh hiệu ứng, nhịp tim & nhạc nền tự tổng hợp bằng Web Audio API.
- `js/maps.js` — 8 bản đồ tuổi thơ 2.5D tự biến đổi liên tục + địa hình tương tác (bụi ẩn thân, bùn, tấm nhún).
- `js/renderer.js` — Vẽ nhân vật chibi hoạt hình, kỹ năng, hiệu ứng hạt & ánh sáng.
- `js/ai.js` — Bot PvE 3 độ khó (Dễ / Vừa / Cao Thủ) + chế độ Sinh Tồn 1v2 / 1v3.
- `js/net.js` — Kết nối PvP Online (hỗ trợ cắm WebSocket server riêng trong `js/config.js` hoặc dùng Relay/P2P mặc định).
- `js/config.js` — Cấu hình địa chỉ WebSocket server riêng (mặc định để trống).
- `js/game.js` — Vòng lặp game, vật lý trượt góc, kỹ năng nhân vật, đồng bộ online.
- `duoi-bat.html` — Bản prototype ban đầu (sao lưu).

## 🎮 Cách chạy
Mở trực tiếp `index.html` bằng trình duyệt (Chrome / Edge / Firefox / Safari), hoặc mở qua Live Server / bất kỳ static host nào.
