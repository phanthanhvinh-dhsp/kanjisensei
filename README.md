# KanjiSensei — Học 2.185 Hán Tự Tiếng Nhật JLPT N5–N1 (PWA)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/phanthanhvinh-dhsp/kanjisensei)

Ứng dụng web & PWA học Hán tự tiếng Nhật toàn diện (hỗ trợ **Tiếng Việt / English / 日本語**):

- **2.185 Hán tự JLPT N5–N1** phân chia theo cấp độ và **6 nhóm chủ đề lớn × 5 nhóm nhỏ**.
- **Số nét chuẩn KanjiVG (1–2–3–4)**, hoạt họa viết từng nét, bộ thủ chiết tự, âm On/Kun và từ ghép thực dụng kèm ngữ pháp.
- **Lộ trình ôn tập SRS (SM-2)** với Flashcard tương tác, gõ đáp án Romaji → Hiragana (kiểu WaniKani), trắc nghiệm ngữ cảnh, luyện viết từ trí nhớ và vẽ tay nhận diện chữ Hán.
- **Phân tích điểm mạnh / lỗi sai & Ghi chú tiến độ tự động** sau mỗi buổi học (chạy hoàn toàn cục bộ, không tốn token AI).
- **Hệ thống Tài khoản, Admin Dashboard & Bảng xếp hạng chung** đồng bộ giữa nhiều thiết bị + cài được thành **App PWA** trên iPhone, iPad, Android và máy tính.

---

## Đưa lên Web miễn phí bằng 1 cú bấm (Render.com)

1. Bấm nút **Deploy to Render** ở đầu trang (hoặc vào [render.com](https://render.com) → **New +** → **Blueprint** → chọn repo `kanjisensei`).
2. Render tự đọc file `render.yaml`, chạy `npm install --include=dev && npm run build` và khởi động `npm start`.
3. Sau ~2 phút, bạn nhận được link HTTPS dạng `https://kanjisensei-xxxx.onrender.com`.

### Cài lên điện thoại như App thật (PWA)
- **iPhone / iPad (Safari):** Mở link web → bấm nút **Chia sẻ (Share)** → **Thêm vào Màn hình chính (Add to Home Screen)**.
- **Android (Chrome):** Mở link web → bấm biểu tượng **Cài đặt ứng dụng** trên thanh địa chỉ hoặc menu **⋮ → Thêm vào màn hình chính**.

### Lưu tài khoản & Bảng xếp hạng vĩnh viễn miễn phí (Neon PostgreSQL)
- Gói Render Free dùng ổ đĩa tạm (tự xóa `database.json` sau ~15 phút ngủ). Để **lưu tài khoản, tiến độ học SRS & Rank vĩnh viễn 100% miễn phí**:
  1. Vào [neon.tech](https://neon.tech) → đăng nhập bằng tài khoản GitHub → tạo 1 project mới (gói Free).
  2. Copy dòng **Connection String** (bắt đầu bằng `postgresql://...`).
  3. Vào Render Dashboard → dịch vụ `kanjisensei` → **Environment** → thêm biến **`DATABASE_URL`** = chuỗi vừa copy → **Save Changes**.
- Server sẽ tự tạo 4 bảng PostgreSQL (`ks_users`, `ks_stores`, `ks_sessions`, `ks_announcements`) và lưu vĩnh viễn mọi dữ liệu. Tài khoản quản trị mặc định khi khởi tạo mới: `admin` / `Admin@2026` (có thể đổi bằng biến `ADMIN_INITIAL_PASSWORD`).

---

## Chạy trên máy cục bộ

```bash
npm install
npm run dev       # Chạy môi trường phát triển tại http://127.0.0.1:5173
```

Hoặc chạy bản Production (mở được từ điện thoại cùng Wi-Fi):

```bash
npm run build
npm start
```
