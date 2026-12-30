(function (global) {
  'use strict';
  // Tuỳ chọn: nếu sau này bạn tự dựng WebSocket server riêng (Node.js / VPS / Cloudflare...),
  // chỉ cần điền link wss:// vào đây. Để trống '' sẽ dùng kết nối P2P / Relay công cộng mặc định.
  global.RunNowConfig = {
    wsUrl: 'wss://run-now-relay.runnowv.workers.dev'
  };
})(window);
