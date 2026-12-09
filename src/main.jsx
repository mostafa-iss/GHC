import { addAmounts, riyals, editAmount } from "./amounts.js";
import DashboardTrend from "./DashboardTrend.jsx";
import ActivityLog from "./ActivityLog.jsx";
import BatchJournalPrint from "./BatchJournalPrint.jsx";
import DevicesPanel from "./DevicesPanel.jsx";
import { accessRpc, deviceInfo } from "./access.js";
import IncomeStatement from "./IncomeStatement.jsx";
import React, { useState, useEffect, useId, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  BookOpen,
  GitBranch,
  Layers,
  FileBarChart,
  Plus,
  Search,
  Printer,
  Download,
  LogOut,
  Paperclip,
  Trash2,
  ChevronLeft,
  ChevronDown,
  PanelRightClose,
  PanelRightOpen,
  Menu,
  CheckCircle2,
  AlertCircle,
  Wallet,
  TrendingUp,
  TrendingDown,
  Scale,
  X,
  Save,
  Upload,
  Eye,
  EyeOff,
  Landmark,
  BookCopy,
  BarChart3,
  ArchiveRestore,
  ArrowUp,
  ArrowDown,
  Monitor,
} from "lucide-react";
import {
  types,
  money,
  cents,
  validateEntry,
  reportRows,
  emptyState,
  descendants,
  postingAccounts,
} from "./accounting";
import {
  cloud,
  client,
  readData,
  saveData,
  upload,
  openAttachment,
} from "./store";
import JournalFilters, { emptyJournalFilter } from "./JournalFilters";
import JournalList, { journalLabel } from "./JournalList";
import AccountChip from "./AccountChip";
import usePageHistory from "./usePageHistory";
import useOverlayFocus from "./useOverlayFocus";
import SearchSelect from "./SearchSelect";
import FinancialReports from "./FinancialReports";
import FinancePanel from "./FinancePanel";
import TemplatesPanel from "./TemplatesPanel";
import BackupPanel from "./BackupPanel";
import ChartOfAccounts from "./ChartOfAccounts";
import LedgerReport from "./LedgerReport";
import { accountDeletionError, nextAccountCode } from "./chart.js";
import { copyJournal, makeTemplate } from "./templates.js";
import {
  createBackupArchive,
  downloadBackup,
  executeRestore,
} from "./backup.js";
import JournalDetail from "./JournalDetail";
import {
  allJournals,
  filterJournals,
  sortJournals,
  changeJournalState,
  validateDraft,
} from "./journals";
import { exportJournals } from "./journalExport";
import BrandLogo from "./BrandLogo";
import DocumentsField from "./DocumentsField";
import { entryDocuments, parseDocumentLinks } from "./documents";
import { logoBytes } from "./brand";
import { exportReport } from "./exports";
import { REMEMBER_KEY } from "./authStorage";
import ImportPanel from "./ImportPanel";
import AttachmentEditor from "./AttachmentEditor";
import { saveJournalAttachments } from "./attachments.js";

import "@fontsource/cairo/400.css";
import "@fontsource/cairo/600.css";
import "@fontsource/cairo/700.css";
import "@fontsource/cairo/800.css";
import "./style.css";
const today = () => new Date().toLocaleDateString("en-CA");
const blankLine = () => ({
  accountId: "",
  centerId: "",
  description: "",
  debit: "",
  credit: "",
});
const navigation = [
  {
    id: "work",
    label: "مساحة العمل",
    pages: [
      ["dashboard", "نظرة عامة", LayoutDashboard],
      ["entries", "القيود اليومية", BookOpen],
      ["accounts", "شجرة الحسابات", GitBranch],
      ["centers", "مراكز التكلفة", Layers],
      ["finance", "خزائن وحسابات بنكية", Landmark],
      ["templates", "قوالب القيود", BookCopy],
    ],
  },
  {
    id: "reports",
    label: "التقارير المالية",
    pages: [
      ["ledger", "حساب الأستاذ", FileBarChart],
      ["trial", "ميزان المراجعة", Scale],
      ["income", "قائمة الدخل", TrendingUp],
      ["monthlyIncome", "قائمة الدخل الشهرية", TrendingUp],
      ["comparison", "المقارنة الشهرية", BarChart3],
      ["balance", "قائمة المركز المالي", Scale],
    ],
  },
  {
    id: "management",
    label: "إدارة النظام",
    pages: [
      ["backup", "النسخ الاحتياطية", ArchiveRestore],
      ["audit", "سجل التعديلات", BookOpen],
      ["devices", "الأجهزة والجلسات", Monitor],
    ],
  },
];
const pages = navigation.flatMap((group) => group.pages);
function App() {
  const [session, setSession] = useState(null),
    [loading, setLoading] = useState(true),
    [data, setData] = useState(emptyState()),
    [version, setVersion] = useState(0),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [modal, setModal] = useState(null),
    [busy, setBusy] = useState(false),
    [side, setSide] = useState(false),
    [printEntries, setPrintEntries] = useState([]);
  const { route, navigate, setFilter, back, current } = usePageHistory(pages);
  const { page, journalId, filter } = route;
  const navPage = ["journal", "entry-new"].includes(page) ? "entries" : page;
  const [compact, setCompact] = useState(
    () => localStorage.getItem("ghc-compact-nav") === "1",
  );
  const [desktop, setDesktop] = useState(
    () => window.matchMedia("(min-width: 761px)").matches,
  );
  const [closedGroups, setClosedGroups] = useState({});
  const rail = desktop && compact;
  useEffect(() => {
    const query = window.matchMedia("(min-width: 761px)");
    const resize = () => setDesktop(query.matches);
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, []);
  function toggleRail() {
    localStorage.setItem("ghc-compact-nav", compact ? "0" : "1");
    setCompact(!compact);
  }
  const [journalSort, setJournalSort] = useState({
    field: "date",
    direction: "desc",
  });
  const [access, setAccess] = useState(null);
  const [accessError, setAccessError] = useState("");
  const isAdmin = !cloud || access?.role === "admin";
  const dialogRef = useRef(null),
    sidebarRef = useRef(null);
  useOverlayFocus(Boolean(modal), dialogRef);
  useOverlayFocus(side && !modal, sidebarRef);
  useEffect(() => {
    setSide(false);
    setModal(null);
    setError("");
    const group = navigation.find((section) =>
      section.pages.some(([id]) => id === navPage),
    );
    if (group)
      setClosedGroups((previous) =>
        previous[group.id] ? { ...previous, [group.id]: false } : previous,
      );
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [page, journalId, navPage]);
  useEffect(() => {
    if (!side) return;
    const close = (event) => {
      if (event.key === "Escape") setSide(false);
    };
    const desktop = window.matchMedia("(min-width: 761px)");
    const resize = () => {
      if (desktop.matches) setSide(false);
    };
    document.addEventListener("keydown", close);
    desktop.addEventListener("change", resize);
    return () => {
      document.removeEventListener("keydown", close);
      desktop.removeEventListener("change", resize);
    };
  }, [side]);
  useEffect(() => {
    if (!cloud) {
      setLoading(false);
      return;
    }
    client.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);
  async function refresh() {
    try {
      const r = await readData();
      setData(r.data);
      setVersion(r.version);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    if (!session || !cloud) return;
    let stopped = false;
    async function heartbeat() {
      try {
        const a = await accessRpc(client, "app_access", {
          device_info: deviceInfo(),
        });
        if (stopped) return;
        setAccess({ ...a, userId: session.user.id });
        setAccessError("");
      } catch (e) {
        if (stopped) return;
        setAccess(null);
        setData(emptyState());
        setAccessError(e.message);
      }
    }
    heartbeat();
    const timer = setInterval(heartbeat, 60000);
    const visible = () => {
      if (document.visibilityState === "visible") heartbeat();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [session?.user?.id, session?.access_token]);
  useEffect(() => {
    if (session && (!cloud || access?.userId === session.user?.id)) refresh();
  }, [session?.user?.id, access?.userId, session?.demo]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  async function persist(next) {
    if (!cloud)
      next = {
        ...next,
        audit: [
          ...(data.audit || []),
          {
            at: new Date().toISOString(),
            actor: "GHC Academy",
            description: "تحديث البيانات المحاسبية",
          },
        ],
      };
    const v = await saveData(next, version);
    setData(next);
    setVersion(v);
    setToast("تم الحفظ بنجاح");
    return { data: next, version: v };
  }
  async function action(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
      if (cloud) await refresh();
    } finally {
      setBusy(false);
    }
  }
  async function backupSnapshot(fresh) {
    const blob = await createBackupArchive(
      fresh,
      async (attachment) => {
        if (!cloud)
          throw Error("تنزيل المرفقات يتطلب الاتصال بالتخزين السحابي");
        const { data: file, error } = await client.storage
          .from("attachments")
          .download(attachment.path);
        if (error) throw error;
        return file.arrayBuffer();
      },
      await logoBytes(),
    );
    downloadBackup(blob, "ghc-backup-" + today() + ".zip");
  }
  async function backup() {
    await action(async () => {
      await backupSnapshot(await readData());
      setToast("تم تنزيل البيانات والمرفقات في نسخة احتياطية");
    });
  }
  async function restoreBackup(plan, expectedVersion) {
    if (!isAdmin) throw Error("استرجاع النسخ للأدمن فقط");
    setBusy(true);
    setError("");
    try {
      if (!cloud && plan.files.length)
        throw Error(
          "استرجاع النسخ التي تحتوي ملفات مرفقة يتطلب التخزين السحابي",
        );
      const restored = await executeRestore(plan, expectedVersion, {
        read: readData,
        backup: backupSnapshot,
        upload: (file) =>
          upload(new File([file.bytes], file.name, { type: file.mimeType })),
        save: saveData,
        remove: (paths) => client.storage.from("attachments").remove(paths),
      });
      setData(restored.data);
      setVersion(restored.version);
      setToast("تم استرجاع النسخة الاحتياطية");
    } finally {
      setBusy(false);
    }
  }
  function openCopy(entry) {
    navigate("entry-new", {
      sourceId: entry.id,
      sourceType: entry.name ? "template" : "journal",
    });
  }
  function openTemplate(entry) {
    const copy = copyJournal(entry, today());
    setModal({
      kind: "template",
      value: {
        ...copy,
        templateId: entry.name ? entry.id : undefined,
        templateName: entry.name || entry.description,
        lines: copy.lines.map((l) => ({
          ...l,
          debit: l.debit ? editAmount(l.debit) : "",
          credit: l.credit ? editAmount(l.credit) : "",
        })),
      },
    });
  }
  const name = (id) => data.accounts.find((a) => a.id === id)?.name || "—";
  const center = (id) => data.centers.find((a) => a.id === id)?.name || "—";
  function nav(id) {
    navigate(id);
    setSide(false);
  }
  function openAccountLedger(accountId) {
    if (!data.accounts.some((a) => a.id === accountId)) return;
    navigate("ledger", {
      filter: { from: "", to: "", accountId, centerId: "", search: "" },
    });
  }
  function openJournal(entry) {
    navigate("journal", { journalId: entry.id });
  }
  function editJournal(entry) {
    setError("");
    setModal({
      kind: "entry",
      original: entry,
      originalDocuments: data.entryDocuments?.[entry.id],
      value: {
        ...entry,
        lines: entry.lines.map((line) => ({
          ...line,
          debit: line.debit ? editAmount(line.debit) : "",
          credit: line.credit ? editAmount(line.credit) : "",
        })),
      },
    });
  }
  async function cleanupJournalFiles(next, files) {
    if (!cloud) return;
    const used = new Set(
      allJournals(next).flatMap((e) =>
        (e.attachments || []).map((a) => a.path),
      ),
    );
    const orphan = [...new Set(files.map((a) => a.path))].filter(
      (p) => !used.has(p),
    );
    for (let i = 0; i < orphan.length; i += 100) {
      const { error } = await client.storage
        .from("attachments")
        .remove(orphan.slice(i, i + 100));
      if (error)
        throw Error(
          "تم حذف القيود، لكن تعذر تنظيف بعض المرفقات: " + error.message,
        );
    }
  }
  function journalAction(e, operation) {
    if (operation === "delete" && !isAdmin) {
      setError("حذف القيود للأدمن فقط");
      return;
    }
    action(async () => {
      if (
        operation === "delete" &&
        !confirm(
          "حذف القيد " +
            (e.number ? "#" + e.number : "المسودة") +
            "؟ سيُحذف نهائيًا من القيود والحسابات مع الاحتفاظ بسجل العملية فقط.",
        )
      )
        return;
      if (
        operation === "draft" &&
        !confirm(
          "تحويل القيد إلى مسودة سيخرجه من الحسابات والتقارير حتى ترحيله مجددًا. متابعة؟",
        )
      )
        return;
      const next = changeJournalState(data, e.id, operation);
      await persist(next);
      if (operation === "delete") {
        nav("entries");
        await cleanupJournalFiles(next, e.attachments || []);
      }
      setToast(
        {
          post: "تم ترحيل القيد وإضافته للحسابات",
          draft: "تم تحويل القيد إلى مسودة واستبعاده من الحسابات",
          delete: "تم حذف القيد واستبعاده من الحسابات",
          restore: "تمت استعادة القيد",
        }[operation],
      );
    });
  }
  async function bulkJournalAction(operation, selected) {
    if (operation === "delete" && !isAdmin) {
      setError("حذف القيود للأدمن فقط");
      return false;
    }
    if (operation === "print") {
      setPrintEntries(selected);
      return true;
    }
    let completed = false;
    await action(async () => {
      if (operation === "export") {
        await exportJournals(data, selected, {
          title: "القيود المحددة",
          filename: `ghc-selected-${today()}.xlsx`,
        });
        completed = true;
        return;
      }
      const applicable = selected.filter((e) =>
        operation === "post"
          ? e.status === "draft"
          : operation === "draft"
            ? e.status === "posted"
            : operation === "delete",
      );
      if (!applicable.length) return;
      const label = {
        post: "ترحيل",
        draft: "تحويل إلى مسودة",
        delete: "حذف نهائي",
      }[operation];
      if (!confirm(`${label}: ${applicable.length} من القيود المحددة؟`)) return;
      const next = applicable.reduce(
        (state, e) => changeJournalState(state, e.id, operation),
        data,
      );
      await persist(next);
      completed = true;
      if (operation === "delete")
        await cleanupJournalFiles(
          next,
          applicable.flatMap((e) => e.attachments || []),
        );
      setToast(`تم ${label} ${applicable.length} قيد`);
    });
    return completed;
  }
  function downloadJournals(entries, title = "اليومية") {
    return action(() =>
      exportJournals(data, entries, {
        title,
        filename: "ghc-journals-" + today() + ".xlsx",
      }),
    );
  }
  async function saveEntry(entry, files, post, onSaved, editPosted = false) {
    if (post) validateEntry(entry, data.accounts, data.centers);
    else validateDraft(entry, data.accounts, data.centers);
    const result = await saveJournalAttachments(
      data,
      entry,
      files,
      { post, editPosted },
      {
        upload,
        save: persist,
        read: readData,
        recover: (snapshot) => {
          setData(snapshot.data);
          setVersion(snapshot.version);
        },
        remove: async (paths) => {
          if (!cloud) return;
          const { error } = await client.storage
            .from("attachments")
            .remove(paths);
          if (error) throw error;
        },
      },
    );
    onSaved();
    setToast(
      editPosted
        ? "تم حفظ تعديلات القيد"
        : post
          ? "تم حفظ وترحيل القيد"
          : "تم حفظ المسودة — لا تؤثر في الحسابات",
    );
    if (result.cleanupWarning) setError(result.cleanupWarning);
  }
  function newEntry(accountId = "") {
    navigate("entry-new", {
      accountId: typeof accountId === "string" ? accountId : "",
    });
  }
  function addChartAccount(parent) {
    setModal({
      kind: "account",
      value: {
        id: crypto.randomUUID(),
        name: "",
        code: nextAccountCode(data.accounts, parent?.id),
        type: parent?.type || "asset",
        parentId: parent?.id || "",
        normalBalance:
          parent?.normalBalance ||
          (["asset", "expense"].includes(parent?.type || "asset")
            ? "debit"
            : "credit"),
      },
    });
  }
  function deleteChartAccount(account) {
    action(async () => {
      const message = accountDeletionError(data, account.id);
      if (message) throw Error(message);
      if (confirm("حذف الحساب «" + account.name + "»؟"))
        await persist({
          ...data,
          accounts: data.accounts.filter((a) => a.id !== account.id),
        });
    });
  }
  const rows = useMemo(
    () =>
      reportRows(data, {
        from: filter.from,
        to: filter.to,
        accountId: filter.accountId,
        centerId: filter.centerId,
      }),
    [data, filter.from, filter.to, filter.accountId, filter.centerId],
  );
  const incomeRows = useMemo(() => {
    if (page !== "income") return [];
    const parents = new Set(data.accounts.map((account) => account.parentId));
    return rows.filter(
      (row) =>
        !row.isGroup &&
        !parents.has(row.id) &&
        (!filter.hideZero || row.debit !== row.credit),
    );
  }, [page, rows, filter.hideZero, data.accounts]);
  const dashboardTotals = useMemo(() => {
    let revenue = 0,
      expense = 0;
    if (page === "dashboard") {
      for (const row of rows) {
        if (row.type === "revenue")
          revenue = addAmounts(revenue, addAmounts(row.credit, -row.debit));
        if (row.type === "expense")
          expense = addAmounts(expense, addAmounts(row.debit, -row.credit));
      }
    }
    return { revenue, expense };
  }, [page, rows]);
  const visibleEntries = useMemo(
    () =>
      filterJournals(
        data,
        filter,
        page === "entries" ? journalSort : undefined,
      ),
    [data, filter, journalSort, page],
  );
  const allEntries = useMemo(() => allJournals(data), [data]);
  const currentJournal = allEntries.find((e) => e.id === journalId);
  const trialRows = useMemo(
    () =>
      rows.map((a) => {
        const ids = descendants(data.accounts, a.id);
        const items = rows.filter((r) => ids.has(r.id));
        return {
          ...a,
          opening: items.reduce((s, r) => addAmounts(s, r.opening), 0),
          debit: items.reduce((s, r) => addAmounts(s, r.debit), 0),
          credit: items.reduce((s, r) => addAmounts(s, r.credit), 0),
          closing: items.reduce((s, r) => addAmounts(s, r.closing), 0),
        };
      }),
    [rows, data.accounts],
  );
  const totals = rows.reduce(
    (t, r) => ({
      debit: addAmounts(t.debit, r.debit),
      credit: addAmounts(t.credit, r.credit),
    }),
    { debit: 0, credit: 0 },
  );
  async function exportRows() {
    if (page === "entries") return downloadJournals(visibleEntries);
    await action(async () => {
      const title = pages.find((p) => p[0] === page)?.[1] || "تقرير";
      const subtitle = `الفترة: ${!filter.from && !filter.to ? "جميع الفترات" : `${filter.from || "بداية التسجيل"} — ${filter.to || "بدون تاريخ نهاية"}`} · ${filter.accountId ? name(filter.accountId) : "جميع الحسابات"} · ${filter.centerId ? center(filter.centerId) : "جميع مراكز التكلفة"}`;
      let headers, values;
      if (page === "entries") {
        headers = [
          "رقم القيد",
          "التاريخ",
          "البيان",
          "مدين (SAR)",
          "دائن (SAR)",
          "روابط المستندات",
        ];
        values = visibleEntries.map((e) => [
          e.number,
          e.date,
          e.description,
          riyals(e.lines.reduce((s, l) => addAmounts(s, l.debit), 0)),
          riyals(e.lines.reduce((s, l) => addAmounts(s, l.credit), 0)),
          entryDocuments(e, data.entryDocuments?.[e.id])
            .map((d) => d.url)
            .join("\n"),
        ]);
      } else if (page === "income") {
        headers = ["كود الحساب", "الحساب / البيان", "القيمة (SAR)"];
        values = [];
        for (const type of ["revenue", "expense"]) {
          values.push(["", types[type], ""]);
          for (const r of incomeRows.filter((row) => row.type === type))
            values.push([
              r.code,
              r.name,
              riyals(
                type === "revenue"
                  ? addAmounts(r.credit, -r.debit)
                  : addAmounts(r.debit, -r.credit),
              ),
            ]);
          values.push([
            "",
            "إجمالي " + types[type],
            riyals(
              rows
                .filter((r) => r.type === type)
                .reduce(
                  (s, r) =>
                    addAmounts(
                      s,
                      type === "revenue"
                        ? addAmounts(r.credit, -r.debit)
                        : addAmounts(r.debit, -r.credit),
                    ),
                  0,
                ),
            ),
          ]);
        }
        values.push([
          "",
          "صافي الربح / الخسارة",
          riyals(
            rows.reduce(
              (s, r) =>
                addAmounts(
                  s,
                  ["revenue", "expense"].includes(r.type)
                    ? addAmounts(r.credit, -r.debit)
                    : 0,
                ),
              0,
            ),
          ),
        ]);
      } else {
        headers = [
          "الكود",
          "الحساب",
          "رصيد أول المدة — مدين",
          "رصيد أول المدة — دائن",
          "حركة الفترة — مدين",
          "حركة الفترة — دائن",
          "رصيد آخر المدة — مدين",
          "رصيد آخر المدة — دائن",
        ];
        values = trialRows.map((r) => [
          r.code,
          r.name,
          riyals(Math.max(r.opening, 0)),
          riyals(Math.max(-r.opening, 0)),
          riyals(r.debit),
          riyals(r.credit),
          riyals(Math.max(r.closing, 0)),
          riyals(Math.max(-r.closing, 0)),
        ]);
        values.push([
          "",
          "الإجمالي",
          ...Array.from({ length: 6 }, (_, i) =>
            riyals(
              rows.reduce(
                (s, r) =>
                  addAmounts(
                    s,
                    [
                      Math.max(r.opening, 0),
                      Math.max(-r.opening, 0),
                      r.debit,
                      r.credit,
                      Math.max(r.closing, 0),
                      Math.max(-r.closing, 0),
                    ][i],
                  ),
                0,
              ),
            ),
          ),
        ]);
      }
      await exportReport({
        title,
        subtitle,
        headers,
        rows: values,
        filename: `ghc-${page}-${today()}.xlsx`,
      });
    });
  }
  const copySource =
    route.sourceType === "template"
      ? data.journalTemplates?.find(
          (template) => template.id === route.sourceId,
        )
      : allEntries.find((entry) => entry.id === route.sourceId);
  const section = navigation.find((group) =>
    group.pages.some(([id]) => id === navPage),
  );
  const currentPage = pages.find(([id]) => id === navPage);
  const PageIcon = currentPage?.[2] || BookOpen;
  if (loading)
    return (
      <div className="loading" role="status">
        <BrandLogo />
        <span className="loading-spinner" />
        <span>جاري تحميل GHC Academy…</span>
      </div>
    );
  if (!session)
    return (
      <Login
        onDemo={() => setSession({ demo: true })}
        onError={setError}
        error={error}
      />
    );
  if (cloud && (!access || access.userId !== session.user?.id))
    return (
      <div className="login">
        <section className="login-card">
          <BrandLogo className="login-logo" />
          <h1>التحقق من صلاحيات الحساب</h1>
          {accessError ? (
            <>
              <div className="error" role="alert">
                {accessError}
              </div>
              <p>
                إذا لم تُفعّل الصلاحيات بعد، شغّل ترقية
                003_roles_and_sessions.sql من SQL Editor.
              </p>
              <button onClick={() => window.location.reload()}>
                إعادة المحاولة
              </button>
              <button onClick={() => client.auth.signOut({ scope: "local" })}>
                تسجيل الخروج
              </button>
            </>
          ) : (
            <p role="status">جاري التحقق من الجلسة…</p>
          )}
        </section>
      </div>
    );
  return (
    <div
      className={
        "app " +
        (rail ? "nav-compact " : "") +
        (isAdmin ? "admin " : "accountant ") +
        (["entries", "journal"].includes(page) ? "journal-workspace" : "")
      }
    >
      <button
        className={"sidebar-overlay" + (side ? " is-visible" : "")}
        aria-hidden={!side}
        inert={!side}
        aria-label="إغلاق القائمة"
        tabIndex={-1}
        onClick={() => setSide(false)}
      />
      <aside
        id="main-sidebar"
        ref={sidebarRef}
        className={side ? "open" : ""}
        inert={Boolean(modal) || (!desktop && !side)}
      >
        <button
          className="icon sidebar-close"
          aria-label="إغلاق قائمة التنقل"
          onClick={() => setSide(false)}
        >
          <X size={19} />
        </button>
        <button
          className="brand"
          aria-label="GHC Academy — الصفحة الرئيسية"
          onClick={() => nav("dashboard")}
        >
          <BrandLogo className="sidebar-logo" />
          <span className="brand-title">
            GHC Academy<small>الإدارة المالية</small>
          </span>
        </button>
        <nav aria-label="التنقل الرئيسي">
          {navigation.map((group) => {
            const expanded = rail || !closedGroups[group.id];
            return (
              <div className="nav-group" key={group.id}>
                <button
                  className="group-toggle"
                  aria-expanded={expanded}
                  aria-controls={"nav-" + group.id}
                  onClick={() =>
                    setClosedGroups((previous) => ({
                      ...previous,
                      [group.id]: !previous[group.id],
                    }))
                  }
                >
                  {group.label}
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
                <div
                  className={"group-content" + (expanded ? " expanded" : "")}
                  id={"nav-" + group.id}
                  inert={!expanded}
                  aria-hidden={!expanded}
                >
                  <div className="group-inner">
                    {group.pages
                      .filter(([id]) => id !== "devices" || (isAdmin && cloud))
                      .map(([id, label, Icon]) => {
                        const active = navPage === id;
                        return (
                          <button
                            key={id}
                            className={"nav-item" + (active ? " active" : "")}
                            aria-current={active ? "page" : undefined}
                            aria-label={label}
                            title={rail ? label : undefined}
                            onClick={() => nav(id)}
                          >
                            <Icon size={19} aria-hidden="true" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <button
            className="backup-button"
            aria-label="تنزيل نسخة احتياطية"
            title="تنزيل نسخة احتياطية"
            disabled={busy}
            onClick={backup}
          >
            <Download size={16} />
            <span>تنزيل نسخة احتياطية</span>
          </button>
        </div>
      </aside>
      <div className="main" inert={modal || side ? true : undefined}>
        <header>
          <div className="breadcrumb">
            <button
              className="icon desktop-toggle"
              onClick={toggleRail}
              aria-controls="main-sidebar"
              title={rail ? "توسيع القائمة الجانبية" : "طي القائمة الجانبية"}
              aria-expanded={!rail}
            >
              {rail ? (
                <PanelRightOpen size={20} />
              ) : (
                <PanelRightClose size={20} />
              )}
            </button>
            <button
              className="icon mobile"
              aria-label="فتح قائمة التنقل"
              aria-expanded={side}
              aria-controls="main-sidebar"
              onClick={() => setSide(!side)}
            >
              <Menu />
            </button>
            GHC Academy <ChevronLeft size={14} />
            <strong>
              {page === "journal"
                ? "قيد يومية"
                : page === "entry-new"
                  ? "إضافة قيد يومي"
                  : currentPage?.[1]}
            </strong>
          </div>
          <div className="profile">
            {!cloud && <span className="mode demo">وضع تجريبي محلي</span>}
            <span className="avatar" aria-hidden="true">
              G
            </span>
            <span>
              GHC Academy<small>{isAdmin ? "أدمن" : "محاسب"}</small>
            </span>
            <button
              className="icon"
              title="تسجيل الخروج"
              onClick={() =>
                action(async () => {
                  if (cloud) {
                    try {
                      await accessRpc(client, "app_end_session", {
                        target_session: access.sessionId,
                      });
                    } catch {
                      /* Logout still clears local tokens if the session already ended. */
                    }
                    await client.auth.signOut({ scope: "local" });
                    setAccess(null);
                    setData(emptyState());
                  }
                  setSession(null);
                })
              }
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>
        <main
          className="page-content"
          data-page={page}
          data-section={section?.id}
          key={page}
        >
          {![
            "ledger",
            "trial",
            "income",
            "journal",
            "balance",
            "comparison",
          ].includes(page) && (
            <div className="print-brand">
              <BrandLogo />
            </div>
          )}
          {!cloud && (
            <div className="demo-banner">
              <AlertCircle size={16} /> نسخة تجريبية: البيانات محفوظة في هذا
              المتصفح فقط. المشاركة والمرفقات تتطلب ربط Supabase.
            </div>
          )}
          {cloud && version > 0 && data.journalWorkflowVersion !== 2 && (
            <div className="error">
              إعداد قاعدة بيانات GHC Academy غير مكتمل. راجع مسؤول النظام قبل
              حفظ القيود.
            </div>
          )}
          {error && (
            <div className="error" role="alert">
              {error}
              <button onClick={() => setError("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {toast && (
            <div className="toast" role="status">
              <CheckCircle2 size={18} />
              {toast}
            </div>
          )}
          {page !== "journal" && (
            <div className="page-heading">
              <div className="page-identity">
                <span className="page-emblem" aria-hidden="true">
                  <PageIcon size={24} />
                </span>
                <div>
                  <div className="eyebrow">{section?.label}</div>
                  <h1>
                    {page === "entry-new" ? "إضافة قيد يومي" : currentPage?.[1]}
                  </h1>
                  <p>
                    {
                      {
                        dashboard: new Intl.DateTimeFormat("ar-EG", {
                          weekday: "long",
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        }).format(new Date()),
                        "entry-new": "",
                        entries: `${allEntries.filter((e) => e.status === "posted").length} قيد مرحّل · ${allEntries.filter((e) => e.status === "draft").length} مسودة`,
                        accounts: "نظّم حساباتك المالية في شجرة واضحة ومرنة.",
                        centers: "تابع إيرادات ومصروفات كل دورة أو مجموعة.",
                        finance:
                          "حساباتك البنكية وكشوفها الأصلية وحركاتها في GHC Academy.",
                        templates: "قوالب جاهزة للاستخدام في القيود المتكررة.",
                        comparison: "قارن إيراداتك ومصروفاتك بين شهرين.",
                        balance:
                          "الأصول والالتزامات وحقوق الملكية حتى تاريخ محدد.",
                        backup: "تنزيل نسخة من بياناتك أو استرجاع نسخة سابقة.",
                        ledger:
                          "تفاصيل حركة الحساب والرصيد خلال الفترة المحددة.",
                        trial:
                          "مراجعة أرصدة الحسابات وحركاتها المدينة والدائنة.",
                        monthlyIncome:
                          "مقارنة الإيرادات والمصروفات وصافي الربح شهرًا بشهر.",
                        income:
                          "متابعة الإيرادات والمصروفات وصافي نتائج النشاط.",
                        devices:
                          "متابعة الحسابات والأجهزة وإنهاء الجلسات غير المرغوبة.",
                        audit: "سجل العمليات ووقت تنفيذها والحساب الذي نفّذها.",
                      }[page]
                    }
                  </p>
                </div>
              </div>
              <div
                className={
                  "actions " +
                  ([
                    "entries",
                    "accounts",
                    "ledger",
                    "finance",
                    "templates",
                    "balance",
                    "comparison",
                    "monthlyIncome",
                    "devices",
                    "backup",
                  ].includes(page)
                    ? "journal-generic-actions"
                    : "")
                }
              >
                {page === "entry-new" ? (
                  <button onClick={back} disabled={busy}>
                    رجوع
                  </button>
                ) : ["dashboard", "entries"].includes(page) ? (
                  <button className="primary" onClick={newEntry}>
                    <Plus size={18} />
                    إضافة قيد يومي
                  </button>
                ) : ["accounts", "centers"].includes(page) ? (
                  <button
                    className="primary"
                    onClick={() =>
                      setModal({
                        kind: page === "accounts" ? "account" : "center",
                        value: {
                          id: crypto.randomUUID(),
                          code: "",
                          name: "",
                          type: "asset",
                          parentId: "",
                        },
                      })
                    }
                  >
                    <Plus size={18} />
                    إضافة {page === "accounts" ? "حساب" : "مركز تكلفة"}
                  </button>
                ) : (
                  <>
                    <button onClick={() => window.print()}>
                      <Printer size={16} />
                      طباعة
                    </button>
                    <button onClick={exportRows}>
                      <Download size={16} />
                      تصدير Excel
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
          {page === "entry-new" ? (
            route.sourceId && !copySource ? (
              <p role="status">تعذّر عرض القيد أو القالب المطلوب.</p>
            ) : (
              <NewEntryPage
                accountId={route.accountId}
                source={copySource}
                data={data}
                busy={busy}
                onSave={(entry, files, post) =>
                  action(() =>
                    saveEntry(entry, files, post, () => {
                      if (current.current !== route) return;
                      navigate("journal", { journalId: entry.id }, true);
                      if (route.hasPrevious) back();
                    }),
                  )
                }
              />
            )
          ) : page === "journal" && !currentJournal ? (
            <section className="card">
              <h1>تفاصيل القيد</h1>
              <p role="status">القيد غير متاح حاليًا.</p>
              <button onClick={back}>رجوع</button>
            </section>
          ) : page === "journal" ? (
            <JournalDetail
              activityClient={cloud ? client : null}
              activityVersion={version}
              canDelete={isAdmin}
              entry={currentJournal}
              data={data}
              onBack={back}
              onEdit={editJournal}
              onState={journalAction}
              onAccountOpen={openAccountLedger}
              onCopy={openCopy}
              onTemplate={openTemplate}
              onExport={(e) => downloadJournals([e], "قيد يومية")}
              busy={busy}
            />
          ) : ["balance", "comparison"].includes(page) ? (
            <FinancialReports
              key={page}
              kind={page}
              data={data}
              onAccountOpen={openAccountLedger}
            />
          ) : page === "ledger" ? (
            <LedgerReport
              data={data}
              filter={filter}
              setFilter={setFilter}
              onJournalOpen={openJournal}
            />
          ) : page === "accounts" ? (
            <ChartOfAccounts
              filter={filter}
              setFilter={setFilter}
              data={data}
              busy={busy}
              onAdd={addChartAccount}
              onEdit={(account) =>
                setModal({ kind: "account", value: { ...account } })
              }
              onDelete={deleteChartAccount}
              onNewEntry={newEntry}
              onJournalOpen={openJournal}
              onLedgerOpen={openAccountLedger}
            />
          ) : page === "finance" ? (
            <FinancePanel
              data={data}
              onSave={persist}
              onAccountOpen={openAccountLedger}
              onJournalOpen={openJournal}
            />
          ) : page === "devices" ? (
            isAdmin && cloud ? (
              <DevicesPanel client={client} sessionId={access.sessionId} />
            ) : (
              <div className="error">هذه الصفحة للأدمن فقط</div>
            )
          ) : page === "backup" ? (
            <BackupPanel
              canRestore={isAdmin}
              data={data}
              version={version}
              busy={busy}
              onBackup={backup}
              onRestore={restoreBackup}
            />
          ) : page === "templates" ? (
            <TemplatesPanel
              data={data}
              busy={busy}
              onUse={openCopy}
              onEdit={openTemplate}
              onNew={() =>
                openTemplate({
                  date: today(),
                  description: "",
                  lines: [
                    {
                      accountId: "",
                      centerId: "",
                      description: "",
                      debit: 0,
                      credit: 0,
                    },
                    {
                      accountId: "",
                      centerId: "",
                      description: "",
                      debit: 0,
                      credit: 0,
                    },
                  ],
                })
              }
              onDelete={(t) =>
                action(async () => {
                  if (confirm("حذف القالب «" + t.name + "»؟"))
                    await persist({
                      ...data,
                      journalTemplates: (data.journalTemplates || []).filter(
                        (x) => x.id !== t.id,
                      ),
                    });
                })
              }
            />
          ) : page === "dashboard" ? (
            <>
              <section
                className="financial-overview"
                aria-label="الملخص المالي"
              >
                <div className="net-summary">
                  <div className="net-label">
                    <Wallet size={19} /> صافي الدخل
                  </div>
                  <strong>
                    <bdi>
                      {money(
                        addAmounts(
                          dashboardTotals.revenue,
                          -dashboardTotals.expense,
                        ),
                      )}
                    </bdi>{" "}
                    <small>ر.س</small>
                  </strong>
                  <span>حتى {today()}</span>
                </div>
                <dl className="summary-metrics">
                  {[
                    [
                      "إجمالي الإيرادات",
                      money(dashboardTotals.revenue),
                      TrendingUp,
                      "green",
                    ],
                    [
                      "إجمالي المصروفات",
                      money(dashboardTotals.expense),
                      TrendingDown,
                      "orange",
                    ],
                    [
                      "القيود المرحّلة",
                      allEntries.filter((e) => e.status === "posted").length,
                      BookOpen,
                      "purple",
                    ],
                  ].map(([label, value, Icon, color]) => (
                    <div key={label}>
                      <dt>
                        <span className={"metric-icon " + color}>
                          <Icon size={18} />
                        </span>
                        {label}
                      </dt>
                      <dd>
                        <bdi>{value}</bdi>
                        {color !== "purple" && <small> ر.س</small>}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
              <div className="dashboard-grid">
                <DashboardTrend data={data} />
                <div className="dashboard-tools">
                  <section className="card quick">
                    <div className="card-title">
                      <h2>الوصول السريع</h2>
                    </div>
                    {[
                      [
                        "entry",
                        "إضافة قيد يومي",
                        "سجّل حركة مالية جديدة",
                        BookOpen,
                      ],
                      ["trial", "ميزان المراجعة", "راجع أرصدة حساباتك", Scale],
                      ["income", "قائمة الدخل", "تابع نتائج نشاطك", TrendingUp],
                    ].map(([id, title, sub, Icon]) => (
                      <button
                        key={id}
                        onClick={() => (id === "entry" ? newEntry() : nav(id))}
                      >
                        <span className="quick-icon">
                          <Icon size={20} />
                        </span>
                        <span>
                          {title}
                          <small>{sub}</small>
                        </span>
                        <ChevronLeft size={16} />
                      </button>
                    ))}
                  </section>
                  <div className="info-card">
                    <span className="info-icon">
                      <CheckCircle2 />
                    </span>
                    <div>
                      <h3>متابعة المسودات</h3>
                      <p>
                        {allEntries.filter((e) => e.status === "draft").length
                          ? `لديك ${allEntries.filter((e) => e.status === "draft").length} مسودة جاهزة للمراجعة قبل الترحيل.`
                          : "لا توجد مسودات معلّقة للمراجعة حاليًا."}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        nav("entries");
                        setFilter({ ...emptyJournalFilter, status: "draft" });
                      }}
                    >
                      مراجعة المسودات <ChevronLeft size={16} />
                    </button>
                  </div>
                </div>
              </div>
              <section className="card">
                <div className="card-title">
                  <h2>أحدث القيود اليومية</h2>
                  <button className="link" onClick={() => nav("entries")}>
                    عرض الكل <ChevronLeft size={14} />
                  </button>
                </div>
                <EntryTable
                  documents={data.entryDocuments}
                  accounts={data.accounts}
                  onAccountOpen={openAccountLedger}
                  entries={visibleEntries.slice(0, 5)}
                  open={openJournal}
                />
              </section>
            </>
          ) : (
            <>
              {["trial", "income"].includes(page) && (
                <section className="card filters">
                  <div className="filter-title">
                    <Search size={17} />
                    تصفية النتائج
                    <button
                      className="link"
                      onClick={() =>
                        setFilter({
                          from: "",
                          to: today(),
                          centerId: "",
                          accountId: "",
                          search: "",
                        })
                      }
                    >
                      إعادة تعيين
                    </button>
                  </div>
                  <div className="filter-grid">
                    <Field label="من تاريخ">
                      <input
                        type="date"
                        value={filter.from}
                        onChange={(e) =>
                          setFilter({ ...filter, from: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="إلى تاريخ">
                      <input
                        type="date"
                        value={filter.to}
                        onChange={(e) =>
                          setFilter({ ...filter, to: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="مركز التكلفة">
                      <SearchSelect
                        label="مركز التكلفة"
                        items={data.centers}
                        value={filter.centerId}
                        onChange={(centerId) =>
                          setFilter({ ...filter, centerId })
                        }
                        emptyLabel="جميع مراكز التكلفة"
                      />
                    </Field>
                    {page === "entries" ? (
                      <Field label="بحث في القيود">
                        <input
                          placeholder="رقم القيد أو البيان…"
                          value={filter.search}
                          onChange={(e) =>
                            setFilter({ ...filter, search: e.target.value })
                          }
                        />
                      </Field>
                    ) : page !== "income" ? (
                      <Field label="الحساب">
                        <SearchSelect
                          label="الحساب"
                          items={data.accounts}
                          value={filter.accountId}
                          onChange={(accountId) =>
                            setFilter({ ...filter, accountId })
                          }
                          emptyLabel="جميع الحسابات"
                        />
                      </Field>
                    ) : (
                      <label className="income-check">
                        <input
                          type="checkbox"
                          checked={Boolean(filter.hideZero)}
                          onChange={(e) =>
                            setFilter({ ...filter, hideZero: e.target.checked })
                          }
                        />
                        إخفاء الحسابات الصفرية
                      </label>
                    )}
                  </div>
                </section>
              )}
              {page === "audit" && (
                <ActivityLog
                  client={cloud ? client : null}
                  data={data}
                  version={version}
                />
              )}
              {page === "entries" && (
                <>
                  <div className="journal-toolbar">
                    <button className="primary" onClick={newEntry}>
                      <Plus size={17} />
                      أضف قيد
                    </button>
                    <button
                      onClick={() => setModal({ kind: "import", value: {} })}
                    >
                      <Upload size={16} />
                      استيراد
                    </button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        downloadJournals(
                          sortJournals(
                            allEntries.filter((e) => e.status !== "deleted"),
                            journalSort,
                          ),
                        )
                      }
                    >
                      <Download size={16} />
                      تحميل كل القيود — Excel
                    </button>
                    <button onClick={exportRows}>
                      <Download size={16} />
                      تصدير نتائج البحث
                    </button>
                    <button
                      disabled={
                        busy ||
                        !visibleEntries.some((e) => e.status === "draft")
                      }
                      onClick={() =>
                        action(async () => {
                          const drafts = visibleEntries.filter(
                            (e) => e.status === "draft",
                          );
                          if (
                            !confirm(
                              `ترحيل ${drafts.length} مسودة مطابقة للبحث وإضافتها للحسابات؟`,
                            )
                          )
                            return;
                          let next = data;
                          for (const e of drafts) {
                            try {
                              next = changeJournalState(next, e.id, "post");
                            } catch (err) {
                              throw Error(
                                `القيد ${e.description}: ${err.message}`,
                              );
                            }
                          }
                          await persist(next);
                          setToast("تم ترحيل المسودات بنجاح");
                        })
                      }
                    >
                      ترحيل المسودات المطابقة (
                      {
                        visibleEntries.filter((e) => e.status === "draft")
                          .length
                      }
                      )
                    </button>
                    <span className="draft-count">
                      المسودات (
                      {allEntries.filter((e) => e.status === "draft").length})
                    </span>
                  </div>
                  <JournalFilters
                    filter={filter}
                    setFilter={setFilter}
                    data={data}
                  />
                  <JournalList
                    sort={journalSort}
                    onSortChange={setJournalSort}
                    canDelete={isAdmin}
                    selectionKey={JSON.stringify(filter)}
                    onBulkAction={bulkJournalAction}
                    queryKey={JSON.stringify({ filter, journalSort })}
                    showCreatedAt={journalSort.field === "createdAt"}
                    entries={visibleEntries}
                    data={data}
                    open={openJournal}
                    onAccountOpen={openAccountLedger}
                    onCopy={openCopy}
                    onTemplate={openTemplate}
                    onState={journalAction}
                    busy={busy}
                  />
                </>
              )}
              {page === "centers" && (
                <section className="card">
                  <div className="card-title">
                    <h2>
                      مراكز التكلفة{" "}
                      <span className="count">{data.centers.length}</span>
                    </h2>
                  </div>
                  {!data.centers.length ? (
                    <Empty
                      text="لم تُضف مراكز تكلفة بعد"
                      sub="أضف مركزًا لكل دورة أو مجموعة لمتابعة نتائجها بشكل مستقل."
                    />
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>الكود</th>
                            <th>مركز التكلفة</th>
                            <th>المركز الرئيسي</th>
                            <th>الحركات</th>
                            <th>الإجراءات</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.centers.map((c) => (
                            <tr key={c.id}>
                              <td>{c.code}</td>
                              <td>
                                <button
                                  className="link"
                                  onClick={() =>
                                    setModal({
                                      kind: "center",
                                      value: { ...c },
                                    })
                                  }
                                >
                                  {c.name}
                                </button>
                              </td>
                              <td>{center(c.parentId)}</td>
                              <td>
                                <button
                                  className="link"
                                  onClick={() => {
                                    nav("entries");
                                    setFilter((f) => ({
                                      ...f,
                                      centerId: c.id,
                                    }));
                                  }}
                                >
                                  عرض القيود
                                </button>
                              </td>
                              <td>
                                <button
                                  className="icon danger"
                                  onClick={() =>
                                    action(async () => {
                                      if (
                                        data.centers.some(
                                          (x) => x.parentId === c.id,
                                        ) ||
                                        data.entries.some((e) =>
                                          e.lines.some(
                                            (l) => l.centerId === c.id,
                                          ),
                                        )
                                      )
                                        throw Error(
                                          "لا يمكن حذف مركز مرتبط بحركات أو مراكز فرعية",
                                        );
                                      if (confirm("حذف المركز؟"))
                                        await persist({
                                          ...data,
                                          centers: data.centers.filter(
                                            (x) => x.id !== c.id,
                                          ),
                                        });
                                    })
                                  }
                                >
                                  <Trash2 size={16} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}
              {page === "trial" && (
                <section className="card">
                  <ReportTitle
                    title="ميزان المراجعة — مجاميع وأرصدة"
                    filter={filter}
                  />
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th rowSpan="2">الحساب</th>
                          <th colSpan="2">رصيد أول المدة</th>
                          <th colSpan="2">حركة الفترة</th>
                          <th colSpan="2">رصيد آخر المدة</th>
                        </tr>
                        <tr>
                          {Array.from({ length: 3 }, (_, i) => (
                            <React.Fragment key={i}>
                              <th>مدين</th>
                              <th>دائن</th>
                            </React.Fragment>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {trialRows.map((r) => (
                          <tr
                            key={r.id}
                            className={!r.parentId ? "group-row" : ""}
                          >
                            <td>
                              {r.code} · {r.name}
                            </td>
                            {[
                              Math.max(r.opening, 0),
                              Math.max(-r.opening, 0),
                              r.debit,
                              r.credit,
                              Math.max(r.closing, 0),
                              Math.max(-r.closing, 0),
                            ].map((n, i) => (
                              <td className="numeric" key={i}>
                                {money(n)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td>الإجمالي</td>
                          {[
                            "openingD",
                            "openingC",
                            "debit",
                            "credit",
                            "closingD",
                            "closingC",
                          ].map((k, i) => (
                            <td key={k} className="numeric">
                              {money(
                                rows.reduce(
                                  (s, r) =>
                                    addAmounts(
                                      s,
                                      [
                                        Math.max(r.opening, 0),
                                        Math.max(-r.opening, 0),
                                        r.debit,
                                        r.credit,
                                        Math.max(r.closing, 0),
                                        Math.max(-r.closing, 0),
                                      ][i],
                                    ),
                                  0,
                                ),
                              )}
                            </td>
                          ))}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </section>
              )}
              {page === "income" && (
                <section className="card">
                  <ReportTitle title="قائمة الدخل" filter={filter} />
                  {["revenue", "expense"].map((type) => (
                    <div key={type}>
                      <h3 className="report-section">{types[type]}</h3>
                      <table className="income-period-table">
                        <tbody>
                          {incomeRows
                            .filter((r) => r.type === type)
                            .map((r) => (
                              <tr key={r.id}>
                                <td>
                                  {r.code} · {r.name}
                                </td>
                                <td className="numeric">
                                  {money(
                                    type === "revenue"
                                      ? addAmounts(r.credit, -r.debit)
                                      : addAmounts(r.debit, -r.credit),
                                  )}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                        <tfoot>
                          <tr>
                            <td>إجمالي {types[type]}</td>
                            <td className="numeric">
                              {money(
                                rows
                                  .filter((r) => r.type === type)
                                  .reduce(
                                    (s, r) =>
                                      addAmounts(
                                        s,
                                        type === "revenue"
                                          ? addAmounts(r.credit, -r.debit)
                                          : addAmounts(r.debit, -r.credit),
                                      ),
                                    0,
                                  ),
                              )}{" "}
                              ر.س
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  ))}
                  <div className="net-income">
                    <strong>صافي الربح / الخسارة</strong>
                    <strong dir="ltr">
                      {money(
                        rows.reduce(
                          (s, r) =>
                            addAmounts(
                              s,
                              ["revenue", "expense"].includes(r.type)
                                ? addAmounts(r.credit, -r.debit)
                                : 0,
                            ),
                          0,
                        ),
                      )}{" "}
                      SAR
                    </strong>
                  </div>
                </section>
              )}
              {page === "monthlyIncome" && (
                <IncomeStatement
                  data={data}
                  onAccountOpen={openAccountLedger}
                />
              )}
            </>
          )}
        </main>
      </div>
      <BatchJournalPrint
        entries={printEntries}
        data={data}
        onDone={() => setPrintEntries([])}
      />
      {modal && (
        <div className="modal-backdrop">
          <section
            ref={dialogRef}
            tabIndex={-1}
            className={
              "modal " +
              (["entry", "view", "import", "template"].includes(modal.kind)
                ? "wide"
                : "")
            }
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
          >
            <div className="modal-heading">
              <div>
                <span className="eyebrow">الحسابات العامة</span>
                <h2 id="dialog-title">
                  {
                    {
                      import: "استيراد القيود اليومية",
                      entry: allEntries.some((e) => e.id === modal.value.id)
                        ? "تعديل قيد يومي"
                        : "إضافة قيد يومي",
                      template: "قالب قيد يومي",
                      view: `قيد يومي #${modal.value.number}`,
                      account: "بيانات الحساب",
                      center: "بيانات مركز التكلفة",
                    }[modal.kind]
                  }
                </h2>
              </div>
              <button
                className="icon"
                aria-label="إغلاق النافذة"
                disabled={busy}
                onClick={() => setModal(null)}
              >
                <X />
              </button>
            </div>
            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
            {modal.kind === "import" ? (
              <ImportPanel
                data={data}
                busy={busy}
                onSave={(next, summary) =>
                  action(async () => {
                    await persist(next);
                    setModal(null);
                    setToast(
                      summary.entries
                        ? `تم استيراد ${summary.entries} ${summary.asDraft ? "مسودة" : "قيد مرحّل"} بنجاح`
                        : `تم استكمال روابط ${summary.linkUpdates} قيد`,
                    );
                  })
                }
              />
            ) : ["entry", "view", "template"].includes(modal.kind) ? (
              <EntryForm
                entry={modal.value}
                editingPosted={modal.original?.status === "posted"}
                data={data}
                readOnly={modal.kind === "view"}
                asTemplate={modal.kind === "template"}
                busy={busy}
                savedDocuments={data.entryDocuments?.[modal.value.id]}
                onSaveLinks={async (links) => {
                  setError("");
                  setBusy(true);
                  try {
                    await persist({
                      ...data,
                      entryDocuments: {
                        ...(data.entryDocuments || {}),
                        [modal.value.id]: links,
                      },
                    });
                  } catch (e) {
                    setError(e.message);
                    await refresh();
                    throw e;
                  } finally {
                    setBusy(false);
                  }
                }}
                onSave={(entry, files, post) =>
                  action(async () => {
                    if (modal.kind === "template") {
                      const template = makeTemplate(
                        entry,
                        entry.templateName,
                        data,
                      );
                      template.id = entry.templateId || template.id;
                      await persist({
                        ...data,
                        journalTemplates: [
                          ...(data.journalTemplates || []).filter(
                            (t) => t.id !== template.id,
                          ),
                          template,
                        ],
                      });
                      setModal(null);
                      setToast("تم حفظ القالب");
                      return;
                    }
                    if (
                      modal.original &&
                      (JSON.stringify(
                        allEntries.find((item) => item.id === entry.id),
                      ) !== JSON.stringify(modal.original) ||
                        JSON.stringify(data.entryDocuments?.[entry.id]) !==
                          JSON.stringify(modal.originalDocuments))
                    )
                      throw Error(
                        "تغيّر القيد أثناء فتحه. أغلق التعديل وافتح القيد مرة أخرى.",
                      );
                    await saveEntry(
                      entry,
                      files,
                      post,
                      () => setModal(null),
                      modal.original?.status === "posted",
                    );
                  })
                }
              />
            ) : (
              <MasterForm
                kind={modal.kind}
                initial={modal.value}
                data={data}
                busy={busy}
                onSave={(value) =>
                  action(async () => {
                    const key =
                      modal.kind === "account" ? "accounts" : "centers";
                    if (!value.name.trim() || !value.code.trim())
                      throw Error("الاسم والكود مطلوبان");
                    if (
                      data[key].some(
                        (a) => a.id !== value.id && a.code === value.code,
                      )
                    )
                      throw Error("الكود مستخدم بالفعل");
                    const old = data[key].find((a) => a.id === value.id);
                    if (
                      key === "accounts" &&
                      old &&
                      old.type !== value.type &&
                      data.entries.some((e) =>
                        e.lines.some((l) => l.accountId === value.id),
                      )
                    )
                      throw Error("لا يمكن تغيير تصنيف حساب له حركات");
                    if (
                      key === "accounts" &&
                      value.parentId &&
                      [...data.entries, ...(data.draftEntries || [])].some(
                        (e) =>
                          e.lines.some((l) => l.accountId === value.parentId),
                      )
                    )
                      throw Error(
                        "لا يمكن إضافة حساب فرعي تحت حساب عليه حركات",
                      );
                    if (
                      key === "accounts" &&
                      value.isGroup &&
                      [
                        ...data.entries,
                        ...(data.draftEntries || []),
                        ...(data.journalTemplates || []),
                      ].some((e) =>
                        e.lines.some((l) => l.accountId === value.id),
                      )
                    )
                      throw Error(
                        "لا يمكن تحويل حساب مستخدم في القيود أو القوالب إلى حساب تجميعي",
                      );
                    if (value.parentId) {
                      let p = value.parentId;
                      const visited = new Set([value.id]);
                      while (p) {
                        if (visited.has(p))
                          throw Error("التسلسل الرئيسي غير صالح");
                        visited.add(p);
                        p = data[key].find((a) => a.id === p)?.parentId;
                      }
                      if (
                        key === "accounts" &&
                        data.accounts.find((a) => a.id === value.parentId)
                          ?.type !== value.type
                      )
                        throw Error(
                          "الحساب الرئيسي يجب أن يكون من نفس التصنيف",
                        );
                    }
                    if (
                      key === "accounts" &&
                      data.accounts.some(
                        (a) => a.parentId === value.id && a.type !== value.type,
                      )
                    )
                      throw Error("تصنيف الحساب يجب أن يطابق حساباته الفرعية");
                    await persist({
                      ...data,
                      [key]: [
                        ...data[key].filter((a) => a.id !== value.id),
                        value,
                      ],
                    });
                    setModal(null);
                  })
                }
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
function Field({ label, children }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {React.cloneElement(children, { id })}
    </div>
  );
}
function Empty({
  text = "لا توجد قيود حتى الآن",
  sub = "ستظهر القيود المسجلة هنا. أضف أول قيد للبدء.",
}) {
  return (
    <div className="empty">
      <span>
        <BookOpen size={28} />
      </span>
      <h3>{text}</h3>
      <p>{sub}</p>
    </div>
  );
}
function EntryTable({
  entries,
  open,
  documents = {},
  accounts = [],
  onAccountOpen,
}) {
  return !entries.length ? (
    <Empty />
  ) : (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>رقم القيد</th>
            <th>التاريخ</th>
            <th>البيان</th>
            <th>الحسابات</th>
            <th>القيمة (ر.س)</th>
            <th>الحالة</th>
            <th>مرفقات</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td>
                <button className="link" onClick={() => open(e)}>
                  {journalLabel(e)}
                </button>
              </td>
              <td>{e.date}</td>
              <td>{e.description}</td>
              <td>
                <div className="dashboard-account-chips">
                  {[
                    ...new Set(e.lines.map((l) => l.accountId).filter(Boolean)),
                  ].map((id) => (
                    <AccountChip
                      key={id}
                      accountId={id}
                      label={
                        accounts.find((a) => a.id === id)?.name ||
                        "حساب غير محدد"
                      }
                      onOpen={onAccountOpen}
                    />
                  ))}
                </div>
              </td>
              <td className="numeric">
                {money(e.lines.reduce((s, l) => addAmounts(s, l.debit), 0))}
              </td>
              <td>
                <span className={"journal-state " + e.status}>
                  {e.status === "draft" ? "مسودة" : "مرحّل"}
                </span>
              </td>
              <td>
                {entryDocuments(e, documents[e.id]).length > 0 ? (
                  <button className="link" onClick={() => open(e)}>
                    {entryDocuments(e, documents[e.id]).length} رابط مستند
                  </button>
                ) : null}
                {e.attachments?.length > 0 ? (
                  <span> · {e.attachments.length} مرفق</span>
                ) : null}
                {!entryDocuments(e, documents[e.id]).length &&
                !e.attachments?.length
                  ? "—"
                  : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function ReportTitle({ title, filter }) {
  return (
    <div className="report-title">
      <BrandLogo className="report-logo" />
      <h2>{title}</h2>
      <p>
        {!filter.from && !filter.to
          ? "جميع الفترات"
          : `${filter.from || "بداية التسجيل"} — ${filter.to || "بدون تاريخ نهاية"}`}{" "}
        · العملة: الريال السعودي (SAR)
      </p>
    </div>
  );
}
function MasterForm({ kind, initial, data, onSave, busy }) {
  const [v, setV] = useState(initial);
  const list = kind === "account" ? data.accounts : data.centers;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(v);
      }}
    >
      <div
        className={
          "form-body " + (kind === "account" ? "account-master-grid" : "")
        }
      >
        <Field label="الاسم">
          <input
            required
            value={v.name}
            onChange={(e) => setV({ ...v, name: e.target.value })}
          />
        </Field>
        <Field label="الكود">
          <input
            required
            value={v.code}
            onChange={(e) => setV({ ...v, code: e.target.value })}
          />
        </Field>
        {kind === "account" && (
          <Field label="التصنيف">
            <select
              value={v.type}
              onChange={(e) =>
                setV({ ...v, type: e.target.value, parentId: "" })
              }
            >
              {Object.entries(types).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        )}
        {kind === "account" && (
          <Field label="الطبيعة المحاسبية">
            <select
              value={
                v.normalBalance ||
                (["asset", "expense"].includes(v.type) ? "debit" : "credit")
              }
              onChange={(e) => setV({ ...v, normalBalance: e.target.value })}
            >
              <option value="debit">مدين</option>
              <option value="credit">دائن</option>
            </select>
          </Field>
        )}
        {kind === "account" && (
          <Field label="نوع الحساب">
            <select
              value={
                v.isGroup || data.accounts.some((a) => a.parentId === v.id)
                  ? "group"
                  : "posting"
              }
              onChange={(e) =>
                setV({ ...v, isGroup: e.target.value === "group" })
              }
            >
              <option
                value="posting"
                disabled={data.accounts.some((a) => a.parentId === v.id)}
              >
                حساب فرعي للتسجيل
              </option>
              <option value="group">حساب رئيسي للتجميع فقط</option>
            </select>
          </Field>
        )}
        <Field
          label={
            kind === "account" ? "الحساب الرئيسي" : "المركز الرئيسي (اختياري)"
          }
        >
          <SearchSelect
            label={
              kind === "account" ? "الحساب الرئيسي" : "المركز الرئيسي (اختياري)"
            }
            items={list.filter(
              (a) =>
                !descendants(list, v.id).has(a.id) &&
                (kind !== "account" ||
                  (a.type === v.type &&
                    ![...data.entries, ...(data.draftEntries || [])].some((e) =>
                      e.lines.some((l) => l.accountId === a.id),
                    ))),
            )}
            value={v.parentId || ""}
            onChange={(parentId) => setV({ ...v, parentId })}
            emptyLabel="بدون"
          />
        </Field>
      </div>
      <div className="modal-footer">
        <button className="primary" disabled={busy}>
          <Save size={16} />
          {busy ? "جاري الحفظ…" : "حفظ البيانات"}
        </button>
      </div>
    </form>
  );
}
function NewEntryPage({ accountId, source, ...props }) {
  const [entry] = useState(() => {
    if (source) {
      const copy = copyJournal(source, today());
      return {
        ...copy,
        lines: copy.lines.map((line) => ({
          ...line,
          debit: line.debit ? editAmount(line.debit) : "",
          credit: line.credit ? editAmount(line.credit) : "",
        })),
      };
    }
    return {
      id: crypto.randomUUID(),
      date: today(),
      description: "",
      attachments: [],
      lines: [{ ...blankLine(), accountId: accountId || "" }, blankLine()],
    };
  });
  return (
    <section className="card entry-workspace" aria-label="تسجيل القيد">
      <EntryForm entry={entry} {...props} />
    </section>
  );
}

function EntryForm({
  editingPosted = false,
  asTemplate = false,
  entry,
  data,
  readOnly,
  busy,
  onSave,
  savedDocuments,
  onSaveLinks,
}) {
  const [v, setV] = useState(readOnly ? entry : { ...entry }),
    [files, setFiles] = useState([]),
    [err, setErr] = useState(""),
    [linksText, setLinksText] = useState(
      entryDocuments(entry, savedDocuments)
        .map((d) => d.url)
        .join("\n"),
    );
  // UI keys stay local: stable identity keeps account-search state with its row.
  const [rowKeys, setRowKeys] = useState(() =>
    entry.lines.map(() => crypto.randomUUID()),
  );
  const originalLinks = entryDocuments(entry, savedDocuments);
  const originalText = originalLinks.map((link) => link.url).join("\n");
  const unchanged =
    editingPosted &&
    !files.length &&
    linksText === originalText &&
    JSON.stringify(v) === JSON.stringify(entry);
  const [orderNotice, setOrderNotice] = useState("");
  const rowNodes = useRef(new Map());
  function moveRow(from, to) {
    if (readOnly || busy || to < 0 || to >= v.lines.length || from === to)
      return;
    const move = (items) => {
      const next = [...items];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    };
    const key = rowKeys[from];
    setV((current) => ({ ...current, lines: move(current.lines) }));
    setRowKeys(move);
    setOrderNotice(`تم نقل السطر ${from + 1} إلى الموضع ${to + 1}`);
    requestAnimationFrame(() => {
      const row = rowNodes.current.get(key);
      row?.querySelector("[data-order-button]:not(:disabled)")?.focus();
    });
  }
  const lines = v.lines;
  function change(i, key, val) {
    setV({
      ...v,
      lines: v.lines.map((l, j) => (j === i ? { ...l, [key]: val } : l)),
    });
  }
  let d = 0,
    c = 0,
    amountError = "";
  try {
    for (const line of lines) {
      d = addAmounts(d, readOnly ? line.debit : cents(line.debit || "0"));
      c = addAmounts(c, readOnly ? line.credit : cents(line.credit || "0"));
    }
  } catch (error) {
    amountError = error.message;
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (unchanged || busy) return;
        try {
          onSave(
            {
              ...v,
              documentLinks:
                linksText === originalText
                  ? originalLinks
                  : parseDocumentLinks(linksText),
              lines: v.lines.map((l) => ({
                ...l,
                debit: cents(l.debit || "0"),
                credit: cents(l.credit || "0"),
              })),
            },
            files,
            editingPosted || e.nativeEvent.submitter?.value === "post",
          );
        } catch (e) {
          setErr(e.message);
        }
      }}
    >
      {!readOnly && (
        <div className="journal-save-bar">
          <div className="entry-save-actions">
            {!editingPosted && (
              <button
                type="submit"
                name="outcome"
                value="draft"
                disabled={busy}
              >
                <Save size={17} />
                {busy ? "جاري الحفظ…" : asTemplate ? "حفظ القالب" : "حفظ مسودة"}
              </button>
            )}
            {!asTemplate && (
              <button
                type="submit"
                name="outcome"
                value="post"
                className="primary"
                disabled={busy || unchanged}
              >
                {editingPosted ? "حفظ التعديلات" : "حفظ وترحيل"}
              </button>
            )}
          </div>
        </div>
      )}
      <div className="form-body">
        {readOnly && entry.importKey && (
          <details className="import-details">
            <summary>تفاصيل الاستيراد من Excel</summary>
            <p>
              الملف: {entry.sourceFile} · الورقة: {entry.sourceSheet} · الصفوف:{" "}
              {entry.sourceRows.join("، ")} · رقم القيد الأصلي:{" "}
              {entry.sourceNumber || "بدون رقم"}
            </p>
            {entry.lines.map((l, i) => (
              <p key={i}>
                صف {l.sourceRow}: {l.reference && `مرجع: ${l.reference} · `}
                {l.notes && `ملاحظات: ${l.notes} · `}القيم الأصلية: مدين{" "}
                {String(l.sourceDebit)} / دائن {String(l.sourceCredit)}
              </p>
            ))}
          </details>
        )}
        {(readOnly || asTemplate) &&
          (entry.importKey ||
            entryDocuments(entry, savedDocuments).length > 0) && (
            <DocumentsField
              readOnly={readOnly}
              links={entryDocuments(entry, savedDocuments)}
              textValue={linksText}
              onChange={setLinksText}
              onSave={onSaveLinks}
              busy={busy}
            />
          )}
        {asTemplate && (
          <Field label="اسم القالب">
            <input
              required
              value={v.templateName || ""}
              onChange={(e) => setV({ ...v, templateName: e.target.value })}
              placeholder="مثل: رواتب المعلمين"
            />
          </Field>
        )}
        <div className="entry-summary">
          <div className="entry-top">
            <Field label="تاريخ القيد">
              <input
                required
                type="date"
                value={v.date}
                disabled={readOnly}
                onChange={(e) => setV({ ...v, date: e.target.value })}
              />
            </Field>
            <Field label="العملة">
              <input disabled value="ريال سعودي · SAR" />
            </Field>
            <Field label="رقم القيد">
              <span className="field-static">
                {entry.number ||
                  (entry.draftNumber
                    ? "D-" + entry.draftNumber
                    : "تلقائي عند الترحيل")}
              </span>
            </Field>
          </div>
          <div className="entry-description">
            <Field label="بيان القيد">
              <textarea
                rows={2}
                required
                placeholder="اكتب وصفًا للحركة المالية…"
                value={v.description}
                disabled={readOnly}
                onChange={(e) => setV({ ...v, description: e.target.value })}
              />
            </Field>
            {!readOnly && !asTemplate ? (
              <AttachmentEditor
                linksText={linksText}
                onLinksChange={setLinksText}
                attachments={v.attachments || []}
                original={entry.attachments || []}
                files={files}
                onAttachmentsChange={(attachments) =>
                  setV((prev) => ({ ...prev, attachments }))
                }
                onFilesChange={setFiles}
                busy={busy}
              />
            ) : (
              <div className="attachments">
                {v.attachments?.map((a) => (
                  <button
                    key={a.path}
                    type="button"
                    onClick={() =>
                      openAttachment(a).catch((e) => setErr(e.message))
                    }
                  >
                    <Paperclip size={16} />
                    {a.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        {err && (
          <div className="error" role="alert">
            {err}
          </div>
        )}
        <span className="order-announcement" role="status" aria-live="polite">
          {orderNotice}
        </span>
        <div
          className={
            "table-scroll entry-lines " + (!readOnly ? "has-row-order" : "")
          }
        >
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>الحساب</th>
                <th>البيان</th>
                <th>مركز التكلفة</th>
                <th>مدين (ر.س)</th>
                <th>دائن (ر.س)</th>
                {!readOnly && <th />}
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr
                  key={rowKeys[i]}
                  ref={(node) => {
                    if (node) rowNodes.current.set(rowKeys[i], node);
                    else rowNodes.current.delete(rowKeys[i]);
                  }}
                  onKeyDown={(event) => {
                    if (
                      !readOnly &&
                      event.altKey &&
                      ["ArrowUp", "ArrowDown"].includes(event.key)
                    ) {
                      event.preventDefault();
                      moveRow(i, i + (event.key === "ArrowUp" ? -1 : 1));
                    }
                  }}
                >
                  <td>
                    <div className="line-order">
                      <span>{i + 1}</span>
                      {!readOnly && (
                        <div className="line-order-buttons">
                          <button
                            type="button"
                            className="icon"
                            data-order-button
                            aria-label={`نقل السطر ${i + 1} لأعلى`}
                            title="نقل لأعلى"
                            disabled={busy || i === 0}
                            onClick={() => moveRow(i, i - 1)}
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            className="icon"
                            data-order-button
                            aria-label={`نقل السطر ${i + 1} لأسفل`}
                            title="نقل لأسفل"
                            disabled={busy || i === lines.length - 1}
                            onClick={() => moveRow(i, i + 1)}
                          >
                            <ArrowDown size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                  <td>
                    <SearchSelect
                      label={"حساب السطر " + (i + 1)}
                      placeholder="ابحث باسم الحساب أو الكود…"
                      disabled={readOnly}
                      items={postingAccounts(data.accounts)}
                      value={l.accountId}
                      onChange={(id) => change(i, "accountId", id)}
                    />
                  </td>
                  <td>
                    <input
                      disabled={readOnly}
                      value={l.description}
                      placeholder="وصف السطر"
                      onChange={(e) => change(i, "description", e.target.value)}
                    />
                  </td>
                  <td>
                    <SearchSelect
                      label={"مركز تكلفة السطر " + (i + 1)}
                      items={data.centers}
                      value={l.centerId}
                      onChange={(id) => change(i, "centerId", id)}
                      emptyLabel="بدون مركز"
                      disabled={readOnly}
                    />
                  </td>
                  {["debit", "credit"].map((k) => (
                    <td key={k}>
                      <input
                        aria-label={k === "debit" ? "مدين" : "دائن"}
                        className="numeric"
                        disabled={readOnly}
                        type="number"
                        min="0"
                        step="any"
                        value={readOnly ? money(l[k]).replace(/,/g, "") : l[k]}
                        placeholder="0.00"
                        onChange={(e) => change(i, k, e.target.value)}
                      />
                    </td>
                  ))}
                  {!readOnly && (
                    <td>
                      <button
                        type="button"
                        className="icon danger"
                        aria-label={`حذف السطر ${i + 1}`}
                        disabled={busy}
                        onClick={() => {
                          setV((current) => ({
                            ...current,
                            lines: current.lines.filter((_, j) => i !== j),
                          }));
                          setRowKeys((keys) => keys.filter((_, j) => i !== j));
                          setOrderNotice("");
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan="4">الإجمالي</td>
                <td className="numeric">{amountError ? "—" : money(d)}</td>
                <td className="numeric">{amountError ? "—" : money(c)}</td>
                {!readOnly && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="entry-tools">
          {!readOnly && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setV((current) => ({
                  ...current,
                  lines: [...current.lines, blankLine()],
                }));
                setRowKeys((keys) => [...keys, crypto.randomUUID()]);
              }}
            >
              <Plus size={16} />
              إضافة سطر
            </button>
          )}
          <span
            className={!amountError && d === c && d ? "balanced" : "unbalanced"}
          >
            {amountError ||
              (d === c && d
                ? "✓ القيد متوازن"
                : `الفرق: ${editAmount(Math.abs(addAmounts(d, -c)))} ر.س`)}
          </span>
        </div>
      </div>
    </form>
  );
}
function Login({ onDemo, onError, error }) {
  const [user, setUser] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [showPassword, setShowPassword] = useState(false),
    [remember, setRemember] = useState(
      localStorage.getItem(REMEMBER_KEY) !== "false",
    ),
    [notice, setNotice] = useState("");
  return (
    <div className="login">
      <div className="login-card signin-card">
        <div className="signin-identity">
          <BrandLogo className="login-logo" />
          <div>
            <strong>GHC Academy</strong>
            <span>نظام الإدارة المالية</span>
          </div>
        </div>
        <div className="signin-fields">
          <h1>سجّل الدخول إلى حسابك</h1>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div className="login-notice" role="status">
              {notice}
            </div>
          )}
          {cloud ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                onError("");
                localStorage.setItem(REMEMBER_KEY, String(remember));
                try {
                  const { error } = await client.auth.signInWithPassword({
                    email: user.trim(),
                    password,
                  });
                  if (error)
                    onError(
                      "تعذر الدخول. تحقق من البريد الإلكتروني وكلمة المرور.",
                    );
                } catch {
                  onError("تعذر الاتصال. حاول مرة أخرى.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Field label="البريد الإلكتروني">
                <input
                  type="email"
                  autoComplete="username"
                  required
                  placeholder="البريد الإلكتروني"
                  value={user}
                  onChange={(e) => setUser(e.target.value)}
                />
              </Field>
              <div className="password-field">
                <Field label="كلمة المرور">
                  <input
                    autoComplete="current-password"
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="كلمة المرور"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
                <button
                  className="password-toggle"
                  type="button"
                  aria-label={
                    showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
                  }
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              <div className="login-options">
                <label>
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  تذكرني
                </label>
                <button
                  className="link"
                  type="button"
                  onClick={() =>
                    setNotice(
                      "لتغيير كلمة مرور الحساب المشترك، تواصل مع مسؤول النظام.",
                    )
                  }
                >
                  نسيت كلمة المرور؟
                </button>
              </div>
              <button className="primary" disabled={busy}>
                {busy ? "جاري الدخول…" : "تسجيل الدخول"}
              </button>
            </form>
          ) : (
            <>
              <div className="demo-note">
                نسخة تجريبية محلية؛ لا تحتوي على بيانات الحساب السحابي.
              </div>
              <button className="primary" onClick={onDemo}>
                استكشاف النسخة التجريبية <ChevronLeft size={17} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
