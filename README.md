# Thiệp Giáng sinh

Thiệp Giáng sinh tương tác trong một file duy nhất: [`index.html`](index.html).

Luồng: phong thư → bức thư → hộp quà → trái tim → kỷ niệm (bộ đếm thời gian yêu nhau và ảnh) → mở lại thiệp.

## Mở thiệp
- Mở trực tiếp `index.html` trên trình duyệt, hoặc
- Bật GitHub Pages (Settings → Pages → Deploy from branch `main`, thư mục `/`) rồi gửi link.

## Thêm ảnh
1. Chép ảnh vào thư mục `photos/`, đặt tên `1.jpg`, `2.jpg`, … `6.jpg`.
2. Muốn thêm chú thích hoặc thêm ảnh: sửa danh sách `PHOTOS` ở đầu `parts/memories.js`, rồi build lại.

Ảnh nào chưa có file sẽ tự ẩn; nếu chưa có ảnh nào, trang kỷ niệm chỉ hiện bộ đếm.
Để xem trước khung ảnh khi chưa có ảnh, mở `index.html?mau`.
Ảnh nên dọc (tỉ lệ 4:5) và dưới 500 KB mỗi ảnh để tải nhanh trên điện thoại.

## Ngày bắt đầu yêu nhau
Sửa `LOVE_START` ở đầu `parts/memories.js` (mặc định `2026-07-28T00:00:00+07:00`), rồi build lại.

## Nhạc nền
Đặt file nhạc cạnh `index.html` với tên `music.mp3`. Nút bật/tắt nhạc ở góc trên bên phải chỉ hiện khi tìm thấy file, và nhạc tự bật khi mở phong thư.
`.gitignore` bỏ qua file nhạc, nên nhạc không bị đẩy lên repo.

## Sửa và build lại
`index.html` được ghép từ các phần trong `parts/`:

| File | Nội dung |
|---|---|
| `parts/core.html` | Khung trang, màu sắc, font, nhạc nền |
| `parts/scene.*` | Bầu trời, tuyết, cây thông, parallax, hiệu ứng hạt |
| `parts/letter.*` | Phong thư, hiệu ứng mở, nội dung thư |
| `parts/gift.*` | Hộp quà, trái tim, lời nhắn |
| `parts/memories.*` | Bộ đếm thời gian yêu nhau, ảnh kỷ niệm, nút mở lại thiệp |

Sau khi sửa, chạy `python3 build.py` để tạo lại `index.html`. Cách các phần nối với nhau được mô tả trong `CONTRACT.md`.
