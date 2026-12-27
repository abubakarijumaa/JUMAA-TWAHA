const TOTAL_SEATS = 30;
const EXPIRY_MS = 15 * 60 * 1000; // Dakika 15
const DEFAULT_APPROVER = "NIT Library Approval Desk";
let countdownInterval = null;

// Mfumo wa Reg No: NIT/<KOZI>/<MWAKA>/<NAMBA>  (mfano NIT/BCS/2026/0001)
const REG_NO_REGEX = /^NIT\/[A-Z]{2,6}\/(2026)\/[0-9]{1,6}$/;

const DEFAULT_BOOKS_PRESENT = [
  "Introduction to C Programming",
  "Fundamentals of Mathematics",
  "Digital Electronics Basics",
  "Communication Skills ",
];

function getBooks() {
  const raw = localStorage.getItem("nit_books");
  if (!raw) {
    localStorage.setItem("nit_books", JSON.stringify(DEFAULT_BOOKS_PRESENT));
    return [...DEFAULT_BOOKS_PRESENT];
  }
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...DEFAULT_BOOKS_PRESENT];
  } catch {
    return [...DEFAULT_BOOKS_PRESENT];
  }
}

function saveBooks(books) {
  localStorage.setItem("nit_books", JSON.stringify(books));
}

function getBookings() {
  return JSON.parse(localStorage.getItem("nit_bookings") || "[]");
}

function saveBookings(data) {
  localStorage.setItem("nit_bookings", JSON.stringify(data));
}

function getFeedback() {
  return JSON.parse(localStorage.getItem("nit_feedback") || "[]");
}

function saveFeedback(data) {
  localStorage.setItem("nit_feedback", JSON.stringify(data));
}

function getUsedSeats() {
  const now = Date.now();
  return getBookings()
    .filter(
      (b) =>
        (b.status === "APPROVED" && b.expiresAt > now) ||
        b.status === "CHECKED_IN"
    )
    .reduce((sum, b) => sum + b.seats, 0);
}

function formatTimeLeft(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const sec = String(totalSec % 60).padStart(2, "0");
  return `${min}:${sec}`;
}

function getTodayDate() {
  return new Date().toISOString().split("T")[0];
}

function formatTime(isoOrMs) {
  if (!isoOrMs) return "-";
  return new Date(isoOrMs).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function normalizeRegNo(raw) {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9/]/g, "")
    .slice(0, 24);
}

function normalizeThreeNamesUpper(raw) {
  return raw
    .toUpperCase()
    .replace(/[^A-Z\s]/g, "")
    .replace(/\s+/g, " ")
    .trimStart();
}

function hasThreeNames(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length === 3 && parts.every((p) => p.length >= 2);
}

function normalizePhone0607(raw) {
  let digits = raw.replace(/\D/g, "").slice(0, 10);
  if (digits.length === 1 && digits !== "0") {
    digits = "";
  } else if (digits.length >= 2) {
    const prefix = digits.slice(0, 2);
    if (prefix !== "06" && prefix !== "07") {
      digits = digits[0] === "0" ? "0" : "";
    }
  }
  return digits;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// =======================
// Upande wa Mwanafunzi (index.html)
// =======================
const bookingForm = document.getElementById("bookingForm");
if (bookingForm) {
  const bookingType = document.getElementById("bookingType");
  const groupCountBox = document.getElementById("groupCountBox");
  const seatsLeftEl = document.getElementById("seatsLeft");
  const totalSeatsEl = document.getElementById("totalSeats");
  const spaceAlert = document.getElementById("spaceAlert");
  const ticketBox = document.getElementById("ticketBox");

  const bookSearchInput = document.getElementById("bookSearchInput");
  const bookSearchResults = document.getElementById("bookSearchResults");

  const regNoInput = document.getElementById("regNo");
  const nameInput = document.getElementById("studentName");
  const phoneInput = document.getElementById("phoneNo");

  if (totalSeatsEl) totalSeatsEl.textContent = TOTAL_SEATS;

  if (bookSearchInput && bookSearchResults) {
    bookSearchInput.addEventListener("input", () => {
      const query = bookSearchInput.value.trim().toLowerCase();
      if (!query) {
        bookSearchResults.innerHTML = "";
        bookSearchResults.classList.add("hidden");
        return;
      }

      const books = getBooks();
      const matches = books.filter((b) => b.toLowerCase().includes(query));

      bookSearchResults.classList.remove("hidden");
      if (!matches.length) {
        bookSearchResults.innerHTML = `<li>No matching book found in library.</li>`;
        return;
      }

      bookSearchResults.innerHTML = matches
        .map((book) => `<li>${escapeHtml(book)}</li>`)
        .join("");
    });
  }

  if (regNoInput) {
    regNoInput.addEventListener("input", () => {
      regNoInput.value = normalizeRegNo(regNoInput.value);
    });
  }

  if (nameInput) {
    nameInput.addEventListener("input", () => {
      nameInput.value = normalizeThreeNamesUpper(nameInput.value);
    });
  }

  if (phoneInput) {
    phoneInput.addEventListener("input", () => {
      phoneInput.value = normalizePhone0607(phoneInput.value);
    });
  }

  function refreshSeats() {
    const left = Math.max(0, TOTAL_SEATS - getUsedSeats());
    if (seatsLeftEl) seatsLeftEl.textContent = left;
    if (spaceAlert) spaceAlert.classList.toggle("hidden", left > 0);
  }

  function startCountdown(expiresAt) {
    if (countdownInterval) clearInterval(countdownInterval);
    const timerEl = document.getElementById("countdownTimer");
    if (!timerEl) return;

    function update() {
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        timerEl.textContent = "00:00 (EXPIRED)";
        clearInterval(countdownInterval);
        refreshSeats();
      } else {
        timerEl.textContent = formatTimeLeft(remaining);
      }
    }

    update();
    countdownInterval = setInterval(update, 1000);
  }

  if (bookingType && groupCountBox) {
    bookingType.addEventListener("change", () => {
      groupCountBox.classList.toggle("hidden", bookingType.value !== "group");
    });
  }

  bookingForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const regNo = normalizeRegNo(regNoInput.value.trim());
    const studentName = nameInput.value.trim().replace(/\s+/g, " ");
    const cleanPhone = normalizePhone0607(phoneInput.value.trim());
    const bookName = document.getElementById("bookName")
      ? document.getElementById("bookName").value.trim() || "None"
      : "None";
    const type = bookingType.value;
    const seats =
      type === "group" ? Number(document.getElementById("seatCount").value) : 1;
    const service = document.getElementById("serviceType").value;

    if (!REG_NO_REGEX.test(regNo)) {
      alert(
        "Reg No imekataliwa! Lazima iwe mfumo wa NIT/KOZI/MWAKA/NAMBA, mfano NIT/BCS/2026/0001."
      );
      regNoInput.focus();
      return;
    }

    if (!hasThreeNames(studentName)) {
      alert(
        "Jina limekataliwa! Andika majina matatu kamili kwa HERUFI KUBWA, mfano JUMA ALLY HASSAN."
      );
      nameInput.focus();
      return;
    }

    if (!/^(06|07)\d{8}$/.test(cleanPhone)) {
      alert(
        "Namba ya simu imekataliwa! Lazima ianze na 06 au 07 na iwe tarakimu 10 tu."
      );
      phoneInput.focus();
      return;
    }

    const now = Date.now();
    const existing = getBookings().find(
      (b) =>
        b.regNo === regNo &&
        (b.status === "CHECKED_IN" ||
          (b.status === "APPROVED" && b.expiresAt > now))
    );

    if (existing) {
      alert(
        `Reg No ${regNo} tayari ina tiketi hai (${existing.ticketId} - ${existing.status}).`
      );
      return;
    }

    const left = Math.max(0, TOTAL_SEATS - getUsedSeats());
    const status = seats <= left ? "APPROVED" : "WAITLIST";
    const ticketId = "NIT-" + Math.floor(100000 + Math.random() * 900000);
    const expiresAt = now + EXPIRY_MS;
    const bookingDate = getTodayDate();

    const bookings = getBookings();
    bookings.unshift({
      ticketId,
      regNo,
      studentName,
      phoneNo: cleanPhone,
      bookName,
      bookingDate,
      bookedAt: now,
      approvedAt: status === "APPROVED" ? now : null,
      approvedBy: status === "APPROVED" ? DEFAULT_APPROVER : null,
      checkedInAt: null,
      checkedOutAt: null,
      type,
      seats,
      service,
      status,
      expiresAt,
    });
    saveBookings(bookings);

    refreshSeats();
    ticketBox.classList.remove("hidden");
    ticketBox.innerHTML = `
      <strong>Ticket ID:</strong> ${ticketId}<br/>
      <strong>Reg No:</strong> ${regNo}<br/>
      <strong>Name:</strong> ${escapeHtml(studentName)}<br/>
      <strong>Phone:</strong> ${cleanPhone}<br/>
      <strong>Book:</strong> ${escapeHtml(bookName)} | <strong>Date:</strong> ${bookingDate}<br/>
      <strong>Status:</strong> ${status}<br/>
      <strong>Seats:</strong> ${seats} | <strong>Service:</strong> ${escapeHtml(service)}<br/>
      <strong>Expires in:</strong> <span id="countdownTimer">15:00</span>
    `;
    startCountdown(expiresAt);
  });

  const sendFeedbackBtn = document.getElementById("sendFeedbackBtn");
  if (sendFeedbackBtn) {
    sendFeedbackBtn.addEventListener("click", () => {
      const textEl = document.getElementById("feedbackText");
      const text = textEl ? textEl.value.trim() : "";
      if (!text) return;
      const notes = getFeedback();
      notes.unshift({ text, time: new Date().toLocaleString() });
      saveFeedback(notes);
      textEl.value = "";
      const statusEl = document.getElementById("feedbackStatus");
      if (statusEl) statusEl.textContent = "Feedback saved!";
    });
  }

  refreshSeats();
}

// =======================
// Upande wa Mlinzi / Approval (guard.html)
// =======================
const verifyBtn = document.getElementById("verifyBtn");
const approverBookListEl = document.getElementById("approverBookList");
const uploadBookBtnEl = document.getElementById("uploadBookBtn");

function renderApproverBooks() {
  if (!approverBookListEl) return;
  const books = getBooks();
  if (!books.length) {
    approverBookListEl.innerHTML = "<li>No books uploaded yet.</li>";
    return;
  }

  approverBookListEl.innerHTML = books
    .map(
      (book, idx) =>
        `<li>${escapeHtml(book)} <button type="button" class="secondary delete-book-btn" data-index="${idx}">Delete</button></li>`
    )
    .join("");

  approverBookListEl.querySelectorAll(".delete-book-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const index = Number(btn.getAttribute("data-index"));
      const updated = getBooks().filter((_, i) => i !== index);
      saveBooks(updated);
      renderApproverBooks();
      const bookUploadStatus = document.getElementById("bookUploadStatus");
      if (bookUploadStatus) bookUploadStatus.textContent = "Book removed from catalog.";
    });
  });
}

if (uploadBookBtnEl) {
  uploadBookBtnEl.addEventListener("click", () => {
    const newBookInput = document.getElementById("newBookInput");
    const bookUploadStatus = document.getElementById("bookUploadStatus");
    if (!newBookInput) return;

    const title = newBookInput.value.trim().replace(/\s+/g, " ");
    if (!title) {
      if (bookUploadStatus) bookUploadStatus.textContent = "Andika jina la kitabu kwanza.";
      newBookInput.focus();
      return;
    }

    const books = getBooks();
    if (books.some((b) => b.toLowerCase() === title.toLowerCase())) {
      if (bookUploadStatus) bookUploadStatus.textContent = "Kitabu hiki tayari kipo kwenye orodha.";
      return;
    }

    books.unshift(title);
    saveBooks(books);
    newBookInput.value = "";
    if (bookUploadStatus) {
      bookUploadStatus.textContent = `"${title}" kimeongezwa na sasa kinapatikana kwenye search.`;
    }
    renderApproverBooks();
  });
}

if (verifyBtn) {
  const searchInput = document.getElementById("searchInput");
  const approverInput = document.getElementById("approverName");
  const resultBox = document.getElementById("resultBox");
  const bookingsList = document.getElementById("bookingsList");
  const feedbackList = document.getElementById("feedbackList");

  function getApproverName() {
    const val = approverInput ? approverInput.value.trim() : "";
    return val || DEFAULT_APPROVER;
  }

  function renderFeedback() {
    if (!feedbackList) return;
    const notes = getFeedback();
    feedbackList.innerHTML = notes.length
      ? notes.map((n) => `<li><strong>${escapeHtml(n.time)}</strong> — ${escapeHtml(n.text)}</li>`).join("")
      : "<li>No feedback yet.</li>";
  }

  function renderList() {
    const bookings = getBookings();
    if (bookingsList) {
      bookingsList.innerHTML = bookings.length
        ? bookings
            .map(
              (b) =>
                `<li><strong>${b.ticketId}</strong> — ${b.regNo} (${escapeHtml(b.studentName)}) | Tel: ${b.phoneNo || "-"} | Book: ${escapeHtml(b.bookName || "-")} | Date: ${b.bookingDate || getTodayDate()} | ${b.seats} seat(s) | <b>${b.status}</b> | Approved: ${formatTime(b.approvedAt)} (${escapeHtml(b.approvedBy || "-")})</li>`
            )
            .join("")
        : "<li>No bookings yet.</li>";
    }
    renderFeedback();
  }

  function showVerification() {
    const rawQuery = searchInput.value.trim().toUpperCase();
    const bookings = getBookings();
    const now = Date.now();

    const isTicket = /^NIT-\d{6}$/.test(rawQuery);
    const isReg = REG_NO_REGEX.test(rawQuery);

    resultBox.classList.remove("hidden", "valid", "waitlist", "invalid");

    if (!isTicket && !isReg) {
      resultBox.classList.add("invalid");
      resultBox.textContent =
        "INVALID FORMAT — Tumia Ticket ID (NIT-XXXXXX) au Reg No (NIT/KOZI/MWAKA/NAMBA).";
      return;
    }

    const matches = bookings
      .map((b, index) => ({ b, index }))
      .filter(({ b }) => b.ticketId === rawQuery || b.regNo === rawQuery);

    if (matches.length === 0) {
      resultBox.classList.add("invalid");
      resultBox.textContent = "NOT APPROVED / INVALID — Ticket or Reg No not found.";
      return;
    }

    const activeMatch =
      matches.find(({ b }) => b.status === "CHECKED_IN") ||
      matches.find(({ b }) => b.status === "APPROVED" && b.expiresAt > now) ||
      matches.find(({ b }) => b.status === "WAITLIST") ||
      matches[0];

    const match = activeMatch.b;
    const matchIndex = activeMatch.index;
    const approvalDate = match.bookingDate || getTodayDate();
    const approvalTime = formatTime(match.approvedAt || match.bookedAt);
    const approver = match.approvedBy || getApproverName();

    if (match.status === "CHECKED_IN") {
      resultBox.classList.add("waitlist");
      resultBox.innerHTML = `
        CHECKED IN — ${escapeHtml(match.studentName)} (${match.regNo}) | Tel: ${match.phoneNo || "-"} | Book: ${escapeHtml(match.bookName || "-")} | Date: ${approvalDate}<br/>
        <strong>Approval Info:</strong> Approved at ${approvalTime} by ${escapeHtml(approver)} | Seats: ${match.seats}<br/>
        <button id="checkOutBtn" type="button" class="secondary">Check-Out (Release Seat)</button>
      `;
      document.getElementById("checkOutBtn").addEventListener("click", () => {
        bookings[matchIndex].status = "CHECKED_OUT";
        bookings[matchIndex].checkedOutAt = Date.now();
        saveBookings(bookings);
        resultBox.classList.remove("waitlist", "invalid");
        resultBox.classList.add("valid");
        resultBox.textContent = `CHECKED OUT — ${match.studentName} ametoka, viti (${match.seats}) vimerudi!`;
        renderList();
      });
      return;
    }

    if (match.status === "CHECKED_OUT") {
      resultBox.classList.add("invalid");
      resultBox.textContent = `CHECKED OUT (USED) — Tiketi hii ilishakamilika (${match.studentName}, ${match.regNo}) | Date: ${approvalDate}.`;
      return;
    }

    if (now > match.expiresAt) {
      resultBox.classList.add("invalid");
      resultBox.textContent = `EXPIRED / INVALID — ${match.studentName} (${match.regNo}) | Date: ${approvalDate}`;
      return;
    }

    if (match.status === "APPROVED") {
      const currentApprover = getApproverName();
      resultBox.classList.add("valid");
      resultBox.innerHTML = `
        APPROVED / VALID — ${escapeHtml(match.studentName)} (${match.regNo}) | Tel: ${match.phoneNo || "-"} | Book: ${escapeHtml(match.bookName || "-")}<br/>
        <strong>Approval Info:</strong> Date: ${approvalDate} | Approved Time: ${approvalTime} | Approved By: ${escapeHtml(currentApprover)} | Seats: ${match.seats}<br/>
        <button id="checkInBtn" type="button">Check-In (Mark as USED)</button>
      `;
      document.getElementById("checkInBtn").addEventListener("click", () => {
        bookings[matchIndex].status = "CHECKED_IN";
        bookings[matchIndex].approvedAt = bookings[matchIndex].approvedAt || Date.now();
        bookings[matchIndex].approvedBy = currentApprover;
        bookings[matchIndex].checkedInAt = Date.now();
        saveBookings(bookings);
        resultBox.classList.remove("valid", "invalid");
        resultBox.classList.add("waitlist");
        resultBox.textContent = `CHECKED IN — ${match.studentName} ameingia maktaba (Approved by ${currentApprover} at ${formatTime(bookings[matchIndex].approvedAt)}).`;
        renderList();
      });
      return;
    }

    resultBox.classList.add("waitlist");
    resultBox.innerHTML = `
      WAITLIST — ${escapeHtml(match.studentName)} (${match.regNo}) | Date: ${approvalDate} | Seats: ${match.seats}<br/>
      <button id="approveNowBtn" type="button">Approve Ticket</button>
    `;
    document.getElementById("approveNowBtn").addEventListener("click", () => {
      const nowApprove = Date.now();
      const approverNow = getApproverName();
      bookings[matchIndex].status = "APPROVED";
      bookings[matchIndex].approvedAt = nowApprove;
      bookings[matchIndex].approvedBy = approverNow;
      bookings[matchIndex].expiresAt = nowApprove + EXPIRY_MS;
      saveBookings(bookings);
      showVerification();
      renderList();
    });
  }

  verifyBtn.addEventListener("click", showVerification);

  const resetDemoBtn = document.getElementById("resetDemoBtn");
  if (resetDemoBtn) {
    resetDemoBtn.addEventListener("click", () => {
      localStorage.removeItem("nit_bookings");
      localStorage.removeItem("nit_feedback");
      resultBox.classList.add("hidden");
      renderList();
    });
  }

  renderList();
}


