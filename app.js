
/* =========================================
   BDE ROUTE PLANNER V2
   MAIN APPLICATION
========================================= */

(() => {
  "use strict";

  const DB = window.BDEDatabase;
  const ROUTE = window.BDERoute;

  if (!DB || !ROUTE) {
    alert("Application files are missing. Please check database.js and route.js.");
    return;
  }

  let activeRoute = null;
  let currentStart = null;
  let currentRoadData = null;
  let isGenerating = false;

  const $ = id => document.getElementById(id);

  const today = () => new Date().toISOString().slice(0, 10);

  /* =========================================
     LOGIN
  ========================================= */

  function setupLogin() {
    const loginForm = $("loginForm");

    loginForm.addEventListener("submit", event => {
      event.preventDefault();

      const username = $("username").value.trim();
      const password = $("password").value;

      // Local demonstration login only.
      // This is NOT secure production authentication.
      const saved = DB.getSettings();

      const expectedUsername = saved.username || "admin";
      const expectedPassword = saved.password || "admin123";

      if (
        username === expectedUsername &&
        password === expectedPassword
      ) {
        sessionStorage.setItem("bde_logged_in", "true");
        showApplication();
      } else {
        $("loginMessage").textContent =
          "Incorrect username or password.";
      }
    });

    $("logoutBtn").addEventListener("click", () => {
      sessionStorage.removeItem("bde_logged_in");
      location.reload();
    });

    if (sessionStorage.getItem("bde_logged_in") === "true") {
      showApplication();
    }
  }

  function showApplication() {
    $("loginScreen").classList.add("hidden");
    $("appScreen").classList.remove("hidden");

    initialiseApplication();
  }

  /* =========================================
     NAVIGATION
  ========================================= */

  function setupNavigation() {
    document.querySelectorAll(".nav-btn").forEach(button => {
      button.addEventListener("click", () => {
        showPage(button.dataset.page);
      });
    });

    $("goToImport").addEventListener("click", () => {
      showPage("businesses");
      $("importPanel").scrollIntoView({ behavior: "smooth" });
    });

    $("goToPlanner").addEventListener("click", () => {
      showPage("planner");
    });
  }

  function showPage(pageName) {
    document.querySelectorAll(".page").forEach(page => {
      page.classList.add("hidden");
    });

    const page = $(pageName + "Page");

    if (!page) return;

    page.classList.remove("hidden");

    document.querySelectorAll(".nav-btn").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.page === pageName
      );
    });

    if (pageName === "dashboard") refreshDashboard();
    if (pageName === "businesses") renderBusinesses();
    if (pageName === "history") renderHistory();

    if (pageName === "planner") {
      setTimeout(() => {
        if (activeRoute && currentStart) {
          ROUTE.initialiseMap();
          ROUTE.drawMap(
            currentStart,
            activeRoute,
            currentRoadData
          );
        }
      }, 150);
    }
  }

  /* =========================================
     APPLICATION INITIALISATION
  ========================================= */

  function initialiseApplication() {
    const settings = DB.getSettings();

    $("workDate").value = today();
    $("startTime").value = settings.startTime || "11:00";
    $("workingHours").value = settings.workingHours || 8;
    $("visitDuration").value = settings.visitDuration || 45;

    $("defaultStartTime").value = settings.startTime || "11:00";
    $("defaultWorkingHours").value = settings.workingHours || 8;

    setupNavigation();
    setupExcelImport();
    setupBusinessFilters();
    setupRoutePlanner();
    setupHistory();
    setupReports();
    setupSettings();
    setupBackup();

    renderBusinesses();
    renderHistory();
    refreshDashboard();
    populateStartBusinesses();
  }

  /* =========================================
     EXCEL IMPORT
  ========================================= */

  function setupExcelImport() {
    $("importExcelBtn").addEventListener("click", importExcel);
  }

  function normaliseHeader(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  function findHeaderRow(rows) {
    const knownHeaders = [
      "name",
      "businessname",
      "address",
      "contactnumber",
      "googlerating",
      "googlemapslink"
    ];

    let bestIndex = -1;
    let bestScore = 0;

    rows.slice(0, 25).forEach((row, index) => {
      const values = row.map(normaliseHeader);
      const score = knownHeaders.filter(
        header => values.includes(header)
      ).length;

      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });

    return bestScore >= 2 ? bestIndex : -1;
  }

  function getCell(row, headers, possibleNames) {
    for (const name of possibleNames) {
      const index = headers.indexOf(normaliseHeader(name));

      if (index !== -1) {
        return row[index] ?? "";
      }
    }

    return "";
  }

  function convertSheetToBusinesses(sheet) {
    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: "",
      raw: false
    });

    const headerIndex = findHeaderRow(rows);

    if (headerIndex === -1) {
      return [];
    }

    const headers = rows[headerIndex].map(normaliseHeader);

    return rows.slice(headerIndex + 1)
      .filter(row => row.some(value => String(value).trim()))
      .map(row => ({
        Name: getCell(row, headers, [
          "Name",
          "Business Name",
          "Business"
        ]),

        Address: getCell(row, headers, [
          "Address",
          "Location"
        ]),

        "Contact Number": getCell(row, headers, [
          "Contact Number",
          "Phone",
          "Contact",
          "Mobile"
        ]),

        "Google Rating": getCell(row, headers, [
          "Google Rating",
          "Rating"
        ]),

        Reviews: getCell(row, headers, [
          "Reviews",
          "Review Count"
        ]),

        Hours: getCell(row, headers, [
          "Hours",
          "Opening Hours"
        ]),

        "Google Maps Link": getCell(row, headers, [
          "Google Maps Link",
          "Maps Link",
          "Google Maps"
        ]),

        City: getCell(row, headers, ["City"]),
        Area: getCell(row, headers, ["Area"]),
        Priority: getCell(row, headers, ["Priority"]),
        Latitude: getCell(row, headers, ["Latitude", "Lat"]),
        Longitude: getCell(row, headers, ["Longitude", "Lng"])
      }));
  }

  async function importExcel() {
    const file = $("excelFile").files[0];

    if (!file) {
      $("importMessage").textContent =
        "Please select an Excel workbook first.";
      return;
    }

    if (!window.XLSX) {
      $("importMessage").textContent =
        "Excel library did not load. Check your internet connection.";
      return;
    }

    $("importExcelBtn").disabled = true;
    $("importMessage").textContent = "Reading workbook...";

    try {
      const buffer = await file.arrayBuffer();

      const workbook = XLSX.read(buffer, {
        type: "array",
        cellDates: false
      });

      let totalImported = 0;
      let totalSkipped = 0;

      workbook.SheetNames.forEach(sheetName => {
        const sheet = workbook.Sheets[sheetName];

        const rows = convertSheetToBusinesses(sheet);

        const result = DB.importBusinesses(
          rows,
          sheetName
        );

        totalImported += result.imported;
        totalSkipped += result.skipped;
      });

      renderBusinesses();
      refreshDashboard();
      populateStartBusinesses();

      $("importMessage").textContent =
        `Import complete: ${totalImported} businesses imported. ` +
        `${totalSkipped} rows skipped.`;

    } catch (error) {
      console.error(error);

      $("importMessage").textContent =
        "Import failed: " + error.message;
    } finally {
      $("importExcelBtn").disabled = false;
    }
  }

  /* =========================================
     BUSINESS LIST
  ========================================= */

  function setupBusinessFilters() {
    $("businessSearch").addEventListener("input", renderBusinesses);
    $("categoryFilter").addEventListener("change", renderBusinesses);
    $("priorityFilter").addEventListener("change", renderBusinesses);
  }

  function safeText(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[character]
    );
  }

  function renderBusinesses() {
    const businesses = DB.getBusinesses();

    const search = $("businessSearch").value.toLowerCase();
    const category = $("categoryFilter").value;
    const priority = $("priorityFilter").value;

    const filtered = businesses.filter(item => {
      const matchesSearch =
        item.name.toLowerCase().includes(search) ||
        item.address.toLowerCase().includes(search) ||
        (item.area || "").toLowerCase().includes(search);

      const matchesCategory =
        category === "all" || item.category === category;

      const matchesPriority =
        priority === "all" || item.priority === priority;

      return matchesSearch && matchesCategory && matchesPriority;
    });

    $("businessTableBody").innerHTML = filtered.length
      ? filtered.map(item => `
          <tr>
            <td>${safeText(item.name)}</td>
            <td>${safeText(item.category)}</td>
            <td>${safeText(item.address)}</td>
            <td>${safeText(item.priority)}</td>
            <td>${safeText(item.status)}</td>
          </tr>
        `).join("")
      : `<tr><td colspan="5">No matching businesses found.</td></tr>`;

    populateStartBusinesses();
  }

  function populateStartBusinesses() {
    const select = $("startBusiness");

    if (!select) return;

    const previous = select.value;

    select.innerHTML =
      '<option value="">Select starting business</option>';

    DB.getBusinesses().forEach(item => {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = item.name;
      select.appendChild(option);
    });

    if (previous) select.value = previous;
  }

  /* =========================================
     GEOCODING
  ========================================= */

  async function geocodeAddress(address) {
    if (!address) return null;

    const url =
      "https://nominatim.openstreetmap.org/search?" +
      new URLSearchParams({
        q: address,
        format: "json",
        limit: "1"
      });

    try {
      const response = await fetch(url);

      if (!response.ok) return null;

      const results = await response.json();

      if (!results.length) return null;

      return {
        lat: Number(results[0].lat),
        lng: Number(results[0].lon)
      };
    } catch (error) {
      console.warn("Geocoding error:", error);
      return null;
    }
  }

  function delay(milliseconds) {
    return new Promise(resolve =>
      setTimeout(resolve, milliseconds)
    );
  }

  async function locateBusiness(business) {
    const existing = ROUTE.getCoordinates(business);

    if (existing) return existing;

    let coordinates = null;

    // Try coordinates embedded in Google Maps URL.
    if (business.mapsLink) {
      const patterns = [
        /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
        /[?&]q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
        /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/
      ];

      for (const pattern of patterns) {
        const match = business.mapsLink.match(pattern);

        if (match) {
          coordinates = {
            lat: Number(match[1]),
            lng: Number(match[2])
          };
          break;
        }
      }
    }

    if (!coordinates && business.address) {
      coordinates = await geocodeAddress(
        business.address
      );
      await delay(1100);
    }

    if (coordinates) {
      DB.updateBusiness(business.id, {
        latitude: coordinates.lat,
        longitude: coordinates.lng
      });
    }

    return coordinates;
  }

  /* =========================================
     STARTING POINT
  ========================================= */

  function setupRoutePlanner() {
    $("startType").addEventListener("change", updateStartFields);

    $("useCurrentLocation").addEventListener(
      "click",
      getCurrentLocation
    );

    $("generateRouteBtn").addEventListener(
      "click",
      generateDailyRoute
    );

    $("recalculateRouteBtn").addEventListener(
      "click",
      recalculateRoute
    );

    $("routeList").addEventListener(
      "click",
      handleRouteActions
    );

    updateStartFields();
  }

  function updateStartFields() {
    const type = $("startType").value;

    $("startAddress").classList.toggle(
      "hidden",
      type !== "address"
    );

    $("startBusiness").classList.toggle(
      "hidden",
      type !== "business"
    );

    $("useCurrentLocation").classList.toggle(
      "hidden",
      type !== "gps"
    );
  }

  async function getCurrentLocation() {
    if (!navigator.geolocation) {
      alert("Location is not supported by this device.");
      return;
    }

    $("routeMessage").textContent =
      "Getting your location...";

    navigator.geolocation.getCurrentPosition(
      position => {
        currentStart = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };

        $("routeMessage").textContent =
          "Starting location selected.";
      },
      error => {
        $("routeMessage").textContent =
          "Could not access location: " + error.message;
      },
      {
        enableHighAccuracy: true,
        timeout: 15000
      }
    );
  }

  async function resolveStart() {
    const type = $("startType").value;

    if (type === "gps") {
      if (!currentStart) {
        await getCurrentLocation();
      }

      return currentStart;
    }

    if (type === "business") {
      const business = DB.getBusiness(
        $("startBusiness").value
      );

      if (!business) {
        throw new Error("Select a starting business.");
      }

      const coordinates = await locateBusiness(business);

      if (!coordinates) {
        throw new Error(
          "Could not find coordinates for the starting business."
        );
      }

      return coordinates;
    }

    const address = $("startAddress").value.trim();

    if (!address) {
      throw new Error("Enter your starting address.");
    }

    const coordinates = await geocodeAddress(address);

    if (!coordinates) {
      throw new Error("Starting address could not be located.");
    }

    return coordinates;
  }

  /* =========================================
     CITY AND AREA FILTERING
  ========================================= */

  function selectedCity() {
    const city = $("citySelect").value;

    if (city === "Other") {
      return $("customCity").value.trim();
    }

    return city;
  }

  function matchesCity(business, city) {
    if (!city) return true;

    const source = [
      business.city,
      business.address,
      business.area
    ].join(" ").toLowerCase();

    return source.includes(city.toLowerCase());
  }

  /* =========================================
     DAILY ROUTE GENERATION
  ========================================= */

  async function generateDailyRoute() {
    if (isGenerating) return;

    isGenerating = true;
    $("generateRouteBtn").disabled = true;

    try {
      $("routeMessage").textContent =
        "Finding starting point...";

      const start = await resolveStart();

      if (!start) {
        throw new Error("Please choose a valid starting point.");
      }

      const city = selectedCity();

      let businesses = DB.getBusinesses().filter(item =>
        matchesCity(item, city)
      );

      if (!businesses.length) {
        throw new Error(
          "No businesses found for this city. Check your imported records."
        );
      }

      const maximum = Math.max(
        1,
        Number($("maxVisits").value) || 8
      );

      const workHours = Math.max(
        1,
        Number($("workingHours").value) || 8
      );

      const visitMinutes = Math.max(
        5,
        Number($("visitDuration").value) || 45
      );

      const startTime = $("startTime").value || "11:00";

      const date = $("workDate").value || today();

      const mode = $("routePriority").value;

      const appointments = businesses.filter(
        item => item.appointmentDate === date
      );

      $("routeMessage").textContent =
        "Locating businesses. This may take a moment...";

      const located = [];

      for (const business of businesses) {
        const coordinates = await locateBusiness(business);

        if (coordinates) {
          located.push({
            ...business,
            latitude: coordinates.lat,
            longitude: coordinates.lng
          });
        }
      }

      if (!located.length) {
        throw new Error(
          "No businesses could be located. Check addresses and Maps links."
        );
      }

      // Keep appointment businesses in the candidate list.
      const appointmentIds = new Set(
        appointments.map(item => item.id)
      );

      const candidates = located.filter(item =>
        item.status !== "Visited" ||
        appointmentIds.has(item.id)
      );

      if (!candidates.length) {
        throw new Error("No pending businesses are available.");
      }

      $("routeMessage").textContent =
        "Calculating the best route...";

      const routeResult = await ROUTE.build(
        start,
        candidates,
        mode
      );

      activeRoute = routeResult.businesses.slice(0, maximum);
      currentStart = start;

      // Recalculate road routing for the final visit selection.
      const finalPoints = [
        start,
        ...activeRoute.map(item => item.coordinates)
      ];

      currentRoadData = await ROUTE.getRoadRoute(finalPoints);

      ROUTE.drawMap(
        start,
        activeRoute,
        currentRoadData
      );

      const totalMinutes =
        (currentRoadData?.durationMinutes || 0) +
        activeRoute.length * visitMinutes;

      const availableMinutes = workHours * 60;

      if (totalMinutes > availableMinutes) {
        $("routeMessage").textContent =
          "Warning: Your selected visits may exceed your working hours.";
      } else {
        $("routeMessage").textContent =
          "Route generated successfully.";
      }

      const schedule = makeSchedule(
        activeRoute,
        startTime,
        visitMinutes,
        currentRoadData
      );

      activeRoute = schedule.businesses;

      renderRoute(schedule, currentRoadData);

      DB.saveRoute({
        date,
        city,
        start,
        businesses: activeRoute,
        distanceKm: currentRoadData?.distanceKm || 0,
        travelMinutes: currentRoadData?.durationMinutes || 0,
        startTime,
        visitDuration: visitMinutes
      });

      refreshDashboard();

    } catch (error) {
      console.error(error);
      $("routeMessage").textContent = error.message;
    } finally {
      isGenerating = false;
      $("generateRouteBtn").disabled = false;
    }
  }

  function makeSchedule(
    businesses,
    startTime,
    visitMinutes,
    roadData
  ) {
    let currentMinutes = timeToMinutes(startTime);

    const legs = roadData?.legs || [];

    const scheduled = businesses.map((business, index) => {
      const travel = legs[index]
        ? legs[index].durationMinutes
        : 0;

      currentMinutes += travel;

      const arrival = minutesToTime(currentMinutes);

      const visitStart = currentMinutes;

      currentMinutes += visitMinutes;

      return {
        ...business,
        arrivalTime: arrival,
        visitStart,
        visitEnd: minutesToTime(currentMinutes),
        travelMinutes: Math.round(travel)
      };
    });

    return {
      businesses: scheduled,
      endTime: minutesToTime(currentMinutes)
    };
  }

  function timeToMinutes(value) {
    const [hours, minutes] = value.split(":").map(Number);
    return hours * 60 + minutes;
  }

  function minutesToTime(value) {
    const hours = Math.floor(value / 60) % 24;
    const minutes = Math.round(value % 60);

    return String(hours).padStart(2, "0") +
      ":" +
      String(minutes).padStart(2, "0");
  }

  /* =========================================
     ROUTE DISPLAY AND MANUAL REORDER
  ========================================= */

  function renderRoute(schedule, roadData) {
    const businesses = schedule.businesses;

    const distance = roadData
      ? roadData.distanceKm.toFixed(1)
      : "N/A";

    const travel = roadData
      ? Math.round(roadData.durationMinutes)
      : "N/A";

    $("routeSummary").innerHTML = `
      <strong>${businesses.length} planned visits</strong><br>
      Estimated road distance: ${distance} km<br>
      Estimated travel time: ${travel} minutes<br>
      Estimated schedule end: ${schedule.endTime}
      ${roadData?.fallback
        ? "<br>Approximate estimates: road routing unavailable."
        : ""}
      <br><br>
      <button id="openGoogleMaps">Open Route in Google Maps</button>
    `;

    $("openGoogleMaps").addEventListener("click", () => {
      const url = ROUTE.getGoogleMapsUrl(
        currentStart,
        businesses
      );

      window.open(url, "_blank", "noopener");
    });

    $("routeList").innerHTML = businesses.map(
      (item, index) => `
        <div class="route-stop" data-index="${index}">
          <div class="route-number">${index + 1}</div>

          <div class="route-stop-content">
            <strong>${safeText(item.name)}</strong>
            <small>
              ${safeText(item.category)} |
              ${safeText(item.address)}
            </small>
            <small>
              Arrival: ${safeText(item.arrivalTime || "")}
              | Visit: ${safeText(item.visitStart ? minutesToTime(item.visitStart) : "")}
            </small>
            <small>Priority: ${safeText(item.priority)}</small>
          </div>

          <div class="route-stop-actions">
            <button data-action="up" data-index="${index}">↑</button>
            <button data-action="down" data-index="${index}">↓</button>
            <button data-action="visit" data-index="${index}">Update Visit</button>
          </div>
        </div>
      `
    ).join("");

    ROUTE.drawMap(
      currentStart,
      businesses,
      roadData
    );
  }

  async function handleRouteActions(event) {
    const button = event.target.closest("button[data-action]");

    if (!button || !activeRoute) return;

    const index = Number(button.dataset.index);
    const action = button.dataset.action;

    if (action === "visit") {
      recordVisit(activeRoute[index]);
      return;
    }

    if (action === "up" || action === "down") {
      const direction = action === "up" ? -1 : 1;
      const nextIndex = index + direction;

      if (
        nextIndex < 0 ||
        nextIndex >= activeRoute.length
      ) {
        return;
      }

      const temp = activeRoute[index];

      activeRoute[index] = activeRoute[nextIndex];
      activeRoute[nextIndex] = temp;

      await recalculateRoute();
    }
  }

  async function recalculateRoute() {
    if (!activeRoute || !currentStart) return;

    try {
      $("routeMessage").textContent =
        "Recalculating route...";

      const points = [
        currentStart,
        ...activeRoute.map(item => item.coordinates)
      ];

      currentRoadData = await ROUTE.getRoadRoute(points);

      const schedule = makeSchedule(
        activeRoute,
        $("startTime").value || "11:00",
        Number($("visitDuration").value) || 45,
        currentRoadData
      );

      activeRoute = schedule.businesses;

      renderRoute(schedule, currentRoadData);

      DB.saveRoute({
        date: $("workDate").value || today(),
        city: selectedCity(),
        start: currentStart,
        businesses: activeRoute,
        distanceKm: currentRoadData.distanceKm,
        travelMinutes: currentRoadData.durationMinutes
      });

      $("routeMessage").textContent =
        "Route updated.";

    } catch (error) {
      $("routeMessage").textContent = error.message;
    }
  }

  /* =========================================
     VISIT UPDATES
  ========================================= */

  function recordVisit(business) {
    if (!business) return;

    const result = prompt(
      "Enter visit result: Visited, Interested, Follow-up, or Closed",
      "Visited"
    );

    if (result === null) return;

    const notes = prompt("Enter visit notes:", "") || "";

    const followUpDate = prompt(
      "Follow-up date (YYYY-MM-DD), if needed:",
      ""
    ) || "";

    DB.addVisit({
      businessId: business.id,
      businessName: business.name,
      date: $("workDate").value || today(),
      result,
      notes,
      followUpDate
    });

    renderHistory();
    renderBusinesses();
    refreshDashboard();

    $("routeMessage").textContent =
      `${business.name} visit updated.`;

    if (result.toLowerCase() === "visited") {
      activeRoute = activeRoute.filter(
        item => item.id !== business.id
      );

      recalculateRoute();
    }
  }

  function setupHistory() {
    // History rendering is handled by renderHistory().
  }

  function renderHistory() {
    const history = DB.getHistory().slice().reverse();

    $("historyTableBody").innerHTML = history.length
      ? history.map(item => `
          <tr>
            <td>${safeText(item.date)}</td>
            <td>${safeText(item.businessName)}</td>
            <td>${safeText(item.result)}</td>
            <td>${safeText(item.notes)}</td>
            <td>${safeText(item.followUpDate)}</td>
          </tr>
        `).join("")
      : `<tr><td colspan="5">No visit history available.</td></tr>`;
  }

  /* =========================================
     DASHBOARD
  ========================================= */

  function refreshDashboard() {
    const businesses = DB.getBusinesses();
    const history = DB.getHistory();

    const route = DB.getRoute(today());

    const visitedToday = history.filter(item =>
      item.date === today()
    ).length;

    const planned = route?.businesses?.length || 0;

    $("totalBusinesses").textContent = businesses.length;
    $("plannedCount").textContent = planned;
    $("visitedCount").textContent = visitedToday;
    $("pendingCount").textContent = Math.max(
      0,
      planned - visitedToday
    );

    $("dailyProgress").textContent = planned
      ? `${visitedToday} visits recorded out of ${planned} planned.`
      : "No route planned yet.";
  }

  /* =========================================
     REPORTS
  ========================================= */

  function setupReports() {
    $("generateReportBtn").addEventListener(
      "click",
      generateReport
    );

    $("exportCsvBtn").addEventListener(
      "click",
      exportCSV
    );
  }

  function generateReport() {
    const period = $("reportPeriod").value;
    const history = DB.getHistory();

    let selected = history;

    const now = new Date();

    if (period === "daily") {
      selected = history.filter(item => item.date === today());
    }

    if (period === "weekly") {
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 7);

      selected = history.filter(item =>
        new Date(item.date) >= weekAgo
      );
    }

    if (period === "monthly") {
      const month = today().slice(0, 7);

      selected = history.filter(item =>
        item.date.startsWith(month)
      );
    }

    const counts = {};

    selected.forEach(item => {
      counts[item.businessName] =
        (counts[item.businessName] || 0) + 1;
    });

    $("reportOutput").innerHTML = `
      <h3>Report Summary</h3>
      <p>Total recorded visits: <strong>${selected.length}</strong></p>
      <div class="table-wrapper">
        <table>
          <thead>
            <tr><th>Business</th><th>Visits</th></tr>
          </thead>
          <tbody>
            ${
              Object.entries(counts).map(([name, count]) => `
                <tr>
                  <td>${safeText(name)}</td>
                  <td>${count}</td>
                </tr>
              `).join("") ||
              `<tr><td colspan="2">No records found.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `;
  }

  function exportCSV() {
    const history = DB.getHistory();

    const headers = [
      "Date",
      "Business",
      "Result",
      "Notes",
      "Follow-up"
    ];

    const rows = history.map(item => [
      item.date,
      item.businessName,
      item.result,
      item.notes,
      item.followUpDate
    ]);

    const csv = [headers, ...rows]
      .map(row => row.map(value =>
        '"' + String(value ?? "").replace(/"/g, '""') + '"'
      ).join(","))
      .join("\n");

    downloadFile(
      csv,
      "BDE_Visit_Report.csv",
      "text/csv"
    );
  }

  /* =========================================
     SETTINGS
  ========================================= */

  function setupSettings() {
    $("saveSettingsBtn").addEventListener("click", () => {
      const settings = DB.getSettings();

      settings.startTime =
        $("defaultStartTime").value || "11:00";

      settings.workingHours =
        Number($("defaultWorkingHours").value) || 8;

      settings.visitDuration =
        Number($("visitDuration").value) || 45;

      if (DB.saveSettings(settings)) {
        $("settingsMessage").textContent =
          "Settings saved successfully.";
      }
    });
  }

  /* =========================================
     BACKUP AND RESTORE
  ========================================= */

  function setupBackup() {
    $("backupBtn").addEventListener("click", downloadBackup);
    $("downloadBackupBtn").addEventListener("click", downloadBackup);

    $("restoreBackupBtn").addEventListener("click", () => {
      $("restoreFile").click();
    });

    $("restoreFile").addEventListener("change", restoreBackup);
  }

  function downloadBackup() {
    const backup = DB.exportBackup();

    downloadFile(
      JSON.stringify(backup, null, 2),
      "BDE_Backup_" + today() + ".json",
      "application/json"
    );
  }

  async function restoreBackup() {
    const file = $("restoreFile").files[0];

    if (!file) return;

    try {
      const data = JSON.parse(await file.text());

      if (!confirm(
        "Restore this backup? Existing application data will be replaced."
      )) {
        return;
      }

      DB.restoreBackup(data);

      alert("Backup restored successfully.");
      location.reload();

    } catch (error) {
      alert("Backup restore failed: " + error.message);
    }
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], {
      type: mimeType
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  }

  /* =========================================
     START APPLICATION
  ========================================= */

  document.addEventListener("DOMContentLoaded", setupLogin);

})();
