(() => {
  const CHECKLIST = [
    "Review top 20 search results for your full name and request removal of outdated data-broker listings.",
    "Check whether your primary username links anonymous/hobby accounts back to your professional identity.",
    "Audit public PDFs, resumes, and slide decks for embedded author metadata and local file paths.",
    "Verify that work/client email domains are not exposed in public breach dumps or code commit histories.",
    "Disable automatic Bluetooth/Wi-Fi probing on mobile devices when commuting or visiting sensitive sites.",
    "Separate personal, financial, and public-facing accounts with unique aliases and a password manager."
  ];

  const els = {
    consent: document.getElementById("consent-checkbox"),
    form: document.getElementById("self-check-form"),
    name: document.getElementById("sc-name"),
    handle: document.getElementById("sc-handle"),
    email: document.getElementById("sc-email"),
    location: document.getElementById("sc-location"),
    generateBtn: document.getElementById("generate-btn"),
    clearBtn: document.getElementById("clear-btn"),
    dorksPanel: document.getElementById("dorks-panel"),
    dorkList: document.getElementById("dork-list"),
    checklistItems: document.getElementById("checklist-items"),
    checklistProgress: document.getElementById("checklist-progress"),
    copyChecklistBtn: document.getElementById("copy-checklist-btn"),
    printBtn: document.getElementById("print-btn"),
    checklistStatus: document.getElementById("checklist-status")
  };

  const checkedState = CHECKLIST.map(() => false);

  function buildQueries() {
    const name = els.name.value.trim();
    const handle = els.handle.value.trim().replace(/^@/, "");
    const email = els.email.value.trim();
    const loc = els.location.value.trim();
    const queries = [];

    if (name) {
      queries.push({
        title: "Exact Name Footprint",
        query: loc ? `"${name}" "${loc}"` : `"${name}"`
      });
      queries.push({
        title: "Public Documents & Resumes (PDF/DOCX)",
        query: `"${name}" (filetype:pdf OR filetype:docx OR filetype:xlsx)`
      });
      queries.push({
        title: "Data Broker & People-Search Exposure",
        query: `"${name}" (site:whitepages.com OR site:spokeo.com OR site:beenverified.com OR site:radaris.com)`
      });
    }

    if (handle) {
      queries.push({
        title: "Cross-Platform Handle Reuse",
        query: `"${handle}" (site:github.com OR site:reddit.com OR site:x.com OR site:linkedin.com)`
      });
    }

    if (email) {
      queries.push({
        title: "Public Email Mentions & Pastes",
        query: `"${email}"`
      });
    }

    if (name && handle) {
      queries.push({
        title: "Name-to-Handle Correlation Check",
        query: `"${name}" "${handle}"`
      });
    }

    return queries;
  }

  function renderDorks(queries) {
    els.dorkList.innerHTML = "";
    if (queries.length === 0) {
      els.dorksPanel.classList.add("hidden");
      return;
    }

    els.dorksPanel.classList.remove("hidden");
    queries.forEach(({ title, query }) => {
      const card = document.createElement("div");
      card.className = "dork-card";

      const info = document.createElement("div");
      info.className = "dork-info";
      const t = document.createElement("div");
      t.className = "dork-title";
      t.textContent = title;
      const q = document.createElement("div");
      q.className = "dork-query";
      q.textContent = query;
      info.append(t, q);

      const actions = document.createElement("div");
      actions.className = "dork-actions";

      const openLink = document.createElement("a");
      openLink.className = "btn btn-primary";
      openLink.href = `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
      openLink.target = "_blank";
      openLink.rel = "noopener noreferrer";
      openLink.textContent = "Open";

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-secondary";
      copyBtn.textContent = "Copy";
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(query);
          copyBtn.textContent = "Copied";
          setTimeout(() => {
            copyBtn.textContent = "Copy";
          }, 1500);
        } catch {
          copyBtn.textContent = "Copy failed";
        }
      });

      actions.append(openLink, copyBtn);
      card.append(info, actions);
      els.dorkList.appendChild(card);
    });
  }

  function renderChecklist() {
    els.checklistItems.innerHTML = "";
    CHECKLIST.forEach((text, idx) => {
      const row = document.createElement("label");
      row.className = "check-row";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = checkedState[idx];
      cb.addEventListener("change", () => {
        checkedState[idx] = cb.checked;
        updateChecklistProgress();
      });
      const span = document.createElement("span");
      span.textContent = text;
      row.append(cb, span);
      els.checklistItems.appendChild(row);
    });
    updateChecklistProgress();
  }

  function updateChecklistProgress() {
    const done = checkedState.filter(Boolean).length;
    els.checklistProgress.textContent = `${done} / ${CHECKLIST.length} completed`;
  }

  function syncGenerateState() {
    const hasInput =
      els.name.value.trim() ||
      els.handle.value.trim() ||
      els.email.value.trim();
    els.generateBtn.disabled = !(els.consent.checked && hasInput);
  }

  els.consent.addEventListener("change", syncGenerateState);
  [els.name, els.handle, els.email, els.location].forEach((input) => {
    input.addEventListener("input", syncGenerateState);
  });

  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!els.consent.checked) return;
    const queries = buildQueries();
    renderDorks(queries);
  });

  els.clearBtn.addEventListener("click", () => {
    els.name.value = "";
    els.handle.value = "";
    els.email.value = "";
    els.location.value = "";
    els.dorksPanel.classList.add("hidden");
    els.dorkList.innerHTML = "";
    syncGenerateState();
  });

  els.copyChecklistBtn.addEventListener("click", async () => {
    const lines = CHECKLIST.map((item, idx) => `[${checkedState[idx] ? "x" : " "}] ${item}`);
    const report = `Online Identity Self-Check Summary\n${lines.join("\n")}`;
    try {
      await navigator.clipboard.writeText(report);
      els.checklistStatus.textContent = "Checklist copied to clipboard.";
    } catch {
      els.checklistStatus.textContent = "Clipboard unavailable; use Print / Save as PDF.";
    }
  });

  els.printBtn.addEventListener("click", () => window.print());

  renderChecklist();
  syncGenerateState();
})();
