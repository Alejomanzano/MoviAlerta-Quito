const API_URL = ["localhost", "127.0.0.1"].includes(location.hostname)
    ? "http://localhost:3000"
    : "https://movialerta-quito.onrender.com";

// Obtener el token de la sesión
const token = localStorage.getItem("access_token");

// Elementos del dashboard
const statRutas = document.getElementById("stat-rutas");
const statParadas = document.getElementById("stat-paradas");
const statActivas = document.getElementById("stat-activas");
const statRegistradas = document.getElementById("stat-registradas");
const tbodyActividad = document.getElementById("tbody-actividad");
const emptyState = document.getElementById("empty-state");

// Actualizar la fecha actual
function actualizarFecha() {
    const elementoFecha = document.getElementById("today-date");

    if (!elementoFecha) return;

    const fecha = new Date().toLocaleDateString("es-EC", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });

    // Conserva el SVG y reemplaza el texto de la fecha
    const nodoTexto = [...elementoFecha.childNodes].find(
        nodo => nodo.nodeType === Node.TEXT_NODE && nodo.textContent.trim()
    );

    if (nodoTexto) {
        nodoTexto.textContent = ` ${fecha}`;
    } else {
        const span = document.createElement("span");
        span.textContent = fecha;
        elementoFecha.appendChild(span);
    }
}

// Consultar información del backend
async function obtenerDatos(endpoint) {
    const respuesta = await fetch(`${API_URL}/${endpoint}`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        }
    });

    if (!respuesta.ok) {
        throw new Error(`Error al consultar ${endpoint}: ${respuesta.status}`);
    }

    const datos = await respuesta.json();

    // Admite respuestas que sean directamente arrays
    // o que estén dentro de una propiedad data
    if (Array.isArray(datos)) return datos;
    if (Array.isArray(datos.data)) return datos.data;

    throw new Error(`La respuesta de ${endpoint} no contiene una lista válida.`);
}

// Actualizar los indicadores
function actualizarEstadisticas(rutas, paradas, incidencias) {
    statRutas.textContent = rutas.length;
    statParadas.textContent = paradas.length;

    const incidenciasActivas = incidencias.filter(
        incidencia => incidencia.isActive === true
    );

    statActivas.textContent = incidenciasActivas.length;
    statRegistradas.textContent = incidencias.length;
}

// Crear una celda segura para la tabla
function crearCelda(valor) {
    const td = document.createElement("td");
    td.textContent = valor ?? "—";
    return td;
}

// Mostrar incidencias en actividad reciente
function mostrarActividad(incidencias) {
    tbodyActividad.innerHTML = "";

    if (incidencias.length === 0) {
        if (emptyState) emptyState.style.display = "block";
        return;
    }

    if (emptyState) emptyState.style.display = "none";

    // Mostrar hasta cinco registros devueltos por la API
    incidencias.slice(0, 5).forEach(incidencia => {
        const fila = document.createElement("tr");

        const descripcion =
            incidencia.description ||
            incidencia.type ||
            "Incidencia";

        const ruta =
            incidencia.route?.name ||
            incidencia.route?.code ||
            incidencia.route?.routeCode ||
            "Ruta no disponible";

        const severidad = incidencia.severity || "—";
        const estado = incidencia.isActive ? "Activa" : "Inactiva";

        fila.appendChild(crearCelda(descripcion));
        fila.appendChild(crearCelda(ruta));
        fila.appendChild(crearCelda(severidad));
        fila.appendChild(crearCelda(estado));

        tbodyActividad.appendChild(fila);
    });
}

// Cargar toda la información
async function cargarDashboard() {
    actualizarFecha();

    if (!token) {
        console.error("No se encontró el token de sesión.");
        return;
    }

    try {
        const [rutas, paradas, incidencias] = await Promise.all([
            obtenerDatos("routes"),
            obtenerDatos("stops"),
            obtenerDatos("incidences")
        ]);

        actualizarEstadisticas(rutas, paradas, incidencias);
        mostrarActividad(incidencias);

        console.log("Dashboard cargado correctamente.");
        console.log("Rutas:", rutas);
        console.log("Paradas:", paradas);
        console.log("Incidencias:", incidencias);
    } catch (error) {
        console.error("Error al cargar el dashboard:", error);

        // Evita mostrar ceros si la consulta falló
        [statRutas, statParadas, statActivas, statRegistradas]
            .forEach(elemento => {
                if (elemento) elemento.textContent = "—";
            });

        if (emptyState) {
            emptyState.style.display = "block";
            emptyState.textContent =
                "No se pudo cargar la información del servidor.";
        }
    }
}

// Ejecutar al abrir el dashboard
document.addEventListener("DOMContentLoaded", cargarDashboard);
