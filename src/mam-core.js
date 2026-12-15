/**
 * mam-core: phần tính toán dinh dưỡng của app Mâm (https://mam-calo.web.app).
 * Tách từ app.js của Mâm, viết lại thành hàm thuần (không đọc trạng thái app, không gọi mạng)
 * để kiểm thử độc lập. Kết quả chỉ để tham khảo, không thay lời khuyên của bác sĩ.
 */

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const r1 = n => Math.round((+n || 0) * 10) / 10;

/** Hệ số vận động (nhân với BMR để ra TDEE). */
export const ACT = [
  { v: 1.2, name: 'Ít vận động', d: 'Ngồi văn phòng, hầu như không tập' },
  { v: 1.375, name: 'Nhẹ', d: 'Tập 1–3 buổi/tuần' },
  { v: 1.55, name: 'Vừa', d: 'Tập 3–5 buổi/tuần' },
  { v: 1.725, name: 'Nhiều', d: 'Tập 6–7 buổi/tuần' },
  { v: 1.9, name: 'Rất nhiều', d: 'Lao động nặng hoặc tập 2 lần/ngày' }
];

/** 1 kg mỡ cơ thể ≈ 7.700 kcal. */
export const KCAL_PER_KG = 7700;

/** Mức calo tối thiểu một ngày: 1.500 kcal (nam), 1.200 kcal (nữ). */
export const KCAL_FLOOR = { m: 1500, f: 1200 };

/** Ngày 'YYYY-MM-DD' theo giờ máy → Date lúc 0 giờ. */
export const parseDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };

/**
 * Tuổi hiện tại = tuổi đã nhập + số năm đủ trôi qua từ ngày nhập (ageDate, hồ sơ cũ dùng start).
 * Nhờ vậy sang năm mục tiêu calo tự cập nhật, không phải sửa hồ sơ.
 * @param {{age:number, ageDate?:string, start?:string}} p
 * @param {string} todayKey ngày hôm nay dạng 'YYYY-MM-DD'
 */
export function curAge(p, todayKey) {
  if (!p) return 0;
  const base = p.ageDate || p.start;
  if (!base || !todayKey) return p.age;
  const yrs = Math.floor((parseDay(todayKey) - parseDay(base)) / (365.25 * 864e5));
  return p.age + Math.max(0, yrs);
}

/** BMI = kg / m². */
export const bmi = (w, h) => w / ((h / 100) ** 2);

/** Vùng BMI theo chuẩn châu Á (WHO 2004): 0 thiếu cân, 1 bình thường, 2 thừa cân, 3 béo phì I, 4 béo phì II. */
export const bmiZone = b => { b = Math.round(b * 10) / 10; return b < 18.5 ? 0 : b < 23 ? 1 : b < 25 ? 2 : b < 30 ? 3 : 4; };
export const bmiLabel = b => ['Thiếu cân', 'Bình thường', 'Thừa cân', 'Béo phì độ I', 'Béo phì độ II'][bmiZone(b)];

/**
 * Cân nặng tham chiếu để tính đạm và nước: không vượt cân nặng thật, không vượt quá xa mức BMI 23
 * (ngưỡng trên của chuẩn châu Á), nhưng cũng không thấp hơn 80% cân nặng thật.
 */
export const refWeight = (w, h) => h > 0 ? Math.min(w, Math.max(23 * (h / 100) ** 2, w * 0.8)) : w;

/**
 * Kế hoạch dinh dưỡng một ngày.
 * - BMR theo Mifflin–St Jeor: 10·kg + 6,25·cm − 5·tuổi + 5 (nam) / − 161 (nữ)
 * - TDEE = BMR × hệ số vận động
 * - Giảm/tăng cân: ± tốc độ (kg/tuần) × 7.700 / 7 kcal mỗi ngày, làm tròn 10 kcal, không dưới mức tối thiểu
 * - Đạm 1,2 g/kg (giữ cân) hoặc 1,6 g/kg (giảm/tăng) theo cân nặng tham chiếu; béo 27% năng lượng; tinh bột phần còn lại
 * - Đường tối đa 18% năng lượng, natri tối đa 2.000 mg (WHO), chất xơ tối thiểu 14 g/1.000 kcal (ít nhất 20 g)
 * - Nước 35 ml/kg tham chiếu, làm tròn 250 ml, trong khoảng 1,5–3,5 lít
 *
 * @param {object} p hồ sơ: sex 'm'|'f', age, height (cm), weight (kg), act, goal 'lose'|'keep'|'gain', rate (kg/tuần),
 *                   custom/customKcal (tự đặt mục tiêu), ageDate
 * @param {number} [w] cân nặng mới nhất (mặc định p.weight)
 * @param {string} [todayKey] 'YYYY-MM-DD' để tính tuổi hiện tại
 */
export function plan(p, w, todayKey) {
  if (!p) return null;
  w = w || p.weight;
  const age = curAge(p, todayKey);
  const bmr = 10 * w + 6.25 * p.height - 5 * age + (p.sex === 'm' ? 5 : -161);
  const tdee = bmr * p.act;
  let delta = 0;
  if (p.goal === 'lose') delta = -p.rate * KCAL_PER_KG / 7;
  if (p.goal === 'gain') delta = p.rate * KCAL_PER_KG / 7;
  const floor = p.sex === 'm' ? KCAL_FLOOR.m : KCAL_FLOOR.f;
  let kcal = Math.round((tdee + delta) / 10) * 10;
  let floored = false;
  if (kcal < floor) { kcal = floor; floored = true; }
  if (p.custom && p.customKcal) kcal = p.customKcal;
  const rw = refWeight(w, p.height);
  const pg = Math.round(rw * (p.goal === 'keep' ? 1.2 : 1.6));
  const fg = Math.round(kcal * 0.27 / 9);
  const sugMax = Math.round(kcal * 0.18 / 4);
  const naMax = 2000;
  const fibMin = Math.max(20, Math.round(kcal / 1000 * 14));
  const cg = Math.max(0, Math.round((kcal - pg * 4 - fg * 9) / 4));
  const water = clamp(Math.round(rw * 35 / 250) * 250, 1500, 3500);
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, p: pg, c: cg, f: fg, water, floored, delta: Math.round(delta), sug: sugMax, na: naMax, fib: fibMin, age, w };
}

/** Số tuần ước tính để đạt cân nặng mục tiêu với tốc độ rate kg/tuần. */
export const weeksToTarget = (weight, target, rate) => rate > 0 ? Math.ceil(Math.abs(weight - target) / rate) : 0;

/**
 * % mỡ theo công thức Hải quân Mỹ (đơn vị cm). Nam cần eo, cổ; nữ cần thêm hông.
 * Trả về null nếu thiếu số đo hoặc kết quả ngoài khoảng 2–70%.
 */
export function bodyFatNavy(m, sex, h) {
  if (!m || !m.waist || !m.neck || !h) return null;
  const L = Math.log10;
  const v = sex === 'm'
    ? (m.waist - m.neck > 0 ? 495 / (1.0324 - 0.19077 * L(m.waist - m.neck) + 0.15456 * L(h)) - 450 : null)
    : (m.hip && m.waist + m.hip - m.neck > 0 ? 495 / (1.29579 - 0.35004 * L(m.waist + m.hip - m.neck) + 0.22100 * L(h)) - 450 : null);
  return v && v > 2 && v < 70 ? r1(v) : null;
}

/** % mỡ ước tính từ BMI, tuổi, giới tính (Deurenberg 1991), kẹp trong 4–60%. */
export const bodyFatDeurenberg = (w, h, age, sex) =>
  clamp(r1(1.2 * bmi(w, h) + 0.23 * (age || 30) - 10.8 * (sex === 'm' ? 1 : 0) - 5.4), 4, 60);

/**
 * % mỡ ở cân nặng khác theo mô hình Forbes: phần mỡ trong mỗi kg thay đổi = FM / (FM + 10,4).
 * Người càng nhiều mỡ thì giảm cân càng ra mỡ; người gầy giảm cân dễ mất cơ hơn.
 */
export function bodyFatAt(bf0, w0, w) {
  let fm = w0 * bf0 / 100;
  const n = Math.max(1, Math.ceil(Math.abs(w - w0) / 0.1));
  const dw = (w - w0) / n;
  for (let i = 0; i < n; i++) fm = Math.max(0.5, fm + dw * fm / (fm + 10.4));
  return clamp(r1(fm / w * 100), 3, 65);
}

/** MET của đi bộ nhanh (6 km/h) và chạy bộ, theo Compendium of Physical Activities. */
export const MET_WALK = 5.0, MET_RUN = 8.3;
/** 1 bước chân ≈ 0,0004 kcal × kg (≈ 0,5 kcal/kg/km, 1.300 bước/km). */
export const KCAL_STEP = 0.0004;

/** kcal đốt THÊM so với ngồi yên: (MET − 1) × kg × giờ. */
export const exKcal = (met, kg, min) => Math.max(0, met - 1) * kg * min / 60;

/** Cần bao nhiêu phút đi bộ nhanh, chạy bộ, hoặc bao nhiêu bước để đốt hết `kcal`. */
export function burnEquivalent(kcal, w) {
  if (!(kcal > 0) || !(w > 0)) return null;
  return {
    walkMin: Math.round(kcal / ((MET_WALK - 1) * w) * 60),
    runMin: Math.round(kcal / ((MET_RUN - 1) * w) * 60),
    steps: Math.round(kcal / (KCAL_STEP * w) / 100) * 100
  };
}

/** Natri (mg) → muối (g). */
export const saltGrams = na => na * 2.54 / 1000;
