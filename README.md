# Thiệp Giáng sinh

Thiệp Giáng sinh tương tác trong một file duy nhất: [`index.html`](index.html).

## Mở thiệp
- Mở trực tiếp `index.html` trên trình duyệt, hoặc
- Bật GitHub Pages (Settings → Pages → Deploy from branch `main`, thư mục `/`) rồi gửi link.

## Nhạc nền (tuỳ chọn)
Đặt file nhạc cùng thư mục với `index.html` và đặt tên `music.mp3`.
Nút bật/tắt nhạc ở góc trên bên phải chỉ hiện khi tìm thấy file. Nhạc tự bật khi mở phong thư.

## Sửa và build lại
`index.html` được ghép từ các phần trong `parts/`:

| File | Nội dung |
|---|---|
| `parts/core.html` | Khung trang, màu sắc, font, nhạc nền |
| `parts/scene.*` | Bầu trời, tuyết, cây thông, parallax, hiệu ứng hạt |
| `parts/letter.*` | Phong thư, hiệu ứng mở, nội dung thư |
| `parts/gift.*` | Hộp quà, trái tim, lời nhắn cuối, nút mở lại |

Sau khi sửa, chạy `python3 build.py` để tạo lại `index.html`. Cách các phần nối với nhau được mô tả trong `CONTRACT.md`.
