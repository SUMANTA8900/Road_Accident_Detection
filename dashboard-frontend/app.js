const API_BASE = "http://localhost:3000";

const defaultLocation = [22.722, 88.481];

const map = L.map("map").setView(defaultLocation, 14);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);

function responderIcon(type) {
  const label = type === "hospital" ? "H" : type === "police" ? "P" : "R";
  const color = type === "hospital" ? "#15803d" : type === "police" ? "#7e22ce" : "#475569";
  return L.divIcon({ className: "responder-icon", html: `<span style="background:${color}">${label}</span>`, iconSize: [32, 32], iconAnchor: [16, 16] });
}

const legend = L.control({ position: "bottomright" });
legend.onAdd = () => {
  const box = L.DomUtil.create("div", "map-legend");
  box.innerHTML = `<strong>Map legend</strong>
    <div><i style="background:#2563eb"></i>Selected location</div>
    <div><i style="background:#ef4444"></i>Live accident</div>
    <div><i style="background:#f97316"></i>Saved accident</div>
    <div><i style="background:#15803d"></i>Hospital (H)</div>
    <div><i style="background:#7e22ce"></i>Police (P)</div>
    <div><i style="background:#475569"></i>Other responder (R)</div>
    <small>Lines are straight connections, not road routes.</small>`;
  return box;
};
legend.addTo(map);

// Pin used to choose location before uploading a video
const selectedLocationMarker = L.marker(defaultLocation, {
  draggable: true,
}).addTo(map);

selectedLocationMarker
  .bindPopup("Selected accident location. Click map or drag this pin.")
  .openPopup();

function setSelectedLocation(latitude, longitude) {
  document.getElementById("lat").value = latitude.toFixed(6);
  document.getElementById("lng").value = longitude.toFixed(6);

  selectedLocationMarker.setLatLng([latitude, longitude]);
}

map.on("click", (event) => {
  setSelectedLocation(event.latlng.lat, event.latlng.lng);
});

selectedLocationMarker.on("dragend", () => {
  const location = selectedLocationMarker.getLatLng();
  setSelectedLocation(location.lat, location.lng);
});

// Only live accidents are added to the main map and Live Alerts section
const socket = io(API_BASE);

socket.on("new_accident", (accident) => {
  addLiveAccident(accident);
});

function addLiveAccident(data) {
  const latitude = Number(data.lat);
  const longitude = Number(data.lng);

  L.circleMarker([latitude, longitude], {
    color: "red",
    fillColor: "#ef4444",
    fillOpacity: 0.9,
    radius: 10,
  })
    .addTo(map)
    .bindPopup(`Accident detected<br>Location: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`)
    .openPopup();

  const responders = data.dispatchedResponders || [];

  responders.forEach((responder) => {
    const responderLabel = document.createElement("div");
    const nearest = (data.nearest || []).find(item => item.id === responder._id);
    const distance = nearest ? ` — ${nearest.distanceKm.toFixed(2)} km straight-line` : '';
    responderLabel.textContent = `${responder.name} (${responder.type})${distance}`;
    L.marker([responder.lat, responder.lng], {
      icon: responderIcon(responder.type),
      title: `${responder.name} (${responder.type})`,
    })
      .addTo(map)
      .bindPopup(responderLabel);

    L.polyline(
      [
        [latitude, longitude],
        [responder.lat, responder.lng],
      ],
      { color: "blue", weight: 3 },
    ).addTo(map);
  });

  const card = document.createElement("div");

  card.className =
    "p-4 rounded shadow text-white bg-red-500 flex justify-between";

  card.innerHTML = `
        <div>
            <h3 class="font-bold">CRASH DETECTED</h3>
            <p class="text-xs">${new Date(data.timestamp).toLocaleString()}</p>
            <p class="text-xs mt-1">
                Location: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}
            </p>
        </div>
        <img
            src="${API_BASE}${data.evidencePath}"
            class="w-16 h-16 object-cover rounded cursor-pointer"
            onclick="window.open(this.src)"
        >
    `;

  document.getElementById("alertsContainer").prepend(card);
  const details = document.createElement("div");
  details.className = "text-xs mt-1";
  for (const type of ["hospital", "police"]) {
    const match = (data.nearest || []).find(item => item.type === type);
    const line = document.createElement("p");
    line.textContent = match ? `Nearest registered ${type}: ${match.name} (${match.distanceKm.toFixed(2)} km straight-line)` : `No registered ${type} available.`;
    details.appendChild(line);
  }
  card.firstElementChild.appendChild(details);
}

// Saved history is loaded only when the user opens History
let historyLoaded = false;

async function toggleHistory() {
  const panel = document.getElementById("historyPanel");

  panel.classList.toggle("hidden");

  if (historyLoaded) {
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/api/history`);
    const history = await response.json();

    history.forEach(addHistoryCard);

    historyLoaded = true;
  } catch (error) {
    console.error(error);
    document.getElementById("historyContainer").innerHTML =
      "<p class='text-sm text-red-600'>Could not load saved history.</p>";
  }
}

function addHistoryCard(data) {
  const latitude = Number(data.lat);
  const longitude = Number(data.lng);

  const card = document.createElement("div");

  card.className = "p-3 rounded border bg-gray-50 text-sm";

  card.innerHTML = `
        <p class="font-bold text-red-600">Saved Accident</p>
        <p>${new Date(data.timestamp).toLocaleString()}</p>
        <p>Location: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}</p>
        <button
            class="mt-2 bg-blue-600 text-white px-3 py-1 rounded"
            onclick="showHistoryLocation(${latitude}, ${longitude})"
        >
            Show on Map
        </button>
    `;

  document.getElementById("historyContainer").appendChild(card);
}

let historyMapMarker = null;

function showHistoryLocation(latitude, longitude) {
  if (historyMapMarker) {
    map.removeLayer(historyMapMarker);
  }

  historyMapMarker = L.circleMarker([latitude, longitude], {
    color: "orange",
    fillColor: "#f97316",
    fillOpacity: 0.9,
    radius: 10,
  })
    .addTo(map)
    .bindPopup("Saved accident location")
    .openPopup();

  map.flyTo([latitude, longitude], 15);
}

async function uploadVideo() {
  const fileInput = document.getElementById("videoUpload");
  const statusText = document.getElementById("statusText");

  if (!fileInput.files[0]) {
    statusText.innerText = "Please choose a video first.";
    return;
  }

  const formData = new FormData();

  formData.append("video", fileInput.files[0]);
  formData.append("lat", document.getElementById("lat").value);
  formData.append("lng", document.getElementById("lng").value);

  statusText.innerText = "Analyzing video...";

  try {
    const response = await fetch(`${API_BASE}/api/upload-video`, {
      method: "POST",
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Processing failed.");

    statusText.innerText = data.data
      ? "Accident detected and sent to control room."
      : "No accident detected.";
  } catch (error) {
    console.error(error);
    statusText.innerText = error.message || "Upload failed.";
  }
}
