import React, { useMemo, useState } from "react";
import { incomeStatement } from "./incomeStatement.js";
import { money } from "./accounting.js";

const monthName = new Intl.DateTimeFormat("ar-EG", {
  month: "short",
  calendar: "gregory",
});
const monthKey = (date) =>
  date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");

export default function DashboardTrend({ data }) {
  const now = new Date();
  const to = monthKey(now);
  const from = monthKey(new Date(now.getFullYear(), now.getMonth() - 5, 1));
  const report = useMemo(
    () => incomeStatement(data, from, to),
    [data, from, to],
  );
  const [selected, setSelected] = useState(5);
  const [revenues, expenses] = report.sections;
  const values = [...revenues.values, ...expenses.values];
  const high = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const span = high - low || 1;
  const zero = (-low / span) * 100;
  const monthLabel = (month) =>
    monthName.format(new Date(month + "-15T12:00:00"));
  const valueLabel = (value) => money(value) + " ر.س";

  return (
    <section className="card trend">
      <div className="card-title">
        <h2>الإيرادات والمصروفات</h2>
        <span>آخر ٦ أشهر</span>
      </div>
      <div className="trend-values" aria-live="polite">
        <strong>{monthLabel(report.months[selected])}</strong>
        <span>
          الإيرادات <b>{valueLabel(revenues.values[selected])}</b>
        </span>
        <span>
          المصروفات <b>{valueLabel(expenses.values[selected])}</b>
        </span>
      </div>
      <div
        className="trend-months"
        dir="ltr"
        role="group"
        aria-label="اختر شهرًا لعرض مبالغه"
      >
        {report.months.map((month, i) => (
          <button
            key={month}
            aria-pressed={i === selected}
            onClick={() => setSelected(i)}
            aria-label={
              month +
              "، الإيرادات " +
              valueLabel(revenues.values[i]) +
              "، المصروفات " +
              valueLabel(expenses.values[i])
            }
          >
            <span
              className="trend-plot"
              aria-hidden="true"
              style={{ "--zero": zero + "%" }}
            >
              {[revenues.values[i], expenses.values[i]].map((value, j) => (
                <i
                  key={j}
                  style={{
                    height: (Math.abs(value) / span) * 100 + "%",
                    bottom: zero + (Math.min(value, 0) / span) * 100 + "%",
                  }}
                />
              ))}
            </span>
            <span>{monthLabel(month)}</span>
          </button>
        ))}
      </div>
      {!high && !low && (
        <p className="trend-empty">
          لا توجد مبالغ إيرادات أو مصروفات خلال الفترة.
        </p>
      )}
    </section>
  );
}
