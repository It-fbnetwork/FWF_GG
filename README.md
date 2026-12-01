# Face Wash Fox — Ưu đãi và đặt lịch

Landing page Next.js App Router, React và TypeScript. Bản dựng tĩnh gồm trang chủ, sáu trang dịch vụ, hệ thống chi nhánh và trang cảm ơn. Ảnh, video và phông chữ được phục vụ từ `public/media/`. Hai video dung lượng lớn của ACNE và Combo 4 được lưu theo từng phần trong `public/media/video-parts/`. Function `/api/video` phục vụ MP4 gốc theo byte range để trình duyệt dùng đúng luồng video và timestamp mà mỗi tệp triển khai vẫn nhỏ hơn giới hạn Cloudflare Pages. Kiểm thử hai video này bằng preview của nền tảng hoặc máy chủ nối cùng function.

Bố cục theo từng trang nằm trong `src/data/layout/`, với CSS dùng chung tại `public/layout/`. Các tương tác trình duyệt nằm trong `src/app/original-interactions.tsx` và `src/app/original-carousel.ts`. Form gọi function của nền tảng, với luồng nhận đăng ký mô tả bên dưới.

## Phát triển và build

Dùng Node.js 22 trở lên.

```sh
npm ci
npm run dev
npm run build
```

Next.js xuất HTML và tài nguyên vào `out/`. `npm run dev` phục vụ giao diện và API đặt lịch tại `/api/booking/`, với thông tin xác thực từ `.env.local`. Bản build tĩnh dùng function của Vercel hoặc Cloudflare Pages cho API.

## Vercel

Import thư mục này làm root của project. `vercel.json` đặt preset **Other**, build command `npm run build` và output `out`. Vercel phục vụ `api/booking.ts` tại `/api/booking`. Thiết lập biến môi trường trước khi deploy để mở đăng ký.

## Cloudflare Pages

Kết nối repo trong Workers & Pages và chọn Pages. Đặt build command `npm run build`, output `out`, với root trỏ vào thư mục này. `wrangler.jsonc` khai báo cấu hình Pages và `functions/api/booking.ts` là Pages Function. Khi deploy trực tiếp qua Wrangler, chạy từ thư mục gốc để Wrangler thấy cả frontend và Function.

```sh
npm run build
npx wrangler pages deploy out
```

## Nhận đăng ký qua Google Sheets

Đặt `GOOGLE_SERVICE_ACCOUNT_EMAIL` và `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` trong biến môi trường của Vercel và secrets của Cloudflare Pages. Bật Google Sheets API cho service account và chia sẻ [spreadsheet đích](https://docs.google.com/spreadsheets/d/1rIrX_F21HG88E2ktE388stV-a0h64VULptlICAeXLDU/edit?gid=1457866028) với quyền Editor cho tài khoản đó. Khóa chỉ dùng ở phía máy chủ.

Form thêm một dòng vào tab **Landing Page - mới**. Cột A–F ghi tên, số điện thoại, nguồn LDP, cơ sở, ngày tạo và giờ tạo theo giờ Việt Nam. Số điện thoại nội địa ghi kiểu số theo dữ liệu hiện có, số có dấu `+` ghi dạng văn bản. Cột Z–AD ghi `gclid`, `utm_source`, `utm_medium`, `utm_campaign` và `utm_term` khi có. Cột G–Y để trống tại dòng mới để dành cho vận hành và báo cáo. Các dòng cũ được giữ nguyên.

Trang cảm ơn chỉ mở sau khi Google Sheets xác nhận ghi thành công.

Danh sách tỉnh thành và cơ sở trong form lấy từ [API chi nhánh đã công bố](https://cuahang.facewashfox.com/api/branches?published=true). Form đọc qua `/api/branches` và làm mới mỗi phút khi trang đang hiển thị. API đặt lịch xác thực chi nhánh theo cùng nguồn trước khi ghi Google Sheets.
