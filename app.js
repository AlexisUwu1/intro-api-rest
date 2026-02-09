// ====== Config ======
const API_BASE = "https://698a177bc04d974bc6a1535b.mockapi.io/api/v1/dispositivos_IoT";

const DIRECCIONES = {
  1: "Adelante",
  2: "Detener",
  3: "Atras",
  4: "Vuelta derecha adelante",
  5: "Vuelta izquierda adelante",
  6: "Vuelta derecha atras",
  7: "Vuelta izquierda atras",
  8: "Giro 90° derecha",
  9: "Giro 90° izquierda",
};

// ====== DOM ======
const tbody = document.getElementById("tbody");
const statusBar = document.getElementById("statusBar");
const countBadge = document.getElementById("countBadge");
const endpointLabel = document.getElementById("endpointLabel");

const btnNew = document.getElementById("btnNew");
const btnReload = document.getElementById("btnReload");

const searchInput = document.getElementById("searchInput");
const btnClearSearch = document.getElementById("btnClearSearch");
const filterDireccion = document.getElementById("filterDireccion");

// Modal/Form
const deviceModalEl = document.getElementById("deviceModal");
const deviceModal = new bootstrap.Modal(deviceModalEl);
const modalTitle = document.getElementById("modalTitle");

const deviceForm = document.getElementById("deviceForm");
const idInput = document.getElementById("id");
const deviceNameInput = document.getElementById("deviceName");
const ipClientInput = document.getElementById("ipClient");
const direccionCodeSelect = document.getElementById("direccionCode");
const direccionTextInput = document.getElementById("direccionText");
const dateTimeInput = document.getElementById("dateTime");

// Toast
const toastEl = document.getElementById("appToast");
const toast = new bootstrap.Toast(toastEl, { delay: 2500 });
const toastTitle = document.getElementById("toastTitle");
const toastBody = document.getElementById("toastBody");
const toastTime = document.getElementById("toastTime");

// ====== State ======
let allItems = [];
let isSaving = false;

// ====== Helpers ======
function showStatus(message, type = "info") {
  statusBar.className = `alert alert-${type}`;
  statusBar.textContent = message;
  statusBar.classList.remove("d-none");
}

function hideStatus() {
  statusBar.classList.add("d-none");
}

function notify(title, message) {
  toastTitle.textContent = title;
  toastBody.textContent = message;
  toastTime.textContent = "ahora";
  toast.show();
}

function toLocalDatetimeValue(dateLike) {
  // Convierte ISO o Date a "YYYY-MM-DDTHH:mm" para datetime-local
  const d = dateLike ? new Date(dateLike) : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const mi = pad(d.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
}

function isValidIPv4(ip) {
  // Simple validación IPv4
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return false;
  return parts.every(p => {
    if (!/^\d+$/.test(p)) return false;
    const n = Number(p);
    return n >= 0 && n <= 255;
  });
}

function directionTextFromCode(code) {
  return DIRECCIONES[Number(code)] || "Desconocida";
}

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getFilteredItems() {
  const q = searchInput.value.trim().toLowerCase();
  const dir = filterDireccion.value;

  return allItems.filter(item => {
    const dirText = item.direccionText || directionTextFromCode(item.direccionCode);
    const hayDir = dir ? String(item.direccionCode) === dir : true;

    const haySearch = q
      ? (
          String(item.id).toLowerCase().includes(q) ||
          String(item.deviceName || "").toLowerCase().includes(q) ||
          String(item.ipClient || "").toLowerCase().includes(q) ||
          String(dirText).toLowerCase().includes(q)
        )
      : true;

    return hayDir && haySearch;
  });
}

function render() {
  const items = getFilteredItems();

  countBadge.textContent = items.length;
  tbody.innerHTML = "";

  if (items.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="text-center text-secondary py-4">
          <i class="bi bi-inbox"></i> No hay registros para mostrar.
        </td>
      </tr>
    `;
    return;
  }

  const rows = items.map(item => {
    const dirCode = Number(item.direccionCode);
    const dirText = item.direccionText || directionTextFromCode(dirCode);
    const dateStr = item.dateTime ? new Date(item.dateTime).toLocaleString() : "—";

    return `
      <tr>
        <td class="text-secondary">${escapeHtml(item.id)}</td>
        <td>
          <div class="fw-semibold">${escapeHtml(item.deviceName || "—")}</div>
          <div class="small text-secondary">code: <span class="badge text-bg-secondary">${dirCode || "—"}</span></div>
        </td>
        <td>
          <span class="badge text-bg-primary">${escapeHtml(dirText)}</span>
        </td>
        <td class="text-secondary">${escapeHtml(dateStr)}</td>
        <td class="text-secondary">${escapeHtml(item.ipClient || "—")}</td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-light me-2" data-action="edit" data-id="${escapeHtml(item.id)}">
            <i class="bi bi-pencil-square"></i>
          </button>
          <button class="btn btn-sm btn-outline-danger" data-action="delete" data-id="${escapeHtml(item.id)}">
            <i class="bi bi-trash3"></i>
          </button>
        </td>
      </tr>
    `;
  }).join("");

  tbody.innerHTML = rows;
}

// ====== API Calls ======
async function apiGetAll() {
  showStatus("Cargando datos…", "info");
  try {
    const res = await fetch(API_BASE);
    if (!res.ok) throw new Error(`Error GET: ${res.status}`);
    const data = await res.json();
    allItems = Array.isArray(data) ? data : [];
    hideStatus();
    render();
    notify("Listo", "Datos cargados correctamente.");
  } catch (err) {
    showStatus("No se pudieron cargar los datos. Revisa tu endpoint o conexión.", "danger");
    console.error(err);
  }
}

async function apiCreate(payload) {
  const res = await fetch(API_BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Error POST: ${res.status}`);
  return res.json();
}

async function apiUpdate(id, payload) {
  const res = await fetch(`${API_BASE}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Error PUT: ${res.status}`);
  return res.json();
}

async function apiDelete(id) {
  const res = await fetch(`${API_BASE}/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`Error DELETE: ${res.status}`);
  return res.json();
}

// ====== Modal/Form logic ======
function fillDireccionSelects() {
  // Modal select (codes)
  direccionCodeSelect.innerHTML = "";
  Object.entries(DIRECCIONES).forEach(([code, text]) => {
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = `${code} - ${text}`;
    direccionCodeSelect.appendChild(opt);
  });

  // Filter select
  filterDireccion.innerHTML = `<option value="">Todas las direcciones</option>`;
  Object.entries(DIRECCIONES).forEach(([code, text]) => {
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = `${code} - ${text}`;
    filterDireccion.appendChild(opt);
  });
}

function setDireccionTextFromSelect() {
  direccionTextInput.value = directionTextFromCode(direccionCodeSelect.value);
}

function openCreateModal() {
  modalTitle.textContent = "Nuevo dispositivo";
  idInput.value = "";

  deviceNameInput.value = "";
  ipClientInput.value = "";
  direccionCodeSelect.value = "1";
  setDireccionTextFromSelect();
  dateTimeInput.value = toLocalDatetimeValue(new Date());

  deviceModal.show();
}

function openEditModal(item) {
  modalTitle.textContent = `Editar dispositivo #${item.id}`;
  idInput.value = item.id;

  deviceNameInput.value = item.deviceName ?? "";
  ipClientInput.value = item.ipClient ?? "";
  direccionCodeSelect.value = String(item.direccionCode ?? 1);
  setDireccionTextFromSelect();
  dateTimeInput.value = toLocalDatetimeValue(item.dateTime ?? new Date());

  deviceModal.show();
}

function getFormPayload() {
  const deviceName = deviceNameInput.value.trim();
  const ipClient = ipClientInput.value.trim();
  const direccionCode = Number(direccionCodeSelect.value);
  const direccionText = directionTextFromCode(direccionCode);
  const dateTime = new Date(dateTimeInput.value).toISOString();

  return { deviceName, ipClient, direccionCode, direccionText, dateTime };
}

function validateForm(payload) {
  if (!payload.deviceName) return "El nombre del dispositivo es obligatorio.";
  if (!payload.ipClient) return "La IP del cliente es obligatoria.";
  if (!isValidIPv4(payload.ipClient)) return "La IP no parece válida (IPv4).";
  if (!payload.direccionCode || !DIRECCIONES[payload.direccionCode]) return "Selecciona una dirección válida.";
  if (!payload.dateTime) return "La fecha/hora es obligatoria.";
  return null;
}

// ====== Events ======
btnNew.addEventListener("click", openCreateModal);
btnReload.addEventListener("click", apiGetAll);

btnClearSearch.addEventListener("click", () => {
  searchInput.value = "";
  render();
});
searchInput.addEventListener("input", render);
filterDireccion.addEventListener("change", render);

direccionCodeSelect.addEventListener("change", setDireccionTextFromSelect);

deviceForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (isSaving) return;

  const payload = getFormPayload();
  const error = validateForm(payload);
  if (error) {
    notify("Validación", error);
    return;
  }

  try {
    isSaving = true;

    const id = idInput.value.trim();
    showStatus("Guardando…", "info");

    if (!id) {
      await apiCreate(payload);
      notify("Creado", "Registro creado correctamente.");
    } else {
      await apiUpdate(id, payload);
      notify("Actualizado", "Registro actualizado correctamente.");
    }

    deviceModal.hide();
    await apiGetAll();
    hideStatus();
  } catch (err) {
    console.error(err);
    showStatus("No se pudo guardar. Revisa consola/endpoint.", "danger");
    notify("Error", "No se pudo guardar el registro.");
  } finally {
    isSaving = false;
  }
});

tbody.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const action = btn.dataset.action;
  const id = btn.dataset.id;

  const item = allItems.find(x => String(x.id) === String(id));
  if (!item) return;

  if (action === "edit") {
    openEditModal(item);
  }

  if (action === "delete") {
    const ok = confirm(`¿Seguro que quieres eliminar el registro #${id}?`);
    if (!ok) return;

    try {
      showStatus("Eliminando…", "info");
      await apiDelete(id);
      notify("Eliminado", "Registro eliminado correctamente.");
      await apiGetAll();
      hideStatus();
    } catch (err) {
      console.error(err);
      showStatus("No se pudo eliminar. Revisa consola/endpoint.", "danger");
      notify("Error", "No se pudo eliminar el registro.");
    }
  }
});

// ====== Init ======
endpointLabel.textContent = API_BASE;
fillDireccionSelects();
setDireccionTextFromSelect();
apiGetAll();