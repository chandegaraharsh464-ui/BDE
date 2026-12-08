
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

/* IMPORT EXCEL OR CSV */

async function importBusinessFile(file) {
  if (!file) {
    throw new Error("Please select a file.");
  }

  const extension = file.name.split(".").pop().toLowerCase();

  let rows = [];

  if (extension === "csv") {
    const text = await file.text();
    rows = parseCSV(text);
  } else if (["xlsx", "xls"].includes(extension)) {
    if (typeof XLSX === "undefined") {
      throw new Error("Excel library could not load. Please use CSV.");
    }

    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });

    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    rows = XLSX.utils.sheet_to_json(sheet, {
      defval: ""
    });
  } else {
    throw new Error("Only CSV, XLSX and XLS files are supported.");
  }

  return importBusinessRows(rows);
}

/* CSV PARSER */

function parseCSV(text) {
  const rows = [];
  let row = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && insideQuotes && next === '"') {
      value += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      row.push(value);
      value = "";
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && next === "\n") i++;

      row.push(value);

      if (row.some(cell => String(cell).trim() !== "")) {
        rows.push(row);
      }

      row = [];
      value = "";
    } else {
      value += char;
    }
  }

  row.push(value);

  if (row.some(cell => String(cell).trim() !== "")) {
    rows.push(row);
  }

  if (rows.length < 2) return [];

  const headers = rows[0].map(header =>
    normalizeText(header).replace(/[^a-z0-9]/g, "")
  );

  return rows.slice(1).map(values => {
    const object = {};

    headers.forEach((header, index) => {
      object[header] = values[index] ?? "";
    });

    return object;
  });
}

/* MAP IMPORT COLUMN NAMES */

function mapImportedBusiness(row) {
  const get = (...keys) => {
    for (const key of keys) {
      if (row[key] !== undefined && row[key] !== "") {
        return String(row[key]).trim();
      }
    }

    return "";
  };

  return {
    name: get("businessname", "name", "salonname", "clinicname"),
    category: get("category", "type", "businesstype") || "Salon",
    contactPerson: get("contactperson", "owner", "contactname"),
    phone: get("phone", "phonenumber", "mobile", "contact"),
    address: get("address", "fulladdress", "location"),
    area: get("area", "locality", "neighborhood"),
    city: get("city"),
    latitude: get("latitude", "lat"),
    longitude: get("longitude", "lng", "long", "longitude"),
    priority: get("priority") || "Normal",
    status: get("status", "visitstatus") || "Not Visited",
    followupDate: get("followupdate", "followup"),
    notes: get("notes", "remarks")
  };
}

/* IMPORT BUSINESS ROWS */

function importBusinessRows(rows) {
  const businesses = getBusinesses();

  let imported = 0;
  let duplicates = 0;
  let invalid = 0;

  const duplicateRows = [];

  rows.forEach((row, index) => {
    const business = mapImportedBusiness(row);

    if (!business.name) {
      invalid++;
      return;
    }

    const duplicate = findDuplicateBusiness(business, businesses);

    if (duplicate) {
      duplicates++;

      duplicateRows.push({
        row: index + 2,
        name: business.name
      });

      return;
    }

    const result = addBusiness(business);

    if (result.success) {
      businesses.push(result.business);
      imported++;
    } else {
      invalid++;
    }
  });

  return {
    imported,
    duplicates,
    invalid,
    duplicateRows
  };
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
