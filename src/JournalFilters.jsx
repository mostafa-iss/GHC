import SearchSelect from "./SearchSelect";
import React, { useState, useId } from "react";
import { SlidersHorizontal, Search, ChevronDown } from "lucide-react";
import { postingAccounts } from "./accounting";
export const emptyJournalFilter = {
  from: "",
  to: "",
  search: "",
  accountId: "",
  centerId: "",
  number: "",
  source: "",
  status: "",
  minAmount: "",
  maxAmount: "",
  createdFrom: "",
  createdTo: "",
};
export default function JournalFilters({ filter, setFilter, data }) {
  const [advanced, setAdvanced] = useState(false);
  const period = filter.period || (filter.from || filter.to ? "custom" : "all");
  const [expanded, setExpanded] = useState(
    () => !window.matchMedia("(max-width: 760px)").matches,
  );
  const bodyId = useId();
  const activeCount = Object.entries(filter).filter(
    ([key, value]) => key !== "period" && value !== "" && value != null,
  ).length;
  const set = (k, v) => setFilter({ ...filter, [k]: v });
  function dates(p) {
    const d = new Date(),
      y = d.getFullYear(),
      m = String(d.getMonth() + 1).padStart(2, "0"),
      today = `${y}-${m}-${String(d.getDate()).padStart(2, "0")}`;
    if (p === "custom") setFilter({ ...filter, period: p });
    if (p === "all") setFilter({ ...filter, period: p, from: "", to: "" });
    if (p === "today")
      setFilter({ ...filter, period: p, from: today, to: today });
    if (p === "month")
      setFilter({ ...filter, period: p, from: `${y}-${m}-01`, to: today });
    if (p === "year")
      setFilter({ ...filter, period: p, from: `${y}-01-01`, to: today });
  }
  return (
    <section className="journal-filters">
      <button
        type="button"
        className="journal-panel-label"
        aria-label="بحث وتصفية القيود"
        aria-expanded={expanded}
        aria-controls={bodyId}
        onClick={() => setExpanded(!expanded)}
      >
        <Search size={18} /> بحث وتصفية{" "}
        <small>
          {activeCount
            ? `${activeCount} فلاتر مفعّلة`
            : "كل القيود في مكان واحد"}
        </small>
        <ChevronDown
          size={17}
          className={expanded ? "filter-chevron expanded" : "filter-chevron"}
        />
      </button>
      <div
        id={bodyId}
        className={"filter-disclosure" + (expanded ? " expanded" : "")}
        inert={!expanded}
        aria-hidden={!expanded}
      >
        <div className="filter-disclosure-inner">
          <div className="journal-filter-fields">
            <label>
              الحساب
              <SearchSelect
                label="تصفية القيود بالحساب"
                items={postingAccounts(data.accounts)}
                value={filter.accountId || ""}
                onChange={(id) => set("accountId", id)}
                emptyLabel="أي حساب"
              />
            </label>
            <label>
              الوصف
              <input
                aria-label="بحث بعنوان القيد"
                value={filter.search || ""}
                placeholder="اكتب أي كلمة أو حروف من عنوان القيد"
                onChange={(e) => set("search", e.target.value)}
              />
            </label>
            <label>
              التاريخ
              <div className="journal-date-range">
                <SearchSelect
                  label="فترة القيود"
                  items={[
                    { id: "all", name: "كل الفترات" },
                    { id: "today", name: "اليوم" },
                    { id: "month", name: "الشهر الحالي" },
                    { id: "year", name: "السنة الحالية" },
                    { id: "custom", name: "تخصيص" },
                  ]}
                  value={period}
                  onChange={dates}
                />
                <input
                  aria-label="القيود من تاريخ"
                  type="date"
                  value={filter.from || ""}
                  onChange={(e) => {
                    setFilter({
                      ...filter,
                      period: "custom",
                      from: e.target.value,
                    });
                  }}
                />
                <span>—</span>
                <input
                  aria-label="القيود إلى تاريخ"
                  type="date"
                  value={filter.to || ""}
                  onChange={(e) => {
                    setFilter({
                      ...filter,
                      period: "custom",
                      to: e.target.value,
                    });
                  }}
                />
              </div>
            </label>
            <label>
              المصدر
              <SearchSelect
                label="مصدر القيد"
                items={[
                  { id: "manual", name: "إدخال يدوي" },
                  { id: "excel", name: "استيراد Excel" },
                ]}
                value={filter.source || ""}
                onChange={(id) => set("source", id)}
                emptyLabel="أي مصدر"
              />
            </label>
            <label>
              رقم
              <input
                aria-label="رقم القيد"
                value={filter.number || ""}
                onChange={(e) => set("number", e.target.value)}
              />
            </label>
            <label>
              حالة القيد
              <SearchSelect
                label="حالة القيد"
                items={[
                  { id: "posted", name: "مرحّل" },
                  { id: "draft", name: "مسودة" },
                ]}
                value={filter.status || ""}
                onChange={(id) => set("status", id)}
                emptyLabel="الكل"
              />
            </label>
            {advanced && (
              <>
                <label>
                  المبلغ أكبر من
                  <input
                    aria-label="المبلغ أكبر من"
                    type="number"
                    min="0"
                    step="0.01"
                    value={filter.minAmount || ""}
                    onChange={(e) => set("minAmount", e.target.value)}
                  />
                </label>
                <label>
                  المبلغ أقل من
                  <input
                    aria-label="المبلغ أقل من"
                    type="number"
                    min="0"
                    step="0.01"
                    value={filter.maxAmount || ""}
                    onChange={(e) => set("maxAmount", e.target.value)}
                  />
                </label>
                <label>
                  مركز التكلفة
                  <SearchSelect
                    label="مركز تكلفة القيود"
                    items={data.centers}
                    value={filter.centerId || ""}
                    onChange={(id) => set("centerId", id)}
                    emptyLabel="كل المراكز"
                  />
                </label>
                <label>
                  تاريخ الإنشاء من
                  <input
                    aria-label="تاريخ الإنشاء من"
                    type="date"
                    value={filter.createdFrom || ""}
                    onChange={(e) => set("createdFrom", e.target.value)}
                  />
                </label>
                <label>
                  تاريخ الإنشاء إلى
                  <input
                    aria-label="تاريخ الإنشاء إلى"
                    type="date"
                    value={filter.createdTo || ""}
                    onChange={(e) => set("createdTo", e.target.value)}
                  />
                </label>
              </>
            )}
          </div>
          <div className="journal-filter-actions">
            <button
              aria-expanded={advanced}
              onClick={() => setAdvanced(!advanced)}
            >
              <SlidersHorizontal size={16} />
              بحث متقدم
            </button>
            <div>
              <span className="live-filter-hint">
                تتحدث النتائج أثناء الكتابة
              </span>
              <button
                disabled={!activeCount}
                onClick={() => {
                  setFilter({ ...emptyJournalFilter });
                }}
              >
                إلغاء الفلتر
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
