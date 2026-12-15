# mam-calo-core

[![test](https://github.com/trung926739-commits/mam-calo-core/actions/workflows/test.yml/badge.svg)](https://github.com/trung926739-commits/mam-calo-core/actions/workflows/test.yml)

Phần tính toán dinh dưỡng của **[Mâm](https://mam-calo.web.app)**, app đếm calo tiếng Việt mình đang làm. Repo này tách riêng phần công thức ra thành hàm thuần, có kiểm thử, để ai cũng đọc và kiểm tra được cách Mâm tính mục tiêu calo. Phần còn lại của app (giao diện, đăng nhập, thanh toán, máy chủ AI) nằm ở repo riêng tư.

> Kết quả chỉ để tham khảo, không thay lời khuyên của bác sĩ. Người dưới 18 tuổi, đang mang thai, cho con bú hoặc có bệnh nền nên hỏi bác sĩ trước khi ăn kiêng.

## Tính những gì

| Hàm | Tính gì | Công thức |
| --- | --- | --- |
| `plan(hồ sơ, cân nặng, hôm nay)` | BMR, TDEE, mục tiêu calo, đạm, tinh bột, béo, nước, giới hạn đường, natri, chất xơ | Mifflin–St Jeor; 1 kg mỡ ≈ 7.700 kcal |
| `curAge(hồ sơ, hôm nay)` | Tuổi hiện tại, tự tăng theo năm | tuổi đã nhập + số năm đủ đã qua |
| `bmi`, `bmiZone`, `bmiLabel` | BMI và phân loại | Chuẩn châu Á, WHO 2004 |
| `bodyFatNavy` | % mỡ từ số đo eo, cổ, hông | Công thức Hải quân Mỹ |
| `bodyFatDeurenberg` | % mỡ ước tính từ BMI, tuổi, giới tính | Deurenberg 1991 |
| `bodyFatAt` | % mỡ khi cân nặng thay đổi | Mô hình Forbes |
| `exKcal`, `burnEquivalent` | Calo đốt thêm khi vận động; đổi ra phút đi bộ, chạy, số bước | Compendium of Physical Activities, (MET − 1) × kg × giờ |
| `weeksToTarget`, `saltGrams` | Số tuần tới cân mục tiêu; natri sang muối | |

## Cách tính mục tiêu calo

1. **BMR** (năng lượng lúc nghỉ), Mifflin–St Jeor: `10 × kg + 6,25 × cm − 5 × tuổi + 5` (nam) hoặc `− 161` (nữ).
2. **TDEE** (tiêu hao cả ngày) = BMR × hệ số vận động: 1,2 / 1,375 / 1,55 / 1,725 / 1,9.
3. **Giảm hoặc tăng cân**: cộng trừ `tốc độ (kg/tuần) × 7.700 / 7` kcal mỗi ngày, làm tròn 10 kcal.
4. **Không xuống dưới** 1.500 kcal (nam) hoặc 1.200 kcal (nữ).
5. **Đạm** 1,6 g/kg khi giảm hoặc tăng cân, 1,2 g/kg khi giữ cân. Tính theo *cân nặng tham chiếu*: không vượt cân thật, không vượt xa mức BMI 23, không dưới 80% cân thật. Nhờ vậy người nặng cân không bị giao lượng đạm quá cao.
6. **Béo** 27% năng lượng, **tinh bột** là phần còn lại.
7. **Đường** tối đa 18% năng lượng, **natri** tối đa 2.000 mg (WHO), **chất xơ** tối thiểu 14 g mỗi 1.000 kcal (ít nhất 20 g).
8. **Nước** 35 ml mỗi kg tham chiếu, làm tròn 250 ml, trong khoảng 1,5 đến 3,5 lít.

Ví dụ: nam 25 tuổi, 168 cm, 65 kg, tập 1–3 buổi/tuần, muốn giảm 0,5 kg/tuần.

| Bước | Kết quả |
| --- | --- |
| BMR | 650 + 1.050 − 125 + 5 = **1.580 kcal** |
| TDEE | 1.580 × 1,375 = **2.173 kcal** |
| Mục tiêu | 2.172,5 − 550 = 1.622,5 → **1.620 kcal** |
| Đạm / béo / tinh bột | **104 g / 49 g / 191 g** |
| Nước | **2,25 lít** |

## Dùng thử

Cần Node.js 18 trở lên, không cần cài thư viện nào.

```bash
git clone https://github.com/trung926739-commits/mam-calo-core
cd mam-calo-core
npm test
```

```js
import { plan } from './src/mam-core.js';

const p = { sex: 'm', age: 25, height: 168, weight: 65, act: 1.375, goal: 'lose', rate: 0.5 };
console.log(plan(p));
// { bmr: 1580, tdee: 2173, kcal: 1620, p: 104, c: 191, f: 49, water: 2250, ... }
```

## Kiểm thử

17 bài test trong `test/`, chạy bằng `node --test` có sẵn của Node, tự chạy trên GitHub Actions với Node 18, 20, 22. Các số kỳ vọng được tính tay từ công thức chứ không chép từ kết quả chạy, nên test bắt được cả lỗi công thức lẫn lỗi làm tròn.

## Tài liệu tham khảo

- Mifflin MD, St Jeor ST và cộng sự (1990). *A new predictive equation for resting energy expenditure in healthy individuals.* American Journal of Clinical Nutrition.
- WHO Expert Consultation (2004). *Appropriate body-mass index for Asian populations.* The Lancet.
- Deurenberg P, Weststrate JA, Seidell JC (1991). *Body mass index as a measure of body fatness.* British Journal of Nutrition.
- Forbes GB (2000). *Body fat content influences the body composition response to nutrition and exercise.* Annals of the New York Academy of Sciences.
- Ainsworth BE và cộng sự. *Compendium of Physical Activities.*
- WHO (2012). *Guideline: Sodium intake for adults and children.*

## Giấy phép

MIT, xem [LICENSE](LICENSE). © 2026 Nguyễn Minh Trung · [trungbuilds.id.vn](https://trungbuilds.id.vn)
