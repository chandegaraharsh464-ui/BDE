/* =====================================
   BDE ROUTE PLANNER
   ROUTE MANAGEMENT
===================================== */

let routeMap = null;
let routeMarkers = [];
let currentRoute = [];

/* DISTANCE BETWEEN TWO COORDINATES */

function calculateDistance(lat1, lon1, lat2, lon2) {
  const earthRadius = 6371;

  const toRadians = value => value * Math.PI / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
    Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadius * c;
}

/* VALIDATE COORDINATES */

function hasValidCoordinates(business) {
  const lat = Number(business.latitude);
  const lng = Number(business.longitude);

  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    business.latitude !== "" &&
    business.longitude !== ""
  );
}

/* PRIORITY SCORE */

function getPriorityScore(priority) {
  const scores = {
    "Very High": 3,
    "High": 2,
    "Normal": 1
  };

  return scores[priority] || 1;
}

/* FILTER ROUTE BUSINESSES */

function getRouteBusinesses(city, area) {
  return getBusinesses().filter(business => {
    const cityMatches =
      !city ||
      normalizeText(business.city) === normalizeText(city);

    const areaMatches =
      !area ||
      normalizeText(business.area).includes(normalizeText(area));

    const unfinished =
      !["Onboarded", "Not Interested"].includes(business.status);

    return cityMatches && areaMatches && unfinished;
  });
}

/* GENERATE ROUTE */

function generateOptimizedRoute(businesses, startPoint) {
  const available = businesses.filter(hasValidCoordinates);

  if (!available.length) {
    return {
      route: [],
      missingCoordinates: businesses.length
    };
  }

  const route = [];

  let currentPoint = {
    latitude: Number(startPoint.latitude),
    longitude: Number(startPoint.longitude)
  };

  const remaining = [...available];

  while (remaining.length > 0) {

    const ranked = remaining.map(business => {
      const distance = calculateDistance(
        currentPoint.latitude,
        currentPoint.longitude,
        Number(business.latitude),
        Number(business.longitude)
      );

      return {
        business,
        distance,
        priority: getPriorityScore(business.priority)
      };
    });

    ranked.sort((a, b) => {
      // Prefer nearer businesses.
      // Use priority as a tie-breaker for similar distances.
      if (Math.abs(a.distance - b.distance) <= 0.5) {
        return b.priority - a.priority;
      }

      return a.distance - b.distance;
    });

    const selected = ranked[0];

    route.push({
      ...selected.business,
      distanceFromPrevious: selected.distance
    });

    currentPoint = {
      latitude: Number(selected.business.latitude),
      longitude: Number(selected.business.longitude)
    };

    const index = remaining.findIndex(
      item => item.id === selected.business.id
    );

    remaining.splice(index, 1);
  }

  return {
    route,
    missingCoordinates: businesses.length - available.length
  };
}

/* INITIALIZE MAP */

function initializeRouteMap() {
  if (routeMap) {
    setTimeout(() => routeMap.invalidateSize(), 100);
    return routeMap;
  }

  if (typeof L === "undefined") {
    console.error("Leaflet map library is unavailable.");
    return null;
  }

  routeMap = L.map("map").setView([22.3039, 70.8022], 11);

  L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19
    }
  ).addTo(routeMap);

  return routeMap;
}

/* CLEAR MAP MARKERS */

function clearRouteMarkers() {
  routeMarkers.forEach(marker => {
    marker.remove();
  });

  routeMarkers = [];
}

/* DISPLAY ROUTE ON MAP */

function displayRouteOnMap(route, startPoint) {
  const map = initializeRouteMap();

  if (!map) return;

  clearRouteMarkers();

  const mapPoints = [];

  if (
    Number.isFinite(Number(startPoint.latitude)) &&
    Number.isFinite(Number(startPoint.longitude))
  ) {
    mapPoints.push([
      Number(startPoint.latitude),
      Number(startPoint.longitude)
    ]);
  }

  route.forEach((business, index) => {
    const latitude = Number(business.latitude);
    const longitude = Number(business.longitude);

    const marker = L.marker([latitude, longitude])
      .addTo(map)
      .bindPopup(
        `<strong>${escapeMapText(business.name)}</strong><br>` +
        `Stop ${index + 1}<br>` +
        `${escapeMapText(business.area || "")}`
      );

    routeMarkers.push(marker);

    mapPoints.push([latitude, longitude]);
  });

  if (mapPoints.length > 0) {
    map.fitBounds(mapPoints, {
      padding: [35, 35],
      maxZoom: 15
    });
  }
}

/* ESCAPE TEXT FOR MAP POPUPS */

function escapeMapText(value) {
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

/* GOOGLE MAPS NAVIGATION */

function openBusinessInGoogleMaps(business) {
  if (!hasValidCoordinates(business)) {
    alert("This business does not have valid coordinates.");
    return;
  }

  const destination =
    `${business.latitude},${business.longitude}`;

  const url =
    "https://www.google.com/maps/dir/?api=1" +
    "&destination=" + encodeURIComponent(destination) +
    "&travelmode=driving";

  window.open(url, "_blank", "noopener,noreferrer");
}

/* DISPLAY ROUTE LIST */

function displayRouteList(route, missingCoordinates = 0) {
  const container = document.getElementById("route-result");

  if (!container) return;

  if (!route.length) {
    container.innerHTML =
      "<p>No businesses with valid coordinates were found.</p>";

    return;
  }

  let totalDistance = 0;

  const routeHTML = route.map((business, index) => {
    totalDistance += business.distanceFromPrevious;

    return `
      <div class="schedule-item">
        <div>
          <strong>${index + 1}. ${escapeMapText(business.name)}</strong>
          <small>
            ${escapeMapText(business.area || "")} |
            ${escapeMapText(business.priority)}
          </small>
          <small>
            ${business.distanceFromPrevious.toFixed(2)} km from previous stop
          </small>
        </div>

        <button
          class="table-action"
          data-open-map="${business.id}"
        >
          Navigate
        </button>
      </div>
    `;
  }).join("");

  container.innerHTML = `
    <h3>Suggested Visit Sequence</h3>
    <p><strong>${route.length}</strong> stops planned</p>
    <p><strong>${totalDistance.toFixed(2)} km</strong> estimated straight-line distance</p>
    ${missingCoordinates
      ? `<p>${missingCoordinates} businesses excluded because coordinates are missing.</p>`
      : ""}
    ${routeHTML}
  `;

  container.querySelectorAll("[data-open-map]").forEach(button => {
    button.addEventListener("click", () => {
      const business = getBusinessById(button.dataset.openMap);

      if (business) {
        openBusinessInGoogleMaps(business);
      }
    });
  });
}

/* MAIN ROUTE PLANNING FUNCTION */

function planDailyRoute() {
  const city = document.getElementById("route-city").value.trim();
  const area = document.getElementById("route-area").value.trim();
  const startValue = document.getElementById("start-location").value.trim();

  if (!city) {
    alert("Please enter a city.");
    return;
  }

  const coordinates = startValue.split(",").map(value => Number(value.trim()));

  if (
    coordinates.length !== 2 ||
    !Number.isFinite(coordinates[0]) ||
    !Number.isFinite(coordinates[1]) ||
    Math.abs(coordinates[0]) > 90 ||
    Math.abs(coordinates[1]) > 180
  ) {
    alert("Enter starting coordinates as latitude, longitude.");
    return;
  }

  const businesses = getRouteBusinesses(city, area);

  if (!businesses.length) {
    alert("No eligible businesses found for this city or area.");
    return;
  }

  const result = generateOptimizedRoute(businesses, {
    latitude: coordinates[0],
    longitude: coordinates[1]
  });

  currentRoute = result.route;

  displayRouteList(
    result.route,
    result.missingCoordinates
  );

  displayRouteOnMap(result.route, {
    latitude: coordinates[0],
    longitude: coordinates[1]
  });

  if (result.route.length) {
    alert("Your suggested route has been generated.");
  }
}
