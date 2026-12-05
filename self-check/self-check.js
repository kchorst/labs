(() => {
  const PAGE_SIZE = 20;
  const CHECKLIST = [
    "Compare a result with details you recognize before deciding it refers to you.",
    "If you can still sign in to an old account, review what’s public and remove details you no longer want listed.",
    "For a record you can’t edit yourself, look for the site’s correction or removal contact."
  ];
  const byId = id => document.getElementById(id);
  const form = byId("self-check-form");
  const consent = byId("consent-checkbox");
  const searchList = byId("search-list");
  const resultsPanel = byId("suggestions-panel");
  const checklistPanel = byId("checklist-panel");
  const moreButton = byId("more-searches-btn");
  const fields = {
    name: "sc-name", formerName: "sc-former-name", email: "sc-email",
    oldEmail: "sc-old-email", handle: "sc-handle", oldHandle: "sc-old-handle",
    school: "sc-school", location: "sc-location", year: "sc-year"
  };
  let suggestions = [];
  let shown = 0;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function clean(value) {
    return value.replace(/[“”"]/g, "").replace(/\s+/g, " ").trim();
  }

  function readInputs() {
    return Object.fromEntries(Object.entries(fields).map(([key, id]) => {
      const value = clean(byId(id).value);
      return [key, key === "handle" || key === "oldHandle" ? value.replace(/^@+/, "") : value];
    }));
  }

  function quoted(value) {
    return `"${value}"`;
  }

  function anyOf(values) {
    const phrases = Array.from(new Set(values.filter(Boolean)), quoted);
    if (phrases.length < 2) return phrases[0] || "";
    return `(${phrases.join(" OR ")})`;
  }

  function buildSuggestions(input) {
    const names = anyOf([input.name, input.formerName]);
    const emails = anyOf([input.email, input.oldEmail]);
    const handles = anyOf([input.handle, input.oldHandle]);
    const schools = anyOf((input.school || "").split(",").map(clean).slice(0, 4));
    const year = Number(input.year);
    const startedEarly = year >= 1980 && year <= 2005;
    const popularityRank = { universal: 5, high: 4, medium: 2, low: 0 };

    return ID_CHECK_SITES.map(site => {
      const category = site.category || "";
      const education = /academic|education|edtech/i.test(category) || /^classmates/i.test(site.name);
      const handleSite = !education && (site.handlePreferred || /social|community|forum|gaming|pioneer|legacy|tech|personal|creator|photo/i.test(category));
      const publicRecords = /record|local/i.test(category);
      const scoped = site.host ? `site:${site.host}` : quoted(site.name);
      const identifier = (handleSite && handles) || names || handles || emails;
      const clue = names && identifier === names && ((education && schools) || (publicRecords && input.location && quoted(input.location)));
      const query = [scoped, identifier, clue].filter(Boolean).join(" ");

      let priority = (popularityRank[site.popularity] || 0) + Number(Boolean(site.host)) * 2;
      if (education && schools) priority += 9;
      if (handleSite && handles) priority += 3;
      if (publicRecords && input.location) priority += 3;
      if (site.legacy) priority += startedEarly ? 8 : (input.oldHandle ? 3 : 0);

      let reason = category;
      if (education && schools && names) reason = "Your name and school";
      else if (site.legacy && startedEarly) reason = "An older platform to consider";
      else if (handleSite && handles) reason = "A place to look for your username";
      if (!site.host) reason = [reason, "Searches for the platform by name"].filter(Boolean).join(" · ");
      return { name: site.name, query, priority, reason };
    }).sort((first, second) => second.priority - first.priority || first.name.localeCompare(second.name));
  }

  function directSearches(input) {
    const names = anyOf([input.name, input.formerName]);
    const schools = anyOf(input.school.split(",").map(clean).slice(0, 4));
    return [
      { name: "Exact email addresses", query: anyOf([input.email, input.oldEmail]) },
      { name: "Exact usernames", query: anyOf([input.handle, input.oldHandle]) },
      { name: "Name and location", query: names && input.location && `${names} ${quoted(input.location)}` },
      { name: "Name and school", query: names && schools && `${names} ${schools}` }
    ].filter(search => search.query);
  }

  async function copy(text, status, button) {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = "Copied.";
    } catch {
      status.textContent = "Copy unavailable. Select the text to copy it manually.";
    }
    button.focus({ preventScroll: true });
  }

  function searchCard(suggestion, sample = false) {
    const card = element("article", "", "dork-card");
    const info = element("div", "", "dork-info");
    const query = element("p", suggestion.query, "dork-query");
    info.append(element("h3", suggestion.name, "dork-title"));
    if (suggestion.reason) info.append(element("p", suggestion.reason, "search-reason hint"));
    info.append(query);
    card.append(info);

    if (!sample) {
      const actions = element("div", "", "dork-actions");
      const open = element("a", "Open search", "btn btn-primary");
      const url = new URL("https://duckduckgo.com/");
      url.searchParams.set("q", suggestion.query);
      open.href = url.href;
      open.target = "_blank";
      open.rel = "noopener noreferrer";
      open.setAttribute("aria-label", `Open search for ${suggestion.name} in a new tab`);
      const button = element("button", "Copy", "btn btn-secondary");
      button.type = "button";
      button.setAttribute("aria-label", `Copy search for ${suggestion.name}`);
      const status = element("span", "", "hint");
      status.setAttribute("role", "status");
      button.addEventListener("click", () => copy(suggestion.query, status, button));
      actions.append(open, button, status);
      card.append(actions);
    }
    return card;
  }

  function addPage() {
    const page = suggestions.slice(shown, shown + PAGE_SIZE);
    searchList.append(...page.map(suggestion => searchCard(suggestion)));
    shown += page.length;
    byId("suggestions-count").textContent = `Showing ${shown} of ${suggestions.length} suggested searches. The first 20 are ranked for your details.`;
    moreButton.hidden = shown >= suggestions.length;
    if (shown === suggestions.length && document.activeElement === moreButton) {
      searchList.lastElementChild.querySelector("a").focus();
    }
  }

  function clearResults() {
    suggestions = [];
    shown = 0;
    resultsPanel.hidden = true;
    checklistPanel.hidden = true;
    searchList.replaceChildren();
    byId("direct-searches").replaceChildren();
  }

  function updateForm() {
    const { name, formerName, email, oldEmail, handle, oldHandle } = readInputs();
    byId("generate-btn").disabled = !consent.checked || ![name, formerName, email, oldEmail, handle, oldHandle].some(Boolean);
    clearResults();
  }

  byId("example-btn").addEventListener("click", event => {
    const panel = byId("example-panel");
    panel.hidden = !panel.hidden;
    event.currentTarget.setAttribute("aria-expanded", String(!panel.hidden));
    if (panel.hidden) return;
    const examples = buildSuggestions({ oldHandle: "cedar-kite-demo", year: "2002" });
    const legacy = examples.filter(site => ["LiveJournal", "Blogger"].includes(site.name));
    byId("example-searches").replaceChildren(...legacy.map(site => searchCard(site, true)));
  });

  byId("own-check-btn").addEventListener("click", () => byId(fields.name).focus());
  form.addEventListener("input", updateForm);
  form.addEventListener("change", updateForm);
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (byId("generate-btn").disabled || !form.reportValidity()) return;
    const input = readInputs();
    suggestions = buildSuggestions(input);
    const direct = directSearches(input);
    byId("direct-searches").replaceChildren(...direct.map(suggestion => searchCard(suggestion)));
    byId("direct-searches").hidden = direct.length === 0;
    shown = 0;
    searchList.replaceChildren();
    resultsPanel.hidden = false;
    checklistPanel.hidden = false;
    addPage();
    byId("suggestions-heading").focus();
  });
  byId("follow-up-link").addEventListener("click", event => {
    event.preventDefault();
    byId("checklist-heading").focus();
  });
  byId("older-details").addEventListener("invalid", () => { byId("older-details").open = true; }, true);
  moreButton.addEventListener("click", addPage);
  byId("clear-btn").addEventListener("click", () => {
    form.reset();
    byId("older-details").open = false;
    updateForm();
    byId(fields.name).focus();
  });

  const checks = CHECKLIST.map(text => {
    const label = element("label", "", "check-row");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    label.append(checkbox, element("span", text));
    byId("checklist-items").append(label);
    return checkbox;
  });
  function updateChecklist() {
    const completed = checks.filter(checkbox => checkbox.checked).length;
    byId("checklist-progress").textContent = `${completed} / ${checks.length} done`;
  }
  byId("checklist-items").addEventListener("change", updateChecklist);
  byId("copy-checklist-btn").addEventListener("click", event => {
    const lines = CHECKLIST.map((text, index) => `[${checks[index].checked ? "x" : " "}] ${text}`);
    copy(`Online ID Check checklist\n${lines.join("\n")}`, byId("checklist-status"), event.currentTarget);
  });
  byId("print-btn").addEventListener("click", () => window.print());
  updateForm();
  updateChecklist();
})();
