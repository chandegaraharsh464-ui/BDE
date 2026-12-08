/* =========================================
   BDE ROUTE PLANNER
   MAIN APPLICATION
========================================= */

document.addEventListener("DOMContentLoaded", () => {
  initializeApp();
});

/* APPLICATION INITIALIZATION */

function initializeApp() {
  showTodayDate();
  setupNavigation();
  setupBusinessModal();
  setupBusinessForm();
  setupBusinessImport();
  setupBusinessFilters();
  setupRoutePlanner();
  setupSchedule();
  setupReports();

  renderDashboard();
  renderBusinesses();
  renderReports();

  document.getElementById("schedule-date").value =
    new Date().toISOString().slice(0, 10);
}

/* DATE */

function showTodayDate() {
  const element = document.getElementById("today-date");

  if (element) {
    element.textContent = new Date().toLocaleDateString(
      "en-IN",
      {
        day: "numeric",
        month: "short",
        year: "numeric"
      }
    );
  }
}

/* NAVIGATION */

function setupNavigation() {
  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      showPage(button.dataset.page);
    });
  });
}

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  document.querySelectorAll(".nav-link").forEach(button => {
    button.classList.remove("active");
  });

  const page = document.getElementById(pageId);

  if (!page) return;

  page.classList.add("active");

  const navButton = document.querySelector(
    `.nav-link[data-page="${pageId}"]`
  );

  if (navButton) {
    navButton.classList.add("active");
  }

  const titles = {
    dashboard: "Dashboard",
    businesses: "Businesses",
    routes: "Route Planner",
    schedule: "Schedule",
    reports: "Reports"
  };

  document.getElementById("page-title").textContent =
    titles[pageId] || "BDE Planner";

  if (pageId === "routes") {
    setTimeout(() => {
      initializeRouteMap()?.invalidateSize();
    }, 150);
  }

  if (pageId === "dashboard") {
    renderDashboard();
  }

  if (pageId === "reports") {
    renderReports();
  }
}

/* BUSINESS MODAL */

function setupBusinessModal() {
  const modal = document.getElementById("business-modal");

  document.getElementById("add-business-btn")
    .addEventListener("click", () => {
      openBusinessModal();
    });

  document.getElementById("close-modal")
    .addEventListener("click", closeBusinessModal);

  modal.addEventListener("click", event => {
    if (event.target === modal) {
      closeBusinessModal();
    }
  });
}

function openBusinessModal(business = null) {
  const form = document.getElementById("business-form");

  form.reset();

  document.getElementById("business-id").value =
    business?.id || "";

  document.getElementById("modal-title").textContent =
    business ? "Edit Business" : "Add Business";

  if (business) {
    document.getElementById("business-name").value =
      business.name || "";

    document.getElementById("business-category").value =
      business.category || "Salon";

    document.getElementById("contact-person").value =
      business.contactPerson || "";

    document.getElementById("business-phone").value =
      business.phone || "";

    document.getElementById("business-address").value =
      business.address || "";

    document.getElementById("business-area").value =
      business.area || "";

    document.getElementById("business-city").value =
      business.city || "";

    document.getElementById("business-lat").value =
      business.latitude || "";

    document.getElementById("business-lng").value =
      business.longitude || "";

    document.getElementById("business-priority").value =
      business.priority || "Normal";

    document.getElementById("business-status").value =
      business.status || "Not Visited";

    document.getElementById("followup-date").value =
      business.followupDate || "";

    document.getElementById("business-notes").value =
      business.notes || "";
  }

  document.getElementById("business-modal").classList.add("show");
}

function closeBusinessModal() {
  document.getElementById("business-modal").classList.remove("show");
}

/* BUSINESS FORM */

function setupBusinessForm() {
  document.getElementById("business-form")
    .addEventListener("submit", event => {
      event.preventDefault();

      const id = document.getElementById("business-id").value;

      const business = {
        name: document.getElementById("business-name").value.trim(),
        category: document.getElementById("business-category").value,
        contactPerson: document.getElementById("contact-person").value.trim(),
        phone: document.getElementById("business-phone").value.trim(),
        address: document.getElementById("business-address").value.trim(),
        area: document.getElementById("business-area").value.trim(),
        city: document.getElementById("business-city").value.trim(),
        latitude: document.getElementById("business-lat").value,
        longitude: document.getElementById("business-lng").value,
        priority: document.getElementById("business-priority").value,
        status: document.getElementById("business-status").value,
        followupDate: document.getElementById("followup-date").value,
        notes: document.getElementById("business-notes").value.trim()
      };

      const result = id
        ? updateBusiness(id, business)
        : addBusiness(business);

      if (!result.success) {
        alert(result.message);
        return;
      }

      closeBusinessModal();

      renderDashboard();
      renderBusinesses();
      renderReports();

      alert(id ? "Business updated." : "Business added.");
    });
}

/* RENDER BUSINESS TABLE */

function renderBusinesses() {
  const tbody = document.getElementById("business-table");

  const search = normalizeText(
    document.getElementById("business-search").value
  );

  const category =
    document.getElementById("category-filter").value;

  const status =
    document.getElementById("status-filter").value;

  const businesses = getBusinesses().filter(business => {
    const searchText = normalizeText([
      business.name,
      business.phone,
      business.area,
      business.city,
      business.address
    ].join(" "));

    return (
      (!search || searchText.includes(search)) &&
      (!category || business.category === category) &&
      (!status || business.status === status)
    );
  });

  if (!businesses.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">
          No matching businesses found.
        </td>
      </tr>
    `;

    return;
  }

  tbody.innerHTML = businesses.map(business => `
    <tr>
      <td>
        <strong>${escapeHTML(business.name)}</strong>
        <br>
        <small>${escapeHTML(business.city || "")}</small>
      </td>

      <td>${escapeHTML(business.category)}</td>

      <td>${escapeHTML(business.area || "-")}</td>

      <td>${escapeHTML(business.phone || "-")}</td>

      <td>${escapeHTML(business.priority)}</td>

      <td>
        <span class="status ${statusClass(business.status)}">
          ${escapeHTML(business.status)}
        </span>
      </td>

      <td>
        <button
          class="table-action"
          data-edit="${business.id}"
        >Edit</button>

        <button
          class="table-action delete-action"
          data-delete="${business.id}"
        >Delete</button>
      </td>
    </tr>
  `).join("");

  tbody.querySelectorAll("[data-edit]").forEach(button => {
    button.addEventListener("click", () => {
      const business = getBusinessById(button.dataset.edit);

      if (business) openBusinessModal(business);
    });
  });

  tbody.querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", () => {
      const id = button.dataset.delete;

      if (!confirm("Delete this business permanently?")) return;

      deleteBusiness(id);

      renderBusinesses();
      renderDashboard();
      renderReports();
    });
  });
}

function statusClass(status) {
  return normalizeText(status).replace(/\s+/g, "-");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return entities[character];
  });
}

/* BUSINESS FILTERS */

function setupBusinessFilters() {
  document.getElementById("business-search")
    .addEventListener("input", renderBusinesses);

  document.getElementById("category-filter")
    .addEventListener("change", renderBusinesses);

  document.getElementById("status-filter")
    .addEventListener("change", renderBusinesses);

  document.getElementById("export-btn")
    .addEventListener("click", exportBusinessesCSV);
}

/* IMPORT FILE */

function setupBusinessImport() {
  document.getElementById("import-file")
    .addEventListener("change", async event => {
      const file = event.target.files[0];

      if (!file) return;

      try {
        const result = await importBusinessFile(file);

        let message =
          `Import complete!\nTotal rows: ${result.totalRows ?? (result.imported + result.duplicates + result.invalid)}\nImported: ${result.imported}\nDuplicates skipped: ${result.duplicates}\nInvalid rows: ${result.invalid}`;

        if (result.invalidRows?.length) {
          message += "\n\nFirst invalid rows:\n" +
            result.invalidRows.slice(0, 8).map(item =>
              `Row ${item.row}: ${item.reason}`
            ).join("\n");
        }

        if (result.imported === 0 && result.invalid > 0) {
          message += "\n\nCheck that your first row contains a heading such as Business Name, Salon Name, Clinic Name or Name.";
        }

        alert(message);

        renderBusinesses();
        renderDashboard();
        renderReports();

      } catch (error) {
        alert("Import failed: " + error.message);
      }

      event.target.value = "";
    });
}

/* DASHBOARD */

function renderDashboard() {
  const businesses = getBusinesses();

  const visited = businesses.filter(item =>
    item.status === "Visited"
  ).length;

  const followups = businesses.filter(item =>
    item.status === "Follow-up"
  ).length;

  const onboarded = businesses.filter(item =>
    item.status === "Onboarded"
  ).length;

  document.getElementById("total-businesses").textContent =
    businesses.length;

  document.getElementById("visited-businesses").textContent =
    visited;

  document.getElementById("followup-businesses").textContent =
    followups;

  document.getElementById("onboarded-businesses").textContent =
    onboarded;

  renderTodayVisits();
}

/* TODAY'S VISITS */

function renderTodayVisits() {
  const container = document.getElementById("today-visits");

  const visits = getDailyPlan();

  const completed = visits.filter(item =>
    item.completed
  ).length;

  document.getElementById("today-progress").textContent =
    `${completed} / ${visits.length} completed`;

  if (!visits.length) {
    container.innerHTML =
      '<p class="empty-state">No visits planned yet.</p>';

    return;
  }

  container.innerHTML = visits.map(item => `
    <div class="schedule-item">
      <div>
        <strong>${escapeHTML(item.name)}</strong>
        <small>${escapeHTML(item.area || "")}</small>
      </div>

      <label>
        <input
          type="checkbox"
          data-visit-complete="${item.id}"
          ${item.completed ? "checked" : ""}
          style="width:auto"
        >
        Completed
      </label>
    </div>
  `).join("");

  container.querySelectorAll("[data-visit-complete]")
    .forEach(checkbox => {
      checkbox.addEventListener("change", () => {
        updateVisitCompletion(
          checkbox.dataset.visitComplete,
          checkbox.checked
        );
      });
    });
}

/* DAILY PLAN STORAGE */

const DAILY_PLAN_KEY = "bde_route_planner_daily_plan";

function getDailyPlan() {
  try {
    const stored = JSON.parse(
      localStorage.getItem(DAILY_PLAN_KEY)
    ) || {};

    return stored[getSelectedDate()] || [];
  } catch (error) {
    return [];
  }
}

function saveDailyPlan(visits) {
  try {
    const stored = JSON.parse(
      localStorage.getItem(DAILY_PLAN_KEY)
    ) || {};

    stored[getSelectedDate()] = visits;

    localStorage.setItem(
      DAILY_PLAN_KEY,
      JSON.stringify(stored)
    );

    return true;
  } catch (error) {
    alert("Unable to save your schedule. Export your data backup.");
    return false;
  }
}

function getSelectedDate() {
  return document.getElementById("schedule-date").value ||
    new Date().toISOString().slice(0, 10);
}

function updateVisitCompletion(id, completed) {
  const visits = getDailyPlan();

  const updated = visits.map(item =>
    item.id === id
      ? { ...item, completed }
      : item
  );

  if (!saveDailyPlan(updated)) return;

  renderTodayVisits();
}

/* ROUTE PLANNER */

function setupRoutePlanner() {
  document.getElementById("generate-route")
    .addEventListener("click", planDailyRoute);
}

/* DAILY SCHEDULE */

function setupSchedule() {
  document.getElementById("generate-schedule")
    .addEventListener("click", createDailySchedule);
}

function createDailySchedule() {
  const route = currentRoute;

  const workingHours = Number(
    document.getElementById("working-hours").value
  );

  const visitDuration = Number(
    document.getElementById("visit-duration").value
  );

  if (!route.length) {
    alert("Generate your route first.");
    return;
  }

  if (
    !Number.isFinite(workingHours) ||
    workingHours <= 0 ||
    !Number.isFinite(visitDuration) ||
    visitDuration <= 0
  ) {
    alert("Enter valid working hours and visit duration.");
    return;
  }

  const totalMinutes = workingHours * 60;

  // Initial planning allowance:
  // 60 minutes for breaks and other flexible time.
  const availableMinutes = totalMinutes - 60;

  const capacity = Math.floor(
    availableMinutes / visitDuration
  );

  const selectedVisits = route.slice(
    0,
    Math.max(0, capacity)
  );

  const visits = selectedVisits.map(business => ({
    id: business.id,
    name: business.name,
    area: business.area,
    completed: false
  }));

  if (!saveDailyPlan(visits)) return;

  const result = document.getElementById("schedule-result");

  let currentMinutes = 9 * 60;

  result.innerHTML = `
    <h3>Today's Visit Schedule</h3>
    <p>${visits.length} visits planned</p>
    <p>${visitDuration} minutes per visit</p>
    <p>60 minutes reserved for breaks and flexible time</p>
    <div id="schedule-list"></div>
  `;

  const list = result.querySelector("#schedule-list");

  list.innerHTML = visits.map((business, index) => {
    const start = formatTime(currentMinutes);

    currentMinutes += visitDuration;

    const end = formatTime(currentMinutes);

    return `
      <div class="schedule-item">
        <div>
          <strong>${index + 1}. ${escapeHTML(business.name)}</strong>
          <small>${escapeHTML(business.area || "")}</small>
        </div>

        <div class="schedule-time">
          ${start} – ${end}
        </div>
      </div>
    `;
  }).join("");

  renderTodayVisits();
}

function formatTime(minutes) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  const period = hours >= 12 ? "PM" : "AM";

  const displayHour = hours % 12 || 12;

  return `${displayHour}:${String(mins).padStart(2, "0")} ${period}`;
}

/* REPORTS */

function setupReports() {
  document.getElementById("report-export")
    .addEventListener("click", exportBusinessesCSV);
}

function renderReports() {
  const businesses = getBusinesses();

  const visited = businesses.filter(item =>
    ["Visited", "Onboarded"].includes(item.status)
  ).length;

  const onboarded = businesses.filter(item =>
    item.status === "Onboarded"
  ).length;

  document.getElementById("report-total").textContent =
    businesses.length;

  document.getElementById("report-visited").textContent =
    visited;

  document.getElementById("report-pending").textContent =
    businesses.length - visited;

  document.getElementById("report-onboarded").textContent =
    onboarded;
}
