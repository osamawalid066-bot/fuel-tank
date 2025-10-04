// src/ImportExcel.jsx
import * as XLSX from "xlsx";

/**
 * هذا المكوّن يقرأ ملف Excel/CSV ويُحدّث الخزانات في localStorage وفي state.
 * يدعم 3 أنواع جداول داخل نفس الملف:
 *  - Tanks: تعريف الخزانات (اسم/نوع/أبعاد)
 *  - Calibration: جداول معايرة لكل خزان (اختياري)
 *  - Logs: سجلات قراءات (اختياري)
 *
 * طريقة الاستخدام:
 * <ImportExcel tanks={tanks} setTanks={setTanks} />
 */

const SHAPES_MAP = {
  // عربي
  "أسطواني رأسي": "vertical",
  "أسطواني افقي": "horizontal",
  "أسطواني أفقي": "horizontal",
  "مستطيلي": "box",
  "مكعب": "box",
  // إنجليزي
  "vertical": "vertical",
  "horizontal": "horizontal",
  "box": "box",
  "rectangular": "box",
  "rect": "box",
};

export default function ImportExcel({ tanks, setTanks }) {
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data, { type: "array" });

      let nextTanks = [...tanks];

      // ===== 1) قراءة Sheet الخزانات =====
      // اسم الشيت يكون "Tanks" (أو الورقة الأولى إذا لم توجد)
      const tanksSheetName =
        wb.SheetNames.find((s) => s.toLowerCase() === "tanks") ||
        wb.SheetNames[0];
      if (tanksSheetName) {
        const ws = wb.Sheets[tanksSheetName];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });

        // رؤوس متوقعة (ليست إجبارية كلها حسب النوع):
        // name, shape, diameter, height, length, width
        const parsed = rows
          .map((r) => {
            const name = String(r.name || r["اسم"] || "").trim();
            const shapeRaw = String(r.shape || r["النوع"] || "").trim();
            const shape = SHAPES_MAP[shapeRaw] || "vertical";
            const diameter = num(r.diameter ?? r["القطر"]);
            const height = num(r.height ?? r["الارتفاع"]);
            const length = num(r.length ?? r["الطول"]);
            const width = num(r.width ?? r["العرض"]);

            if (!name) return null;

            if (shape === "box") {
              if (!isPos(width) || !isPos(length) || !isPos(height)) return null;
              return {
                id: Date.now() + Math.random(),
                name,
                shape,
                width,
                length,
                height,
              };
            } else if (shape === "horizontal") {
              if (!isPos(diameter) || !isPos(length)) return null;
              return {
                id: Date.now() + Math.random(),
                name,
                shape,
                diameter,
                length,
                // للأفقي لا حاجة لارتفاع كلي هنا (ممكن تضيفه لو تحب)
              };
            } else {
              // vertical
              if (!isPos(diameter) || !isPos(height)) return null;
              return {
                id: Date.now() + Math.random(),
                name,
                shape,
                diameter,
                height,
              };
            }
          })
          .filter(Boolean);

        if (parsed.length) {
          // ادمج مع الموجود (حسب الاسم، لو الاسم مكرر نحدّثه)
          parsed.forEach((nt) => {
            const idx = nextTanks.findIndex(
              (t) => t.name.trim() === nt.name.trim()
            );
            if (idx >= 0) nextTanks[idx] = { ...nextTanks[idx], ...nt };
            else nextTanks.push(nt);
          });
        }
      }

      // ===== 2) قراءة Sheet المعايرة (اختياري) =====
      // رؤوس متوقعة: tankName, h (cm), vL (liters)
      const calSheetName = wb.SheetNames.find(
        (s) => s.toLowerCase() === "calibration"
      );
      if (calSheetName) {
        const ws = wb.Sheets[calSheetName];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
        const grouped = {}; // name -> [{h, vL}]
        rows.forEach((r) => {
          const name = String(r.tankName || r["اسم الخزان"] || "").trim();
          const h = num(r.h ?? r["h (cm)"] ?? r["الارتفاع (سم)"]);
          const vL = num(r.vL ?? r["الحجم (لتر)"]);
          if (!name || !isZeroPos(h) || !isZeroPos(vL)) return;
          (grouped[name] ||= []).push({ h, vL });
        });
        // ألصق على الخزانات
        Object.keys(grouped).forEach((name) => {
          const idx = nextTanks.findIndex((t) => t.name.trim() === name);
          if (idx >= 0) nextTanks[idx] = { ...nextTanks[idx], calibration: grouped[name] };
        });
      }

      // ===== 3) قراءة Sheet السجلات (اختياري) =====
      // رؤوس متوقعة: tankName, ts, levelCm, vL (اختياري)
      const logsSheetName = wb.SheetNames.find(
        (s) => s.toLowerCase() === "logs"
      );
      if (logsSheetName) {
        const ws = wb.Sheets[logsSheetName];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
        const grouped = {};
        rows.forEach((r) => {
          const name = String(r.tankName || r["اسم الخزان"] || "").trim();
          if (!name) return;
          const ts = r.ts || r["التاريخ"] || new Date().toISOString();
          const levelCm = num(r.levelCm || r["الارتفاع (سم)"]);
          const vL = r.vL ? num(r.vL) : undefined;
          if (!isZeroPos(levelCm)) return;
          (grouped[name] ||= []).push({ ts, levelCm, ...(isZeroPos(vL) ? { vL } : {}) });
        });
        Object.keys(grouped).forEach((name) => {
          const idx = nextTanks.findIndex((t) => t.name.trim() === name);
          if (idx >= 0) {
            const old = Array.isArray(nextTanks[idx].logs) ? nextTanks[idx].logs : [];
            nextTanks[idx] = { ...nextTanks[idx], logs: [...old, ...grouped[name]] };
          }
        });
      }

      // حفظ وتحديث الواجهة
      localStorage.setItem("tanks", JSON.stringify(nextTanks));
      setTanks(nextTanks);
      alert("تم استيراد الملف بنجاح ✅");

      // تنظيف الاختيار ليسمح برفع نفس الملف مرة أخرى لو أحببت
      e.target.value = "";
    } catch (err) {
      console.error(err);
      alert("تعذّر قراءة الملف. تأكد من الصيغة والأعمدة.");
    }
  };

  return (
    <div className="flex items-center gap-3">
      <label className="btn-primary cursor-pointer">
        استيراد Excel/CSV
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={onFile}
        />
      </label>
      <a
        className="underline text-emerald-400"
        href="data:text/csv;charset=utf-8, name,shape,diameter,height,length,width%0Aخزان%201,vertical,120,300,,%0Aخزان%202,horizontal,100,,400,%0Aخزان%203,box,,,300,200"
        download="tanks-template.csv"
        title="قالب CSV سريع"
      >
        تنزيل قالب CSV
      </a>
    </div>
  );
}

/* === Utilities === */
function num(v) {
  if (v === undefined || v === null) return NaN;
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isNaN(n) ? NaN : n;
}
function isPos(n) { return Number.isFinite(n) && n > 0; }
function isZeroPos(n) { return Number.isFinite(n) && n >= 0; }
