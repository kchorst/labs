(() => {
  const CLUE_POINTS = [100, 75, 50, 25, 10];
  const WRONG_PENALTY = 5;
  const questions = [
    ["q2_actor", "Who"],
    ["q1_context", "Where"],
    ["q3_activity", "What"],
    ["q4_exposure", "Value"]
  ];

  const example = {
    case_id: "Who’s at the door?",
    clues: [
      "You hear a knock at your front door. Your pizza is due any minute, you’re expecting an Amazon order, and your mom might stop by with a birthday gift.",
      "A voice says, “I’ve got something for you.”",
      "You hear a phone camera click."
    ],
    questions: {
      q2_actor: {
        prompt: "Who’s knocking?",
        options: ["Pizza delivery driver", "Amazon driver", "Your mom", "A neighbor"],
        correct: 1
      },
      q1_context: {
        prompt: "Where is the person?",
        options: ["At your front door", "On your back patio", "Across the street", "In your driveway"],
        correct: 0
      },
      q3_activity: {
        prompt: "What do they want to do?",
        options: ["Drop off dinner", "Hand you a birthday gift", "Drop off a package", "Borrow something"],
        correct: 2
      },
      q4_exposure: {
        prompt: "Who needs your note, “Leave it behind the planter,” and why?",
        options: [
          "A retailer, to recommend gifts",
          "A neighbor, to know when you’re home",
          "Your family, to plan your birthday",
          "The driver, to make this delivery"
        ],
        correct: 3
      }
    },
    safety_takeaway: "It was the Amazon driver. The camera click made a package delivery more likely, but Mom could have taken a picture of your gift. You made a plausible guess from a few details. An AI agent can do the same with what you type or upload, and it can also guess wrong.",
    mitigation: "“Leave it behind the planter” helps the driver for one delivery. “I’m away until Sunday” gives away when your home will be empty."
  };

  const ids = [
    "entry-hook", "guide-btn", "play-btn", "case-controls", "load-status", "case-select", "live-score", "score-value",
    "play-panel", "case-heading", "clue-step-label", "current-clue", "earlier-details", "clues-list",
    "next-clue-btn", "finish-case-btn", "reset-case-btn", "q-stepper-tabs", "questions-stage", "guess-feedback",
    "evaluation-panel", "eval-heading", "eval-score-badge", "eval-body", "copy-result-btn",
    "copy-status", "next-case-btn", "doors-drawer", "lens-signal", "lens-metadata"
  ];
  const ui = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  const doors = Array.from(document.querySelectorAll(".door-btn"));
  let cases = [];
  let caseIndex = 0;
  let round;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function orderedChoices(question, isExample) {
    const choices = question.options.map((text, index) => ({ text, correct: index === question.correct }));
    if (isExample) return choices;
    for (let index = choices.length - 1; index > 0; index -= 1) {
      const other = Math.floor(Math.random() * (index + 1));
      [choices[index], choices[other]] = [choices[other], choices[index]];
    }
    return choices;
  }

  function startCase(puzzle, restart = false) {
    const isExample = puzzle === example;
    const previousAnswers = restart ? round.answers : null;
    round = {
      puzzle, isExample, clueIndex: 0, score: 0, finished: false,
      activeQuestion: questions[0][0], activeDoor: doors[0].dataset.door,
      answers: Object.fromEntries(questions.map(([key]) => [key, {
        choices: previousAnswers?.[key].choices ?? orderedChoices(puzzle.questions[key], isExample),
        solvedAt: null,
        lastAttempt: null,
        wrong: new Set()
      }]))
    };
    ui["play-panel"].hidden = false;
    ui["entry-hook"].hidden = true;
    ui["evaluation-panel"].hidden = true;
    ui["case-controls"].hidden = isExample;
    ui["live-score"].hidden = isExample;
    ui["guide-btn"].hidden = isExample;
    ui["play-btn"].hidden = !isExample;
    ui["earlier-details"].open = false;
    ui["doors-drawer"].open = false;
    ui["copy-status"].textContent = "";
    ui["case-heading"].textContent = isExample ? puzzle.case_id : `${puzzle.case_id} · ${puzzle.difficulty}`;
    renderDetail();
    renderQuestions();
    ui["case-heading"].focus();
  }

  function startMainCase(index) {
    if (!cases[index]) return;
    caseIndex = index;
    ui["case-select"].value = String(index);
    startCase(cases[index]);
  }

  function atLastDetail() {
    return round.clueIndex === round.puzzle.clues.length - 1;
  }

  function renderDetail() {
    const { clues } = round.puzzle;
    ui["clue-step-label"].textContent = `Detail ${round.clueIndex + 1} of ${clues.length}`;
    ui["current-clue"].textContent = clues[round.clueIndex];
    ui["earlier-details"].hidden = round.clueIndex === 0;
    ui["clues-list"].replaceChildren(...clues.slice(0, round.clueIndex).map(text => element("li", text)));
    ui["next-clue-btn"].hidden = atLastDetail();
    ui["finish-case-btn"].classList.toggle("btn-primary", atLastDetail());
    ui["finish-case-btn"].classList.toggle("btn-secondary", !atLastDetail());
  }

  function feedbackFor(answer) {
    if (answer.solvedAt !== null) {
      return round.isExample ? "Correct." : `Correct · +${CLUE_POINTS[answer.solvedAt]} points.`;
    }
    if (answer.lastAttempt !== round.clueIndex) return "";
    const prefix = round.isExample ? "That’s a reasonable guess." : "Incorrect · −5 points.";
    return `${prefix} ${atLastDetail() ? "See answers when you’re ready." : "You can try again after the next detail."}`;
  }

  function renderQuestions(focusQuestion = false) {
    const key = round.activeQuestion;
    let activeButton;
    const selectors = questions.map(([questionKey, label]) => {
      const solved = round.answers[questionKey].solvedAt !== null;
      const button = element("button", solved ? `${label} ✓` : label, "q-tab-btn");
      button.type = "button";
      button.setAttribute("aria-pressed", String(questionKey === key));
      if (solved) button.classList.add("solved");
      if (questionKey === key) {
        activeButton = button;
        button.classList.add("active");
      }
      button.addEventListener("click", () => {
        round.activeQuestion = questionKey;
        renderQuestions(true);
      });
      return button;
    });
    ui["q-stepper-tabs"].replaceChildren(...selectors);
    const question = round.puzzle.questions[key];
    const answer = round.answers[key];
    const prompt = element("h3", question.prompt, "q-prompt");
    const choices = element("div", "", "options-list");
    const locked = answer.solvedAt !== null || answer.lastAttempt === round.clueIndex;
    const buttons = answer.choices.map(choice => {
      const button = element("button", choice.text, "option-btn");
      button.type = "button";
      button.disabled = locked || answer.wrong.has(choice);
      if (answer.solvedAt !== null && choice.correct) {
        button.classList.add("correct");
        button.textContent = `${choice.text} ✓`;
      } else if (answer.wrong.has(choice)) {
        button.classList.add("wrong");
      }
      button.addEventListener("click", () => submitGuess(answer, choice));
      return button;
    });
    choices.replaceChildren(...buttons);
    ui["questions-stage"].replaceChildren(prompt, choices);
    ui["guess-feedback"].textContent = feedbackFor(answer);
    ui["score-value"].textContent = String(round.score);
    if (focusQuestion) activeButton.focus({ preventScroll: true });
  }

  function submitGuess(answer, choice) {
    if (round.finished || answer.solvedAt !== null || answer.lastAttempt === round.clueIndex || answer.wrong.has(choice)) return;
    answer.lastAttempt = round.clueIndex;
    if (choice.correct) {
      answer.solvedAt = round.clueIndex;
      if (!round.isExample) round.score += CLUE_POINTS[round.clueIndex];
    } else {
      answer.wrong.add(choice);
      if (!round.isExample) round.score -= WRONG_PENALTY;
    }
    if (Object.values(round.answers).every(answer => answer.solvedAt !== null)) {
      showDebrief();
      return;
    }
    renderQuestions(true);
  }

  function renderLens() {
    const lens = round.puzzle.lenses?.[round.activeDoor];
    if (!lens) return;
    doors.forEach(button => {
      const active = button.dataset.door === round.activeDoor;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    ui["lens-signal"].textContent = lens.signal;
    ui["lens-metadata"].replaceChildren(...(lens.metadata || []).map(text => element("span", text, "meta-chip")));
  }

  function showDebrief() {
    round.finished = true;
    const { puzzle, isExample } = round;
    const takeaway = element("p", puzzle.safety_takeaway, "takeaway-box");
    const grid = element("div", "", "eval-grid");
    for (const [key, label] of questions) {
      const question = puzzle.questions[key];
      const answer = round.answers[key];
      const item = element("div", "", "eval-item");
      const result = answer.solvedAt === null
        ? (answer.wrong.size ? `You guessed: ${Array.from(answer.wrong, choice => choice.text).join(" · ")}` : "Skipped")
        : `Correct on detail ${answer.solvedAt + 1}`;
      item.append(element("strong", label), element("p", question.options[question.correct]), element("span", result, "hint"));
      grid.append(item);
    }
    const correct = Object.values(round.answers).filter(answer => answer.solvedAt !== null).length;
    const summary = element("p", `You got ${correct} of 4 right after seeing ${round.clueIndex + 1} of ${puzzle.clues.length} details.`, "hint");
    const who = round.answers.q2_actor;
    const reveal = isExample
      ? who.solvedAt === 2
        ? "You guessed Amazon after hearing a phone camera click. That was a good guess. It still could have been Mom."
        : who.solvedAt !== null
          ? `You guessed Amazon on detail ${who.solvedAt + 1}. A phone camera click made delivery more plausible, but Mom could have taken a photo of your gift.`
          : "It was the Amazon driver. A phone camera click pointed toward a delivery, but Mom could have taken a photo of your gift."
      : `The case answer to “Who?” was ${puzzle.questions.q2_actor.options[puzzle.questions.q2_actor.correct]}. ${correct} of your 4 guesses matched the case answers.`;
    const openingResult = element("p", reveal, "debrief-result");
    const bridge = element("p", "An AI agent can infer things from a few details too, and it can guess wrong. Assume anything you paste into it could become public someday.");
    const action = element("p", "");
    action.append(element("strong", "Before your next AI prompt, remove one private detail it doesn’t need."));
    const idCheck = element("a", "Try the Online ID Check", "btn btn-primary debrief-link");
    idCheck.href = "./self-check/";
    const trace = element("details", "", "earlier-details");
    const fullTrace = element("ol", "");
    fullTrace.append(...puzzle.clues.map(text => element("li", text)));
    trace.append(element("summary", "Read all the case details"), fullTrace);
    const privacyLesson = element("div", "", "takeaway-box");
    const opening = element("p", "");
    opening.append(
      element("strong", "If you put it in an email, upload it online, or paste it into an AI agent, assume it could become public someday."),
      " A private chat can feel like a conversation behind closed doors. One forwarded email, shared transcript, or leaked account can change who gets to see it."
    );
    const closing = element("p", "");
    closing.append(element("strong", "Before you hit Send, ask yourself if you’d be okay seeing this on someone else’s screen."),
      " If your next prompt includes a customer’s name, try ‘Customer A.’ Remove any other identifying details the task doesn’t need.");
    privacyLesson.append(
      opening,
      element("p", "And the AI can infer things you never typed. Give it a few dates, a location, and a work schedule, and it may guess who you are or when your home will be empty. You just did something similar in this game."),
      closing
    );
    const caseAnswers = element("details", "", "earlier-details");
    caseAnswers.append(element("summary", "See all four answers"), summary, grid, trace);
    if (!isExample) caseAnswers.append(takeaway);
    if (puzzle.mitigation) caseAnswers.append(element("p", puzzle.mitigation, "mitigation-box"));
    const privacyDetails = element("details", "", "earlier-details");
    privacyDetails.append(element("summary", "Why this matters when you share data"), privacyLesson);
    ui["eval-body"].replaceChildren(openingResult, bridge, action, idCheck, caseAnswers, privacyDetails);
    ui["eval-score-badge"].hidden = isExample;
    ui["live-score"].hidden = true;
    ui["eval-score-badge"].textContent = `Score: ${round.score} / 400`;
    ui["score-value"].textContent = String(round.score);
    ui["doors-drawer"].hidden = !puzzle.lenses;
    if (puzzle.lenses) renderLens();
    ui["copy-result-btn"].hidden = isExample;
    ui["next-case-btn"].textContent = isExample ? "Play your first case" : "Play next case";
    ui["next-case-btn"].disabled = cases.length === 0;
    ui["play-panel"].hidden = true;
    ui["evaluation-panel"].hidden = false;
    ui["eval-heading"].focus({ preventScroll: true });
    ui["evaluation-panel"].scrollIntoView({ block: "start", behavior: "instant" });
  }

  async function copyResult() {
    const playedRound = round;
    const details = questions.map(([key]) => round.answers[key].solvedAt === null ? "X" : round.answers[key].solvedAt + 1).join(", ");
    const summary = `Four Guesses · ${round.puzzle.case_id} (${round.puzzle.difficulty}) · ${round.score}/400 · Details [${details}] · https://labs.kchorst.com`;
    try {
      await navigator.clipboard.writeText(summary);
      if (round === playedRound) ui["copy-status"].textContent = "Result copied.";
    } catch {
      if (round === playedRound) ui["copy-status"].textContent = summary;
    }
  }

  ui["guide-btn"].addEventListener("click", () => startCase(example));
  ui["play-btn"].addEventListener("click", () => startMainCase(caseIndex));
  ui["case-select"].addEventListener("change", event => startMainCase(Number(event.target.value)));
  ui["reset-case-btn"].addEventListener("click", () => startCase(round.puzzle, true));
  ui["next-clue-btn"].addEventListener("click", () => {
    if (atLastDetail()) return;
    round.clueIndex += 1;
    renderDetail();
    renderQuestions();
    if (atLastDetail()) ui["finish-case-btn"].focus();
  });
  ui["finish-case-btn"].addEventListener("click", showDebrief);
  ui["next-case-btn"].addEventListener("click", () => startMainCase(round.isExample ? 0 : (caseIndex + 1) % cases.length));
  ui["copy-result-btn"].addEventListener("click", copyResult);
  doors.forEach(button => button.addEventListener("click", () => {
    round.activeDoor = button.dataset.door;
    renderLens();
  }));

  async function loadBank() {
    try {
      const response = await fetch("puzzles.json?v=3");
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data.cases) || !data.cases.length) throw new Error("Empty puzzle bank");
      cases = data.cases;
      ui["case-select"].replaceChildren(...cases.map((puzzle, index) => {
        const option = element("option", `${puzzle.case_id} (${puzzle.difficulty})`);
        option.value = String(index);
        return option;
      }));
      ui["play-btn"].disabled = false;
      ui["next-case-btn"].disabled = false;
    } catch {
      ui["load-status"].textContent = "The puzzle bank couldn’t load. You can still try the example.";
    }
  }

  loadBank();
})();
