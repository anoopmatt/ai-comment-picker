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

const sampleComments = [
  {
    user: "@lara.creates",
    comment: "Obsessed! @friend1 @friend2",
    tags: ["@friend1", "@friend2"],
    follows: ["@brand1", "@partner"]
  },
  {
    user: "@travelers.joy",
    comment: "Count me in @buddy @pal @mate",
    tags: ["@buddy", "@pal", "@mate"],
    follows: ["@brand1"]
  },
  {
    user: "@coffee.love",
    comment: "Love this giveaway @friend1",
    tags: ["@friend1"],
    follows: ["@brand1", "@partner"]
  },
  {
    user: "@designbysam",
    comment: "Pick me! @a @b @c",
    tags: ["@a", "@b", "@c"],
    follows: ["@brand1", "@partner", "@brand2"]
  },
  {
    user: "@flora.sun",
    comment: "So pretty @friend1 @friend2",
    tags: ["@friend1", "@friend2"],
    follows: ["@brand2", "@partner"]
  },
  {
    user: "@miles.alex",
    comment: "Joining in @bud @pal",
    tags: ["@bud", "@pal"],
    follows: ["@brand1", "@brand2"]
  },
  {
    user: "@the.artclub",
    comment: "Here for it! @friend1 @friend2 @friend3",
    tags: ["@friend1", "@friend2", "@friend3"],
    follows: ["@brand1", "@brand2", "@partner"]
  }
];

let connected = false;
let loadedComments = [];
let animationTimer = null;

const updateStats = (total, eligible, filtered) => {
  commentCount.textContent = total.toString();
  eligibleCount.textContent = eligible.toString();
  filteredCount.textContent = filtered.toString();
  commentCountInline.textContent = total.toString();
  eligibleCountInline.textContent = eligible.toString();
  filteredCountInline.textContent = filtered.toString();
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
    <strong>${comment.user}</strong>
    <span>${comment.comment}</span>
    <div class="comment-meta">
      <span>${comment.tags.length} tag(s)</span>
      <span>${comment.follows.join(", ")}</span>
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

connectButton.addEventListener("click", () => {
  connected = true;
  connectionStatus.textContent = "Connected as @giveaway.host";
  connectionStatus.style.color = "var(--success)";
  setStatus("Ready to load comments", false);
  setSteps("load");
  setButtonState();
});

loadButton.addEventListener("click", () => {
  if (!connected) {
    setStatus("Connect Instagram to load comments", false);
    return;
  }

  setStatus("Loading comments from Instagram...", true);
  clearResults();
  resetAudit();
  progressBar.style.width = "0%";
  setSteps("load");

  setTimeout(() => {
    loadedComments = [...sampleComments];
    updateStats(loadedComments.length, 0, 0);
    commentStream.innerHTML = "<p class=\"placeholder\">Comments loaded. Ready to pick winners.</p>";
    setStatus("Comments loaded", false);
    setButtonState();
    appendAudit(`Loaded ${loadedComments.length} comments from the post.`);
  }, 900);
});

pickButton.addEventListener("click", () => {
  if (loadedComments.length === 0) {
    setStatus("Load comments before selecting winners", false);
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
  const followAccounts = document
    .getElementById("followAccounts")
    .value.split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const uniqueEntries = document.getElementById("uniqueEntries").checked;

  const totalRequested = winnerCount + substituteCount;
  const giveawayName = document.getElementById("giveawayName").value.trim();
  if (giveawayName) {
    appendAudit(`Giveaway "${giveawayName}" started.`);
  }
  appendAudit(
    `Rule check: ${requiredTags} tag(s), ${followAccounts.length || 0} follow requirement(s).`
  );

  setRuleList([
    `Minimum ${requiredTags} tag(s) in comment`,
    uniqueEntries ? "Only one entry per user" : "Multiple entries per user allowed",
    followAccounts.length
      ? `Must follow ${followAccounts.join(", ")}`
      : "No follow requirements"
  ]);

  const eligible = loadedComments.filter((comment) => {
    const hasTags = comment.tags.length >= requiredTags;
    const followsAll = followAccounts.every((account) =>
      comment.follows.includes(account)
    );
    return hasTags && followsAll;
  });

  const uniqueEligible = uniqueEntries
    ? Array.from(
        new Map(eligible.map((comment) => [comment.user, comment])).values()
      )
    : eligible;

  updateStats(
    loadedComments.length,
    uniqueEligible.length,
    loadedComments.length - uniqueEligible.length
  );

  if (uniqueEligible.length === 0) {
    setStatus("No eligible comments found", false);
    appendAudit("No eligible comments met the rule set.");
    return;
  }

  if (totalRequested > uniqueEligible.length) {
    setStatus("Not enough eligible comments for all winner slots", false);
    appendAudit("Requested slots exceed eligible comments. Adjust winner counts.");
    return;
  }

  clearResults();
  setStatus("Animating through eligible comments...", true);

  let index = 0;
  progressBar.style.width = "0%";
  if (animationTimer) {
    clearInterval(animationTimer);
  }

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
    const shuffled = [...uniqueEligible].sort(() => 0.5 - Math.random());
    const winners = shuffled.slice(0, winnerCount);
    const subs = shuffled.slice(winnerCount, winnerCount + substituteCount);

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

    if (winners[0]) {
      renderCommentCard(winners[0]);
    }

    setStatus("Winners selected", false);
    appendAudit(
      `Selected ${winners.length} winner(s) and ${subs.length} substitute(s).`
    );
  }, 2600);
});

setSteps("connect");
setButtonState();
updateStats(0, 0, 0);
