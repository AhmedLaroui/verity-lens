const $ = (selector) => document.querySelector(selector);

const statement = $("#statement");
const results = $("#results");

const patterns = {
  uncertainty: {
    label: "Uncertainty",
    className: "hedge",
    terms: ["maybe", "perhaps", "probably", "possibly", "i think", "i guess", "i suppose", "as far as i know", "to the best of my knowledge", "i don't remember", "i do not remember", "can't recall", "cannot recall", "kind of", "sort of", "might have", "could have"]
  },
  distancing: {
    label: "Distancing",
    className: "distance",
    terms: ["that person", "that woman", "that man", "the individual", "the money", "the item", "it was decided", "mistakes were made", "something happened", "one might", "people say", "they say", "was taken", "were taken", "was placed", "were placed", "was moved", "were moved"]
  },
  emphasis: {
    label: "Over-persuasion",
    className: "emphasis",
    terms: ["honestly", "truthfully", "to be honest", "believe me", "i swear", "absolutely", "definitely", "literally", "without a doubt", "i would never", "never ever", "the truth is", "i'm telling you", "i am telling you", "clearly", "obviously"]
  }
};

const example = `Honestly, I definitely never took the missing files. As far as I know, they were placed back on the desk by someone. I think I left around eight, or maybe a little later—I can't recall exactly. Believe me, I would never do something like that.`;

statement.addEventListener("input", updateCount);
$("#sampleBtn").addEventListener("click", () => {
  statement.value = example;
  updateCount();
  statement.focus();
});
$("#analyzeBtn").addEventListener("click", analyze);
$("#newBtn").addEventListener("click", () => {
  results.hidden = true;
  statement.focus();
  window.scrollTo({ top: document.querySelector(".workspace").offsetTop - 30, behavior: "smooth" });
});

function updateCount() {
  const text = statement.value.trim();
  const words = text ? text.match(/\b[\w’'-]+\b/g)?.length || 0 : 0;
  $("#wordCount").textContent = `${words} ${words === 1 ? "word" : "words"}`;
  $("#charCount").textContent = `${statement.value.length.toLocaleString()} / 5,000`;
}

function countMatches(text, terms) {
  return terms.reduce((total, term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return total + (text.match(new RegExp(`\\b${escaped}\\b`, "gi")) || []).length;
  }, 0);
}

function analyze() {
  const text = statement.value.trim();
  if (text.length < 20) {
    statement.setCustomValidity("Please enter at least 20 characters for a meaningful analysis.");
    statement.reportValidity();
    return;
  }
  statement.setCustomValidity("");

  const words = text.match(/\b[\w’'-]+\b/g) || [];
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim());
  const counts = Object.fromEntries(Object.entries(patterns).map(([key, value]) => [key, countMatches(text, value.terms)]));
  const firstPerson = countMatches(text, ["i", "me", "my", "mine", "we", "our"]);
  const negations = countMatches(text, ["not", "never", "no", "nothing", "nobody", "didn't", "don't", "wasn't", "isn't", "cannot", "can't"]);
  const conjunctions = countMatches(text, ["because", "so", "then", "but", "although", "however", "therefore"]);
  const repeated = repetitionScore(words);
  const avgSentence = words.length / Math.max(1, sentences.length);

  const raw = {
    uncertainty: normalize(counts.uncertainty, words.length, 10.5),
    distancing: normalize(counts.distancing + (firstPerson / words.length < .025 ? 1 : 0), words.length, 11),
    persuasion: normalize(counts.emphasis, words.length, 10.5),
    negation: normalize(negations, words.length, 8),
    complexity: Math.min(100, Math.round(Math.max(0, avgSentence - 11) * 3.4 + conjunctions * 7 + repeated * 9))
  };

  const activeSignals = Object.values(counts).reduce((a, b) => a + b, 0);
  let score = Math.round(raw.uncertainty * .24 + raw.distancing * .23 + raw.persuasion * .24 + raw.negation * .13 + raw.complexity * .16);
  score = Math.min(92, Math.max(6, score));
  render(score, raw, counts, activeSignals, text);
}

function normalize(count, wordTotal, sensitivity) {
  return Math.min(100, Math.round((count / Math.max(wordTotal, 18)) * 100 * sensitivity));
}

function repetitionScore(words) {
  const content = words.map((w) => w.toLowerCase()).filter((w) => w.length > 4);
  const unique = new Set(content);
  return content.length ? Math.max(0, (content.length - unique.size) / Math.max(1, content.length) * 10) : 0;
}

function render(score, raw, counts, activeSignals, text) {
  $("#score").textContent = score;
  $("#scoreRing").style.strokeDashoffset = 477.5 * (1 - score / 100);
  $("#signalCount").textContent = `${activeSignals} ${activeSignals === 1 ? "signal" : "signals"}`;

  let title, summary;
  if (score < 28) {
    title = "Low signal activity";
    summary = "The language is relatively direct. Few of the patterns tracked by this tool appeared.";
  } else if (score < 55) {
    title = "Mixed signal activity";
    summary = "Several cues deserve context and follow-up, but the language does not form a strong cluster.";
  } else {
    title = "Elevated signal activity";
    summary = "Multiple linguistic cues cluster in this statement. Clarify the highlighted claims before drawing conclusions.";
  }
  $("#assessment").textContent = title;
  $("#summary").textContent = summary;

  const bars = [
    ["Uncertainty", raw.uncertainty], ["Distancing", raw.distancing],
    ["Over-persuasion", raw.persuasion], ["Negation", raw.negation], ["Cognitive load", raw.complexity]
  ];
  $("#signalBars").innerHTML = bars.map(([label, value]) => `
    <div class="bar-row"><span>${label}</span><div class="bar-track"><div class="bar-fill" data-width="${value}%"></div></div><strong>${value}</strong></div>
  `).join("");

  $("#highlightedText").innerHTML = highlight(text);
  $("#questions").innerHTML = buildQuestions(raw).map((q) => `<li>${q}</li>`).join("");
  results.hidden = false;
  requestAnimationFrame(() => document.querySelectorAll(".bar-fill").forEach((bar) => bar.style.width = bar.dataset.width));
  setTimeout(() => results.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
}

function highlight(text) {
  let safe = escapeHtml(text);
  const all = Object.values(patterns).flatMap((group) => group.terms.map((term) => ({ term, className: group.className }))).sort((a, b) => b.term.length - a.term.length);
  all.forEach(({ term, className }) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    safe = safe.replace(new RegExp(`\\b(${escaped})\\b`, "gi"), `<mark class="${className}">$1</mark>`);
  });
  return safe;
}

function buildQuestions(raw) {
  const ranked = Object.entries(raw).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key]) => key);
  const prompts = {
    uncertainty: "Which part do you remember most clearly, and what anchors that memory?",
    distancing: "Who specifically performed each action, and what was your direct role?",
    persuasion: "What verifiable detail supports the claim without relying on assurances?",
    negation: "Can you describe what did happen, in sequence, rather than what did not?",
    complexity: "Could you retell the event chronologically in short, concrete steps?"
  };
  return ranked.map((key) => prompts[key]);
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}
