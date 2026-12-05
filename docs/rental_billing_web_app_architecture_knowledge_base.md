# Rental Billing Web App — Architecture & Knowledge Base

## 1. Mục tiêu & Ràng buộc hệ thống

Hệ thống web app chạy **mobile-first** (PWA trên trình duyệt điện thoại) hỗ trợ tính tiền nhà hàng tháng cho **8 căn nhà**, tối ưu cho việc nhập liệu từ ảnh chụp sổ tay viết tay và xuất hóa đơn dạng thẻ/hình ảnh để gửi cho người thuê.

### Ràng buộc cốt lõi
* **Chi phí vận hành = 0đ:** Không deploy database riêng (không tốn phí hosting/instance DB), tận dụng free tier của các dịch vụ serverless và Google Workspace.
* **Lưu trữ bền vững:** Dùng **Google Sheets** làm nơi lưu cấu hình và lịch sử, kết nối qua **Google Apps Script** (không phụ thuộc `localStorage` dễ mất khi đổi máy hoặc xóa cache trình duyệt).
* **Tính toán đơn giản:** Không có phí phát sinh cố định (không rác/wifi/vệ sinh mặc định). Khi giá thuê cơ bản hoặc đơn giá nước thay đổi, cập nhật trực tiếp trên Google Sheet.
* **Không tích hợp thanh toán:** Không chèn mã QR chuyển khoản hay cổng thanh toán trên hóa đơn.

---

## 2. Kiến trúc tổng thể (Zero-Backend / Serverless)

```text
[Mobile Browser (PWA)]
       │
       ├── 1. Upload ảnh ──────────► [Serverless Route / API] ──► [Gemini 2.5 Flash API]
       │                             (Giấu API Key)              (Trả về JSON theo schema)
       │
       ├── 2. Đọc Config & Last Row ◄──► [Google Apps Script Web App] ◄──► [Google Sheets]
       │    Ghi lịch sử tháng mới  ◄──► (Kèm SECRET_TOKEN)          ◄──► (1 Config + 8 Tab nhà)
       │
       └── 3. Render Bill Cards & Export PNG (html-to-image) ──► [Web Share API / Tải ảnh]
```

### Thành phần công nghệ chi tiết

#### Frontend (Mobile-First PWA)
* **Framework & Ngôn ngữ:** **Next.js (App Router)** để đảm bảo type-safe cho dữ liệu OCR, cấu hình phòng và công thức tính tiền.
* **Styling & UI:** **Tailwind CSS** thiết kế theo hướng *mobile-first* (nút bấm lớn, dễ thao tác một tay, cuộn dọc mượt mà, thanh hành động cố định dưới đáy màn hình).
* **PWA (Progressive Web App):** Cấu hình `manifest.json` và service worker (hoặc `vite-plugin-pwa`) để mẹ có thể bấm **"Thêm vào Màn hình chính"** trên iOS/Android và mở như một ứng dụng độc lập.
* **Client-side Image Export & Sharing:** Dùng **`html-to-image`** (hoặc `html2canvas`) để chuyển các DOM hóa đơn thành ảnh PNG ngay trên trình duyệt, kết hợp **`navigator.share` (Web Share API)** để gửi trực tiếp qua Zalo/tin nhắn hoặc tải ảnh về máy.

#### AI Vision / OCR
* **Model:** **`gemini-2.5-flash`** gọi qua endpoint/route phía server để giữ an toàn `GEMINI_API_KEY`.
* **Structured Output:** Sử dụng schema JSON (`responseSchema`) để ép model trả về đúng cấu trúc danh sách phòng, tiền điện và số nước mới, giảm tối đa lỗi parse dữ liệu.

#### Storage & Bridge
* **Google Sheets:** Đóng vai trò database nhẹ gồm 1 tab cấu hình (`Config`) và 8 tab lịch sử riêng cho 8 căn nhà.
* **Google Apps Script:** Triển khai dưới dạng **Web App** (`doGet` và `doPost`), xác thực cơ bản bằng `SECRET_TOKEN` để đọc/ghi dữ liệu mà không cần dựng backend server riêng.

---

## 3. Kiến trúc Deploy & Hosting (0đ chi phí)

Hệ thống được thiết kế để triển khai toàn bộ trên **Free Tier** của các nền tảng serverless phổ biến:

### Lựa chọn Hosting Frontend + Serverless API
1. **Vercel (Khuyến nghị nếu dùng Next.js):**
   * Kết nối trực tiếp GitHub repo, tự động build & deploy khi push code.
   * Hỗ trợ sẵn **Serverless Functions / Route Handlers** (`/api/ocr`, `/api/billing`) để gọi Gemini API và Google Apps Script mà không làm lộ `GEMINI_API_KEY` hay `APPS_SCRIPT_URL` / `SECRET_TOKEN` ra client.
   * Có sẵn CDN toàn cầu, HTTPS miễn phí và preview URL cho từng bản cập nhật.

### Quản lý biến môi trường (Environment Variables)
Cấu hình các biến bí mật trên dashboard của Vercel hoặc Cloudflare Pages (tuyệt đối không commit lên Git):
* `GEMINI_API_KEY`: API key gọi Gemini 2.5 Flash.
* `SHEETS_WEBAPP_URL`: URL Web App đã publish từ Google Apps Script.
* `SHEETS_SECRET_TOKEN`: Chuỗi token bí mật dùng chung giữa API route và Google Apps Script.

### Quy trình cập nhật & vận hành
* **Cập nhật code / giao diện:** Push lên nhánh chính của Git repo -> nền tảng hosting tự động build và phát hành bản mới sau vài chục giây.
* **Cập nhật giá thuê / giá nước:** Mở trực tiếp file Google Sheet trên trình duyệt hoặc điện thoại, chỉnh sửa trên tab `Config` (có hiệu lực ngay cho các lần tính tiếp theo, không cần redeploy app).

---

## 4. Quy ước dữ liệu trên ảnh chụp & Logic tính toán

### Input trên ảnh mẹ chụp
Mỗi dòng tương ứng 1 căn nhà, chỉ cần ghi **3 thông tin**:
1. **Tên nhà** (ví dụ: Linh, Bình, Nghĩa, Minh, Cảnh, Hưởng, Khiêm, Tuyết).
2. **Tiền điện tháng này** (ví dụ: `495.000` -> chuẩn hóa thành số `495000`).
3. **Số nước tháng này** (chỉ số đồng hồ nước mới nhất).

> **Lưu ý về `Nước cũ`:** Mẹ không cần ghi `Nước cũ` lên giấy. Khi mở app, hệ thống tự truy xuất **chỉ số nước mới của dòng cuối cùng** trong tab tương ứng của căn nhà đó để làm `Nước cũ` cho kỳ hiện tại.

### Công thức tính tiền
Với mỗi căn nhà trong kỳ tính (`MM/YYYY`):

* **Số khối nước tiêu thụ:**
  $$\text{water\_used} = \text{new\_water} - \text{old\_water}$$
* **Tiền nước:**
  $$\text{water\_cost} = \text{water\_used} \times \text{water\_unit\_price}$$
* **Tổng tiền tháng của căn nhà:**
  $$\text{total\_cost} = \text{base\_rent} + \text{elec\_cost} + \text{water\_cost}$$

---

## 5. Cấu trúc Google Sheets (9 Tabs)

File Google Sheet gồm **1 tab cấu hình** và **8 tab lịch sử riêng biệt**. Tên tab lịch sử và ID cố định của từng căn là `House 1` đến `House 8`; tên gọi thực tế có thể đổi trong `Config` mà không đổi ID hoặc tab.

### Tab `Config`
* Lưu `water_unit_price` (đơn giá 1 khối nước).
* Lưu danh sách 8 căn nhà:
  * `houseId`: ID cố định, từ `House 1` đến `House 8`; đồng thời là tên tab lịch sử tương ứng.
  * `houseName`: Tên gọi dễ nhận biết của căn nhà (ví dụ: Linh, Bình), dùng để hiển thị và gọi tên trong app.
  * `baseRent`: Tiền nhà cơ bản hàng tháng.
  * `aliasNames`: Danh sách biến thể tên/viết tắt để hỗ trợ map tên OCR về đúng `houseId`.

### 8 Tab lịch sử theo từng căn nhà (`House 1` đến `House 8`)

Mỗi tab được xác định bằng `houseId`, không đặt theo `houseName`. Khi đổi `houseName` trong `Config`, lịch sử vẫn nằm nguyên tab và ID cũ.
Khi chuyển từ các tab đang đặt tên theo người thuê, đổi tên từng tab sang `House 1`–`House 8` theo đúng nhà tương ứng và giữ nguyên dữ liệu lịch sử.

Mỗi tháng thêm **1 dòng mới** vào cuối tab tương ứng:

| Tháng/Năm | Tiền nhà | Tiền điện | Nước cũ | Nước mới | Tiêu thụ (m³) | Đơn giá nước | Tiền nước | Tổng cộng |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `10/2026` | `3000000` | `450000` | `195` | `208` | `13` | `15000` | `195000` | `3645000` |
| `11/2026` | `3000000` | `495000` | `208` | `219` | `11` | `15000` | `165000` | `3660000` |

### Quy ước thao tác của Apps Script
* **`GET`:** Đọc `Config` + lấy **dòng cuối cùng (`lastRow`)** của từng tab theo `houseId`, trả về `houseId`, `houseName`, giá thuê và dữ liệu kỳ trước.
* **`POST`:** Nhận danh sách 8 bản ghi đã xác nhận từ client:
  * Mở đúng tab theo `houseId` (`House 1` đến `House 8`); không dùng `houseName` làm tên tab.
  * Nếu dòng cuối cùng đã có cùng `Tháng/Năm` (`period`), thực hiện **ghi đè** dòng đó (tránh tạo dòng trùng khi tính lại).
  * Nếu chưa có, **append** 1 dòng mới vào cuối tab.
* **Khởi tạo ban đầu:** Cần có ít nhất 1 dòng dữ liệu mốc trước đó ở mỗi tab nhà để làm `Nước cũ` cho lần tính đầu tiên.
* **Xóa/reset một kỳ (thủ công):** Trong Apps Script, sửa `targetMonth` và `targetYear` ở đầu hàm `deleteHistoryForConfiguredPeriod`, sau đó chạy hàm này riêng để xóa các dòng có `period` trùng khớp trên 8 tab nhà. Hàm không được gọi tự động sau `POST`/nút lưu lịch sử; kết quả chạy ghi số dòng đã xóa theo từng tab vào execution log.

---

## 6. Luồng vận hành & Edge Cases trên Mobile

### 3 trạng thái chính của App
1. **Chụp / Chọn ảnh:** Cho phép mở camera sau (`capture="environment"`) hoặc chọn ảnh từ thư viện; có lối vào xem lại lịch sử.
2. **Kiểm tra & Chỉnh sửa (Review):**
   * Hiển thị 8 thẻ dọc cho 8 nhà với dữ liệu đã bóc tách từ Gemini + `Nước cũ` tự điền từ dòng cuối của tab nhà tương ứng.
   * Hiển thị tên nhà từ `Config` và kỳ tính tiền ở chế độ chỉ đọc. Chỉ sửa tiền điện và số nước mới; số nước cũ lấy từ Google Sheets và không cho chỉnh sửa.
3. **Xuất hóa đơn & Lưu lịch sử:**
   * Lưu dữ liệu 8 nhà qua Apps Script `POST`.
   * Render 8 thẻ hóa đơn (gồm: Tên nhà, Tháng/Năm, Tiền nhà, Tiền điện, Nước cũ - Nước mới - Số khối - Tiền nước, Tổng tiền) thành ảnh PNG để chia sẻ qua Zalo hoặc tải về máy, kèm bảng/danh sách tổng hợp để tiện đối chiếu.

### Các Edge Case cần xử lý
* **Chỉ số nước mới nhỏ hơn nước cũ (`new_water < old_water`):** Cảnh báo validate trên form (trừ trường hợp thay đồng hồ mới thì người dùng chủ động sửa lại số).
* **Chữ viết tay thiếu dấu hoặc hơi lệch tên:** Chuẩn hóa/map tên theo `aliasNames` từ tab `Config`; cập nhật alias trong Config nếu cần cải thiện nhận diện.
* **Tính lại cùng một tháng:** Logic `POST` kiểm tra trùng `Tháng/Năm` ở dòng cuối để overwrite thay vì nhân đôi record.
* **Thay đổi giá thuê hoặc giá nước:** Sửa trực tiếp trên tab `Config` của Google Sheet; các lần tính sau sẽ tự động áp dụng mức giá mới.