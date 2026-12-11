// =========================================================
// CONFIGURACIÓN Y CLIENTE API (MOVIALERTA QUITO)
// =========================================================

// Resolver URL base según entorno (desarrollo local o despliegue en Render)
const API_URL = ["localhost", "127.0.0.1"].includes(location.hostname)
  ? "http://localhost:3000"
  : "https://movialerta-quito.onrender.com";

// Obtener token JWT y exigir sesión activa antes de inicializar la vista
const token = localStorage.getItem("access_token");
const $ = (id) => document.getElementById(id);

// Estado en memoria de incidencias, catálogo de rutas y criterio de ordenamiento activo
let incidencias = [];
let rutas = [];
let ordenIncidencias = "id-asc";

if (!token) location.replace("Login.html");

// Ejecutar peticiones autenticadas contra el backend y gestionar expiración, permisos o errores HTTP
async function api(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${token}`,
      ...options.headers
    }
  });
  const data = await response.json().catch(() => ({}));

  // Limpiar credenciales y redirigir si el token expiró o el usuario carece de rol administrativo
  if (response.status === 401 || response.status === 403) {
    localStorage.removeItem("access_token");
    localStorage.removeItem("usuario");
    location.replace("Login.html");
    throw new Error("Sesión expirada o no tienes permisos de administrador.");
  }
  if (!response.ok) {
    throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message || `Error HTTP ${response.status}`);
  }
  return data;
}

// Escapar caracteres especiales HTML para interpolaciones seguras en plantillas de texto/HTML
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

// =========================================================
// RENDERIZADO, FILTRADO Y ORDENAMIENTO DE INCIDENCIAS
// =========================================================

// Filtrar, ordenar y renderizar la tabla administrativa de incidencias
function mostrarIncidencias(filtro = "") {
  const tbody = $("tbody-incidencias");
  const q = filtro.trim().toLowerCase();

  // Filtrar incidencias por ID, tipo, descripción, ruta, parada, gravedad o estado
  const lista = incidencias.filter(i =>
    [
      i.id,
      i.type,
      i.description,
      i.route?.code,
      i.route?.name,
      i.stop?.name,
      i.severity,
      i.isActive ? "activa" : "inactiva"
    ].join(" ").toLowerCase().includes(q)
  );

  // Ordenar registros según la opción seleccionada en el selector
  lista.sort((a, b) => {
    switch (ordenIncidencias) {
      case "id-asc":
        return Number(a.id) - Number(b.id);
      case "id-desc":
        return Number(b.id) - Number(a.id);
      case "tipo-az":
        return (a.type || "").localeCompare(b.type || "", "es");
      case "tipo-za":
        return (b.type || "").localeCompare(a.type || "", "es");
      case "gravedad-az":
        return (a.severity || "").localeCompare(b.severity || "", "es");
      case "gravedad-za":
        return (b.severity || "").localeCompare(a.severity || "", "es");
      default:
        return 0;
    }
  });

  // Actualizar contador de resultados y visibilidad del estado vacío
  $("results-count").textContent = `${lista.length} resultados`;
  $("empty-state").style.display = lista.length ? "none" : "block";

  // Construir filas de la tabla con acciones de edición y eliminación por ID
  tbody.innerHTML = lista.map(i => `
    <tr>
      <td>${esc(i.id)}</td>
      <td><strong>${esc(i.type)}</strong><br>${esc(i.description)}</td>
      <td>${esc(i.route?.code || "")} - ${esc(i.route?.name || "Sin ruta")}</td>
      <td><strong>${esc(i.severity)}</strong></td>
      <td>${i.isActive ? "Activa" : "Inactiva"}</td>
      <td>—</td>
      <td class="is-right">
        <button type="button" class="btn-incidencia-editar" data-id="${i.id}">Editar</button>
        <button type="button" class="btn-incidencia-eliminar" data-id="${i.id}">Eliminar</button>
      </td>
    </tr>
  `).join("");
}

// =========================================================
// CARGA DE DATOS Y OPERACIONES CRUD (MODAL)
// =========================================================

// Cargar en paralelo rutas e incidencias y refrescar la vista con el filtro vigente
async function cargarDatos() {
  try {
    const [r, i] = await Promise.all([api("/routes"), api("/incidences")]);
    rutas = r;
    incidencias = i;
    mostrarIncidencias($("search-incidencias").value);
  } catch (error) {
    console.error(error);
    alert("No se pudieron cargar las incidencias: " + error.message);
  }
}

// Poblar el selector de paradas asociadas a una ruta y preseleccionar stopId si aplica
async function cargarParadas(routeId, stopId = null) {
  const select = $("incidencia-parada");
  select.innerHTML = '<option value="">Sin parada específica</option>';
  if (!routeId) return;

  const relaciones = await api(`/route-stops/route/${routeId}`);
  select.innerHTML += relaciones.filter(x => x.stop).map(x =>
    `<option value="${x.stop.id}" ${Number(stopId) === x.stop.id ? "selected" : ""}>${esc(x.stop.name)}</option>`
  ).join("");
}

// Cerrar y eliminar del DOM cualquier instancia activa del modal de incidencia
function cerrarModal() {
  $("modal-incidencia")?.remove();
}

// Abrir modal para registrar una nueva incidencia o editar una existente
async function abrirFormulario(item = null) {
  cerrarModal();
  const modal = document.createElement("div");
  modal.id = "modal-incidencia";
  modal.innerHTML = `
    <section class="incidencia-modal">
      <h2>${item ? "Editar incidencia" : "Registrar incidencia"}</h2>
      <p>Selecciona la ruta afectada. La parada es opcional.</p>
      <form id="form-incidencia">
        <label for="incidencia-tipo">Tipo</label>
        <input id="incidencia-tipo" maxlength="30" required value="${esc(item?.type || "")}" placeholder="Ej. Accidente, cierre vial">
        <label for="incidencia-descripcion">Descripción</label>
        <textarea id="incidencia-descripcion" rows="3" required>${esc(item?.description || "")}</textarea>
        <label for="incidencia-ruta">Ruta afectada</label>
        <select id="incidencia-ruta" required>
          <option value="">Selecciona una ruta...</option>
          ${rutas.map(r => `<option value="${r.id}" ${item?.route?.id === r.id ? "selected" : ""}>${esc(r.code)} - ${esc(r.name)}</option>`).join("")}
        </select>
        <label for="incidencia-parada">Parada relacionada (opcional)</label>
        <select id="incidencia-parada"><option value="">Sin parada específica</option></select>
        <label for="incidencia-severidad">Gravedad</label>
        <select id="incidencia-severidad" required>
          <option value="Baja" ${item?.severity === "Baja" ? "selected" : ""}>Baja</option>
          <option value="Media" ${!item || item.severity === "Media" ? "selected" : ""}>Media</option>
          <option value="Alta" ${item?.severity === "Alta" ? "selected" : ""}>Alta</option>
        </select>
        <label class="incidencia-check"><input type="checkbox" id="incidencia-activa" ${item?.isActive !== false ? "checked" : ""}> Incidencia activa</label>
        <div class="incidencia-acciones">
          <button type="button" id="cancelar-incidencia">Cancelar</button>
          <button type="submit" class="btn btn--primary">Guardar</button>
        </div>
      </form>
    </section>`;
  document.body.appendChild(modal);

  // Vincular cierre del modal y carga dinámica de paradas al cambiar la ruta
  $("cancelar-incidencia").addEventListener("click", cerrarModal);
  $("incidencia-ruta").addEventListener("change", async e => {
    try { await cargarParadas(Number(e.target.value)); }
    catch (error) { alert(error.message); }
  });

  // Al editar, precargar las paradas de la ruta asignada y seleccionar la parada actual
  if (item?.route?.id) {
    try { await cargarParadas(item.route.id, item.stop?.id); }
    catch (error) { alert("No se pudieron cargar las paradas: " + error.message); }
  }
  $("form-incidencia").addEventListener("submit", e => guardar(e, item));
}

// Validar campos del formulario, enviar POST/PUT al backend y recargar el listado
async function guardar(event, item) {
  event.preventDefault();
  const stop = $("incidencia-parada").value;
  const payload = {
    type: $("incidencia-tipo").value.trim(),
    description: $("incidencia-descripcion").value.trim(),
    severity: $("incidencia-severidad").value,
    isActive: $("incidencia-activa").checked,
    routeId: Number($("incidencia-ruta").value),
    stopId: stop ? Number(stop) : null
  };

  if (!payload.type || !payload.description || !payload.routeId) {
    alert("Completa el tipo, la descripción y la ruta.");
    return;
  }
  try {
    await api(item ? `/incidences/${item.id}` : "/incidences", {
      method: item ? "PUT" : "POST",
      body: JSON.stringify(payload)
    });
    cerrarModal();
    await cargarDatos();
    alert(item ? "Incidencia actualizada." : "Incidencia registrada.");
  } catch (error) {
    alert("No se pudo guardar: " + error.message);
  }
}

// Solicitar confirmación y eliminar una incidencia por su ID
async function eliminar(id) {
  const item = incidencias.find(i => i.id === id);
  if (!item || !confirm(`¿Eliminar la incidencia "${item.type}"?`)) return;
  try {
    await api(`/incidences/${id}`, { method: "DELETE" });
    await cargarDatos();
  } catch (error) {
    alert("No se pudo eliminar: " + error.message);
  }
}

// =========================================================
// EVENTOS, ESTILOS DEL MODAL E INICIALIZACIÓN
// =========================================================

// Registrar listeners de UI para alta, búsqueda, ordenamiento, acciones de fila y cierre de sesión
$("btn-registrar-incidencia").addEventListener("click", () => abrirFormulario());
$("search-incidencias").addEventListener("input", e => mostrarIncidencias(e.target.value));
$("orden-incidencias").addEventListener("change", e => {
  ordenIncidencias = e.target.value;
  mostrarIncidencias($("search-incidencias").value);
});
$("tbody-incidencias").addEventListener("click", e => {
  const edit = e.target.closest(".btn-incidencia-editar");
  const del = e.target.closest(".btn-incidencia-eliminar");
  if (edit) {
    const item = incidencias.find(i => i.id === Number(edit.dataset.id));
    if (item) abrirFormulario(item);
  }
  if (del) eliminar(Number(del.dataset.id));
});
$("btn-logout")?.addEventListener("click", () => {
  localStorage.removeItem("access_token");
  localStorage.removeItem("usuario");
  location.replace("Login.html");
});

// Inyectar estilos del modal y reglas responsivas para la tabla administrativa
const style = document.createElement("style");
style.textContent = `
#modal-incidencia{position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.65);display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto}
.incidencia-modal{background:#fff;width:100%;max-width:520px;padding:26px;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.2);max-height:90vh;overflow:auto}
.incidencia-modal h2{margin:0 0 6px}.incidencia-modal p{color:#64748b;margin-bottom:18px}
.incidencia-modal form{display:flex;flex-direction:column;gap:8px}.incidencia-modal label{font-weight:700;margin-top:6px;font-size:13px}
.incidencia-modal input:not([type=checkbox]),.incidencia-modal textarea,.incidencia-modal select{width:100%;padding:11px;border:1px solid #cbd5e1;border-radius:8px;font:inherit}
.incidencia-check{display:flex;align-items:center;gap:8px}.incidencia-acciones{display:flex;justify-content:flex-end;gap:10px;margin-top:14px}
.incidencia-acciones button,.btn-incidencia-editar,.btn-incidencia-eliminar{padding:8px 11px;border-radius:7px;border:1px solid #cbd5e1;font-weight:700}
.btn-incidencia-editar{background:#e8efff;color:#1740b8}.btn-incidencia-eliminar{background:#fdecee;color:#b42336;margin-left:5px}
@media(max-width:700px){.table{min-width:760px}.panel{overflow-x:auto}}
`;
document.head.appendChild(style);

// Cargar datos iniciales al montar el script
cargarDatos();