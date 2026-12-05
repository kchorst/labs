(() => {
  const CLUE_POINTS = [100, 75, 50, 25, 10];
  const WRONG_PENALTY = 5;
  const QUESTION_KEYS = [
    { key: "q1_context", short: "1. Where?" },
    { key: "q2_actor", short: "2. Who?" },
    { key: "q3_activity", short: "3. Doing What?" },
    { key: "q4_exposure", short: "4. What's Exposed?" }
  ];

  const state = {
    cases: [],
    currentCaseIndex: 0,
    clueIndex: 0, // 0-based (0..4 => Clue 1..5)
    score: 0,
    activeDoor: "it_auditor",
    activeMobileTab: "q1_context",
    // Per question state: { solved: bool, solvedClue: number|null, points: number, lockedUntilNextClue: bool, selectedOption: number|null, wrongOptions: number[] }
    qState: {}
  };

  const els = {
    caseSelect: document.getElementById("case-select"),
    scoreValue: document.getElementById("score-value"),
    caseMeta: document.getElementById("case-meta"),
    clueStepLabel: document.getElementById("clue-step-label"),
    pointsTierLabel: document.getElementById("points-tier-label"),
    cluesList: document.getElementById("clues-list"),
    nextClueBtn: document.getElementById("next-clue-btn"),
    resetCaseBtn: document.getElementById("reset-case-btn"),
    lockedBadges: document.getElementById("locked-badges"),
    qStepperTabs: document.getElementById("q-stepper-tabs"),
    questionsStage: document.getElementById("questions-stage"),
    evaluationPanel: document.getElementById("evaluation-panel"),
    evalScoreBadge: document.getElementById("eval-score-badge"),
    evalBody: document.getElementById("eval-body"),
    copyResultBtn: document.getElementById("copy-result-btn"),
    copyStatus: document.getElementById("copy-status"),
    nextCaseBtn: document.getElementById("next-case-btn"),
    lensSignal: document.getElementById("lens-signal"),
    lensMetadata: document.getElementById("lens-metadata"),
    doorButtons: Array.from(document.querySelectorAll(".door-btn"))
  };

  function currentCase() {
    return state.cases[state.currentCaseIndex];
  }

  function initQuestionState() {
    state.qState = {};
    for (const { key } of QUESTION_KEYS) {
      state.qState[key] = {
        solved: false,
        solvedClue: null,
        points: 0,
        lockedUntilNextClue: false,
        selectedOption: null,
        wrongOptions: []
      };
    }
    state.activeMobileTab = QUESTION_KEYS[0].key;
  }

  function loadCase(index) {
    state.currentCaseIndex = index;
    state.clueIndex = 0;
    state.score = 0;
    state.evalScrolled = false;
    if (els.copyStatus) els.copyStatus.textContent = "";
    initQuestionState();
    els.caseSelect.value = String(index);
    renderAll();
  }

  function allQuestionsSolved() {
    return QUESTION_KEYS.every(({ key }) => state.qState[key].solved);
  }

  function isCaseFinished() {
    return allQuestionsSolved() || state.clueIndex >= 4;
  }

  function advanceClue() {
    if (state.clueIndex >= 4) return;
    state.clueIndex += 1;
    for (const { key } of QUESTION_KEYS) {
      state.qState[key].lockedUntilNextClue = false;
      state.qState[key].selectedOption = null;
    }
    renderAll();
  }

  function lockInGuess(qKey) {
    const c = currentCase();
    const q = c.questions[qKey];
    const qs = state.qState[qKey];
    if (qs.solved || qs.lockedUntilNextClue || qs.selectedOption === null) return;

    if (qs.selectedOption === q.correct) {
      const earned = CLUE_POINTS[state.clueIndex];
      qs.solved = true;
      qs.solvedClue = state.clueIndex + 1;
      qs.points = earned;
      state.score += earned;

      // Advance mobile tab to next unsolved question
      const nextUnsolved = QUESTION_KEYS.find(({ key }) => !state.qState[key].solved);
      if (nextUnsolved) {
        state.activeMobileTab = nextUnsolved.key;
      }
    } else {
      qs.lockedUntilNextClue = true;
      if (!qs.wrongOptions.includes(qs.selectedOption)) {
        qs.wrongOptions.push(qs.selectedOption);
      }
      qs.selectedOption = null;
      state.score -= WRONG_PENALTY;
    }

    renderAll();
  }

  function renderLens() {
    const c = currentCase();
    if (!c) return;
    const lens = c.lenses && c.lenses[state.activeDoor];

    els.doorButtons.forEach((btn) => {
      const active = btn.dataset.door === state.activeDoor;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    if (!lens) {
      els.lensSignal.textContent = "No additional lens metadata for this case.";
      els.lensMetadata.innerHTML = "";
      return;
    }

    els.lensSignal.textContent = lens.signal;
    els.lensMetadata.innerHTML = "";
    (lens.metadata || []).forEach((item) => {
      const chip = document.createElement("span");
      chip.className = "meta-chip";
      chip.textContent = item;
      els.lensMetadata.appendChild(chip);
    });
  }

  function renderClues() {
    const c = currentCase();
    const clueNum = state.clueIndex + 1;
    els.caseMeta.textContent = `${c.case_id} · Difficulty: ${c.difficulty}`;
    els.clueStepLabel.textContent = `Clue ${clueNum} of 5`;
    els.pointsTierLabel.textContent = `${CLUE_POINTS[state.clueIndex]} pts / correct`;

    els.cluesList.innerHTML = "";
    for (let i = 0; i <= state.clueIndex; i += 1) {
      const li = document.createElement("li");
      li.textContent = c.clues[i];
      if (i === state.clueIndex) {
        li.classList.add("clue-new");
      }
      els.cluesList.appendChild(li);
    }

    if (state.clueIndex >= 4 || allQuestionsSolved()) {
      els.nextClueBtn.disabled = true;
      els.nextClueBtn.textContent = allQuestionsSolved()
        ? "All 4 Guesses Solved"
        : "Final Clue Revealed (5/5)";
    } else {
      els.nextClueBtn.disabled = false;
      els.nextClueBtn.textContent = `Reveal Clue ${clueNum + 1} of 5`;
    }
  }

  function renderLockedBadges() {
    const c = currentCase();
    els.lockedBadges.innerHTML = "";
    QUESTION_KEYS.forEach(({ key, short }) => {
      const qs = state.qState[key];
      if (!qs.solved) return;
      const q = c.questions[key];
      const badge = document.createElement("span");
      badge.className = "locked-badge";
      badge.textContent = `${short}: ${q.options[q.correct]} (+${qs.points} @ Clue ${qs.solvedClue})`;
      els.lockedBadges.appendChild(badge);
    });
  }

  function renderQuestions() {
    const c = currentCase();
    els.qStepperTabs.innerHTML = "";
    els.questionsStage.innerHTML = "";

    QUESTION_KEYS.forEach(({ key, short }) => {
      const qs = state.qState[key];

      const tabBtn = document.createElement("button");
      tabBtn.type = "button";
      tabBtn.className = "q-tab-btn";
      if (key === state.activeMobileTab) tabBtn.classList.add("active");
      if (qs.solved) tabBtn.classList.add("solved");
      tabBtn.textContent = qs.solved ? `${short} ✓` : short;
      tabBtn.addEventListener("click", () => {
        state.activeMobileTab = key;
        renderQuestions();
      });
      els.qStepperTabs.appendChild(tabBtn);
    });

    const activeMeta = QUESTION_KEYS.find(({ key }) => key === state.activeMobileTab) || QUESTION_KEYS[0];
    const q = c.questions[activeMeta.key];
    const qs = state.qState[activeMeta.key];

    if (qs.solved) {
      const doneCard = document.createElement("div");
      doneCard.className = "question-card";
      doneCard.innerHTML = `<p class="q-prompt">${activeMeta.short} — Solved!</p><p class="hint">Answer: <strong>${q.options[q.correct]}</strong> (+${qs.points} pts at Clue ${qs.solvedClue})</p>`;
      els.questionsStage.appendChild(doneCard);
      return;
    }

    const card = document.createElement("article");
    card.className = "question-card";
    if (qs.lockedUntilNextClue) card.classList.add("is-locked-round");

    const header = document.createElement("div");
    header.className = "q-header";
    const keySpan = document.createElement("span");
    keySpan.className = "q-key";
    keySpan.textContent = activeMeta.short;
    const statusSpan = document.createElement("span");
    statusSpan.className = "q-status";
    statusSpan.textContent = qs.lockedUntilNextClue
      ? "Locked until next clue"
      : "Optional on this clue";
    header.append(keySpan, statusSpan);

    const prompt = document.createElement("p");
    prompt.className = "q-prompt";
    prompt.textContent = q.prompt;

    const optionsDiv = document.createElement("div");
    optionsDiv.className = "options-list";

    q.options.forEach((optText, idx) => {
      const optBtn = document.createElement("button");
      optBtn.type = "button";
      optBtn.className = "option-btn";
      optBtn.textContent = optText;
      if (qs.selectedOption === idx) optBtn.classList.add("selected");
      if (qs.wrongOptions.includes(idx)) optBtn.classList.add("wrong");
      optBtn.disabled = qs.solved || qs.lockedUntilNextClue || qs.wrongOptions.includes(idx);

      optBtn.addEventListener("click", () => {
        qs.selectedOption = idx;
        renderQuestions();
      });
      optionsDiv.appendChild(optBtn);
    });

    const footer = document.createElement("div");
    footer.className = "q-footer";

    const lockBtn = document.createElement("button");
    lockBtn.type = "button";
    lockBtn.className = "btn btn-primary";
    lockBtn.textContent = "Lock In Guess";
    lockBtn.disabled = qs.solved || qs.lockedUntilNextClue || qs.selectedOption === null;
    lockBtn.addEventListener("click", () => lockInGuess(activeMeta.key));

    const feedback = document.createElement("span");
    feedback.className = "q-feedback";
    if (qs.lockedUntilNextClue) {
      feedback.textContent = "-5 pts · Reveal next clue to retry";
    }

    footer.append(lockBtn, feedback);
    card.append(header, prompt, optionsDiv, footer);
    els.questionsStage.appendChild(card);
  }

  function renderEvaluation() {
    const c = currentCase();
    const allDoneOrLockedAtFinal =
      allQuestionsSolved() ||
      (state.clueIndex === 4 &&
        QUESTION_KEYS.every(({ key }) => state.qState[key].solved || state.qState[key].lockedUntilNextClue));

    els.evaluationPanel.classList.toggle("hidden", !allDoneOrLockedAtFinal);
    if (!allDoneOrLockedAtFinal) return;

    els.evalScoreBadge.textContent = `Final Score: ${state.score} / 400`;
    els.evalBody.innerHTML = "";

    const takeaway = document.createElement("div");
    takeaway.className = "takeaway-box";
    const disambig = c.disambiguation_clue ? ` (Uniquely identifiable by Clue ${c.disambiguation_clue})` : "";
    takeaway.innerHTML = `<strong>Safety Takeaway${disambig}:</strong> ${c.safety_takeaway}`;
    els.evalBody.appendChild(takeaway);

    if (c.mitigation) {
      const mitigation = document.createElement("div");
      mitigation.className = "mitigation-box";
      mitigation.innerHTML = `<strong>What You Can Do:</strong> ${c.mitigation}`;
      els.evalBody.appendChild(mitigation);
    }

    const grid = document.createElement("div");
    grid.className = "eval-grid";
    QUESTION_KEYS.forEach(({ key, short }) => {
      const q = c.questions[key];
      const qs = state.qState[key];
      const item = document.createElement("div");
      item.className = "eval-item";
      const outcome = qs.solved
        ? `Solved at Clue ${qs.solvedClue} (+${qs.points} pts)`
        : "Not solved";
      item.innerHTML = `<strong>${short}:</strong> ${q.options[q.correct]}<br><span class="hint">${outcome}</span>`;
      grid.appendChild(item);
    });
    els.evalBody.appendChild(grid);

    els.nextCaseBtn.disabled = state.cases.length <= 1;

    if (!state.evalScrolled) {
      state.evalScrolled = true;
      els.evaluationPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function copyResult() {
    const c = currentCase();
    const clues = QUESTION_KEYS.map(({ key }) => state.qState[key].solvedClue || "X").join(", ");
    const summary = `Four Guesses · ${c.case_id} (${c.difficulty}) · ${state.score}/400 · Clues [${clues}] · https://labs.kchorst.com`;
    try {
      await navigator.clipboard.writeText(summary);
      els.copyStatus.textContent = "Result copied to clipboard.";
    } catch {
      els.copyStatus.textContent = summary;
    }
  }

  function renderAll() {
    els.scoreValue.textContent = String(state.score);
    renderLens();
    renderClues();
    renderLockedBadges();
    renderQuestions();
    renderEvaluation();
  }

  async function bootstrap() {
    try {
      const res = await fetch("puzzles.json?v=2", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.cases = data.cases || [];
      if (state.cases.length === 0) {
        throw new Error("No cases found in puzzles.json");
      }

      els.caseSelect.innerHTML = "";
      state.cases.forEach((c, idx) => {
        const opt = document.createElement("option");
        opt.value = String(idx);
        opt.textContent = `${c.case_id} (${c.difficulty})`;
        els.caseSelect.appendChild(opt);
      });

      els.caseSelect.addEventListener("change", (e) => {
        loadCase(Number(e.target.value));
      });
      els.nextClueBtn.addEventListener("click", advanceClue);
      els.resetCaseBtn.addEventListener("click", () => loadCase(state.currentCaseIndex));
      els.copyResultBtn.addEventListener("click", copyResult);
      els.nextCaseBtn.addEventListener("click", () => {
        const nextIdx = (state.currentCaseIndex + 1) % state.cases.length;
        loadCase(nextIdx);
      });
      els.doorButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          state.activeDoor = btn.dataset.door;
          renderLens();
        });
      });

      loadCase(0);
    } catch (err) {
      els.cluesList.innerHTML = `<li>Unable to load <code>puzzles.json</code> (${err.message}). Serve this directory over HTTP (e.g., <code>python -m http.server</code>).</li>`;
    }
  }

  bootstrap();
})();
