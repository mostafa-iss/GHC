import { useEffect, useRef, useState } from "react";
import { emptyJournalFilter } from "./JournalFilters";

function filtersFor(page) {
  if (page === "entries") return { ...emptyJournalFilter };
  return {
    from: "",
    to: page === "accounts" ? "" : new Date().toLocaleDateString("en-CA"),
    centerId: "",
    accountId: "",
    search: "",
  };
}

function address(page, journalId) {
  if (page === "entry-new") return "#/entries/new";
  if (page === "journal") return "#/journal/" + encodeURIComponent(journalId);
  return "#/" + page;
}

function readLocation(pages) {
  const hash = window.location.hash.startsWith("#/")
    ? window.location.hash
    : "";
  const saved = history.state?.ghc;
  if (saved?.hash === hash) return saved;
  let page = "dashboard",
    journalId;
  if (hash === "#/entries/new") page = "entry-new";
  else if (hash.startsWith("#/journal/") && hash !== "#/journal/") {
    try {
      journalId = decodeURIComponent(hash.slice("#/journal/".length));
      page = "journal";
    } catch {
      /* Invalid deep link opens the dashboard. */
    }
  } else {
    page = pages.find(([id]) => address(id) === hash)?.[0] || "dashboard";
  }
  return { page, journalId, hash, filter: filtersFor(page) };
}

export default function usePageHistory(pages) {
  const [route, setRoute] = useState(() => readLocation(pages));
  const current = useRef(route);
  function update(next) {
    current.current = next;
    setRoute(next);
  }
  useEffect(() => {
    const restore = () => update(readLocation(pages));
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [pages]);

  function navigate(page, options = {}, replace = false) {
    const previous = current.current;
    const hash = address(page, options.journalId);
    const same =
      previous.hash === hash || (previous.page === page && !previous.hash);
    const push = !replace && !same;
    const next = {
      ...options,
      page,
      hash,
      filter: options.filter || filtersFor(page),
      hasPrevious: push || Boolean(previous.hasPrevious),
    };
    if (push) {
      history.replaceState({ ...history.state, ghc: previous }, "");
      history.pushState({ ghc: next }, "", hash);
    } else {
      history.replaceState({ ...history.state, ghc: next }, "", hash);
    }
    update(next);
  }
  function setFilter(value) {
    const previous = current.current;
    const filter = typeof value === "function" ? value(previous.filter) : value;
    const next = { ...previous, filter };
    history.replaceState({ ...history.state, ghc: next }, "");
    update(next);
  }
  function back() {
    if (current.current.hasPrevious) history.back();
    else navigate("entries", {}, true);
  }
  return { route, navigate, setFilter, back, current };
}
