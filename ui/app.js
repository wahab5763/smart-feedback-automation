// Single webhook URL setting: switch between Production URL (published) and Test URL (when clicking Execute in n8n)
const WEBHOOK_URL = "http://localhost:5678/webhook/feedback";
// const WEBHOOK_URL = "http://localhost:5678/webhook-test/feedback";

const form = document.getElementById("feedback-form");
const nameInput = document.getElementById("name");
const emailInput = document.getElementById("email");
const messageInput = document.getElementById("message");
const submitBtn = document.getElementById("submit-btn");
const clearBtn = document.getElementById("clear-btn");
const btnSpinner = document.getElementById("btn-spinner");
const btnText = document.getElementById("btn-text");
const loadingBanner = document.getElementById("loading-banner");
const errorBanner = document.getElementById("error-banner");
const errorMessageEl = document.getElementById("error-message");
const resultCard = document.getElementById("result-card");
const badgeSentiment = document.getElementById("badge-sentiment");
const badgeCategory = document.getElementById("badge-category");
const badgeUrgency = document.getElementById("badge-urgency");
const resultSummary = document.getElementById("result-summary");
const urgentNote = document.getElementById("urgent-note");

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  clearBtn.disabled = isLoading;
  btnSpinner.classList.toggle("hidden", !isLoading);
  btnText.textContent = isLoading ? "Sorting..." : "Submit Feedback";
  loadingBanner.classList.toggle("hidden", !isLoading);
}

function showError(message) {
  resultCard.classList.add("hidden");
  errorMessageEl.textContent = message;
  errorBanner.classList.remove("hidden");
}

function hideMessages() {
  errorBanner.classList.add("hidden");
  resultCard.classList.add("hidden");
}

function applyBadge(el, value, prefix) {
  const normalized = String(value || "unknown").trim().toLowerCase();
  el.textContent = normalized;
  el.className = "badge";
  if (prefix) {
    el.classList.add(`badge-${normalized}`);
  } else {
    el.classList.add("badge-category");
  }
}

function showResult(data) {
  errorBanner.classList.add("hidden");
  applyBadge(badgeSentiment, data.sentiment, true);
  applyBadge(badgeCategory, data.category, false);
  applyBadge(badgeUrgency, data.urgency, true);
  resultSummary.textContent = data.summary || "No summary returned.";

  const isHighUrgency = String(data.urgency || "").trim().toLowerCase() === "high";
  urgentNote.classList.toggle("hidden", !isHighUrgency);
  resultCard.classList.remove("hidden");
}

clearBtn.addEventListener("click", () => {
  form.reset();
  hideMessages();
  nameInput.focus();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  const message = messageInput.value.trim();

  if (!name || !email || !message) {
    showError("Please fill in your name, email address, and feedback message before submitting.");
    return;
  }

  hideMessages();
  setLoading(true);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45000);

  try {
    const response = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, message }),
      signal: controller.signal,
    });

    const rawText = await response.text();
    let payload = {};
    try {
      payload = rawText ? JSON.parse(rawText) : {};
    } catch {
      payload = {};
    }

    if (!response.ok) {
      const serverMsg =
        payload.error ||
        payload.message ||
        `Workflow returned status ${response.status}. Please try again.`;
      showError(serverMsg);
      return;
    }

    if (payload.error) {
      showError(payload.error);
      return;
    }

    showResult(payload);
  } catch (err) {
    if (err && err.name === "AbortError") {
      showError("The request timed out while waiting for n8n. Please check your workflow and try again.");
    } else {
      showError(
        `Could not connect to n8n (${WEBHOOK_URL}). Make sure Docker/n8n is running and the workflow is published (or Execute is clicked for the test URL).`
      );
    }
  } finally {
    clearTimeout(timeoutId);
    setLoading(false);
  }
});
