import { useEffect, useMemo, useState } from "react";

/* ===== أدوات مساعدة ===== */
const toNum = (v) => {
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isNaN(n) ? NaN : n;
};
const isPos = (n) => Number.isFinite(n) && n > 0;

/* ===== حسابات الأحجام ===== */
// أسطواني رأسي: π r^2 * h_filled
function volumeVerticalCylinderLiters({ diameter, height }, level) {
  const r = diameter / 2;
  const h = Math.min(Math.max(level, 0), height);
  const cm3 = Math.PI * r * r * h;
  return cm3 / 1000;
}

// أسطواني أفقي: مساحة القطعة الدائرية * الطول
// مساحة القطعة A(h) = r^2 * acos((r - h)/r) - (r - h)*sqrt(2rh - h^2)
function volumeHorizontalCylinderLiters({ diameter, length }, level) {
  const r = diameter / 2;
  const h = Math.min(Math.max(level, 0), diameter); // الارتفاع داخل الدائرة
  if (h <= 0) return 0;
  if (h >= 2 * r) {
    const cm3Full = Math.PI * r * r * length;
    return cm3Full / 1000;
  }
  const a = Math.acos((r - h) / r);
  const segArea = r * r * a - (r - h) * Math.sqrt(Math.max(0, 2 * r * h - h * h));
  const cm3 = segArea * length;
  return cm3 / 1000;
}

// مستطيلي/مكعب: عرض * طول * h_filled
function volumeBoxLiters({ width, length, height }, level) {
  const h = Math.min(Math.max(level, 0), height);
  const cm3 = width * length * h;
  return cm3 / 1000;
}

/* ===== الواجهة ===== */
export default function App() {
  /* حفظ/تحميل الخزانات */
  const [tanks, setTanks] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("tanks") || "[]");
    } catch {
      return [];
    }
  });
  useEffect(() => {
    localStorage.setItem("tanks", JSON.stringify(tanks));
  }, [tanks]);

  /* فورم الإضافة */
  const [name, setName] = useState("");
  const [shape, setShape] = useState("vertical"); // vertical | horizontal | box

  // أبعاد الأسطواني الرأسي
  const [diameter, setDiameter] = useState("");
  const [height, setHeight] = useState("");

  // أبعاد الأسطواني الأفقي
  const [hDiameter, setHDiameter] = useState("");
  const [length, setLength] = useState("");

  // أبعاد المستطيلي
  const [width, setWidth] = useState("");
  const [bLength, setBLength] = useState("");
  const [bHeight, setBHeight] = useState("");

  const [errors, setErrors] = useState({});

  const resetForm = () => {
    setName("");
    setShape("vertical");
    setDiameter("");
    setHeight("");
    setHDiameter("");
    setLength("");
    setWidth("");
    setBLength("");
    setBHeight("");
    setErrors({});
  };

  const validate = () => {
    const e = {};
    if (!name.trim()) e.name = "اسم الخزان مطلوب.";

    if (shape === "vertical") {
      const d = toNum(diameter);
      const h = toNum(height);
      if (!isPos(d)) e.diameter = "القطر رقم موجب.";
      if (!isPos(h)) e.height = "الارتفاع رقم موجب.";
    } else if (shape === "horizontal") {
      const d = toNum(hDiameter);
      const L = toNum(length);
      if (!isPos(d)) e.hdiameter = "القطر رقم موجب.";
      if (!isPos(L)) e.length = "الطول رقم موجب.";
    } else {
      const w = toNum(width);
      const L = toNum(bLength);
      const h = toNum(bHeight);
      if (!isPos(w)) e.width = "العرض رقم موجب.";
      if (!isPos(L)) e.bLength = "الطول رقم موجب.";
      if (!isPos(h)) e.bHeight = "الارتفاع رقم موجب.";
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const addTank = () => {
    if (!validate()) return;

    if (shape === "vertical") {
      setTanks((prev) => [
        {
          id: Date.now(),
          name: name.trim(),
          shape,
          diameter: toNum(diameter),
          height: toNum(height),
        },
        ...prev,
      ]);
    } else if (shape === "horizontal") {
      setTanks((prev) => [
        {
          id: Date.now(),
          name: name.trim(),
          shape,
          diameter: toNum(hDiameter),
          length: toNum(length),
        },
        ...prev,
      ]);
    } else {
      setTanks((prev) => [
        {
          id: Date.now(),
          name: name.trim(),
          shape,
          width: toNum(width),
          length: toNum(bLength),
          height: toNum(bHeight),
        },
        ...prev,
      ]);
    }
    resetForm();
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl md:text-3xl font-extrabold">
            🛢️ برنامج حساب كميات الوقود — قياس الخزانات
          </h1>
          <span className="text-gray-300">ثيم داكن 100%</span>
        </header>

        {/* إضافة خزان */}
        <section className="card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">إضافة خزان جديد</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <input
                className="field"
                placeholder="اسم الخزان"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              {errors.name && <p className="text-red-400 text-sm mt-1">{errors.name}</p>}
            </div>

            <div>
              <select
                className="field"
                value={shape}
                onChange={(e) => setShape(e.target.value)}
              >
                <option value="vertical">أسطواني رأسي</option>
                <option value="horizontal">أسطواني أفقي</option>
                <option value="box">مستطيلي / مكعب</option>
              </select>
            </div>

            {/* حقول حسب الشكل */}
            {shape === "vertical" && (
              <>
                <div>
                  <input
                    className="field"
                    type="number"
                    inputMode="decimal"
                    placeholder="القطر (سم)"
                    value={diameter}
                    onChange={(e) => setDiameter(e.target.value)}
                  />
                  {errors.diameter && (
                    <p className="text-red-400 text-sm mt-1">{errors.diameter}</p>
                  )}
                </div>
                <div>
                  <input
                    className="field"
                    type="number"
                    inputMode="decimal"
                    placeholder="الارتفاع (سم)"
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                  />
                  {errors.height && (
                    <p className="text-red-400 text-sm mt-1">{errors.height}</p>
                  )}
                </div>
              </>
            )}

            {shape === "horizontal" && (
              <>
                <div>
                  <input
                    className="field"
                    type="number"
                    inputMode="decimal"
                    placeholder="القطر (سم)"
                    value={hDiameter}
                    onChange={(e) => setHDiameter(e.target.value)}
                  />
                  {errors.hdiameter && (
                    <p className="text-red-400 text-sm mt-1">{errors.hdiameter}</p>
                  )}
                </div>
                <div>
                  <input
                    className="field"
                    type="number"
                    inputMode="decimal"
                    placeholder="الطول (سم)"
                    value={length}
                    onChange={(e) => setLength(e.target.value)}
                  />
                  {errors.length && (
                    <p className="text-red-400 text-sm mt-1">{errors.length}</p>
                  )}
                </div>
              </>
            )}

            {shape === "box" && (
              <>
                <div>
                  <input
                    className="field"
                    type="number"
                    inputMode="decimal"
                    placeholder="العرض (سم)"
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                  />
                  {errors.width && (
                    <p className="text-red-400 text-sm mt-1">{errors.width}</p>
                  )}
                </div>
                <div>
                  <input
                    className="field"
                    type="number"
                    inputMode="decimal"
                    placeholder="الطول (سم)"
                    value={bLength}
                    onChange={(e) => setBLength(e.target.value)}
                  />
                  {errors.bLength && (
                    <p className="text-red-400 text-sm mt-1">{errors.bLength}</p>
                  )}
                </div>
                <div className="md:col-span-2">
                  <input
                    className="field"
                    type="number"
                    inputMode="decimal"
                    placeholder="الارتفاع (سم)"
                    value={bHeight}
                    onChange={(e) => setBHeight(e.target.value)}
                  />
                  {errors.bHeight && (
                    <p className="text-red-400 text-sm mt-1">{errors.bHeight}</p>
                  )}
                </div>
              </>
            )}
          </div>

          <div>
            <button onClick={addTank} className="btn-primary">حفظ الخزان</button>
          </div>
        </section>

        {/* قائمة الخزانات */}
        <section className="card space-y-4">
          <h2 className="text-xl font-semibold">الخزانات</h2>

          {tanks.length === 0 ? (
            <p className="text-gray-300">لا يوجد خزانات محفوظة.</p>
          ) : (
            <ul className="space-y-4">
              {tanks.map((t) => (
                <li key={t.id} className="rounded-lg border border-gray-700 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <div className="font-semibold">{t.name}</div>
                      <div className="text-sm text-gray-300">
                        {t.shape === "vertical" && (
                          <>الشكل: أسطواني رأسي · القطر: {t.diameter} سم · الارتفاع: {t.height} سم</>
                        )}
                        {t.shape === "horizontal" && (
                          <>الشكل: أسطواني أفقي · القطر: {t.diameter} سم · الطول: {t.length} سم</>
                        )}
                        {t.shape === "box" && (
                          <>الشكل: مستطيلي/مكعب · العرض: {t.width} سم · الطول: {t.length} سم · الارتفاع: {t.height} سم</>
                        )}
                      </div>
                    </div>

                    <MeasureBlock tank={t} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/* ===== مكوّن قياس وحساب ===== */
function MeasureBlock({ tank }) {
  const [level, setLevel] = useState("");
  const [err, setErr] = useState("");

  const liters = useMemo(() => {
    const L = toNum(level);
    if (!Number.isFinite(L) || L < 0) {
      setErr("القياس يجب أن يكون رقمًا صفر أو موجب.");
      return "0.00";
    }
    setErr("");

    let vol = 0;
    if (tank.shape === "vertical") {
      vol = volumeVerticalCylinderLiters(tank, L);
    } else if (tank.shape === "horizontal") {
      vol = volumeHorizontalCylinderLiters(tank, L);
    } else {
      vol = volumeBoxLiters(tank, L);
    }
    return vol.toFixed(2);
  }, [level, tank]);

  return (
    <div className="flex flex-col md:flex-row items-start md:items-center gap-3">
      <div>
        <input
          className="field w-56"
          type="number"
          inputMode="decimal"
          placeholder={
            tank.shape === "horizontal"
              ? "ارتفاع السائل (سم) حتى القطر"
              : "قياس السائل (سم)"
          }
          value={level}
          onChange={(e) => setLevel(e.target.value)}
        />
        {err && <div className="text-red-400 text-sm mt-1">{err}</div>}
      </div>

      <span className="text-sm text-gray-300">
        الحجم التقريبي:{" "}
        <span className="font-semibold text-emerald-400">{liters} لتر</span>
      </span>

      <button
        className="btn-danger"
        onClick={() => {
          // حذف الخزان يتم من الأعلى: سنرسل حدث مخصص عبر window لإبقائه بسيط هنا
          const ev = new CustomEvent("delete-tank", { detail: tank.id });
          window.dispatchEvent(ev);
        }}
      >
        حذف
      </button>

      {/* الاشتراك في حدث الحذف (يبسّط الكود بدون تمرير prop) */}
      <DeleteListener />
    </div>
  );
}

/* لالتقاط حدث الحذف وتطبيقه على القائمة العليا */
function DeleteListener() {
  const [_, setTick] = useState(0);
  useEffect(() => {
    const onDel = (e) => {
      const id = e.detail;
      const list = JSON.parse(localStorage.getItem("tanks") || "[]");
      const next = list.filter((t) => t.id !== id);
      localStorage.setItem("tanks", JSON.stringify(next));
      // تحريك إعادة رندر بسيطة: أي صفحة تقرأ من localStorage في App
      setTick((x) => x + 1);
      // أيضًا لو الصفحة رندرَت من App فسيحدّث state هناك عبر effect
      // (ببساطة إعادة تحميل خفيفة)
      location.reload();
    };
    window.addEventListener("delete-tank", onDel);
    return () => window.removeEventListener("delete-tank", onDel);
  }, []);
  return null;
}
