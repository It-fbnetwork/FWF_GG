# Face Wash Fox — Ưu đãi và đặt lịch

Landing page Next.js App Router, React và TypeScript. Bản dựng tĩnh gồm trang chủ, sáu trang dịch vụ, hệ thống chi nhánh và trang cảm ơn. Ảnh, video và phông chữ được phục vụ từ `public/media/`. Hai video dung lượng lớn của ACNE và Combo 4 được lưu theo từng phần trong `public/media/video-parts/`. Function `/api/video` phục vụ MP4 gốc theo byte range để trình duyệt dùng đúng luồng video và timestamp mà mỗi tệp triển khai vẫn nhỏ hơn giới hạn Cloudflare Pages. `npm run dev` chỉ phục vụ giao diện, nên kiểm thử hai video này bằng preview của nền tảng hoặc máy chủ nối cùng function.

Bố cục theo từng trang nằm trong `src/data/layout/`, với CSS dùng chung tại `public/layout/`. Các tương tác trình duyệt nằm trong `src/app/original-interactions.tsx` và `src/app/original-carousel.ts`. Form gọi function của nền tảng, với luồng nhận đăng ký mô tả bên dưới.

## Phát triển và build

Dùng Node.js 22 trở lên.

```sh
npm ci
npm run dev
npm run build
```

Next.js xuất HTML và tài nguyên vào `out/`. Máy chủ `npm run dev` phục vụ giao diện. Để thử API đặt lịch cùng giao diện, dùng môi trường preview của Vercel hoặc Cloudflare Pages.

## Vercel

Import thư mục này làm root của project. `vercel.json` đặt preset **Other**, build command `npm run build` và output `out`. Vercel phục vụ `api/booking.ts` tại `/api/booking`. Thiết lập biến môi trường trước khi deploy để mở đăng ký.

## Cloudflare Pages

Kết nối repo trong Workers & Pages và chọn Pages. Đặt build command `npm run build`, output `out`, với root trỏ vào thư mục này. `wrangler.jsonc` khai báo cấu hình Pages và `functions/api/booking.ts` là Pages Function. Khi deploy trực tiếp qua Wrangler, chạy từ thư mục gốc để Wrangler thấy cả frontend và Function.

```sh
npm run build
npx wrangler pages deploy out
```

## Nhận đăng ký

Đặt `BOOKING_WEBHOOK_URL` thành URL HTTPS của hệ thống nhận đăng ký trên mỗi môi trường. Nếu hệ thống yêu cầu Bearer token, đặt `BOOKING_WEBHOOK_TOKEN` trong cấu hình secret. Dùng endpoint nhận POST trực tiếp, trả HTTP 2xx khi đã tiếp nhận dữ liệu.

Payload JSON gồm `name`, `phone`, `city`, `branch`, `source`. Form trang chủ thêm `combo` và form từ trang chi nhánh thêm `store`. API xác thực trường và chuyển tiếp phía máy chủ. Trang cảm ơn chỉ mở sau khi endpoint trả thành công. Khi thiếu cấu hình, form báo lỗi và hiện hotline.
