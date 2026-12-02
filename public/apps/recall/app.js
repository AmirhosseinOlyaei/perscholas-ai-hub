"use strict";

const STORAGE_KEY = "recall-flashcards:v1";
const DAY_MS = 24 * 60 * 60 * 1000;

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

const elements = {
  sidebar: $("#sidebar"),
  sidebarBackdrop: $("#sidebar-backdrop"),
  deckList: $("#deck-list"),
  deckCount: $("#deck-count"),
  headerDeckName: $("#header-deck-name"),
  noDecksView: $("#no-decks-view"),
  workspace: $("#workspace"),
  deckTitle: $("#deck-title"),
  deckSummary: $("#deck-summary"),
  deckCreated: $("#deck-created"),
  search: $("#card-search"),
  searchResults: $("#search-results"),
  statCards: $("#stat-cards"),
  statReviewed: $("#stat-reviewed"),
  statDue: $("#stat-due"),
  studyEmpty: $("#study-empty"),
  studyEmptyCopy: $("#study-empty-copy"),
  studyContent: $("#study-content"),
  studyPosition: $("#study-position"),
  studyCard: $("#study-card"),
  studyCardInner: $("#study-card-inner"),
  studyFrontText: $("#study-front-text"),
  studyBackText: $("#study-back-text"),
  studyFrontFace: $(".study-front"),
  studyBackFace: $(".study-back"),
  studyLive: $("#study-card-live"),
  flipCard: $("#flip-card"),
  previousCard: $("#previous-card"),
  nextCard: $("#next-card"),
  ratingControls: $("#rating-controls"),
  cardList: $("#card-list"),
  cardListEmpty: $("#card-list-empty"),
  cardListEmptyTitle: $("#card-list-empty-title"),
  cardListEmptyCopy: $("#card-list-empty-copy"),
  clearSearch: $("#clear-search"),
  deckDialog: $("#deck-dialog"),
  deckForm: $("#deck-form"),
  deckDialogTitle: $("#deck-dialog-title"),
  deckId: $("#deck-id"),
  deckName: $("#deck-name"),
  deckNameError: $("#deck-name-error"),
  cardDialog: $("#card-dialog"),
  cardForm: $("#card-form"),
  cardDialogTitle: $("#card-dialog-title"),
  cardId: $("#card-id"),
  cardFront: $("#card-front"),
  cardBack: $("#card-back"),
  cardFrontError: $("#card-front-error"),
  cardBackError: $("#card-back-error"),
  confirmDialog: $("#confirm-dialog"),
  confirmForm: $("#confirm-form"),
  confirmTitle: $("#confirm-title"),
  confirmMessage: $("#confirm-message"),
  confirmAction: $("#confirm-action"),
  importFile: $("#import-file"),
  paletteToggle: $("#palette-toggle"),
  paletteIcon: $("#palette-icon"),
  paletteLabel: $("#palette-label"),
  themeToggle: $("#theme-toggle"),
  themeIcon: $("#theme-icon"),
  toastRegion: $("#toast-region"),
};

const systemThemeQuery = globalThis.matchMedia?.("(prefers-color-scheme: dark)");

function systemTheme() {
  return systemThemeQuery?.matches ? "dark" : "light";
}

function defaultThemePreference() {
  return { palette: "neutral", mode: "system" };
}

function normalizeThemePreference(value) {
  if (value === "dark" || value === "light") {
    return { palette: "neutral", mode: value };
  }
  if (!value || typeof value !== "object") return defaultThemePreference();
  return {
    palette: value.palette === "color" ? "color" : "neutral",
    mode: ["system", "light", "dark"].includes(value.mode) ? value.mode : "system",
  };
}

const runtime = {
  search: "",
  searchTimer: null,
  order: [],
  activeIndex: 0,
  flipped: false,
  confirmCallback: null,
  returnFocus: null,
};

function createId(prefix) {
  const value =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${value}`;
}

function createDefaultState() {
  const now = Date.now();
  const deckId = "deck-welcome";
  const cards = [
    {
      id: "card-semantic-html",
      front: "What is semantic HTML?",
      back: "HTML that communicates the meaning and structure of content through elements such as header, nav, main, section, and button.",
      updatedAt: now,
    },
    {
      id: "card-event-delegation",
      front: "Why use event delegation?",
      back: "A single listener on a stable parent can handle events from current and future child elements, avoiding duplicate listeners after rendering.",
      updatedAt: now,
    },
    {
      id: "card-local-storage",
      front: "What kind of values can LocalStorage store?",
      back: "Strings. Structured data must be serialized with JSON.stringify and safely parsed with JSON.parse.",
      updatedAt: now,
    },
    {
      id: "card-aria-live",
      front: "What does aria-live do?",
      back: "It asks assistive technology to announce dynamic content changes without moving keyboard focus.",
      updatedAt: now,
    },
  ];

  return {
    version: 1,
    decks: [{ id: deckId, name: "Web app essentials", createdAt: now }],
    cardsByDeckId: { [deckId]: cards },
    activeDeckId: deckId,
    statsByDeckId: { [deckId]: {} },
    theme: defaultThemePreference(),
  };
}

function normalizeState(value) {
  if (!value || typeof value !== "object" || !Array.isArray(value.decks)) {
    throw new Error("Invalid saved state.");
  }

  const decks = value.decks
    .filter(
      (deck) => deck && typeof deck.id === "string" && typeof deck.name === "string",
    )
    .map((deck) => ({
      id: deck.id,
      name: deck.name.trim().slice(0, 80) || "Untitled deck",
      createdAt: Number.isFinite(deck.createdAt) ? deck.createdAt : Date.now(),
    }));

  const cardsByDeckId = {};
  const statsByDeckId = {};

  for (const deck of decks) {
    const cards = Array.isArray(value.cardsByDeckId?.[deck.id])
      ? value.cardsByDeckId[deck.id]
      : [];
    cardsByDeckId[deck.id] = cards
      .filter(
        (card) =>
          card &&
          typeof card.id === "string" &&
          typeof card.front === "string" &&
          typeof card.back === "string",
      )
      .map((card) => ({
        id: card.id,
        front: card.front.slice(0, 500),
        back: card.back.slice(0, 1000),
        updatedAt: Number.isFinite(card.updatedAt) ? card.updatedAt : Date.now(),
      }));

    const rawStats = value.statsByDeckId?.[deck.id];
    statsByDeckId[deck.id] = rawStats && typeof rawStats === "object" ? rawStats : {};
  }

  const activeDeckId = decks.some((deck) => deck.id === value.activeDeckId)
    ? value.activeDeckId
    : (decks[0]?.id ?? null);

  return {
    version: 1,
    decks,
    cardsByDeckId,
    activeDeckId,
    statsByDeckId,
    theme: normalizeThemePreference(value.theme),
  };
}

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return { state: createDefaultState(), warning: null };

  try {
    return { state: normalizeState(JSON.parse(saved)), warning: null };
  } catch {
    return {
      state: createDefaultState(),
      warning: "Saved data could not be read, so a safe starter deck was loaded.",
    };
  }
}

const loaded = loadState();
let state = loaded.state;

function persistedState() {
  return {
    version: 1,
    decks: state.decks,
    cardsByDeckId: state.cardsByDeckId,
    activeDeckId: state.activeDeckId,
    statsByDeckId: state.statsByDeckId,
    theme: state.theme,
  };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(persistedState()));
    return true;
  } catch {
    showToast("Changes could not be saved in this browser.", "error");
    return false;
  }
}

function activeDeck() {
  return state.decks.find((deck) => deck.id === state.activeDeckId) ?? null;
}

function activeCards() {
  return state.cardsByDeckId[state.activeDeckId] ?? [];
}

function activeStats() {
  if (!state.activeDeckId) return {};
  state.statsByDeckId[state.activeDeckId] ??= {};
  return state.statsByDeckId[state.activeDeckId];
}

function visibleCards() {
  const query = runtime.search.toLocaleLowerCase();
  if (!query) return activeCards();
  return activeCards().filter((card) =>
    `${card.front} ${card.back}`.toLocaleLowerCase().includes(query),
  );
}

function currentCard() {
  ensureStudyOrder();
  const id = runtime.order[runtime.activeIndex];
  return activeCards().find((card) => card.id === id) ?? null;
}

function ensureStudyOrder() {
  const visibleIds = visibleCards().map((card) => card.id);
  const currentIds = new Set(runtime.order);
  const sameCards =
    visibleIds.length === runtime.order.length &&
    visibleIds.every((id) => currentIds.has(id));

  if (!sameCards) {
    const currentId = runtime.order[runtime.activeIndex];
    runtime.order = visibleIds;
    const preservedIndex = runtime.order.indexOf(currentId);
    runtime.activeIndex = preservedIndex >= 0 ? preservedIndex : 0;
    runtime.flipped = false;
  }

  if (runtime.activeIndex >= runtime.order.length) runtime.activeIndex = 0;
}

function resetStudy({ clearSearch = false } = {}) {
  if (clearSearch) {
    runtime.search = "";
    elements.search.value = "";
  }
  runtime.order = [];
  runtime.activeIndex = 0;
  runtime.flipped = false;
}

function resolvedThemeMode() {
  return state.theme.mode === "system" ? systemTheme() : state.theme.mode;
}

function applyTheme() {
  const mode = resolvedThemeMode();
  const isDark = mode === "dark";
  const isNeutral = state.theme.palette === "neutral";
  document.documentElement.dataset.theme = mode;
  document.documentElement.dataset.palette = state.theme.palette;

  elements.paletteToggle.setAttribute(
    "aria-label",
    `Switch to ${isNeutral ? "color" : "neutral"} palette`,
  );
  elements.paletteToggle.setAttribute("aria-pressed", String(!isNeutral));
  elements.paletteIcon.textContent = isNeutral ? "◇" : "◆";
  elements.paletteLabel.textContent = isNeutral ? "Neutral" : "Color";

  const nextMode = isDark ? "light" : "dark";
  const source = state.theme.mode === "system" ? "system" : "saved";
  elements.themeToggle.setAttribute(
    "aria-label",
    `Switch to ${nextMode} theme. Current ${mode} theme uses ${source} preference`,
  );
  elements.themeToggle.setAttribute("aria-pressed", String(isDark));
  elements.themeIcon.textContent = isDark ? "☀" : "☾";
}

function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast${type === "error" ? " toast-error" : ""}`;
  toast.textContent = message;
  elements.toastRegion.append(toast);
  window.setTimeout(() => toast.remove(), 3600);
}

function setSidebar(open) {
  elements.sidebar.classList.toggle("is-open", open);
  elements.sidebarBackdrop.classList.toggle("is-open", open);
  elements.sidebarBackdrop.setAttribute("aria-hidden", String(!open));
}

function renderDecks() {
  elements.deckList.replaceChildren();
  elements.deckCount.textContent = String(state.decks.length);

  for (const deck of state.decks) {
    const button = document.createElement("button");
    button.className = "deck-item";
    button.type = "button";
    button.dataset.deckId = deck.id;
    if (deck.id === state.activeDeckId) button.setAttribute("aria-current", "page");

    const mark = document.createElement("span");
    mark.className = "logo-mark";
    mark.style.width = "2rem";
    mark.style.height = "2rem";
    mark.style.fontSize = "0.75rem";
    mark.textContent = deck.name.slice(0, 1).toLocaleUpperCase();
    mark.setAttribute("aria-hidden", "true");

    const copy = document.createElement("span");
    copy.className = "deck-item-copy";

    const name = document.createElement("span");
    name.className = "deck-item-name";
    name.textContent = deck.name;

    const count = document.createElement("span");
    count.className = "deck-item-count";
    const total = state.cardsByDeckId[deck.id]?.length ?? 0;
    count.textContent = `${total} ${total === 1 ? "card" : "cards"}`;

    copy.append(name, count);
    button.append(mark, copy);
    elements.deckList.append(button);
  }
}

function renderDeckHeader() {
  const deck = activeDeck();
  if (!deck) return;

  const cards = activeCards();
  elements.headerDeckName.textContent = deck.name;
  elements.deckTitle.textContent = deck.name;
  elements.deckSummary.textContent = `${cards.length} ${cards.length === 1 ? "card" : "cards"} · Local-first study deck`;
  elements.deckCreated.textContent = `Created ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(deck.createdAt)}`;
}

function renderStats() {
  const cards = activeCards();
  const stats = activeStats();
  const reviewed = cards.filter((card) => Number(stats[card.id]?.reviews) > 0).length;
  const due = cards.filter(
    (card) => !stats[card.id] || Number(stats[card.id].dueAt) <= Date.now(),
  ).length;
  const percent = cards.length ? Math.round((reviewed / cards.length) * 100) : 0;

  elements.statCards.textContent = String(cards.length);
  elements.statReviewed.textContent = `${percent}%`;
  elements.statDue.textContent = String(due);
}

function formatDue(stat) {
  if (!stat || !stat.reviews) return "New";
  const remaining = Number(stat.dueAt) - Date.now();
  if (remaining <= 0) return "Due now";
  if (remaining < 3_600_000)
    return `Due in ${Math.max(1, Math.ceil(remaining / 60_000))}m`;
  if (remaining < DAY_MS) return `Due in ${Math.ceil(remaining / 3_600_000)}h`;
  return `Due in ${Math.ceil(remaining / DAY_MS)}d`;
}

function renderCardList() {
  const cards = visibleCards();
  const stats = activeStats();
  elements.cardList.replaceChildren();
  elements.searchResults.textContent = runtime.search
    ? `${cards.length} of ${activeCards().length} cards match`
    : `${cards.length} ${cards.length === 1 ? "card" : "cards"}`;

  for (const card of cards) {
    const row = document.createElement("article");
    row.className = "card-row";

    const copy = document.createElement("div");
    copy.className = "card-row-copy";

    const front = document.createElement("p");
    front.className = "card-row-front";
    front.textContent = card.front;

    const back = document.createElement("p");
    back.className = "card-row-back";
    back.textContent = card.back;

    const due = document.createElement("span");
    due.className = "due-label";
    due.textContent = formatDue(stats[card.id]);

    const actions = document.createElement("div");
    actions.className = "card-row-actions";

    const edit = document.createElement("button");
    edit.className = "button button-ghost";
    edit.type = "button";
    edit.dataset.action = "edit";
    edit.dataset.cardId = card.id;
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", `Edit card: ${card.front}`);

    const remove = document.createElement("button");
    remove.className = "button button-destructive-ghost";
    remove.type = "button";
    remove.dataset.action = "delete";
    remove.dataset.cardId = card.id;
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete card: ${card.front}`);

    copy.append(front, back);
    actions.append(edit, remove);
    row.append(copy, due, actions);
    elements.cardList.append(row);
  }

  const totalCards = activeCards().length;
  const showEmpty = cards.length === 0;
  const hasSearch = Boolean(runtime.search);
  elements.cardListEmptyTitle.textContent = totalCards
    ? "No matching cards"
    : "No cards yet";
  elements.cardListEmptyCopy.textContent = totalCards
    ? "Try a different keyword or clear the search."
    : "Add a card to build this deck.";
  elements.clearSearch.classList.toggle("hidden", !hasSearch);
  elements.cardListEmpty.classList.toggle("hidden", !showEmpty);
}

function setFlipped(flipped) {
  runtime.flipped = flipped;
  elements.studyCardInner.classList.toggle("is-flipped", flipped);
  elements.studyFrontFace.setAttribute("aria-hidden", String(flipped));
  elements.studyBackFace.setAttribute("aria-hidden", String(!flipped));
  elements.flipCard.textContent = flipped ? "Question" : "Flip";
  elements.studyCard.setAttribute(
    "aria-label",
    flipped ? "Show question" : "Show answer",
  );

  const card = currentCard();
  if (card) {
    elements.studyLive.textContent = flipped
      ? `Answer: ${card.back}`
      : `Question: ${card.front}`;
  }

  elements.ratingControls.classList.toggle("hidden", !flipped);
  elements.ratingControls.classList.toggle("flex", flipped);
}

function renderStudy() {
  ensureStudyOrder();
  const card = currentCard();
  const hasCard = Boolean(card);

  elements.studyEmpty.classList.toggle("hidden", hasCard);
  elements.studyContent.classList.toggle("hidden", !hasCard);

  if (!card) {
    elements.studyPosition.textContent = runtime.search ? "No matches" : "No cards";
    elements.studyEmptyCopy.textContent = runtime.search
      ? "No cards match this search. Clear it to return to the full deck."
      : "Add your first card to begin studying.";
    return;
  }

  elements.studyPosition.textContent = `Card ${runtime.activeIndex + 1} of ${runtime.order.length}`;
  elements.studyFrontText.textContent = card.front;
  elements.studyBackText.textContent = card.back;
  elements.previousCard.disabled = runtime.order.length < 2;
  elements.nextCard.disabled = runtime.order.length < 2;
  setFlipped(runtime.flipped);
}

function render() {
  const hasDeck = Boolean(activeDeck());
  elements.noDecksView.classList.toggle("hidden", hasDeck);
  elements.workspace.classList.toggle("hidden", !hasDeck);

  renderDecks();

  if (!hasDeck) {
    elements.headerDeckName.textContent = "No active deck";
    return;
  }

  renderDeckHeader();
  renderStats();
  renderCardList();
  renderStudy();
}

function selectDeck(deckId) {
  if (!state.decks.some((deck) => deck.id === deckId)) return;
  state.activeDeckId = deckId;
  resetStudy({ clearSearch: true });
  saveState();
  render();
  setSidebar(false);
}

function openDialog(dialog, focusTarget, trigger = document.activeElement) {
  runtime.returnFocus = trigger instanceof HTMLElement ? trigger : null;
  dialog.showModal();
  window.setTimeout(() => focusTarget?.focus(), 0);
}

function closeDialog(dialog) {
  if (dialog.open) dialog.close();
}

function openDeckDialog(deck = null, trigger = document.activeElement) {
  elements.deckForm.reset();
  elements.deckId.value = deck?.id ?? "";
  elements.deckName.value = deck?.name ?? "";
  elements.deckDialogTitle.textContent = deck ? "Rename deck" : "Create a deck";
  $("#save-deck").textContent = deck ? "Save changes" : "Create deck";
  setFieldError(elements.deckName, elements.deckNameError, false);
  openDialog(elements.deckDialog, elements.deckName, trigger);
}

function openCardDialog(card = null, trigger = document.activeElement) {
  if (!activeDeck()) return;
  elements.cardForm.reset();
  elements.cardId.value = card?.id ?? "";
  elements.cardFront.value = card?.front ?? "";
  elements.cardBack.value = card?.back ?? "";
  elements.cardDialogTitle.textContent = card ? "Edit card" : "Add a card";
  $("#save-card").textContent = card ? "Save changes" : "Add card";
  setFieldError(elements.cardFront, elements.cardFrontError, false);
  setFieldError(elements.cardBack, elements.cardBackError, false);
  openDialog(elements.cardDialog, elements.cardFront, trigger);
}

function setFieldError(input, error, show) {
  input.setAttribute("aria-invalid", String(show));
  error.classList.toggle("hidden", !show);
}

function askForConfirmation({
  title,
  message,
  actionLabel = "Delete",
  onConfirm,
  trigger,
}) {
  elements.confirmTitle.textContent = title;
  elements.confirmMessage.textContent = message;
  elements.confirmAction.textContent = actionLabel;
  runtime.confirmCallback = onConfirm;
  openDialog(elements.confirmDialog, elements.confirmAction, trigger);
}

function flipCurrent() {
  if (!currentCard()) return;
  setFlipped(!runtime.flipped);
}

function navigateCards(direction) {
  ensureStudyOrder();
  if (runtime.order.length < 2) return;
  runtime.activeIndex =
    (runtime.activeIndex + direction + runtime.order.length) % runtime.order.length;
  runtime.flipped = false;
  renderStudy();
}

function shuffleCards() {
  ensureStudyOrder();
  for (let index = runtime.order.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [runtime.order[index], runtime.order[randomIndex]] = [
      runtime.order[randomIndex],
      runtime.order[index],
    ];
  }
  runtime.activeIndex = 0;
  runtime.flipped = false;
  renderStudy();
  showToast(
    runtime.order.length > 1 ? "Study order shuffled." : "Add more cards to shuffle.",
  );
}

function deleteDeck(deckId, trigger) {
  const deck = state.decks.find((item) => item.id === deckId);
  if (!deck) return;
  askForConfirmation({
    title: "Delete this deck?",
    message: `“${deck.name}” and all of its cards and study progress will be permanently removed.`,
    actionLabel: "Delete deck",
    trigger,
    onConfirm: () => {
      state.decks = state.decks.filter((item) => item.id !== deckId);
      delete state.cardsByDeckId[deckId];
      delete state.statsByDeckId[deckId];
      state.activeDeckId = state.decks[0]?.id ?? null;
      resetStudy({ clearSearch: true });
      saveState();
      render();
      showToast("Deck deleted.");
    },
  });
}

function deleteCard(cardId, trigger) {
  const card = activeCards().find((item) => item.id === cardId);
  if (!card) return;
  askForConfirmation({
    title: "Delete this card?",
    message: `“${card.front}” and its study progress will be permanently removed.`,
    actionLabel: "Delete card",
    trigger,
    onConfirm: () => {
      state.cardsByDeckId[state.activeDeckId] = activeCards().filter(
        (item) => item.id !== cardId,
      );
      delete activeStats()[cardId];
      resetStudy();
      saveState();
      render();
      showToast("Card deleted.");
    },
  });
}

function rateCurrentCard(rating) {
  const card = currentCard();
  if (!card) return;

  const stats = activeStats();
  const previous = stats[card.id] ?? { intervalDays: 0, streak: 0, reviews: 0 };
  let intervalDays;
  let streak;

  if (rating === "again") {
    intervalDays = 10 / (60 * 24);
    streak = 0;
  } else if (rating === "easy") {
    intervalDays = previous.reviews ? Math.max(4, previous.intervalDays * 3.2) : 4;
    streak = previous.streak + 1;
  } else {
    intervalDays = previous.reviews ? Math.max(1, previous.intervalDays * 2.2) : 1;
    streak = previous.streak + 1;
  }

  stats[card.id] = {
    intervalDays,
    dueAt: Date.now() + intervalDays * DAY_MS,
    streak,
    reviews: previous.reviews + 1,
    lastRating: rating,
    lastReviewedAt: Date.now(),
  };

  saveState();
  renderStats();
  renderCardList();
  if (runtime.order.length > 1) navigateCards(1);
  else setFlipped(false);
  showToast(`Marked ${rating}.`);
}

function exportActiveDeck() {
  const deck = activeDeck();
  if (!deck) return;

  const payload = {
    format: "recall-deck",
    version: 1,
    exportedAt: new Date().toISOString(),
    deck: { name: deck.name, createdAt: deck.createdAt },
    cards: activeCards(),
    stats: activeStats(),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${
    deck.name
      .toLocaleLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "deck"
  }.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("Deck exported.");
}

async function importDeck(file) {
  if (!file) return;

  try {
    const payload = JSON.parse(await file.text());
    if (
      !payload ||
      typeof payload.deck?.name !== "string" ||
      !Array.isArray(payload.cards)
    ) {
      throw new Error("This file is not a Recall deck export.");
    }

    const deckId = createId("deck");
    const idMap = new Map();
    const cards = payload.cards
      .filter(
        (card) =>
          card && typeof card.front === "string" && typeof card.back === "string",
      )
      .map((card) => {
        const id = createId("card");
        idMap.set(card.id, id);
        return {
          id,
          front: card.front.trim().slice(0, 500),
          back: card.back.trim().slice(0, 1000),
          updatedAt: Date.now(),
        };
      })
      .filter((card) => card.front && card.back);

    const importedStats = {};
    if (payload.stats && typeof payload.stats === "object") {
      for (const [oldId, stat] of Object.entries(payload.stats)) {
        const newId = idMap.get(oldId);
        if (newId && stat && typeof stat === "object") importedStats[newId] = stat;
      }
    }

    state.decks.push({
      id: deckId,
      name: payload.deck.name.trim().slice(0, 80) || "Imported deck",
      createdAt: Date.now(),
    });
    state.cardsByDeckId[deckId] = cards;
    state.statsByDeckId[deckId] = importedStats;
    state.activeDeckId = deckId;
    resetStudy({ clearSearch: true });
    saveState();
    render();
    showToast(`Imported ${cards.length} ${cards.length === 1 ? "card" : "cards"}.`);
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : "The deck could not be imported.",
      "error",
    );
  } finally {
    elements.importFile.value = "";
  }
}

function bindEvents() {
  $("#open-sidebar").addEventListener("click", () => setSidebar(true));
  $("#close-sidebar").addEventListener("click", () => setSidebar(false));
  elements.sidebarBackdrop.addEventListener("click", () => setSidebar(false));

  elements.deckList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-deck-id]");
    if (button) selectDeck(button.dataset.deckId);
  });

  ["#new-deck-sidebar", "#new-deck-header", "#empty-new-deck"].forEach((selector) => {
    $(selector).addEventListener("click", (event) =>
      openDeckDialog(null, event.currentTarget),
    );
  });

  ["#new-card", "#list-new-card", "#study-new-card"].forEach((selector) => {
    $(selector).addEventListener("click", (event) =>
      openCardDialog(null, event.currentTarget),
    );
  });

  $("#rename-deck").addEventListener("click", (event) =>
    openDeckDialog(activeDeck(), event.currentTarget),
  );
  $("#delete-deck").addEventListener("click", (event) =>
    deleteDeck(state.activeDeckId, event.currentTarget),
  );
  $("#shuffle-cards").addEventListener("click", shuffleCards);
  elements.studyCard.addEventListener("click", flipCurrent);
  elements.flipCard.addEventListener("click", flipCurrent);
  elements.previousCard.addEventListener("click", () => navigateCards(-1));
  elements.nextCard.addEventListener("click", () => navigateCards(1));

  elements.ratingControls.addEventListener("click", (event) => {
    const button = event.target.closest("[data-rating]");
    if (button) rateCurrentCard(button.dataset.rating);
  });

  elements.search.addEventListener("input", () => {
    window.clearTimeout(runtime.searchTimer);
    runtime.searchTimer = window.setTimeout(() => {
      runtime.search = elements.search.value.trim();
      resetStudy();
      renderCardList();
      renderStudy();
    }, 300);
  });

  $("#clear-search").addEventListener("click", () => {
    elements.search.value = "";
    runtime.search = "";
    resetStudy();
    renderCardList();
    renderStudy();
    elements.search.focus();
  });

  elements.cardList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action][data-card-id]");
    if (!button) return;
    const card = activeCards().find((item) => item.id === button.dataset.cardId);
    if (button.dataset.action === "edit") openCardDialog(card, button);
    if (button.dataset.action === "delete") deleteCard(button.dataset.cardId, button);
  });

  elements.deckForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = elements.deckName.value.trim();
    const invalid = !name;
    setFieldError(elements.deckName, elements.deckNameError, invalid);
    if (invalid) {
      elements.deckName.focus();
      return;
    }

    const id = elements.deckId.value;
    if (id) {
      const deck = state.decks.find((item) => item.id === id);
      if (deck) deck.name = name;
      showToast("Deck renamed.");
    } else {
      const deckId = createId("deck");
      state.decks.push({ id: deckId, name, createdAt: Date.now() });
      state.cardsByDeckId[deckId] = [];
      state.statsByDeckId[deckId] = {};
      state.activeDeckId = deckId;
      resetStudy({ clearSearch: true });
      showToast("Deck created.");
    }

    saveState();
    closeDialog(elements.deckDialog);
    render();
  });

  elements.cardForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const front = elements.cardFront.value.trim();
    const back = elements.cardBack.value.trim();
    setFieldError(elements.cardFront, elements.cardFrontError, !front);
    setFieldError(elements.cardBack, elements.cardBackError, !back);
    if (!front || !back) {
      (!front ? elements.cardFront : elements.cardBack).focus();
      return;
    }

    const id = elements.cardId.value;
    if (id) {
      const card = activeCards().find((item) => item.id === id);
      if (card) Object.assign(card, { front, back, updatedAt: Date.now() });
      showToast("Card updated.");
    } else {
      activeCards().push({ id: createId("card"), front, back, updatedAt: Date.now() });
      showToast("Card added.");
    }

    resetStudy();
    saveState();
    closeDialog(elements.cardDialog);
    render();
  });

  elements.confirmForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const callback = runtime.confirmCallback;
    runtime.confirmCallback = null;
    closeDialog(elements.confirmDialog);
    callback?.();
  });

  $$("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => closeDialog(button.closest("dialog")));
  });

  $$("dialog").forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closeDialog(dialog);
    });
    dialog.addEventListener("close", () => {
      runtime.returnFocus?.focus();
      runtime.returnFocus = null;
    });
  });

  ["#export-deck", "#mobile-export"].forEach((selector) =>
    $(selector).addEventListener("click", exportActiveDeck),
  );
  ["#import-deck", "#mobile-import"].forEach((selector) => {
    $(selector).addEventListener("click", () => elements.importFile.click());
  });
  elements.importFile.addEventListener("change", () =>
    importDeck(elements.importFile.files?.[0]),
  );

  elements.paletteToggle.addEventListener("click", () => {
    state.theme.palette = state.theme.palette === "neutral" ? "color" : "neutral";
    applyTheme();
    saveState();
    showToast(`${state.theme.palette === "neutral" ? "Neutral" : "Color"} palette enabled.`);
  });

  elements.themeToggle.addEventListener("click", () => {
    state.theme.mode = resolvedThemeMode() === "dark" ? "light" : "dark";
    applyTheme();
    saveState();
    showToast(`${state.theme.mode === "dark" ? "Dark" : "Light"} theme enabled.`);
  });

  systemThemeQuery?.addEventListener?.("change", () => {
    if (state.theme.mode === "system") applyTheme();
  });

  document.addEventListener("keydown", (event) => {
    const dialogOpen = $$("dialog").some((dialog) => dialog.open);
    const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(
      document.activeElement?.tagName,
    );
    const interactiveElement = document.activeElement?.closest?.(
      "button, a, input, textarea, select, [contenteditable]",
    );
    if (dialogOpen || typing) return;

    if (event.key === " " && currentCard()) {
      if (interactiveElement) return;
      event.preventDefault();
      flipCurrent();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      navigateCards(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      navigateCards(1);
    } else if (event.key === "Escape") {
      setSidebar(false);
    }
  });
}

applyTheme();
bindEvents();
render();
if (loaded.warning) showToast(loaded.warning, "error");
