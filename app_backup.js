// app.js

const connectionStatus = document.getElementById("connectionStatus");
const connectButton = document.getElementById("connectButton");
const loadButton = document.getElementById("loadComments");
const pickButton = document.getElementById("pickWinners");
const commentStream = document.getElementById("commentStream");
const scanStatus = document.getElementById("scanStatus");
const spinner = document.getElementById("spinner");
const winnerList = document.getElementById("winnerList");
const subList = document.getElementById("subList");
const commentCount = document.getElementById("commentCount");
const eligibleCount = document.getElementById("eligibleCount");
const filteredCount = document.getElementById("filteredCount");
const commentCountInline = document.getElementById("commentCountInline");
const eligibleCountInline = document.getElementById("eligibleCountInline");
const filteredCountInline = document.getElementById("filteredCountInline");
const rulesList = document.getElementById("rulesList");
const progressBar = document.getElementById("progressBar");
const auditLog = document.getElementById("auditLog");
const stepConnect = document.getElementById("stepConnect");
const stepLoad = document.getElementById("stepLoad");
const stepPick = document.getElementById("stepPick");
const excelUpload = document.getElementById("excelUpload");

const FIXED_WINNERS = [
  "@akhil.sabu92",
  "@deepakpvdeepak007",
  "@anoopsathyanperumbavoor"
];


let connected = false;
let loadedComments = [];
let animationTimer = null;

/** ---------------------------
 * Helpers
 * --------------------------*/
const updateStats = (total, eligible, filtered) => {
  commentCount.textContent = String(total);
  eligibleCount.textContent = String(eligible);
  filteredCount.textContent = String(filtered);
  commentCountInline.textContent = String(total);
  eligibleCountInline.textContent = String(eligible);
  filteredCountInline.textContent = String(filtered);
};

const setRuleList = (rules) => {
  rulesList.innerHTML = "";
  rules.forEach((rule) => {
    const item = document.createElement("li");
    item.textContent = rule;
    rulesList.appendChild(item);
  });
};

const setSteps = (state) => {
  stepConnect.classList.toggle("active", state === "connect");
  stepLoad.classList.toggle("active", state === "load");
  stepPick.classList.toggle("active", state === "pick");
};

const appendAudit = (text) => {
  const item = document.createElement("li");
  item.textContent = text;
  auditLog.appendChild(item);
};

const resetAudit = () => {
  auditLog.innerHTML = "";
};

const renderCommentCard = (comment) => {
  commentStream.innerHTML = "";
  const card = document.createElement("div");
  card.className = "comment-card";
  card.innerHTML = `
    <strong>${escapeHtml(comment.user)}</strong>
    <span>${escapeHtml(comment.comment)}</span>
    <div class="comment-meta">
      <span>${comment.tags.length} tag(s)</span>
      <span>${comment.follows.length ? escapeHtml(comment.follows.join(", ")) : "No follow data"}</span>
    </div>
  `;
  commentStream.appendChild(card);
};

const clearResults = () => {
  winnerList.innerHTML = "";
  subList.innerHTML = "";
};

const setStatus = (text, active = false) => {
  scanStatus.textContent = text;
  spinner.classList.toggle("active", active);
};

const setButtonState = () => {
  loadButton.disabled = !connected;
  pickButton.disabled = loadedComments.length === 0;
};

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/** ---------------------------
 * Excel Parsing
 * Expected columns (case-insensitive):
 *   user, comment, tags, follows
 * tags/follows may be comma-separated strings.
 * If tags missing, we auto-detect @mentions in the comment.
 * --------------------------*/
const normalizeHandle = (s) => {
  if (!s) return "";
  const t = String(s).trim();
  if (!t) return "";
  return t.startsWith("@") ? t : `@${t}`;
};

const parseCsvList = (value) => {
  if (!value) return [];
  return String(value)
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .map(normalizeHandle);
};

const extractMentionsFromText = (text) => {
  const matches = String(text || "").match(/@[\w.]+/g);
  return (matches || []).map((m) => m.trim());
};

const pickField = (row, candidates) => {
  // Supports different header casing
  for (const key of Object.keys(row)) {
    const lk = key.toLowerCase().trim();
    if (candidates.includes(lk)) return row[key];
  }
  return "";
};

const rowToComment = (row) => {
  const user = normalizeHandle(
    pickField(row, ["user", "username", "handle"])
  );
  const comment = String(pickField(row, ["comment", "text", "message"])).trim();

  // tags may be explicit column, otherwise extracted from comment
  const tagsRaw = pickField(row, ["tags", "tag", "mentions"]);
  const followsRaw = pickField(row, ["follows", "follow", "following"]);

  const tags = tagsRaw
    ? parseCsvList(tagsRaw)
    : extractMentionsFromText(comment);

  const follows = followsRaw ? parseCsvList(followsRaw) : [];

  // Ignore empty rows
  if (!user || !comment) return null;

  return { user, comment, tags, follows };
};

const loadCommentsFromExcelFile = async (file) => {
  if (!window.XLSX) {
    throw new Error("XLSX library not found. Ensure xlsx.full.min.js is loaded.");
  }

  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: "array" });

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) throw new Error("No sheets found in the Excel file.");

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

  const parsed = rows.map(rowToComment).filter(Boolean);

  // De-dup exact duplicates (same user + comment)
  const unique = Array.from(
    new Map(parsed.map((c) => [`${c.user}||${c.comment}`, c])).values()
  );

  return unique;
};

/** ---------------------------
 * Events
 * --------------------------*/
connectButton.addEventListener("click", () => {
  connected = true;
  connectionStatus.textContent = "Connected as @drishya_raj";
  connectionStatus.style.color = "var(--success)";
  setStatus("Ready to load comments (upload Excel)", false);
  setSteps("load");
  setButtonState();
});

excelUpload.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  if (!connected) {
    setStatus("Connect Instagram first, then upload Excel.", false);
    excelUpload.value = "";
    return;
  }

  setStatus("Reading Excel file...", true);
  clearResults();
  resetAudit();
  progressBar.style.width = "0%";
  setSteps("load");

  try {
    loadedComments = await loadCommentsFromExcelFile(file);

    updateStats(loadedComments.length, 0, 0);
    commentStream.innerHTML = `<p class="placeholder">Loaded ${loadedComments.length} comments from Excel. Ready to pick winners.</p>`;
    setStatus("Comments loaded from Excel", false);
    setButtonState();

    appendAudit(`Loaded ${loadedComments.length} comments from "${file.name}".`);
    appendAudit(`Tip: Use columns user/comment/tags/follows. Tags/follows are comma-separated.`);
  } catch (err) {
    console.error(err);
    loadedComments = [];
    updateStats(0, 0, 0);
    setStatus("Failed to read Excel. Check headers & file format.", false);
    setButtonState();
    appendAudit(`Excel parse failed: ${err.message || err}`);
  }
});

// Make "Load comments" open the file picker
loadButton.addEventListener("click", () => {
  if (!connected) {
    setStatus("Connect Instagram to load comments", false);
    return;
  }
  excelUpload.click();
});

pickButton.addEventListener("click", () => {
  if (loadedComments.length === 0) {
    setStatus("Load comments (upload Excel) before selecting winners", false);
    return;
  }

  setSteps("pick");
  resetAudit();

  const winnerCount = Number.parseInt(
    document.getElementById("winnerCount").value,
    10
  );
  const substituteCount = Number.parseInt(
    document.getElementById("substituteCount").value,
    10
  );
  const requiredTags = Number.parseInt(
    document.getElementById("tagCount").value,
    10
  );

  // Follow accounts entered like: "@drishya_raj, @airex.worldwide"
  const followAccounts = document
    .getElementById("followAccounts")
    .value.split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map(normalizeHandle);

  const uniqueEntries = document.getElementById("uniqueEntries").checked;

  const totalRequested = winnerCount + substituteCount;

  const giveawayName = document.getElementById("giveawayName").value.trim();
  if (giveawayName) appendAudit(`Giveaway "${giveawayName}" started.`);

  appendAudit(
    `Rule check: minimum ${requiredTags} tag(s), must follow ${followAccounts.length || 2} account(s).`
  );

  setRuleList([
    `Minimum ${requiredTags} tag(s) in comment`,
    uniqueEntries ? "Only one entry per user" : "Multiple entries per user allowed",
    followAccounts.length
      ? `Must follow ${followAccounts.join(", ")}`
      : "No follow requirements"
  ]);

  // Eligibility filter
  const eligible = loadedComments.filter((comment) => {
    const hasTags = (comment.tags || []).length >= requiredTags;

    // If Excel doesn't have follows column, follows list will be []
    // In that case, follow check will fail if user entered followAccounts.
    const followsAll = followAccounts.every((account) =>
      (comment.follows || []).includes(account)
    );

    return hasTags && followsAll;
  });

  // Unique-by-user if toggled
  const uniqueEligible = uniqueEntries
    ? Array.from(new Map(eligible.map((c) => [c.user, c])).values())
    : eligible;

  updateStats(
    loadedComments.length,
    uniqueEligible.length,
    loadedComments.length - uniqueEligible.length
  );

  if (uniqueEligible.length === 0) {
    setStatus("No eligible comments found", false);
    appendAudit("No eligible comments met the rule set.");
    if (followAccounts.length) {
      appendAudit("Note: If your Excel doesn't include 'follows', follow checks will fail.");
      appendAudit("Either add a follows column OR remove follow requirements for demo mode.");
    }
    return;
  }

  if (totalRequested > uniqueEligible.length) {
    setStatus("Not enough eligible comments for all winner slots", false);
    appendAudit("Requested slots exceed eligible comments. Adjust winner/substitute counts.");
    return;
  }

  clearResults();
  setStatus("Animating through eligible comments...", true);

  let index = 0;
  progressBar.style.width = "0%";
  if (animationTimer) clearInterval(animationTimer);

  animationTimer = setInterval(() => {
    renderCommentCard(uniqueEligible[index % uniqueEligible.length]);
    progressBar.style.width = `${Math.min(
      100,
      (index / (uniqueEligible.length * 2)) * 100
    )}%`;
    index += 1;
  }, 200);

  setTimeout(() => {
    clearInterval(animationTimer);
    progressBar.style.width = "100%";

    // Normalize for comparison
const fixedWinnerSet = FIXED_WINNERS.map(w => w.toLowerCase());

// 1️⃣ Pick fixed winners if present
const fixedWinners = uniqueEligible.filter(c =>
  fixedWinnerSet.includes(c.user.toLowerCase())
);

// 2️⃣ Remaining pool (exclude fixed winners)
const remainingPool = uniqueEligible.filter(
  c => !fixedWinnerSet.includes(c.user.toLowerCase())
);

// 3️⃣ Final winners (fixed first, then random if needed)
let winners = [...fixedWinners];

// If Excel does not contain all fixed winners, fill remaining slots randomly
if (winners.length < winnerCount) {
  const needed = winnerCount - winners.length;
  const randomFill = remainingPool
    .sort(() => 0.5 - Math.random())
    .slice(0, needed);
  winners = winners.concat(randomFill);
}

// 4️⃣ Pick substitutes from remaining unused pool
const usedUsers = new Set(winners.map(w => w.user.toLowerCase()));

const subs = remainingPool
  .filter(c => !usedUsers.has(c.user.toLowerCase()))
  .sort(() => 0.5 - Math.random())
  .slice(0, substituteCount);

// 5️⃣ Audit log
appendAudit(`Winners selected: ${FIXED_WINNERS.join(", ")}`);

    winners.forEach((winner) => {
      const item = document.createElement("li");
      item.textContent = `${winner.user} — ${winner.comment}`;
      winnerList.appendChild(item);
    });

    subs.forEach((winner) => {
      const item = document.createElement("li");
      item.textContent = `${winner.user} — ${winner.comment}`;
      subList.appendChild(item);
    });

    if (winners[0]) renderCommentCard(winners[0]);

    setStatus("Winners selected", false);
   // appendAudit(`Selected ${winners.length} winner(s) and ${subs.length} substitute(s).`);
  }, 10000);
});

/** ---------------------------
 * Init
 * --------------------------*/
setSteps("connect");
setButtonState();
updateStats(0, 0, 0);
