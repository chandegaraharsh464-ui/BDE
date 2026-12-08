
/* =====================================
   BDE ROUTE PLANNER
   DATABASE MANAGEMENT
===================================== */

const DB_KEY = "bde_route_planner_businesses";

/* GET ALL BUSINESSES */

function getBusinesses() {
  try {
    return JSON.parse(localStorage.getItem(DB_KEY)) || [];
  } catch (error) {
    console.error("Unable to read database:", error);
    return [];
  }
}

/* SAVE ALL BUSINESSES */

function saveBusinesses(businesses) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(businesses));
    return true;
  } catch (error) {
    console.error("Unable to save database:", error);
    alert("Storage is full or unavailable. Export a backup and try again.");
    return false;
  }
}

/* GENERATE BUSINESS ID */

function generateBusinessId() {
  return "BDE-" +
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).slice(2, 7);
}

/* NORMALIZE TEXT */

function normalizeText(value) {
  return String(value || "").trim().toLowerCase();
}

/* CHECK DUPLICATE BUSINESS */

function findDuplicateBusiness(newBusiness, businesses = getBusinesses()) {
  return businesses.find(item => {
    const sameName =
      normalizeText(item.name) === normalizeText(newBusiness.name);

    const sameCity =
      normalizeText(item.city) === normalizeText(newBusiness.city);

    const phone = normalizeText(newBusiness.phone);
    const existingPhone = normalizeText(item.phone);

    const samePhone =
      phone && existingPhone && phone === existingPhone;

    return samePhone || (sameName && sameCity);
  }) || null;
}

/* ADD BUSINESS */

function addBusiness(business) {
  const businesses = getBusinesses();

  const duplicate = findDuplicateBusiness(business, businesses);

  if (duplicate) {
    return {
      success: false,
      message: "A similar business already exists.",
      duplicate
    };
  }

  const newBusiness = {
    id: generateBusinessId(),
    name: String(business.name || "").trim(),
    category: business.category || "Salon",
    contactPerson: business.contactPerson || "",
    phone: business.phone || "",
    address: business.address || "",
    area: business.area || "",
    city: business.city || "",
    latitude: business.latitude ?? "",
    longitude: business.longitude ?? "",
    priority: business.priority || "Normal",
    status: business.status || "Not Visited",
    followupDate: business.followupDate || "",
    notes: business.notes || "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (!newBusiness.name) {
    return {
      success: false,
      message: "Business name is required."
    };
  }

  businesses.push(newBusiness);

  if (!saveBusinesses(businesses)) {
    return {
      success: false,
      message: "Unable to save business."
    };
  }

  return {
    success: true,
    business: newBusiness
  };
}

/* UPDATE BUSINESS */

function updateBusiness(id, updatedData) {
  const businesses = getBusinesses();

  const index = businesses.findIndex(item => item.id === id);

  if (index === -1) {
    return {
      success: false,
      message: "Business not found."
    };
  }

  const updatedBusiness = {
    ...businesses[index],
    ...updatedData,
    id: businesses[index].id,
    updatedAt: new Date().toISOString()
  };

  if (!updatedBusiness.name.trim()) {
    return {
      success: false,
      message: "Business name is required."
    };
  }

  const duplicate = findDuplicateBusiness(
    updatedBusiness,
    businesses.filter(item => item.id !== id)
  );

  if (duplicate) {
    return {
      success: false,
      message: "Another business with these details already exists.",
      duplicate
    };
  }

  businesses[index] = updatedBusiness;

  if (!saveBusinesses(businesses)) {
    return {
      success: false,
      message: "Unable to update business."
    };
  }

  return {
    success: true,
    business: updatedBusiness
  };
}

/* DELETE BUSINESS */

function deleteBusiness(id) {
  const businesses = getBusinesses();

  const filtered = businesses.filter(item => item.id !== id);

  if (filtered.length === businesses.length) {
    return false;
  }

  return saveBusinesses(filtered);
}

/* FIND BUSINESS */

function getBusinessById(id) {
  return getBusinesses().find(item => item.id === id) || null;
}

/* IMPORT FILES: CSV, TSV, TXT, XLS, XLSX, XLSM */
async function importBusinessFile(file) {
  if (!file) throw new Error("Please select a file.");
  const extension = String(file.name.split(".").pop() || "").toLowerCase();
  let rows = [];

  if (["csv", "tsv", "txt"].includes(extension)) {
    rows = parseDelimitedText(await file.text(), extension);
  } else if (["xlsx", "xls", "xlsm"].includes(extension)) {
    if (typeof XLSX === "undefined") {
      throw new Error("Excel reader did not load. Check your internet connection, refresh, or save the spreadsheet as CSV.");
    }
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
    if (!workbook.SheetNames.length) throw new Error("The Excel workbook has no worksheets.");
    workbook.SheetNames.forEach(sheetName => {
      const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
        header: 1, defval: "", raw: false, blankrows: false
      });
      rows.push(...matrixToObjects(matrix, sheetName));
    });
  } else {
    throw new Error("Unsupported file type. Choose CSV, TSV, TXT, XLS, XLSX or XLSM. PDF and images are not spreadsheet files.");
  }

  if (!rows.length) {
    throw new Error("No data rows found. Ensure the first row contains column headings.");
  }
  return importBusinessRows(rows);
}

function normalizeHeader(value) {
  return String(value ?? "").replace(/^\uFEFF/, "").trim().toLowerCase()
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function detectDelimiter(text, extension) {
  if (extension === "tsv") return "\t";
  const sample = String(text || "").split(/\r?\n/).slice(0, 5).join("\n");
  const candidates = [",", ";", "\t"];
  let best = ",", bestCount = -1;
  for (const delimiter of candidates) {
    let count = 0, quoted = false;
    for (let i = 0; i < sample.length; i++) {
      const char = sample[i];
      if (char === '"' && quoted && sample[i + 1] === '"') i++;
      else if (char === '"') quoted = !quoted;
      else if (char === delimiter && !quoted) count++;
    }
    if (count > bestCount) { bestCount = count; best = delimiter; }
  }
  return best;
}

function parseDelimitedText(text, extension = "csv") {
  const source = String(text || "").replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(source, extension);
  const matrix = [];
  let row = [], value = "", quoted = false;

  for (let i = 0; i < source.length; i++) {
    const char = source[i], next = source[i + 1];
    if (char === '"' && quoted && next === '"') { value += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === delimiter && !quoted) { row.push(value); value = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i++;
      row.push(value);
      if (row.some(cell => String(cell).trim() !== "")) matrix.push(row);
      row = []; value = "";
    } else value += char;
  }
  row.push(value);
  if (row.some(cell => String(cell).trim() !== "")) matrix.push(row);
  if (matrix.length < 2) return [];

  return matrixToObjects(matrix, "");
}


/* Detect header rows below workbook title and description rows */
function matrixToObjects(matrix, sheetName = "") {
  if (!Array.isArray(matrix) || !matrix.length) return [];
  const nameKeys = ["name", "businessname", "salonname", "clinicname", "outletname", "companyname"];
  let headerIndex = -1;
  for (let i = 0; i < Math.min(matrix.length, 20); i++) {
    const cells = (matrix[i] || []).map(normalizeHeader);
    if (cells.some(key => nameKeys.includes(key)) &&
        cells.some(key => ["address", "fulladdress", "location", "businessaddress"].includes(key))) {
      headerIndex = i;
      break;
    }
  }
  if (headerIndex < 0) return [];
  const headers = matrix[headerIndex].map(normalizeHeader);
  const sheetCategory = /spa/i.test(sheetName) ? "Spa" :
    /clinic|aesthetic|skin/i.test(sheetName) ? "Clinic" :
    /salon/i.test(sheetName) ? "Salon" : "";
  return matrix.slice(headerIndex + 1)
    .filter(values => (values || []).some(value => String(value ?? "").trim()))
    .map(values => {
      const row = {};
      headers.forEach((header, index) => { if (header) row[header] = values[index] ?? ""; });
      if (sheetCategory) row.category = sheetCategory;
      return row;
    });
}

function normalizeImportedRow(row) {
  const normalized = {};
  Object.entries(row || {}).forEach(([key, value]) => {
    normalized[normalizeHeader(key)] = value ?? "";
  });
  return normalized;
}

function mapImportedBusiness(sourceRow) {
  const row = normalizeImportedRow(sourceRow);
  const get = (...keys) => {
    for (const key of keys) {
      const value = row[normalizeHeader(key)];
      if (value !== undefined && value !== null && String(value).trim() !== "") {
        return String(value).trim();
      }
    }
    return "";
  };

  let category = get("category", "type", "businesstype", "businesscategory", "establishmenttype");
  const cat = normalizeText(category);
  if (/spa/.test(cat)) category = "Spa";
  else if (/clinic|skin|dermatology|aesthetic/.test(cat)) category = "Clinic";
  else if (/salon|beauty|hair/.test(cat)) category = "Salon";
  else category = category || "Salon";

  return {
    name: get("businessname", "name", "salonname", "clinicname", "outletname", "companyname", "shopname", "brandname"),
    area: get("area", "locality", "neighborhood", "suburb", "zone") || (get("name").includes(",") ? get("name").split(",").slice(1).join(",").trim() : ""),
    city: get("city", "town", "district") || "Mumbai",
    notes: [
      get("notes", "remarks", "comments", "description"),
      get("googlerating", "rating") ? "Google rating: " + get("googlerating", "rating") : "",
      get("reviews", "reviewcount") ? "Reviews: " + get("reviews", "reviewcount") : "",
      get("hours", "openinghours", "workinghours") ? "Hours: " + get("hours", "openinghours", "workinghours") : "",
      get("googlemapslink", "mapslink", "googlemaps", "mapurl") ? "Google Maps: " + get("googlemapslink", "mapslink", "googlemaps", "mapurl") : ""
    ].filter(Boolean).join("\n"),
    category,
    contactPerson: get("contactperson", "owner", "contactname", "manager", "personname"),
    phone: get("phone", "phonenumber", "mobile", "mobilenumber", "contact", "contactnumber", "whatsapp", "whatsappnumber", "telephone"),
    address: get("address", "fulladdress", "location", "businessaddress", "completeaddress", "streetaddress"),
    area: get("area", "locality", "neighborhood", "suburb", "zone", "arealocality", "locationarea"),
    city: get("city", "town", "district"),
    latitude: get("latitude", "lat"),
    longitude: get("longitude", "lng", "long", "lon"),
    priority: get("priority") || "Normal",
    status: get("status", "visitstatus") || "Not Visited",
    followupDate: get("followupdate", "followup", "nextfollowup", "nextfollowupdate"),
    notes: get("notes", "remarks", "comments", "description")
  };
}

function importBusinessRows(rows) {
  const existing = getBusinesses();
  const working = [...existing];
  let imported = 0, duplicates = 0, invalid = 0;
  const duplicateRows = [], invalidRows = [];

  rows.forEach((row, index) => {
    const business = mapImportedBusiness(row);
    const rowNumber = index + 2;
    if (!business.name) {
      invalid++;
      invalidRows.push({ row: rowNumber, reason: "Missing business name; check the name column heading and cell." });
      return;
    }
    const duplicate = findDuplicateBusiness(business, working);
    if (duplicate) {
      duplicates++;
      duplicateRows.push({ row: rowNumber, name: business.name });
      return;
    }
    const now = new Date().toISOString();
    working.push({
      id: generateBusinessId(), ...business,
      createdAt: now, updatedAt: now
    });
    imported++;
  });

  if (imported && !saveBusinesses(working)) {
    throw new Error("Could not save imported records. Export a backup and check browser storage.");
  }
  return { imported, duplicates, invalid, totalRows: rows.length, duplicateRows, invalidRows };
}

/* EXPORT CSV */

function exportBusinessesCSV() {
  const businesses = getBusinesses();

  if (!businesses.length) {
    alert("No business records available to export.");
    return;
  }

  const headers = [
    "Business Name",
    "Category",
    "Contact Person",
    "Phone",
    "Address",
    "Area",
    "City",
    "Latitude",
    "Longitude",
    "Priority",
    "Status",
    "Follow-up Date",
    "Notes"
  ];

  const rows = businesses.map(item => [
    item.name,
    item.category,
    item.contactPerson,
    item.phone,
    item.address,
    item.area,
    item.city,
    item.latitude,
    item.longitude,
    item.priority,
    item.status,
    item.followupDate,
    item.notes
  ]);

  const escapeCSV = value => {
    const text = String(value ?? "");
    return '"' + text.replace(/"/g, '""') + '"';
  };

  const csv = [
    headers,
    ...rows
  ]
    .map(row => row.map(escapeCSV).join(","))
    .join("\r\n");

  const blob = new Blob(
    ["\uFEFF" + csv],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "BDE_Business_Database.csv";

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}
