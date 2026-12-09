import { addAmounts, riyals, validHalalas } from "./amounts.js";
import { validateEntry, postingAccounts } from "./accounting.js";
export const isPosted = (data, e) => journalStatus(data, e) === "posted";
export function journalStatus(data, e) {
  if (data.draftEntries?.some((draft) => draft.id === e.id)) return "draft";
  return data.entryLifecycle?.[e.id]?.status || e.status || "posted";
}
export function allJournals(data) {
  const map = new Map((data.entries || []).map((e) => [e.id, e]));
  for (const e of data.draftEntries || []) map.set(e.id, e);
  return [...map.values()].map((e) => ({
    ...e,
    status: journalStatus(data, e),
  }));
}
export function normalizeSearch(v) {
  return String(v ?? "")
    .normalize("NFKC")
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
export function journalCreatedTime(entry) {
  if (typeof entry.createdAt !== "string" || !entry.createdAt.trim())
    return null;
  const timestamp = Date.parse(entry.createdAt);
  return Number.isFinite(timestamp) ? timestamp : null;
}
export function sortJournals(entries, sort = {}) {
  const field = ["date", "createdAt", "number"].includes(sort.field)
    ? sort.field
    : "date";
  const direction = sort.direction === "asc" ? 1 : -1;
  const number = (entry) => {
    const value = entry.number ?? entry.draftNumber;
    return value !== "" && value != null && Number.isFinite(Number(value))
      ? Number(value)
      : null;
  };
  const value = (entry) =>
    field === "createdAt"
      ? journalCreatedTime(entry)
      : field === "number"
        ? number(entry)
        : entry.date || null;
  return [...entries].sort((a, b) => {
    const av = value(a),
      bv = value(b);
    // Unknown creation times are never substituted with the accounting date.
    // Unknown values belong at the end in both directions.
    if (av == null && bv != null) return 1;
    if (bv == null && av != null) return -1;
    const compare = (x, y) => (x === y ? 0 : x < y ? -1 : 1);
    return (
      (compare(av, bv) ||
        compare(a.date || "", b.date || "") ||
        compare(number(a) ?? 0, number(b) ?? 0)) * direction ||
      String(a.id).localeCompare(String(b.id), "en")
    );
  });
}
export function filterJournals(data, f = {}, sort = {}) {
  const entries = allJournals(data).filter((e) => {
    if (f.status ? e.status !== f.status : e.status === "deleted") return false;
    if ((f.from && e.date < f.from) || (f.to && e.date > f.to)) return false;
    if (f.accountId && !e.lines.some((l) => l.accountId === f.accountId))
      return false;
    if (f.centerId && !e.lines.some((l) => l.centerId === f.centerId))
      return false;
    if (f.source && (e.importKey ? "excel" : "manual") !== f.source)
      return false;
    if (
      f.number &&
      !normalizeSearch(
        [e.number, e.draftNumber, e.sourceNumber].join(" "),
      ).includes(normalizeSearch(f.number))
    )
      return false;
    if (
      f.search &&
      !normalizeSearch(e.description).includes(normalizeSearch(f.search))
    )
      return false;
    const amount = riyals(
      e.lines.reduce((s, l) => addAmounts(s, l.debit || 0), 0),
    );
    if (
      (f.minAmount !== "" &&
        f.minAmount != null &&
        amount < Number(f.minAmount)) ||
      (f.maxAmount !== "" &&
        f.maxAmount != null &&
        amount > Number(f.maxAmount))
    )
      return false;
    const created = (e.createdAt || "").slice(0, 10);
    if (
      (f.createdFrom && created < f.createdFrom) ||
      (f.createdTo && created > f.createdTo)
    )
      return false;
    return true;
  });
  return sortJournals(entries, sort);
}
function event(data, id, action, details = "") {
  return [
    ...(data.journalEvents || []),
    {
      id: crypto.randomUUID(),
      entryId: id,
      action,
      details,
      at: new Date().toISOString(),
      actor: "GHC Academy",
    },
  ];
}
export function validateDraft(entry, accounts, centers) {
  if (!entry.description?.trim()) throw Error("عنوان القيد مطلوب لحفظ المسودة");
  if (!entry.date || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date))
    throw Error("تاريخ القيد مطلوب");
  const leaves = postingAccounts(accounts);
  for (const l of entry.lines) {
    if (l.accountId && !leaves.some((a) => a.id === l.accountId))
      throw Error("التسجيل متاح على آخر حساب فرعي فقط");
    if (l.centerId && !centers.some((c) => c.id === l.centerId))
      throw Error("مركز التكلفة غير موجود");
    if (
      !validHalalas(l.debit) ||
      !validHalalas(l.credit) ||
      l.debit < 0 ||
      l.credit < 0 ||
      (l.debit && l.credit)
    )
      throw Error("أدخل مبلغًا صحيحًا في مدين أو دائن فقط لكل سطر");
  }
  return true;
}
export function saveJournal(
  data,
  input,
  { post = false, editPosted = false } = {},
) {
  const entry = structuredClone(input);
  delete entry.status;
  entry.id ||= crypto.randomUUID();
  const existing = data.entries.find((e) => e.id === entry.id);
  if (editPosted) {
    if (!post || !existing || journalStatus(data, existing) !== "posted")
      throw Error("تغيّرت حالة القيد. أعد فتحه قبل التعديل.");
    validateEntry(entry, data.accounts, data.centers);
    entry.number = existing.number;
    return {
      ...data,
      entries: data.entries.map((item) =>
        item.id === existing.id ? entry : item,
      ),
      journalEvents: event(
        data,
        entry.id,
        "تعديل قيد مرحّل",
        entry.description,
      ),
    };
  }
  if (existing) throw Error("القيد موجود بالفعل");
  entry.createdAt ||= new Date().toISOString();
  let drafts = [...(data.draftEntries || [])];
  const oldDraft = drafts.find((e) => e.id === entry.id);
  const lifecycle = { ...(data.entryLifecycle || {}) };
  const at = new Date().toISOString();
  if (!post) {
    validateDraft(entry, data.accounts, data.centers);
    entry.draftNumber ||=
      oldDraft?.draftNumber ||
      Math.max(
        data.draftNumberSequence || 0,
        0,
        ...drafts.map((e) => e.draftNumber || 0),
      ) + 1;
    delete entry.number;
    drafts = [...drafts.filter((e) => e.id !== entry.id), entry];
    lifecycle[entry.id] = { status: "draft", updatedAt: at };
    return {
      ...data,
      draftEntries: drafts,
      entryLifecycle: lifecycle,
      draftNumberSequence: Math.max(
        data.draftNumberSequence || 0,
        entry.draftNumber,
      ),
      journalEvents: event(
        data,
        entry.id,
        oldDraft ? "تعديل مسودة" : "حفظ مسودة",
      ),
    };
  }
  validateEntry(entry, data.accounts, data.centers);
  const sequence = Math.max(
    data.entryNumberSequence || 0,
    0,
    ...data.entries.map((e) => e.number),
  );
  entry.number =
    entry.originalNumber &&
    !data.entries.some((e) => e.number === entry.originalNumber)
      ? entry.originalNumber
      : sequence + 1;
  delete entry.originalNumber;
  delete entry.draftNumber;
  drafts = drafts.filter((e) => e.id !== entry.id);
  lifecycle[entry.id] = { status: "posted", updatedAt: at };
  return {
    ...data,
    entries: [...data.entries, entry],
    draftEntries: drafts,
    entryLifecycle: lifecycle,
    entryNumberSequence: Math.max(sequence, entry.number),
    journalEvents: event(data, entry.id, "ترحيل القيد"),
  };
}
export function changeJournalState(data, id, action) {
  const entry = allJournals(data).find((e) => e.id === id);
  if (!entry) throw Error("القيد غير موجود");
  const current = journalStatus(data, entry);
  if (action === "post") {
    if (current !== "draft") throw Error("الترحيل متاح للمسودات فقط");
    return saveJournal(data, entry, { post: true });
  }
  const states = { ...(data.entryLifecycle || {}) };
  let drafts = [...(data.draftEntries || [])];
  let entries = [...data.entries];
  let documents = { ...(data.entryDocuments || {}) };
  let label;
  if (action === "draft") {
    if (current !== "posted") throw Error("القيد ليس مرحّلًا");
    const copy = structuredClone(entry);
    delete copy.status;
    copy.originalNumber = copy.number;
    copy.draftNumber =
      Math.max(
        data.draftNumberSequence || 0,
        0,
        ...drafts.map((e) => e.draftNumber || 0),
      ) + 1;
    delete copy.number;
    entries = entries.filter((e) => e.id !== id);
    drafts = [...drafts.filter((e) => e.id !== id), copy];
    states[id] = { status: "draft", updatedAt: new Date().toISOString() };
    label = "تحويل القيد إلى مسودة";
  } else if (action === "delete") {
    entries = entries.filter((e) => e.id !== id);
    drafts = drafts.filter((e) => e.id !== id);
    delete states[id];
    delete documents[id];
    label = "حذف القيد";
  } else throw Error("إجراء غير معروف");
  return {
    ...data,
    entries,
    draftEntries: drafts,
    entryLifecycle: states,
    entryDocuments: documents,
    draftNumberSequence: Math.max(
      data.draftNumberSequence || 0,
      0,
      ...drafts.map((e) => e.draftNumber || 0),
    ),
    entryNumberSequence: Math.max(
      data.entryNumberSequence || 0,
      ...data.entries.map((e) => e.number),
      0,
    ),
    journalEvents: event(data, id, label, entry.description),
  };
}
