
/* =========================================
   BDE ROUTE PLANNER V2
   DATABASE MODULE
========================================= */

const BDEDatabase = (() => {
  const STORAGE_KEYS = {
    businesses: "bde_v2_businesses",
    history: "bde_v2_visit_history",
    routes: "bde_v2_routes",
    settings: "bde_v2_settings"
  };

  function read(key, fallback = []) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      console.error("Database read error:", error);
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("Database write error:", error);
      alert("Storage is full or unavailable. Please download a backup.");
      return false;
    }
  }

  function createId() {
    return "BDE-" + Date.now() + "-" +
      Math.random().toString(36).slice(2, 8);
  }

  function normalizeCategory(value) {
    const category = String(value || "").toLowerCase();

    if (category.includes("spa")) return "Spa";
    if (category.includes("clinic")) return "Clinic";
    if (category.includes("salon")) return "Salon";

    return "Other";
  }

  function normalizePriority(value) {
    const priority = String(value || "").toLowerCase();

    if (priority.includes("high")) return "High";
    if (priority.includes("low")) return "Low";

    return "Medium";
  }

  function normalizeBusiness(data = {}, sheetName = "") {
    const name = String(
      data.Name ??
      data.name ??
      data.Business ??
      data["Business Name"] ??
      ""
    ).trim();

    if (!name) return null;

    const categorySource =
      data.Category ||
      data.category ||
      sheetName ||
      "";

    const address = String(
      data.Address ??
      data.address ??
      data.Location ??
      ""
    ).trim();

    const mapsLink = String(
      data["Google Maps Link"] ??
      data["Maps Link"] ??
      data.mapsLink ??
      data["Google Maps"] ??
      ""
    ).trim();

    const latitude = Number(
      data.Latitude ?? data.latitude ?? data.lat
    );

    const longitude = Number(
      data.Longitude ?? data.longitude ?? data.lng
    );

    return {
      id: createId(),
      name,
      category: normalizeCategory(categorySource),
      address,
      contact: String(
        data["Contact Number"] ??
        data.Contact ??
        data.Phone ??
        data.contact ??
        ""
      ).trim(),
      rating: String(
        data["Google Rating"] ??
        data.Rating ??
        data.rating ??
        ""
      ).trim(),
      reviews: String(
        data.Reviews ??
        data.reviews ??
        ""
      ).trim(),
      hours: String(
        data.Hours ??
        data.hours ??
        ""
      ).trim(),
      mapsLink,
      latitude:
        Number.isFinite(latitude) &&
        latitude >= -90 &&
        latitude <= 90
          ? latitude
          : null,
      longitude:
        Number.isFinite(longitude) &&
        longitude >= -180 &&
        longitude <= 180
          ? longitude
          : null,
      priority: normalizePriority(data.Priority || data.priority),
      status: "Pending",
      city: String(data.City || data.city || "").trim(),
      area: String(data.Area || data.area || "").trim(),
      createdAt: new Date().toISOString(),
      sourceSheet: sheetName
    };
  }

  /* BUSINESS RECORDS */

  function getBusinesses() {
    return read(STORAGE_KEYS.businesses, []);
  }

  function saveBusinesses(businesses) {
    return write(STORAGE_KEYS.businesses, businesses);
  }

  function addBusiness(data, sheetName = "") {
    const business = normalizeBusiness(data, sheetName);

    if (!business) return null;

    const businesses = getBusinesses();
    businesses.push(business);

    if (!saveBusinesses(businesses)) return null;

    return business;
  }

  function importBusinesses(rows, sheetName = "") {
    if (!Array.isArray(rows)) {
      return { imported: 0, skipped: 0 };
    }

    const businesses = getBusinesses();
    let imported = 0;
    let skipped = 0;

    rows.forEach(row => {
      const business = normalizeBusiness(row, sheetName);

      if (!business) {
        skipped++;
        return;
      }

      // Repeated uploads are intentionally imported again.
      businesses.push(business);
      imported++;
    });

    const saved = saveBusinesses(businesses);

    return {
      imported: saved ? imported : 0,
      skipped: skipped + (saved ? 0 : imported)
    };
  }

  function updateBusiness(id, changes) {
    const businesses = getBusinesses();
    const index = businesses.findIndex(item => item.id === id);

    if (index === -1) return false;

    businesses[index] = {
      ...businesses[index],
      ...changes,
      id
    };

    return saveBusinesses(businesses);
  }

  function deleteBusiness(id) {
    const businesses = getBusinesses();
    return saveBusinesses(
      businesses.filter(item => item.id !== id)
    );
  }

  function getBusiness(id) {
    return getBusinesses().find(item => item.id === id) || null;
  }

  /* VISIT HISTORY */

  function getHistory() {
    return read(STORAGE_KEYS.history, []);
  }

  function addVisit(visit) {
    const history = getHistory();

    const record = {
      id: createId(),
      businessId: visit.businessId || "",
      businessName: visit.businessName || "",
      date: visit.date || new Date().toISOString().slice(0, 10),
      result: visit.result || "Visited",
      notes: visit.notes || "",
      followUpDate: visit.followUpDate || "",
      createdAt: new Date().toISOString()
    };

    history.push(record);

    if (!write(STORAGE_KEYS.history, history)) return null;

    const businesses = getBusinesses();
    const business = businesses.find(
      item => item.id === record.businessId
    );

    if (business) {
      business.status = "Visited";
      business.lastVisited = record.date;
      saveBusinesses(businesses);
    }

    return record;
  }

  /* ROUTE STORAGE */

  function getRoutes() {
    return read(STORAGE_KEYS.routes, []);
  }

  function saveRoute(route) {
    const routes = getRoutes();

    const date = route.date ||
      new Date().toISOString().slice(0, 10);

    const index = routes.findIndex(item => item.date === date);

    const record = {
      ...route,
      date,
      updatedAt: new Date().toISOString()
    };

    if (index >= 0) {
      routes[index] = record;
    } else {
      routes.push(record);
    }

    return write(STORAGE_KEYS.routes, routes);
  }

  function getRoute(date) {
    return getRoutes().find(item => item.date === date) || null;
  }

  /* SETTINGS */

  function getSettings() {
    return read(STORAGE_KEYS.settings, {
      startTime: "11:00",
      workingHours: 8,
      visitDuration: 45,
      workingDays: [1, 2, 3, 4, 5, 6],
      defaultCity: "Surat"
    });
  }

  function saveSettings(settings) {
    return write(STORAGE_KEYS.settings, settings);
  }

  /* BACKUP AND RESTORE */

  function exportBackup() {
    return {
      app: "BDE Route Planner",
      version: "2.0.0",
      exportedAt: new Date().toISOString(),
      businesses: getBusinesses(),
      history: getHistory(),
      routes: getRoutes(),
      settings: getSettings()
    };
  }

  function restoreBackup(data) {
    if (
      !data ||
      !Array.isArray(data.businesses) ||
      !Array.isArray(data.history) ||
      !Array.isArray(data.routes) ||
      !data.settings
    ) {
      throw new Error("Invalid BDE backup file.");
    }

    const ok =
      write(STORAGE_KEYS.businesses, data.businesses) &&
      write(STORAGE_KEYS.history, data.history) &&
      write(STORAGE_KEYS.routes, data.routes) &&
      write(STORAGE_KEYS.settings, data.settings);

    if (!ok) {
      throw new Error("Could not restore all data.");
    }

    return true;
  }

  /* CLEAR ALL DATA */

  function clearAll() {
    Object.values(STORAGE_KEYS).forEach(key => {
      localStorage.removeItem(key);
    });
  }

  return {
    getBusinesses,
    saveBusinesses,
    addBusiness,
    importBusinesses,
    updateBusiness,
    deleteBusiness,
    getBusiness,
    getHistory,
    addVisit,
    getRoutes,
    saveRoute,
    getRoute,
    getSettings,
    saveSettings,
    exportBackup,
    restoreBackup,
    clearAll
  };
})();

/* GLOBAL ACCESS FOR OTHER APP FILES */
window.BDEDatabase = BDEDatabase;
