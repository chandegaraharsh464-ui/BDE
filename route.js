
/* =========================================
   BDE ROUTE PLANNER V2
   ROUTE ENGINE
========================================= */

const BDERoute = (() => {
  let map = null;
  let markerLayer = null;
  let routeLine = null;
  let currentRoute = [];

  const OSRM_URL = "https://router.project-osrm.org/route/v1/driving/";

  function distanceKm(a, b) {
    const toRad = value => value * Math.PI / 180;
    const earthRadius = 6371;

    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lng - a.lng);

    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);

    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) *
      Math.sin(dLon / 2) ** 2;

    return 2 * earthRadius *
      Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  function getCoordinates(business) {
    if (
      Number.isFinite(Number(business.latitude)) &&
      Number.isFinite(Number(business.longitude))
    ) {
      return {
        lat: Number(business.latitude),
        lng: Number(business.longitude)
      };
    }

    return null;
  }

  function priorityScore(priority) {
    return {
      High: 3,
      Medium: 2,
      Low: 1
    }[priority] || 2;
  }

  function balancedScore(current, candidate, start) {
    const distance = distanceKm(current, candidate);
    const priority = priorityScore(candidate.priority);
    const rating = Number(candidate.rating) || 0;

    const priorityBonus = priority * 0.8;
    const ratingBonus = Math.min(rating, 5) * 0.15;

    const startDistance = distanceKm(start, candidate);
    const returnPenalty = startDistance * 0.05;

    return distance - priorityBonus -
      ratingBonus + returnPenalty;
  }

  function optimiseRoute(start, businesses, mode = "balanced") {
    const remaining = businesses
      .map(item => ({
        ...item,
        coordinates: getCoordinates(item)
      }))
      .filter(item => item.coordinates);

    const ordered = [];
    let current = start;

    while (remaining.length) {
      let bestIndex = 0;
      let bestScore = Infinity;

      remaining.forEach((business, index) => {
        const distance = distanceKm(
          current,
          business.coordinates
        );

        let score = distance;

        if (mode === "priority") {
          score = distance -
            priorityScore(business.priority) * 2;
        } else if (mode === "balanced") {
          score = balancedScore(
            current,
            business,
            start
          );
        }

        if (score < bestScore) {
          bestScore = score;
          bestIndex = index;
        }
      });

      const next = remaining.splice(bestIndex, 1)[0];

      ordered.push(next);
      current = next.coordinates;
    }

    return ordered;
  }

  async function getRoadRoute(points) {
    if (points.length < 2) {
      return null;
    }

    try {
      const coordinates = points
        .map(point => `${point.lng},${point.lat}`)
        .join(";");

      const url =
        `${OSRM_URL}${coordinates}` +
        "?overview=full&geometries=geojson&steps=true";

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Road routing unavailable");
      }

      const data = await response.json();

      if (!data.routes || !data.routes.length) {
        throw new Error("No route found");
      }

      const route = data.routes[0];

      return {
        distanceKm: route.distance / 1000,
        durationMinutes: route.duration / 60,
        geometry: route.geometry.coordinates.map(
          ([lng, lat]) => [lat, lng]
        ),
        legs: route.legs.map(leg => ({
          distanceKm: leg.distance / 1000,
          durationMinutes: leg.duration / 60
        }))
      };

    } catch (error) {
      console.warn("Road route fallback:", error.message);

      let totalDistance = 0;

      for (let i = 1; i < points.length; i++) {
        totalDistance += distanceKm(
          points[i - 1],
          points[i]
        ) * 1.3;
      }

      return {
        distanceKm: totalDistance,
        durationMinutes: totalDistance / 25 * 60,
        geometry: points.map(point => [
          point.lat,
          point.lng
        ]),
        legs: [],
        fallback: true
      };
    }
  }

  function initialiseMap(elementId = "routeMap") {
    if (!window.L) {
      console.warn("Leaflet map library unavailable.");
      return null;
    }

    const element = document.getElementById(elementId);

    if (!element) return null;

    if (map) {
      map.remove();
      map = null;
    }

    map = L.map(elementId).setView(
      [21.1702, 72.8311],
      12
    );

    L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19
      }
    ).addTo(map);

    markerLayer = L.layerGroup().addTo(map);

    return map;
  }

  function drawMap(start, orderedBusinesses, roadData) {
    if (!map) {
      initialiseMap();
    }

    if (!map) return;

    markerLayer.clearLayers();

    if (routeLine) {
      map.removeLayer(routeLine);
      routeLine = null;
    }

    const allPoints = [start];

    orderedBusinesses.forEach((business, index) => {
      const coordinates = business.coordinates;

      allPoints.push(coordinates);

      const marker = L.marker([
        coordinates.lat,
        coordinates.lng
      ]);

      marker.bindPopup(`
        <strong>${index + 1}. ${escapeHTML(business.name)}</strong><br>
        ${escapeHTML(business.category || "")}<br>
        ${escapeHTML(business.address || "")}
      `);

      marker.addTo(markerLayer);
    });

    L.marker([start.lat, start.lng])
      .bindPopup("<strong>Starting Point</strong>")
      .addTo(markerLayer);

    if (roadData && roadData.geometry.length) {
      routeLine = L.polyline(
        roadData.geometry,
        {
          color: "#2563eb",
          weight: 5,
          opacity: 0.8
        }
      ).addTo(map);
    }

    const bounds = L.latLngBounds(
      allPoints.map(point => [
        point.lat,
        point.lng
      ])
    );

    map.fitBounds(bounds, {
      padding: [35, 35]
    });

    setTimeout(() => map.invalidateSize(), 200);
  }

  function escapeHTML(value) {
    return String(value || "").replace(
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

  function moveStop(index, direction) {
    const newIndex = index + direction;

    if (
      newIndex < 0 ||
      newIndex >= currentRoute.length
    ) {
      return currentRoute;
    }

    const temporary = currentRoute[index];

    currentRoute[index] = currentRoute[newIndex];
    currentRoute[newIndex] = temporary;

    return currentRoute;
  }

  function getGoogleMapsUrl(start, businesses) {
    const points = [
      start,
      ...businesses.map(item => item.coordinates)
    ];

    const origin = `${points[0].lat},${points[0].lng}`;

    const destination = points.length > 1
      ? `${points[points.length - 1].lat},${points[points.length - 1].lng}`
      : origin;

    const waypoints = points
      .slice(1, -1)
      .map(point => `${point.lat},${point.lng}`)
      .join("|");

    let url =
      "https://www.google.com/maps/dir/?api=1" +
      `&origin=${encodeURIComponent(origin)}` +
      `&destination=${encodeURIComponent(destination)}` +
      "&travelmode=driving";

    if (waypoints) {
      url += `&waypoints=${encodeURIComponent(waypoints)}`;
    }

    return url;
  }

  async function build(start, businesses, mode = "balanced") {
    if (!start) {
      throw new Error("Please select a starting point.");
    }

    if (!Array.isArray(businesses)) {
      throw new Error("Invalid business list.");
    }

    currentRoute = optimiseRoute(
      start,
      businesses,
      mode
    );

    const points = [
      start,
      ...currentRoute.map(item => item.coordinates)
    ];

    const roadData = await getRoadRoute(points);

    drawMap(start, currentRoute, roadData);

    return {
      start,
      businesses: currentRoute,
      roadData,
      googleMapsUrl: getGoogleMapsUrl(
        start,
        currentRoute
      )
    };
  }

  return {
    distanceKm,
    getCoordinates,
    optimiseRoute,
    getRoadRoute,
    initialiseMap,
    drawMap,
    moveStop,
    getGoogleMapsUrl,
    build,
    getCurrentRoute: () => currentRoute
  };
})();

window.BDERoute = BDERoute;
