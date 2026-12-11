// ==========================================
// CONFIGURACIÓN Y CLIENTE API (RUTAS)
// ==========================================

// Seleccionar backend local en desarrollo o Render en producción
const API_URL = ["localhost", "127.0.0.1"].includes(location.hostname)
    ? "http://localhost:3000"
    : "https://movialerta-quito.onrender.com";

// Recuperar token JWT y helper de selección por ID
const token = localStorage.getItem("access_token");
const $ = (id) => document.getElementById(id);

// Estado en memoria de rutas y criterio de ordenamiento activo
let rutas = [];
let ordenRutas = "id-asc";

// Exigir sesión iniciada antes de operar sobre el módulo de rutas
if (!token) {
    location.replace("Login.html");
}

// Ejecutar peticiones autenticadas al API y gestionar expiración, permisos o errores HTTP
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

    // Limpiar credenciales y redirigir si el token expiró o no tiene permisos
    if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("usuario");
        location.replace("Login.html");
        throw new Error("Sesión expirada o sin permisos.");
    }

    if (!response.ok) {
        throw new Error(
            Array.isArray(data.message)
                ? data.message.join(", ")
                : data.message || `Error HTTP ${response.status}`
        );
    }

    return data;
}

// ==========================================
// MODAL DE CREACIÓN Y EDICIÓN DE RUTAS
// ==========================================

// Escapar caracteres especiales HTML para interpolaciones seguras en plantillas
function escapar(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caracter]);
}

// Abrir modal para registrar una nueva ruta o editar una existente
function mostrarFormulario(ruta = null) {
    document.getElementById("modal-ruta")?.remove();

    const modal = document.createElement("div");
    modal.id = "modal-ruta";

    modal.innerHTML = `
        <div class="ruta-modal">
            <h2>${ruta ? "Editar ruta" : "Registrar ruta"}</h2>

            <form id="form-ruta">
                <label>
                    Código
                    <input id="ruta-code" maxlength="20" required
                        value="${escapar(ruta?.code || "")}"
                        placeholder="Ej. R001">
                </label>

                <label>
                    Nombre
                    <input id="ruta-name" maxlength="150" required
                        value="${escapar(ruta?.name || "")}"
                        placeholder="Nombre de la ruta">
                </label>

                <label>
                    Descripción
                    <textarea id="ruta-description" rows="3">${escapar(ruta?.description || "")}</textarea>
                </label>

                <label class="ruta-check">
                    <input id="ruta-active" type="checkbox"
                        ${ruta?.isActive !== false ? "checked" : ""}>
                    Ruta activa
                </label>

                <p id="ruta-error" role="alert"></p>

                <div class="ruta-actions">
                    <button type="button" id="ruta-cancel">Cancelar</button>
                    <button type="submit" class="btn btn--primary">Guardar</button>
                </div>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    // Cerrar modal con botón Cancelar o clic en el fondo oscuro
    $("ruta-cancel").onclick = () => modal.remove();

    modal.onclick = (event) => {
        if (event.target === modal) modal.remove();
    };

    // Enviar payload de creación (POST) o actualización (PUT) y refrescar la tabla
    $("form-ruta").onsubmit = async (event) => {
        event.preventDefault();

        const payload = {
            code: $("ruta-code").value.trim(),
            name: $("ruta-name").value.trim(),
            description: $("ruta-description").value.trim() || undefined,
            isActive: $("ruta-active").checked
        };

        try {
            await api(
                ruta ? `/routes/${ruta.id}` : "/routes",
                {
                    method: ruta ? "PUT" : "POST",
                    body: JSON.stringify(payload)
                }
            );

            modal.remove();
            await cargarRutas();

        } catch (error) {
            $("ruta-error").textContent = error.message;
        }
    };
}

// ==========================================
// FILTRADO, ORDENAMIENTO Y CARGA DE RUTAS
// ==========================================

// Filtrar, ordenar y renderizar las rutas en la tabla administrativa
function mostrarRutas() {
    const texto = $("search-rutas").value.toLowerCase().trim();

    // Filtrar por código, nombre o descripción y ordenar según selección activa
    const filtradas = rutas
        .filter(ruta =>
            `${ruta.code} ${ruta.name} ${ruta.description || ""}`
                .toLowerCase()
                .includes(texto)
        )
        .sort((a, b) => {
            switch (ordenRutas) {
                case "id-asc":
                    return Number(a.id) - Number(b.id);
                case "id-desc":
                    return Number(b.id) - Number(a.id);
                case "az":
                    return (a.name || "").localeCompare(b.name || "", "es");
                case "za":
                    return (b.name || "").localeCompare(a.name || "", "es");
                default:
                    return 0;
            }
        });

    // Renderizar filas con ID, nombre/descripción, código y acciones de editar/eliminar
    $("tbody-rutas").innerHTML = filtradas.map(ruta => `
        <tr>
            <td>${escapar(ruta.id)}</td>
            <td>
                <strong>${Number(ruta.totalIncidencias ?? 0)}</strong>
                <small> registradas</small>
            </td>
            <td>
                <strong>${escapar(ruta.name)}</strong>
                <br>
                <small>${escapar(ruta.description || "")}</small>
            </td>
            <td>${escapar(ruta.code)}</td>
            <td class="is-right">
                <button class="btn-ruta-editar" data-id="${ruta.id}">Editar</button>
                <button class="btn-ruta-eliminar" data-id="${ruta.id}">Eliminar</button>
            </td>
        </tr>
    `).join("");

    // Actualizar contador de resultados y visibilidad del estado vacío
    $("results-count").textContent = `${filtradas.length} resultados`;
    $("empty-state").hidden = filtradas.length > 0;
}

// Consultar rutas desde el backend y renderizar la vista actual
async function cargarRutas() {
    try {
        rutas = await api("/routes");
        mostrarRutas();
    } catch (error) {
        alert("No se pudieron cargar las rutas: " + error.message);
    }
}

// ==========================================
// EVENTOS, ESTILOS E INICIALIZACIÓN
// ==========================================

// Abrir modal de registro al pulsar el botón principal de nueva ruta
$("btn-registrar-ruta").addEventListener("click", () => {
    mostrarFormulario();
});

// Reordenar rutas al cambiar el selector de ordenamiento
$("orden-rutas").addEventListener("change", event => {
    ordenRutas = event.target.value;
    mostrarRutas();
});

// Delegar acciones de editar y eliminar sobre las filas de la tabla
$("tbody-rutas").addEventListener("click", async event => {
    const editar = event.target.closest(".btn-ruta-editar");
    const eliminar = event.target.closest(".btn-ruta-eliminar");

    if (editar) {
        const ruta = rutas.find(r =>
            r.id === Number(editar.dataset.id)
        );

        if (ruta) mostrarFormulario(ruta);
    }

    if (eliminar) {
        const ruta = rutas.find(r =>
            r.id === Number(eliminar.dataset.id)
        );

        if (!ruta) return;

        if (!confirm(`¿Eliminar la ruta ${ruta.code} - ${ruta.name}?`)) {
            return;
        }

        try {
            await api(`/routes/${ruta.id}`, {
                method: "DELETE"
            });

            await cargarRutas();

        } catch (error) {
            alert(error.message);
        }
    }
});

// Cerrar sesión limpiando almacenamiento local y redirigiendo al login
$("btn-logout")?.addEventListener("click", () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("usuario");
    location.replace("Login.html");
});

// Inyectar estilos del modal y botones de acción de rutas
const estilos = document.createElement("style");

estilos.textContent = `
#modal-ruta {
    position: fixed;
    inset: 0;
    z-index: 9999;
    background: rgba(15,23,42,.65);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 18px;
}

.ruta-modal {
    background: white;
    width: min(100%, 520px);
    padding: 26px;
    border-radius: 16px;
    max-height: 90vh;
    overflow: auto;
}

.ruta-modal form {
    display: grid;
    gap: 13px;
}

.ruta-modal label {
    display: grid;
    gap: 6px;
    font-weight: 700;
    color: #334155;
}

.ruta-modal input,
.ruta-modal textarea {
    padding: 11px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    font: inherit;
}

.ruta-modal .ruta-check {
    display: flex;
    align-items: center;
}

.ruta-modal .ruta-check input {
    width: auto;
}

.ruta-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
}

.ruta-actions button,
.btn-ruta-editar,
.btn-ruta-eliminar {
    border: 0;
    border-radius: 8px;
    padding: 9px 12px;
    cursor: pointer;
    font-weight: 700;
}

.btn-ruta-editar {
    background: #dbeafe;
    color: #1d4ed8;
}

.btn-ruta-eliminar {
    background: #fee2e2;
    color: #b91c1c;
    margin-left: 5px;
}

#ruta-error {
    color: #b91c1c;
}
`;

document.head.appendChild(estilos);

// Filtrar en tiempo real conforme se escribe en el buscador de rutas
$("search-rutas").addEventListener("input", mostrarRutas);

// Cargar catálogo inicial de rutas al montar el script
cargarRutas();