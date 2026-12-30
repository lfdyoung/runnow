# 📘 Hướng Dẫn Từ A → Z: Chạy Game, Đẩy Lên GitHub Pages & Deploy Cloudflare Workers (0đ)

Tài liệu này dành cho bạn để vừa có thể **phát triển game trực tiếp trên máy**, vừa biết cách **đưa game lên mạng chơi PvP Online real-time (~25–35ms ở Việt Nam) hoàn toàn miễn phí 0đ, không cần thẻ tín dụng**.

---

## Phần 1: Chạy & phát triển game ngay trên máy (Không cần cài gì)

1. Giải nén thư mục game.
2. Nhấp đúp mở file **`index.html`** bằng Chrome / Edge / Firefox là chơi được ngay (cả PvE lẫn PvP 2 người chung máy).
3. Nếu muốn chỉnh code và xem thay đổi tiện hơn, mở thư mục bằng VS Code và dùng tiện ích **Live Server**.

### Sơ đồ cấu trúc dự án
- `index.html` — Giao diện chính (Sảnh, Chọn nhân vật, Phòng Online, Màn chơi, HUD, Phím ảo mobile).
- `css/style.css` — Giao diện màu sắc, responsive desktop & điện thoại.
- `js/constants.js` — Tốc độ, thông số thể lực, 6 nhân vật, 6 vật phẩm, biểu cảm, mini-event.
- `js/audio.js` — Âm thanh hiệu ứng, tiếng tim đập & nhạc nền ngũ cung tự tổng hợp bằng Web Audio API (không cần file mp3).
- `js/maps.js` — 8 bản đồ 2.5D tự sinh theo seed (đảm bảo luôn thông đường bằng BFS) + bụi rậm ẩn thân, vũng bùn, tấm nhún.
- `js/renderer.js` — Vẽ nhân vật chibi hoạt hình, vòng kỹ năng, hạt hiệu ứng, ánh sáng đêm Trung Thu.
- `js/ai.js` — Bot PvE 3 độ khó (`easy` / `normal` / `hard`) + chế độ Sinh Tồn 1v2 / 1v3.
- `js/net.js` — Hệ thống mạng Online (hỗ trợ cả Server WebSocket riêng tốc độ cao lẫn kênh Relay/P2P dự phòng).
- `js/config.js` — File duy nhất cần điền link `wss://...` nếu bạn muốn cắm Server Cloudflare riêng (mặc định để trống `''`).
- `js/game.js` — Engine chính: vòng lặp 60fps, vật lý trượt góc, kỹ năng nhân vật, lag-compensation bắt người, đổi map liên tục.
- `server-optional/` — Mã nguồn mẫu server WebSocket Cloudflare Workers + Durable Objects (chỉ dùng nếu bạn muốn ping siêu thấp ~25ms).

> **Lưu ý bảo mật:** Toàn bộ dự án **KHÔNG chứa bất kỳ API key, mật khẩu hay token nào**.

---

## Phần 2: Tạo tài khoản GitHub & bật GitHub Pages (0đ)

Đưa game lên GitHub Pages giúp bạn có link web đẹp dạng `https://<ten-github>.github.io/run-now/` để gửi cho bạn bè bấm vào chơi ngay trên điện thoại hoặc máy tính.

### Bước 1: Tạo tài khoản GitHub & cài Git
1. Vào https://github.com/signup đăng ký tài khoản miễn phí.
2. Cài Git cho máy tính tại https://git-scm.com/downloads (Windows cứ bấm Next mặc định).
3. Mở Terminal (PowerShell trên Windows) cấu hình tên và email Git lần đầu:
   ```bash
   git config --global user.name "TenCuaBan"
   git config --global user.email "emailcuaban@gmail.com"
   ```

### Bước 2: Tạo Repository mới trên GitHub
1. Đăng nhập GitHub → vào https://github.com/new
2. **Repository name:** đặt tên (ví dụ `run-now`).
3. Chọn **Public** (GitHub Pages miễn phí yêu cầu Public).
4. **KHÔNG** tick thêm *Add a README file* hay *.gitignore* để repo trống sạch.
5. Bấm **Create repository** → copy link dạng `https://github.com/<TenCuaBan>/run-now.git`.

### Bước 3: Đẩy code game lên GitHub
Mở Terminal ngay trong thư mục game (thư mục chứa `index.html`), chạy từng lệnh:
```bash
git init -b main
git add .
git commit -m "Initial commit: Run Now game"
git remote add origin https://github.com/<TenCuaBan>/run-now.git
git push -u origin main
```
*(Lần đầu push trên Windows sẽ hiện cửa sổ trình duyệt để bạn bấm xác nhận đăng nhập GitHub.)*

### Bước 4: Bật GitHub Pages
1. Vào repo vừa tạo trên GitHub → chọn tab **Settings** → menu trái chọn **Pages**.
2. Ở mục **Build and deployment → Branch**: chọn **`main`** và thư mục **`/ (root)`** → bấm **Save**.
3. Đợi ~30–60 giây, mở link `https://<TenCuaBan>.github.io/run-now/` là chơi được!

*(Từ sau mỗi lần sửa code, bạn chỉ cần chạy `git add .` → `git commit -m "mo ta"` → `git push`, sau ~30 giây web tự cập nhật!)*

---

## Phần 3: (Tuỳ chọn) Deploy Cloudflare Workers Free để chơi Online siêu mượt ~25–35ms (0đ, KHÔNG cần thẻ tín dụng!)

### Tại sao nên làm bước này nếu hay chơi Online ở xa?
- Khi `js/config.js` để trống `wsUrl: ''`, game dùng Relay công cộng nước ngoài (nếu 4G/NAT không nối thẳng P2P được thì ping sẽ cao ~300–500ms).
- Khi deploy server mẫu trong thư mục `server-optional/` lên **Cloudflare Workers Free (SQLite Durable Objects + Hibernation WebSockets)**:
  - **Chi phí:** **0đ, KHÔNG yêu cầu nhập thẻ tín dụng.** Hạn mức miễn phí **100.000 request/ngày** (với Hibernation WebSockets 20 tin = 1 request → ~2 triệu tin nhắn/ngày, tự reset lúc 7h sáng hằng ngày; vượt hạn mức chỉ tạm dừng chứ không bao giờ tự tính tiền!).
  - **Độ trễ ở Việt Nam:** Cụm máy chủ đặt ngay tại Hồng Kông / Singapore / Việt Nam → **ping thực tế chỉ ~25–35ms**, Wi-Fi hay 4G đều mượt real-time!

### Các bước deploy Cloudflare (mất ~3 phút)

1. **Cài Node.js** (nếu máy chưa có): tải bản LTS tại https://nodejs.org/
2. **Tạo tài khoản Cloudflare miễn phí:**
   - Vào https://dash.cloudflare.com/sign-up (đăng ký bằng Email/Google, **bỏ qua hoàn toàn phần thẻ thanh toán**).
   - **QUAN TRỌNG:** Vào hộp thư Gmail bấm **Verify your email address** ngay! (Nếu chưa xác nhận email, Cloudflare sẽ giữ chưa cấp chứng chỉ SSL `https://` cho subdomain mới).
3. **Đăng nhập Wrangler trên Terminal:**
   Mở Terminal trong thư mục game, chạy:
   ```bash
   npx --yes wrangler login
   ```
   Trình duyệt sẽ mở trang xác nhận OAuth của Cloudflare → bấm **Allow**.
4. **Deploy Server Relay:**
   ```bash
   npx --yes wrangler deploy --config server-optional/wrangler.toml
   ```
   - Lần đầu tiên Wrangler sẽ tự tạo một subdomain dạng `https://run-now-relay.<subdomain>.workers.dev`.
   - **Mẹo tránh lỗi SSL:** Nếu Cloudflare tự sinh subdomain có **2 dấu gạch nối liên tiếp `--` ở vị trí ký tự 3–4** (ví dụ `ab--cd`), hãy vào **Cloudflare Dashboard → Workers & Pages → Subdomain** đổi thành tên chữ liền không dấu gạch (ví dụ `runnowgame`) rồi chạy lại lệnh `npx --yes wrangler deploy --config server-optional/wrangler.toml`.
5. **Kiểm tra server đã sống 100%:**
   Đợi 1–5 phút cho Cloudflare cấp chứng chỉ SSL xong, rồi mở trình duyệt vào:
   ```text
   https://run-now-relay.<subdomain-cua-ban>.workers.dev/health
   ```
   Khi hiện đúng chữ **`Run Now Relay OK`** (không báo lỗi bảo mật) là thành công!
6. **Gắn link server vào game & đẩy lên GitHub:**
   Mở file `js/config.js`, sửa thành:
   ```js
   global.RunNowConfig = {
     wsUrl: 'wss://run-now-relay.<subdomain-cua-ban>.workers.dev'
   };
   ```
   *(Lưu ý dùng `wss://`, không có dấu `/` ở cuối.)*
   Sau đó đẩy lại lên GitHub:
   ```bash
   git add js/config.js
   git commit -m "Enable Cloudflare Workers realtime relay"
   git push
   ```
   Chờ ~30 giây, bấm `Ctrl + F5` tải lại trang GitHub Pages → tạo phòng Online sẽ hiện **`🚀 Server Riêng VN/SG (~30ms)`**!
