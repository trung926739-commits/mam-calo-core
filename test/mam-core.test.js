import test from 'node:test';
import assert from 'node:assert/strict';
import {
  plan, curAge, bmi, bmiZone, bmiLabel, refWeight, weeksToTarget,
  bodyFatNavy, bodyFatDeurenberg, bodyFatAt, exKcal, burnEquivalent, saltGrams, MET_WALK
} from '../src/mam-core.js';

// Các số kỳ vọng dưới đây được tính tay từ công thức, không chép từ kết quả chạy.

test('Mifflin–St Jeor: nam 25 tuổi, 168 cm, 65 kg, vận động nhẹ, giảm 0,5 kg/tuần', () => {
  const r = plan({ sex: 'm', age: 25, height: 168, weight: 65, act: 1.375, goal: 'lose', rate: 0.5 });
  // BMR = 650 + 1050 − 125 + 5 = 1580; TDEE = 1580 × 1,375 = 2172,5
  assert.equal(r.bmr, 1580);
  assert.equal(r.tdee, 2173);
  // thâm hụt = 0,5 × 7700 / 7 = 550; 2172,5 − 550 = 1622,5 → làm tròn 10 → 1620
  assert.equal(r.delta, -550);
  assert.equal(r.kcal, 1620);
  assert.equal(r.floored, false);
  // cân tham chiếu = min(65, max(23 × 1,68², 52)) = 64,9152 → đạm 1,6 g/kg = 104 g
  assert.equal(r.p, 104);
  assert.equal(r.f, 49);   // 1620 × 0,27 / 9 = 48,6
  assert.equal(r.c, 191);  // (1620 − 416 − 441) / 4 = 190,75
  assert.equal(r.water, 2250);
  assert.equal(r.sug, 73); // 1620 × 0,18 / 4 = 72,9
  assert.equal(r.na, 2000);
  assert.equal(r.fib, 23); // 1,62 × 14 = 22,68
});

test('không xuống dưới mức tối thiểu 1.200 kcal cho nữ', () => {
  // BMR = 450 + 937,5 − 100 − 161 = 1126,5; TDEE ≈ 1351,8; thâm hụt 1100 → 250 kcal → nâng lên 1200
  const r = plan({ sex: 'f', age: 20, height: 150, weight: 45, act: 1.2, goal: 'lose', rate: 1 });
  assert.equal(r.bmr, 1127);
  assert.equal(r.kcal, 1200);
  assert.equal(r.floored, true);
});

test('không xuống dưới mức tối thiểu 1.500 kcal cho nam', () => {
  const r = plan({ sex: 'm', age: 40, height: 160, weight: 55, act: 1.2, goal: 'lose', rate: 1 });
  assert.equal(r.kcal, 1500);
  assert.equal(r.floored, true);
});

test('giữ cân: không cộng trừ, đạm 1,2 g/kg', () => {
  const r = plan({ sex: 'm', age: 25, height: 168, weight: 65, act: 1.375, goal: 'keep', rate: 0.5 });
  assert.equal(r.delta, 0);
  assert.equal(r.kcal, 2170);            // 2172,5 → 2170
  assert.equal(r.p, Math.round(64.9152 * 1.2));
});

test('tăng cân: cộng thêm theo tốc độ', () => {
  const r = plan({ sex: 'm', age: 25, height: 168, weight: 65, act: 1.375, goal: 'gain', rate: 0.25 });
  assert.equal(r.delta, 275);            // 0,25 × 7700 / 7
  assert.equal(r.kcal, 2450);            // 2447,5 → 2450
});

test('tự đặt mục tiêu calo thì dùng số của người dùng', () => {
  const r = plan({ sex: 'f', age: 30, height: 160, weight: 55, act: 1.2, goal: 'lose', rate: 0.5, custom: true, customKcal: 1800 });
  assert.equal(r.kcal, 1800);
});

test('dùng cân nặng mới nhất nếu có', () => {
  const p = { sex: 'm', age: 25, height: 168, weight: 65, act: 1.375, goal: 'keep', rate: 0 };
  assert.equal(plan(p, 60).bmr, 1530);   // 600 + 1050 − 125 + 5
});

test('tuổi tự tăng theo số năm đã qua kể từ ngày nhập', () => {
  const p = { age: 18, ageDate: '2026-01-01' };
  assert.equal(curAge(p, '2026-12-31'), 18);
  assert.equal(curAge(p, '2027-06-01'), 19);
  assert.equal(curAge(p, '2030-01-02'), 22);
  assert.equal(curAge({ age: 18 }, '2030-01-01'), 18);           // không có ngày nhập thì giữ nguyên
  assert.equal(curAge({ age: 30, start: '2026-01-01' }, '2028-02-01'), 32); // hồ sơ cũ dùng ngày bắt đầu
});

test('tuổi tăng thì mục tiêu calo giảm 5 kcal BMR mỗi năm', () => {
  const p = { sex: 'f', age: 30, ageDate: '2026-01-01', height: 160, weight: 55, act: 1.2, goal: 'keep', rate: 0 };
  assert.equal(plan(p, 55, '2027-01-02').bmr - plan(p, 55, '2026-06-01').bmr, -5);
});

test('BMI và vùng theo chuẩn châu Á', () => {
  assert.equal(Math.round(bmi(65, 168) * 10) / 10, 23);
  assert.equal(bmiZone(18.4), 0);
  assert.equal(bmiZone(22.9), 1);
  assert.equal(bmiZone(23), 2);
  assert.equal(bmiZone(27), 3);
  assert.equal(bmiZone(30), 4);
  assert.equal(bmiLabel(24), 'Thừa cân');
});

test('cân nặng tham chiếu không vượt cân thật và không thấp hơn 80%', () => {
  assert.equal(refWeight(50, 170), 50);                 // gầy: lấy cân thật
  assert.equal(refWeight(120, 160), 96);                // rất nặng: 80% cân thật vì 23 × 1,6² = 58,9 < 96
  assert.ok(Math.abs(refWeight(70, 170) - 66.47) < 0.01); // 23 × 1,7² = 66,47
});

test('số tuần tới cân nặng mục tiêu', () => {
  assert.equal(weeksToTarget(65, 60, 0.5), 10);
  assert.equal(weeksToTarget(65, 60, 0.75), 7);
  assert.equal(weeksToTarget(65, 60, 0), 0);
});

test('% mỡ Hải quân Mỹ', () => {
  const male = bodyFatNavy({ waist: 85, neck: 37 }, 'm', 175);
  assert.ok(male > 15 && male < 20, `nam ra ${male}%`);
  assert.equal(bodyFatNavy({ waist: 70, neck: 32 }, 'f', 160), null); // nữ thiếu số đo hông
  const female = bodyFatNavy({ waist: 70, neck: 32, hip: 95 }, 'f', 160);
  assert.ok(female > 25 && female < 32, `nữ ra ${female}%`);
});

test('% mỡ Deurenberg', () => {
  // 1,2 × 23,03 + 0,23 × 25 − 10,8 − 5,4 = 17,19
  assert.equal(bodyFatDeurenberg(65, 168, 25, 'm'), 17.2);
});

test('mô hình Forbes: giảm cân thì % mỡ giảm, cân nặng giữ nguyên thì không đổi', () => {
  assert.equal(bodyFatAt(25, 80, 80), 25);
  assert.ok(bodyFatAt(25, 80, 72) < 25);
  assert.ok(bodyFatAt(25, 80, 88) > 25);
});

test('calo vận động tính phần đốt thêm (MET − 1)', () => {
  assert.equal(exKcal(MET_WALK, 60, 60), 240);           // (5 − 1) × 60 × 1 giờ
  assert.equal(exKcal(0.5, 60, 30), 0);                  // MET dưới 1 thì không âm
  assert.deepEqual(burnEquivalent(240, 60), { walkMin: 60, runMin: 33, steps: 10000 });
  assert.equal(burnEquivalent(0, 60), null);
});

test('natri sang muối', () => {
  assert.equal(saltGrams(2000), 5.08);
});
