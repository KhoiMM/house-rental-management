# Kế hoạch triển khai - Rental Billing Web App

## 1. Mục tiêu

Xây dựng PWA mobile-first và dùng được trên PC để:

- Chọn ảnh sổ tay ghi tiền điện và số nước từ điện thoại hoặc PC.
- Nhận dữ liệu bằng Gemini 2.5 Flash theo schema JSON có kiểm định.
- Tự lấy nước cũ và tiền nhà từ Google Sheets.
- Cho phép xem lại, sửa và xác nhận dữ liệu của 8 căn nhà.
- Tính tiền nước, tổng tiền, lưu lịch sử và xuất hóa đơn PNG.
- Chia sẻ hoặc tải hóa đơn bằng Web Share API.
- Hoạt động với chi phí vận hành 0đ.

## 2. Quyết định nền tảng

| Lĩnh vực | Quyết định |
|---|---|
| Repository | Tạo dự án Next.js mới trong thư mục gốc |
| Framework | Next.js App Router với TypeScript |
| Styling | Tailwind CSS |
| PWA | Web App Manifest và service worker |
| OCR | Gemini 2.5 Flash gọi qua server route |
| Storage | Google Sheets qua Google Apps Script |
| Deploy | Vercel Free Tier |
| Validation | Zod |
| Test | Unit test viết cùng level với logic/component |
| Thư viện export | `html-to-image` hoặc `html2canvas` |
| Thời gian mặc định | Tháng hiện tại theo giờ trình duyệt |
| Chọn ảnh | Cho phép chọn từ thư viện trên điện thoại hoặc file picker trên PC |
| Authentication/Authorization | Không áp dụng trong phiên bản này |

## 3. Giả định cần chốt khi triển khai

1. 8 căn nhà là dữ liệu cố định trong Config.
2. Mỗi căn nhà có dữ liệu mốc hợp lệ trước lần tính đầu tiên.
3. OCR chỉ xử lý một ảnh sổ tay mỗi lần.
4. Giới hạn ảnh upload: JPEG/PNG/WebP, tối đa 10 MB.
5. Lưu dữ liệu thành công khi cả 8 bản ghi đều được ghi.
6. Khi tính lại cùng tháng, bản ghi cùng kỳ của căn nhà được ghi đè.
7. Khi `newWater < oldWater`, form hiện cảnh báo nhưng cho phép tiếp tục nếu người dùng xác nhận thay đồng hồ.
8. Draft sau OCR được lưu tạm trong session storage.
9. Không tích hợp thanh toán hoặc QR.

---

## 4. Phase 0 - Thiết lập dự án và hợp đồng dữ liệu

### Cấu trúc thư mục

Toàn bộ source, component, logic, route và unit test nằm trong `src`. Chỉ `docs/` nằm cùng cấp với `src/`.

```text
src/
  app/
    page.tsx
    page.test.tsx
    layout.tsx
    layout.test.tsx
    api/
      ocr/
        route.ts
        route.test.ts
      billing/
        route.ts
        route.test.ts
  components/
    selectImage/
      SelectImage.tsx
      SelectImage.test.tsx
    review/
      HouseReview.tsx
      HouseReview.test.tsx
      HouseReviewCard.tsx
      HouseReviewCard.test.tsx
    bill/
      BillCard.tsx
      BillCard.test.tsx
  lib/
    billing/
      billing.ts
      billing.test.ts
      validation.ts
      validation.test.ts
    googleSheets/
      googleSheets.ts
      googleSheets.test.ts
    gemini/
      gemini.ts
      gemini.test.ts
    types/
      billing.ts
      ocr.ts
  public/
    manifest.webmanifest
    icons/
docs/
  rental_billing_web_app_architecture_knowledge_base.md
  plan.md
```

Mỗi file logic/component có file unit test cùng level. Không tạo thư mục test riêng.

### Công việc

1. Khởi tạo Next.js TypeScript App Router trong `src/app`.
2. Cài Tailwind CSS và cấu hình mobile viewport.
3. Cài Zod và Vitest.
4. Cài thư viện export ảnh.
5. Định nghĩa các type và Zod schema:
   - `HouseConfig`
   - `HouseBillingInput`
   - `HouseBillingResult`
   - `OcrResponse`
   - `BillingSaveRequest`
   - `BillingSaveResponse`
6. Chốt contract Google Sheets.
7. Chốt quy ước camel case cho:
   - Toàn bộ field trong JSON response/request.
   - TypeScript object.
   - Biến local.
   - Key dữ liệu truyền giữa client, API, Apps Script và Google Sheet nếu có thể.

### Google Sheets - cấu trúc đề xuất

#### Tab `Config`

| Cột | Kiểu | Bắt buộc |
|---|---|---|
| `houseId` | text (`House 1`–`House 8`) | Có |
| `houseName` | text | Có |
| `baseRent` | number | Có |
| `waterUnitPrice` | number | Có |
| `aliasNames` | text, phân tách bởi `\|` | Không |

`houseId` là ID ổn định của căn nhà và cũng là tên tab lịch sử tương ứng (`House 1` đến `House 8`). `houseName` là tên dễ gọi/hiển thị (ví dụ: Linh, Bình); thay đổi tên này không làm đổi ID hoặc tab. OCR map tên nhận diện được và `aliasNames` về `houseId`.
Nếu đang có tab lịch sử mang tên khác, đổi tên từng tab theo đúng `houseId` của căn nhà và giữ nguyên các dòng dữ liệu hiện có.

#### Tab lịch sử căn nhà (`House 1` đến `House 8`)

Tab được chọn bằng `houseId`, không phải `houseName`.

| Cột | Kiểu |
|---|---|
| `period` | `MM/YYYY` |
| `baseRent` | number |
| `elecCost` | number |
| `oldWater` | number |
| `newWater` | number |
| `waterUsed` | number |
| `waterUnitPrice` | number |
| `waterCost` | number |
| `totalCost` | number |

### API contract đề xuất

#### `POST /api/ocr`

Request:

- `multipart/form-data`
- Field `image`
- Field `period`

Response thành công:

```json
{
  "ok": true,
  "period": "11/2026",
  "houses": [
    {
      "houseId": "House 1",
      "houseName": "Linh",
      "elecCost": 495000,
      "newWater": 219
    }
  ]
}
```

#### `POST /api/billing`

Request:

- Danh sách 8 house billing record đã xác nhận.
- Mỗi record có `houseId` để xác định tab lịch sử cần ghi.
- Period chung.

Response:

- `ok`
- `savedCount`
- `updatedPeriod`
- Danh sách lỗi theo từng house nếu có.

### Tiêu chí hoàn thành

- Dự án build và chạy local.
- TypeScript/type schema compile sạch.
- Biến môi trường được ghi trong `.env.example`; chỉ secret Gemini có trong Vercel env.
- Contract OCR, billing và Sheets đã thống nhất và dùng camel case.
- Không có authentication/authorization code hoặc UI.

---

## 5. Phase 1 - Google Sheets và Apps Script

### Mục tiêu

Tạo lớp lưu trữ làm nguồn cấu hình, nước cũ và lịch sử.

### Trạng thái hiện tại (2026-12-05)

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| Google Sheet và cấu hình 8 nhà | Đã có | GET từ Web App công khai trả `ok: true` và đủ 8 house. |
| GET config và chỉ số nước gần nhất | Đã triển khai, GET đã kiểm tra | Chưa xác nhận nội dung dữ liệu mốc có đúng kỳ/chỉ số thực tế. |
| POST validate, append và overwrite theo kỳ | Đã kiểm tra ghi thật 8 nhà (2026-12-06); source tiếp tục được siết validation | Sau thay đổi Apps Script ở Phase 4 cần publish phiên bản mới và kiểm tra lại trên Sheet. |
| Chuẩn hóa tên OCR và map alias về `houseId` | Code hoàn tất, unit test pass; deployment cần xác nhận | Source có action `?action=mapHouse&name=...`, nhưng URL đang dùng vẫn trả payload GET thường cho action này; cần cập nhật đúng phiên bản Web App và kiểm tra lại. |
| Lỗi có cấu trúc và camel case | Đã implement trong source | Chưa kiểm thử toàn bộ lỗi trên Web App đang deploy. |
| Publish Web App, quyền Anyone | Đã publish | GET ẩn danh trả JSON thành công. |

### Công việc

1. Tạo Google Sheet với tab `Config` và 8 tab house `House 1` đến `House 8`.
2. Thêm dữ liệu mốc hợp lệ cho mỗi tab house.
3. Viết Apps Script:
   - `doGet`: đọc Config và dòng cuối của 8 tab.
   - `doPost`: validate payload và ghi/ghi đè dữ liệu.
4. Implement normalise tên OCR và alias để map về `houseId`; `houseName` là tên hiển thị, không phải ID/tab.
5. Chống ghi trùng:
   - Tìm dòng có cùng `period`.
   - Nếu tìm thấy: ghi đè dòng đó.
   - Nếu không: append dòng mới.
6. Trả lỗi có cấu trúc: invalid payload, missing house, write failure.
7. Publish Apps Script Web App.

Không yêu cầu API token, authorization hay authentication.

### Apps Script API đề xuất

#### `GET`

```json
{
  "ok": true,
  "waterUnitPrice": 15000,
  "houses": [
    {
      "houseId": "House 1",
      "houseName": "Linh",
      "baseRent": 3000000,
      "aliases": ["linh"],
      "lastPeriod": "10/2026",
      "lastNewWater": 208
    }
  ]
}
```

#### `POST`

Nhận danh sách house billing record và period đã được validate.

### Tiêu chí hoàn thành

- GET trả đủ 8 cấu hình và nước cũ.
- POST append dòng mới trong lần ghi đầu tiên.
- POST ghi đè đúng dòng cùng tháng.
- Thiếu house hoặc schema sai không làm hỏng dữ liệu.
- Tất cả field API và Sheet mapping dùng camel case.

---

## 6. Phase 2 - API bridge và Gemini OCR

### Mục tiêu

Giữ Gemini API key ở server và chuyển kết quả về cấu trúc đã kiểm định.

### Trạng thái hiện tại (2026-12-05)

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| `POST /api/ocr` | Đã triển khai | Nhận multipart `image` và `period`, validate type, kích thước và period |
| Gemini 2.5 Flash bridge | Đã triển khai | Gọi qua server bằng `GEMINI_API_KEY`; dùng structured JSON và timeout |
| Zod/OCR schema | Đã triển khai | Parse và chuẩn hóa response theo camel case |
| Chuẩn hóa số tiền | Đã triển khai | Hỗ trợ số dạng số, dấu chấm/dấu phẩy và giá trị có đơn vị |
| Map house và alias | Đã triển khai | Map tên OCR về `houseId` và trả tên hiển thị từ Config |
| Missing/low-confidence fields | Đã triển khai | Điền đủ 8 house, đánh dấu house/field thiếu thay vì tự đoán |
| Unit test và build | Đã kiểm thử | 14 test file, 27 test pass; production build pass |
| UAT với ảnh sổ tay thật | Chưa thực hiện | Cần API key thật và ảnh mẫu để gọi trực tiếp endpoint OCR |

### Công việc

1. Tạo `POST /api/ocr`.
2. Đọc ảnh và xác thực kích thước/type.
3. Gọi Gemini 2.5 Flash bằng API key server-only.
4. Chỉ định `responseMimeType: application/json` và JSON schema với camel case.
5. Parse kết quả bằng Zod.
6. Chuẩn hóa tiền điện từ text sang number.
7. Map tên OCR và alias về `houseId`; trả cả `houseId` và `houseName` để hiển thị.
8. Đánh dấu house hoặc field có độ tin cậy thấp.
9. Trả danh sách chỗ còn thiếu để Review screen bổ sung.
10. Thêm timeout và xử lý lỗi dễ hiểu.

Luồng xử lý:

1. Chọn ảnh từ điện thoại hoặc PC.
2. Preview ảnh.
3. Validate ảnh.
4. Lấy Config và last-water từ Apps Script.
5. Gọi Gemini.
6. Validate JSON.
7. Map kết quả về 8 house.
8. Trả draft về client.

### Tiêu chí hoàn thành

- API không trả API key ra browser.
- Ảnh hợp lệ trả đúng cấu trúc camel case.
- Ảnh sai type hoặc quá lớn bị từ chối.
- Kết quả thiếu house được đánh dấu thay vì tự đoán.
- OCR lỗi không làm mất ảnh hoặc dữ liệu đã nhập.

---

## 7. Phase 3 - Tính tiền và Review 8 house

### Mục tiêu

Tạo màn hình review để thao tác trên điện thoại và PC.

### Trạng thái hiện tại (2026-12-06)

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| Chọn ảnh, preview và xem lịch sử gần nhất | Đã triển khai | Hỗ trợ file picker trên mobile/PC; hiển thị kỳ lịch sử theo `MM/YYYY`. |
| Review đủ 8 house theo thứ tự Config | Đã triển khai | Tên nhà, tiền nhà, đơn giá nước và số nước cũ lấy từ Config/Sheets; kỳ và số nước cũ chỉ đọc. |
| Sửa tiền điện, số nước mới và tính realtime | Đã triển khai | Hiển thị số nước dùng, tiền nước và tổng tiền; cảnh báo khi chỉ số nước giảm. |
| Validation và xác nhận thay đồng hồ | Đã triển khai | Chặn lưu khi dữ liệu không hợp lệ hoặc chưa xác nhận trường hợp nước mới nhỏ hơn nước cũ. |
| Draft session storage và thanh Save cố định | Đã triển khai | Có fallback in-memory khi session storage không khả dụng; không xem draft là dữ liệu đã lưu bền vững. |
| Unit test và production build | Đã kiểm thử | Test liên quan đến Review pass; production build pass. |
| UAT trên thiết bị/kích thước màn hình mục tiêu | Chưa hoàn tất | Cần kiểm tra trực tiếp trên mobile và các kích thước 360px, 390px, 412px. |

### Công việc

1. Tạo trang Select Image:
   - Chọn file từ gallery trên mobile.
   - Chọn file trên PC.
   - Xem preview ảnh.
   - Xem lịch sử.
   - Không mở camera và không sử dụng file capture.
2. Tạo trang Review:
   - Hiển thị kỳ `MM/YYYY` ở chế độ chỉ đọc.
   - Hiển thị 8 card theo thứ tự Config.
   - Hiển thị `houseName` từ Config. Chỉ sửa tiền điện và số nước mới; kỳ tính tiền và số nước cũ từ Sheets ở chế độ chỉ đọc.
   - Hiển thị `waterUsed` và `waterCost` realtime.
   - Hiển thị `totalCost` realtime.
3. Implement phép tính:

```text
waterUsed = newWater - oldWater
waterCost = waterUsed * waterUnitPrice
totalCost = baseRent + elecCost + waterCost
```

4. Validate:
   - 8 house đều tồn tại.
   - House name hợp lệ.
   - Tiền điện không âm.
   - Nước không âm.
   - `newWater < oldWater` hiện cảnh báo và yêu cầu xác nhận nếu không thay đồng hồ.
   - Số tiền và số nước là số hợp lệ.
5. Lưu draft vào session storage.
6. Đưa action Save vào thanh hành động cố định ở đáy màn hình.

### Session storage trên mobile

Session storage hoạt động trên:

- Safari iOS
- Chrome/Edge Android
- Trình duyệt PC

Phạm vi:

- Dữ liệu tồn tại trong cùng tab của trình duyệt.
- Reload cùng tab vẫn giữ draft.
- Đóng tab hoặc kết thúc session sẽ mất draft.
- Mở tab mới không chia sẻ draft với tab cũ.
- Private mode, browser policy hoặc Storage API lỗi có thể làm session storage không khả dụng.
- Session storage không thay thế Google Sheets làm nguồn dữ liệu bền vững.

Vì dùng trên mobile nên lưu draft nhỏ gọn, chỉ gồm period và 8 house bill record. Phải có fallback in-memory nếu session storage không khả dụng và không báo lưu thành công dựa trên session storage.

### Tiêu chí hoàn thành

- 8 card hiển thị đúng trên mobile và PC.
- Giá thuê và đơn giá nước lấy từ Config.
- Công thức tính có unit test.
- Trường sai hiển thị lỗi gần field.
- Reload cùng tab không mất draft.
- Không cho lưu nếu data không hợp lệ.
- Không có logic camera/capture.

---

## 8. Phase 4 - Lưu lịch sử và tính lại tháng

### Mục tiêu

Hoàn tất luồng lưu qua API bridge và Apps Script.

### Trạng thái hiện tại (2026-12-06)

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| Validate request đủ 8 nhà, không trùng ID, cùng kỳ và đúng công thức | Đã implement, unit test pass | Validate ở API route và Apps Script trước khi ghi. |
| Partial failure | Đã implement | API trả số nhà đã ghi và lỗi theo từng house; UI giữ màn review, không chuyển sang hóa đơn. |
| Lưu đủ 8 nhà và chuyển màn hình | Đã implement, UI test pass | Chỉ xác nhận thành công khi response xác nhận đủ 8 bản ghi; sau đó tải lại config/lịch sử. |
| Publish Apps Script và xác nhận luồng mới trên Google Sheet | Cần làm | Source `Code.gs` đã đổi; phải cập nhật deployment và chạy lại kiểm tra ghi thật. |
| Thay đồng hồ nước (`newWater < oldWater`) | Hoãn | Tạm giả định mỗi nhà tiếp tục dùng một đồng hồ; xử lý riêng sau. |

### Công việc

1. Tạo `POST /api/billing`.
2. Gửi danh sách 8 HouseBillingResult đã validate.
3. Apps Script kiểm tra lại toàn bộ dữ liệu.
4. Ghi đè khi kỳ đã tồn tại, append khi kỳ mới.
5. Xử lý partial failure theo từng house.
6. Nếu chưa ghi đủ dữ liệu, trả lỗi và không chuyển sang export.
7. Khi thành công, chuyển sang màn hình hóa đơn.
8. Refresh lịch sử từ Sheets nếu cần.

### Tiêu chí hoàn thành

- Ghi đúng 8 dòng hoặc ghi đè đúng 8 dòng.
- Không tạo dòng trùng cho cùng house và cùng tháng.
- API failure được báo trong UI.
- Không export hóa đơn cho dữ liệu chưa lưu thành công.
- Dữ liệu sau reload khớp với Google Sheet.

---

## 9. Phase 5 - Render và export hóa đơn PNG

### Mục tiêu

Tạo hóa đơn dạng thẻ, export ảnh và chia sẻ trên mobile và PC.

### Trạng thái hiện tại (2026-12-06)

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| Hóa đơn riêng cho từng nhà và bảng tổng hợp | Đã triển khai | Hiển thị đủ khoản thu, kỳ tính tiền và tổng tiền sau khi xác nhận lưu đủ 8 bản ghi. |
| Export PNG từng hóa đơn hoặc toàn bộ danh sách | Đã triển khai | Dùng `html-to-image`; loại nút thao tác khỏi ảnh tổng hợp và giữ nội dung hóa đơn không bị giới hạn chiều cao. |
| Chia sẻ và fallback tải ảnh | Đã triển khai | Dùng Web Share API khi trình duyệt hỗ trợ chia sẻ file; nếu không, tự tải PNG xuống. |
| Trạng thái lỗi và thử lại | Đã triển khai | Lỗi tạo ảnh/chia sẻ được báo trong giao diện và có nút thử lại. |
| Unit/UI test và production build | Đã kiểm thử | Test bao phủ nội dung hóa đơn, chia sẻ danh sách và thử lại khi export lỗi. |
| UAT trên thiết bị mục tiêu | Chưa hoàn tất | Cần kiểm tra PNG và Web Share trực tiếp trên iOS Safari, Android Chrome và PC. |

### Công việc

1. Tạo Bill Card cho từng house:
   - Tên house
   - Kỳ tháng
   - Tiền nhà
   - Tiền điện
   - Nước cũ - mới - số khối - tiền nước
   - Tổng cộng
2. Render 8 thẻ theo layout responsive.
3. Tạo bảng/tóm tắt tổng hợp để đối chiếu.
4. Export từng card hoặc toàn bộ danh sách thành PNG.
5. Tên file theo period và `houseName` (có thể dùng `houseId` làm fallback).
6. Dùng `navigator.share` khi trình duyệt hỗ trợ.
7. Fallback tải ảnh nếu không hỗ trợ Web Share.
8. Hiển thị trạng thái export/share và retry.

### Tiêu chí hoàn thành

- PNG không bị cắt nội dung.
- Font và số tiền hiển thị nhất quán.
- Share hoạt động trên mobile hỗ trợ API.
- Tải ảnh hoạt động trên PC và mobile fallback.
- Có thể xuất lại sau khi mở lại dữ liệu.
- Không yêu cầu thanh toán hoặc QR.

---

## 10. Phase 6 - PWA và lịch sử

### Mục tiêu

Hoàn thiện trải nghiệm cài đặt PWA và xem lại lịch sử.

### Công việc

1. Tạo `manifest.webmanifest`.
2. Cài service worker để cache shell ứng dụng.
3. Thêm hướng dẫn "Thêm vào màn hình chính".
4. Tạo màn hình lịch sử theo từng house/kỳ.
5. Xử lý offline:
   - Shell có thể mở.
   - Không hiển thị thành công khi API không kết nối.
   - Thông báo offline rõ ràng.
6. Dùng session storage như draft tạm, không dùng storage này làm database.

### Tiêu chí hoàn thành

- PWA cài được trên Android và iOS.
- Ứng dụng mở độc lập trên màn hình chính.
- Lịch sử đọc được từ Google Sheets.
- Offline không làm dữ liệu hiện tại giả như đã lưu.

---

## 11. Phase 7 - Test, tối ưu và QA

### Unit test cùng level

- `billing.test.ts`: công thức water used, water cost và total cost.
- `validation.test.ts`: nước âm, tiền điện âm và water reset.
- `googleSheets.test.ts`: mapping camel case và overwrite period.
- `gemini.test.ts`: parse JSON, normalise number và map house.
- Component test cùng level với component logic UI.

### Test integration

- Mock Gemini success.
- Mock Gemini invalid JSON.
- Mock Apps Script GET.
- Mock Apps Script POST.
- Tính lại cùng tháng.
- Thiếu một hoặc nhiều house.
- Một house ghi thất bại.
- Chọn ảnh bằng file input trên mobile và PC.

### Test UI responsive

- 360px, 390px, 412px width.
- iOS Safari và Android Chrome.
- PC Chrome/Edge.
- Preview và chọn ảnh.
- Share/tải PNG.
- Thanh action ở đáy không che form.

### Tiêu chí hoàn thành

- Build production pass.
- Unit/integration test pass.
- Không có secret Gemini trong source.
- Không có console error ở luồng chính.
- 8 card và export render hợp lệ trên mobile và PC.

---

## 12. Phase 8 - Deploy và vận hành

### Công việc

1. Tạo project trên Vercel.
2. Thêm GitHub repository.
3. Cấu hình environment variable:
   - `GEMINI_API_KEY`
   - `SHEETS_WEBAPP_URL`
4. Deploy Preview.
5. Chạy UAT với ảnh sổ tay thật.
6. Kiểm tra một kỳ đầu tiên với dữ liệu test.
7. Deploy Production.
8. Thiết lập quy trình cập nhật giá trực tiếp trên Google Sheet.
9. Ghi checklist vận hành hàng tháng.

### Checklist vận hành hàng tháng

- Kiểm tra giá thuê và đơn giá nước trong Config.
- Chọn ảnh sổ tay.
- Kiểm tra và điền đủ 8 house.
- Kiểm tra nước cũ và nước mới.
- Xác nhận tổng tiền từng house.
- Lưu lịch sử.
- Export và gửi hóa đơn.
- Kiểm tra Google Sheet sau khi lưu.

---

## 13. Thứ tự triển khai khuyến nghị

1. Phase 0 - project + data contract
2. Phase 1 - Google Sheets + Apps Script
3. Phase 2 - Gemini OCR
4. Phase 3 - billing calculation + review
5. Phase 4 - save history
6. Phase 5 - export/share PNG
7. Phase 6 - PWA/history
8. Phase 7 - testing
9. Phase 8 - deployment/UAT
