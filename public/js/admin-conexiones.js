// ==========================================
// CONFIGURACIÓN
// ==========================================

// Determinar la URL base del API según el entorno de ejecución (local o producción)
const API_URL = (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
)
    ? "http://localhost:3000"
    : "https://movialerta-quito.onrender.com";

// Recuperar el token JWT almacenado y redirigir al login si no existe sesión activa
const token = localStorage.getItem("access_token");

if (!token) {
    window.location.replace("Login.html");
}

// ==========================================
// COMUNICACIÓN CON EL BACKEND
// ==========================================

// Realizar peticiones autenticadas al backend y manejar expiración o errores HTTP
async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...options.headers
        }
    });

    const data = await response.json().catch(() => ({}));

    // Limpiar sesión y redirigir si el token es inválido, no está autorizado o no tiene permisos
    if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("usuario");
        window.location.replace("Login.html");
        throw new Error("La sesión ha expirado.");
    }

    if (!response.ok) {
        throw new Error(
            Array.isArray(data.message)
                ? data.message.join(", ")
                : data.message || "Error al comunicarse con el servidor."
        );
    }

    return data;
}

// ==========================================
// ELEMENTOS Y DATOS
// ==========================================

// Referencias a elementos del DOM para tabla, contador, estado vacío y controles principales
const tbody = document.getElementById("tbody-conexiones");
const contador = document.getElementById("results-count");
const emptyState = document.getElementById("empty-state");

const btnAsociar = document.getElementById("btn-asociar-parada");
const buscador = document.getElementById("search-conexiones");

// Estado en memoria para rutas, paradas, relaciones ruta-parada y criterio de ordenamiento
let rutas = [];
let paradas = [];
let conexiones = [];
let ordenConexiones = "id-asc";

// ==========================================
// CARGAR DATOS
// ==========================================

// Obtener catálogos de rutas y paradas en paralelo y luego cargar sus conexiones
async function cargarDatos() {
    try {
        const [rutasData, paradasData] = await Promise.all([
            apiRequest("/routes"),
            apiRequest("/stops")
        ]);

        rutas = rutasData;
        paradas = paradasData;

        await cargarConexiones();

    } catch (error) {
        console.error("Error al cargar datos:", error);
        alert(error.message);
    }
}

// Consultar las paradas asociadas de cada ruta y consolidarlas con nombre y código de ruta
async function cargarConexiones() {
    try {
        conexiones = [];

        for (const ruta of rutas) {
            const registros = await apiRequest(
                `/route-stops/route/${ruta.id}`
            );

            registros.forEach(registro => {
                conexiones.push({
                    ...registro,
                    routeName: ruta.name,
                    routeCode: ruta.code
                });
            });
        }

        renderizarConexiones();

    } catch (error) {
        console.error("Error al cargar conexiones:", error);
        alert(error.message);
    }
}

// ==========================================
// MOSTRAR CONEXIONES
// ==========================================

// Filtrar, ordenar y renderizar las filas de conexiones ruta-parada en la tabla
function renderizarConexiones(filtro = "") {
    tbody.innerHTML = "";

    const texto = filtro.toLowerCase().trim();

    // Filtrar por coincidencia en ID, código/nombre de ruta, nombre de parada o secuencia
    const filtradas = conexiones.filter(conexion => {
        const contenido = `
            ${conexion.id}
            ${conexion.routeCode}
            ${conexion.routeName}
            ${conexion.stop?.name || ""}
            ${conexion.sequence}
        `.toLowerCase();

        return contenido.includes(texto);
    });

    // Ordenar resultados según el criterio seleccionado en la interfaz
    filtradas.sort((a, b) => {
        switch (ordenConexiones) {
            case "id-asc":
                return Number(a.id) - Number(b.id);
            case "id-desc":
                return Number(b.id) - Number(a.id);
            case "secuencia-asc":
                return Number(a.sequence) - Number(b.sequence);
            case "secuencia-desc":
                return Number(b.sequence) - Number(a.sequence);
            case "ruta-az":
                return (a.routeCode || "").localeCompare(b.routeCode || "", "es");
            case "ruta-za":
                return (b.routeCode || "").localeCompare(a.routeCode || "", "es");
            case "parada-az":
                return (a.stop?.name || "").localeCompare(b.stop?.name || "", "es");
            case "parada-za":
                return (b.stop?.name || "").localeCompare(a.stop?.name || "", "es");
            default:
                return 0;
        }
    });

    // Actualizar contador de resultados y visibilidad del mensaje de lista vacía
    contador.textContent = `${filtradas.length} resultados`;
    emptyState.style.display = filtradas.length ? "none" : "block";

    // Construir y anexar las filas de la tabla de forma segura mediante textContent
    filtradas.forEach(conexion => {
        const fila = document.createElement("tr");

        const celdaId = document.createElement("td");
        celdaId.textContent = conexion.id;

        const celdaRuta = document.createElement("td");
        celdaRuta.textContent =
            `${conexion.routeCode} - ${conexion.routeName}`;

        const celdaParada = document.createElement("td");
        celdaParada.textContent = conexion.stop?.name || "";

        const celdaOrden = document.createElement("td");
        celdaOrden.textContent = conexion.sequence;

        const celdaAcciones = document.createElement("td");
        celdaAcciones.className = "is-right";
        celdaAcciones.textContent = "—";

        fila.append(
            celdaId,
            celdaRuta,
            celdaParada,
            celdaOrden,
            celdaAcciones
        );

        tbody.appendChild(fila);
    });
}

// ==========================================
// MODAL PARA ASOCIAR UNA PARADA
// ==========================================

// Abrir modal para crear una nueva asociación ruta-parada y sugerir la siguiente secuencia
function abrirModal() {
    if (document.getElementById("modal-conexion")) return;

    const rutasActivas = rutas.filter(ruta => ruta.isActive);
    const paradasActivas = paradas.filter(parada => parada.isActive);

    if (!rutasActivas.length || !paradasActivas.length) {
        alert("Necesitas al menos una ruta activa y una parada activa.");
        return;
    }

    const modal = document.createElement("div");
    modal.id = "modal-conexion";

    modal.innerHTML = `
        <div class="conexion-modal">
            <h2>Asociar parada a una ruta</h2>
            <p>Selecciona la ruta, la parada y su posición en el recorrido.</p>

            <form id="form-conexion">
                <label for="conexion-ruta">Ruta</label>
                <select id="conexion-ruta" required>
                    <option value="">Selecciona una ruta...</option>
                    ${rutasActivas.map(ruta => `
                        <option value="${ruta.id}">
                            ${ruta.code} - ${ruta.name}
                        </option>
                    `).join("")}
                </select>

                <label for="conexion-parada">Parada</label>
                <select id="conexion-parada" required>
                    <option value="">Selecciona una parada...</option>
                    ${paradasActivas.map(parada => `
                        <option value="${parada.id}">
                            ${parada.name}
                        </option>
                    `).join("")}
                </select>

                <label for="conexion-secuencia">Orden de la parada</label>
                <input
                    type="number"
                    id="conexion-secuencia"
                    min="1"
                    step="1"
                    required
                    placeholder="Ej. 2"
                >

                <div class="conexion-modal__actions">
                    <button type="button" id="cancelar-conexion">
                        Cancelar
                    </button>
                    <button type="submit" class="btn btn--primary">
                        Guardar conexión
                    </button>
                </div>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    const rutaSelect = document.getElementById("conexion-ruta");
    const secuenciaInput = document.getElementById("conexion-secuencia");

    // Calcular automáticamente el siguiente número de secuencia al elegir una ruta
    rutaSelect.addEventListener("change", async () => {
        const routeId = Number(rutaSelect.value);

        if (!routeId) {
            secuenciaInput.value = "";
            return;
        }

        try {
            const registros = await apiRequest(
                `/route-stops/route/${routeId}`
            );

            const siguiente = registros.reduce(
                (mayor, item) => Math.max(mayor, item.sequence),
                0
            ) + 1;

            secuenciaInput.value = siguiente;

        } catch (error) {
            console.error(error);
            alert("No se pudo consultar el orden de la ruta.");
        }
    });

    document.getElementById("cancelar-conexion")
        .addEventListener("click", () => modal.remove());

    document.getElementById("form-conexion")
        .addEventListener("submit", guardarConexion);
}

// ==========================================
// GUARDAR CONEXIÓN
// ==========================================

// Validar el formulario del modal, enviar la asociación al backend y refrescar la tabla
async function guardarConexion(event) {
    event.preventDefault();

    const routeId = Number(
        document.getElementById("conexion-ruta").value
    );

    const stopId = Number(
        document.getElementById("conexion-parada").value
    );

    const sequence = Number(
        document.getElementById("conexion-secuencia").value
    );

    if (
        !Number.isInteger(routeId) ||
        !Number.isInteger(stopId) ||
        !Number.isInteger(sequence) ||
        sequence < 1
    ) {
        alert("Verifica los datos ingresados.");
        return;
    }

    try {
        await apiRequest("/route-stops", {
            method: "POST",
            body: JSON.stringify({
                routeId,
                stopId,
                sequence
            })
        });

        document.getElementById("modal-conexion").remove();

        alert("La parada se asoció correctamente a la ruta.");

        await cargarConexiones();

    } catch (error) {
        console.error("Error al guardar conexión:", error);
        alert(error.message);
    }
}

// ==========================================
// EVENTOS
// ==========================================

// Registrar listeners de UI para abrir modal, buscar, ordenar y cerrar sesión
btnAsociar.addEventListener("click", abrirModal);

buscador.addEventListener("input", () => {
    renderizarConexiones(buscador.value);
});

document.getElementById("orden-conexiones").addEventListener("change", (evento) => {
    ordenConexiones = evento.target.value;
    renderizarConexiones(buscador.value);
});

document.getElementById("btn-logout")
    ?.addEventListener("click", () => {
        localStorage.removeItem("access_token");
        localStorage.removeItem("usuario");
        window.location.replace("Login.html");
    });

// ==========================================
// ESTILOS DEL MODAL
// ==========================================

// Inyectar estilos base para el overlay y diálogo modal de asociación
const estilos = document.createElement("style");

estilos.textContent = `
    #modal-conexion {
        position: fixed;
        inset: 0;
        z-index: 9999;
        background: rgba(15, 23, 42, .65);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
    }

    .conexion-modal {
        background: white;
        width: 100%;
        max-width: 460px;
        padding: 28px;
        border-radius: 16px;
        box-shadow: 0 20px 60px rgba(0,0,0,.2);
    }

    .conexion-modal h2 {
        margin: 0 0 8px;
    }

    .conexion-modal p {
        color: #64748b;
        margin-bottom: 22px;
    }

    .conexion-modal form {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .conexion-modal label {
        font-weight: 700;
        margin-top: 8px;
    }

    .conexion-modal select,
    .conexion-modal input {
        width: 100%;
        padding: 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        font: inherit;
    }

    .conexion-modal__actions {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
        margin-top: 20px;
    }

    .conexion-modal__actions button {
        padding: 11px 16px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        cursor: pointer;
        font: inherit;
    }
`;

document.head.appendChild(estilos);

// ==========================================
// INICIAR
// ==========================================

// Iniciar carga inicial de datos al montar el script
cargarDatos();