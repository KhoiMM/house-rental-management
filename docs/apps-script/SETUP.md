# Phase 1: Google Sheets + Apps Script

## Tùy chọn nhanh: tạo Sheet bằng script

Bạn không cần tạo tay Google Sheet và điền Config trước. Có thể làm bước 1 và bước 2 bằng một script duy nhất:

1. Mở [script.google.com](https://script.google.com).
2. Tạo **New project**.
3. Mở [SetupSheets.gs](./SetupSheets.gs), sao chép toàn bộ code.
4. Dán code vào dự án Apps Script.
5. Sửa `SETUP_CONFIG` nếu muốn đổi giá trị mẫu:

```javascript
var SETUP_CONFIG = {
  sheetName: "House Rental Management",
  baselinePeriod: "10/2026",
  baseRent: 3000000,
  waterUnitPrice: 15000,
  initialNewWater: 0
};
```

6. Chọn hàm `setupHouseRentalSheet`.
7. Nhấn **Run**.
8. Cấp quyền Google Sheet khi được hỏi.
9. Mở **Execution log** để lấy URL của spreadsheet vừa tạo.

Script tạo:

- Một Google Sheet mới.
- Tab `Config`.
- 8 tab `House 1` đến `House 8`.
- 8 dòng Config.
- Một dòng dữ liệu mốc trong mỗi tab house.

Sau đó, tiếp tục dùng file [Code.gs](./Code.gs) trong project Apps Script **gắn với spreadsheet mới** hoặc chuyển sang script Editor của spreadsheet mới để triển khai API.

## 1. Create the spreadsheet

Create one Google Sheet with these tabs:

- `Config`
- `House 1`
- `House 2`
- `House 3`
- `House 4`
- `House 5`
- `House 6`
- `House 7`
- `House 8`

In `Config`, use this header row:

```text
houseId | houseName | baseRent | waterUnitPrice | aliasNames
```

Add one row for each house. Put alias variants after `|`, for example:

```text
linh|house linh
```

Add at least one baseline row to every House tab with the `period`, `oldWater`, and `newWater` history fields.

Each House tab uses this header row:

```text
period | baseRent | elecCost | oldWater | newWater | waterUsed | waterUnitPrice | waterCost | totalCost
```

## 2. Install Apps Script

1. Open the Google Sheet.
2. Open **Extensions > Apps Script**.
3. Replace the project code with [Code.gs](./Code.gs).
4. Save the project.
5. Run `doGet` once for authorization.
6. Choose **Deploy > New deployment**.
7. Select **Web app**.
8. Set **Who has access** to **Anyone**.
9. Deploy and copy the Web app URL.

This implementation intentionally does not require an API token or application login.

## 3. Configure the Next.js server

Set these server-only environment variables in `.env.local` for local development:

```text
SHEETS_DEPLOYMENT_ID=DEPLOYMENT_ID
SHEETS_WEBAPP_URL=https://script.google.com/macros/s/DEPLOYMENT_ID/exec
```

The deployment ID must match the ID in the Web App URL. The app checks this before making requests. Do not expose either value as a `NEXT_PUBLIC_*` variable.

The Next.js endpoint `GET /api/config` reads the Apps Script GET response. Open it locally to verify the integration; it must return `ok: true` and exactly eight houses.

To resolve an OCR name against configured `houseName` values and `aliasNames`, call the Apps Script URL with `?action=mapHouse&name=...`. Matching ignores Vietnamese accents, letter case, punctuation, and extra whitespace. It only returns a house for one exact normalized match; unknown or duplicate aliases return structured errors instead of guessing. After changing `Code.gs`, update the existing Web App deployment to a new version so this action becomes available.

The Apps Script Web App must return JSON to anonymous requests. If opening its `/exec` URL redirects to a Google sign-in page, change the deployment's **Who has access** setting to **Anyone**, create a new deployment/version, and update both environment values. Do not test POST until the GET endpoint returns valid JSON.

**Access warning:** with **Anyone** access and no token, anyone who obtains the Web App URL can call POST and overwrite billing rows. This matches the no-auth Phase 1 requirement; keep the URL private and only enable public access if that tradeoff is acceptable.
