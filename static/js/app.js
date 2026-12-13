const examSelect = document.getElementById("exam");
const resultForm = document.getElementById("resultForm");
const rollInput = document.getElementById("roll");
const searchButton = document.getElementById("searchButton");
const buttonText = document.getElementById("buttonText");

const message = document.getElementById("message");
const resultSection = document.getElementById("resultSection");
const studentInfo = document.getElementById("studentInfo");
const marksBody = document.getElementById("marksBody");
const subjectCount = document.getElementById("subjectCount");


// Theme selection is saved locally in this browser.
const themeToggle = document.getElementById("themeToggle");

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themeToggle.setAttribute(
        "aria-label",
        theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
    );
    themeToggle.title = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";

    try {
        localStorage.setItem("result-portal-theme", theme);
    } catch (_) {
        // The theme still works for this page even if storage is unavailable.
    }
}

themeToggle.addEventListener("click", () => {
    const currentTheme = document.documentElement.dataset.theme || "light";
    applyTheme(currentTheme === "dark" ? "light" : "dark");
});


// Escape text before inserting API data into HTML.
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function numericValue(value) {
    if (value === null || value === undefined || value === "" || value === "--" || value === "-") {
        return null;
    }
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}


// Load examination sessions from Flask.
async function loadSessions() {
    try {
        const response = await fetch("/api/sessions");
        const result = await response.json();

        if (!response.ok || result.status !== "success") {
            throw new Error(result.message || "Could not load sessions.");
        }

        examSelect.innerHTML = '<option value="">Select examination session</option>';
        result.sessions.forEach(session => {
            const option = document.createElement("option");
            option.value = session.value;
            option.textContent = session.name;
            examSelect.appendChild(option);
        });
    } catch (error) {
        examSelect.innerHTML = '<option value="">Sessions unavailable</option>';
        showMessage(error.message, "error");
    }
}


// Display messages.
function showMessage(text, type) {
    message.textContent = text;
    message.className = `message ${type}`;
}


// Clear previous result.
function clearResult() {
    resultSection.classList.add("hidden");
    studentInfo.innerHTML = "";
    marksBody.innerHTML = "";
}


// Display student details.
function displayStudent(student, examSession, board) {
    studentInfo.innerHTML = `
        <div class="student-card-heading">
            <div><span class="section-kicker">STUDENT INFORMATION</span><h3>Candidate profile</h3></div>
            <span class="record-badge"><i></i> Result retrieved</span>
        </div>
        <div class="student-grid">
            <div class="student-info-item"><span class="info-label">Student name</span><span class="info-value">${escapeHTML(student.name || "Not provided")}</span></div>
            <div class="student-info-item"><span class="info-label">Father's name</span><span class="info-value">${escapeHTML(student.father_name || "Not provided")}</span></div>
            <div class="student-info-item"><span class="info-label">Roll number</span><span class="info-value">${escapeHTML(student.roll_number)}</span></div>
            <div class="student-info-item"><span class="info-label">Examination session</span><span class="info-value">${escapeHTML(examSession)}</span></div>
            <div class="student-info-item"><span class="info-label">Board</span><span class="info-value">${escapeHTML(board || "BISE Faisalabad")}</span></div>
        </div>
    `;
}


// Calculate and display only information supported by the returned marks.
function displaySummary(subjects) {
    const validTotals = subjects
        .map(subject => ({ subject: subject.subject, total: numericValue(subject.total), maximum: numericValue(subject.maximum_marks) }))
        .filter(item => item.total !== null);

    const obtained = validTotals.reduce((sum, item) => sum + item.total, 0);
    const maximumItems = subjects.map(subject => numericValue(subject.maximum_marks)).filter(value => value !== null);
    const maximum = maximumItems.length === subjects.length && subjects.length > 0
        ? maximumItems.reduce((sum, value) => sum + value, 0)
        : null;

    document.getElementById("obtainedValue").textContent =
        validTotals.length ? obtained.toLocaleString() : "—";
    document.getElementById("maximumValue").textContent =
        maximum !== null ? maximum.toLocaleString() : "—";
    document.getElementById("subjectValue").textContent = subjects.length.toString();

    const percentageValue = document.getElementById("percentageValue");
    const percentageNote = document.getElementById("percentageNote");

    if (maximum !== null && maximum > 0 && validTotals.length === subjects.length) {
        const percentage = (obtained / maximum) * 100;
        percentageValue.textContent = `${percentage.toFixed(2)}%`;
        percentageNote.textContent = "Calculated from the reported marks";
    } else {
        percentageValue.textContent = "—";
        percentageNote.textContent = "Not enough numeric marks to calculate";
    }

    const ranked = validTotals.filter(item => item.subject);
    if (ranked.length) {
        const highest = ranked.reduce((a, b) => b.total > a.total ? b : a);
        const lowest = ranked.reduce((a, b) => b.total < a.total ? b : a);
        document.getElementById("highestSubject").textContent = highest.subject;
        document.getElementById("highestMarks").textContent = `${highest.total} marks`;
        document.getElementById("lowestSubject").textContent = lowest.subject;
        document.getElementById("lowestMarks").textContent = `${lowest.total} marks`;
    } else {
        document.getElementById("highestSubject").textContent = "Not available";
        document.getElementById("highestMarks").textContent = "No numeric subject totals returned";
        document.getElementById("lowestSubject").textContent = "Not available";
        document.getElementById("lowestMarks").textContent = "No numeric subject totals returned";
    }
}


// Display subject marks and proportional bars.
function displaySubjects(subjects) {
    marksBody.innerHTML = "";

    subjects.forEach((subject, index) => {
        const total = numericValue(subject.total);
        const maximum = numericValue(subject.maximum_marks);
        const percentage = total !== null && maximum !== null && maximum > 0
            ? Math.max(0, Math.min(100, (total / maximum) * 100))
            : null;

        const row = document.createElement("tr");
        row.innerHTML = `
            <td class="row-number">${index + 1}</td>
            <td class="subject-name">${escapeHTML(subject.subject)}</td>
            <td>${escapeHTML(subject.maximum_marks ?? "—")}</td>
            <td>${escapeHTML(subject.part_1 ?? "—")}</td>
            <td>${escapeHTML(subject.part_2 ?? "—")}</td>
            <td class="total-cell">${escapeHTML(subject.total ?? "—")}</td>
            <td class="performance-cell">
                ${percentage === null
                    ? '<span class="not-available">—</span>'
                    : `<div class="performance-track" aria-label="${percentage.toFixed(1)} percent"><span style="width:${percentage.toFixed(1)}%"></span></div><small>${percentage.toFixed(1)}%</small>`}
            </td>
        `;
        marksBody.appendChild(row);
    });

    subjectCount.textContent = `${subjects.length} ${subjects.length === 1 ? "subject" : "subjects"}`;
}


// Submit result request.
resultForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const exam = examSelect.value;
    const roll = rollInput.value.trim();

    clearResult();
    message.classList.add("hidden");

    if (!exam) {
        showMessage("Please select an examination session.", "error");
        examSelect.focus();
        return;
    }

    if (!/^\d{6}$/.test(roll)) {
        showMessage("Please enter a valid 6-digit roll number.", "error");
        rollInput.focus();
        return;
    }

    searchButton.disabled = true;
    buttonText.textContent = "Retrieving result…";

    try {
        const response = await fetch("/api/result", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ exam, roll })
        });

        const result = await response.json();

        if (!response.ok || result.status !== "success") {
            throw new Error(result.message || "Unable to fetch result.");
        }

        const data = result.data;
        if (!data || !data.student || !Array.isArray(data.subjects)) {
            throw new Error("The result response was incomplete. Please try again later.");
        }

        displayStudent(data.student, data.exam_session, data.board);
        displaySummary(data.subjects);
        displaySubjects(data.subjects);

        resultSection.classList.remove("hidden");
        showMessage("Result retrieved successfully.", "success");

        resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
        showMessage(error.message || "Something went wrong. Please try again.", "error");
    } finally {
        searchButton.disabled = false;
        buttonText.textContent = "Search result";
    }
});


// Print the displayed marksheet.
document.getElementById("printButton").addEventListener("click", () => window.print());

document.getElementById("currentYear").textContent = new Date().getFullYear();

// These are placeholders until the developer adds their real contact/profile URLs.
document.querySelectorAll("[data-contact]").forEach(link => {
    link.addEventListener("click", event => {
        if (link.getAttribute("href") === "#") {
            event.preventDefault();
            showMessage("Add your real contact/profile URL to this footer link in index.html.", "error");
        }
    });
});

loadSessions();
