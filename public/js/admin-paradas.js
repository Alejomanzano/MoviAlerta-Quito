// ==========================================
// CONFIGURACIÓN Y CLIENTE API (PARADAS)
// ==========================================

// Seleccionar backend local en desarrollo o Render en producción
const API_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://localhost:3000"
    : "https://movialerta-quito.onrender.com";

// Recuperar el token JWT de la sesión actual
const token = localStorage.getItem("access_token");

// Estado en memoria de paradas, rutas y criterio de ordenamiento activo
let paradas = [];
let rutas = [];
let ordenParadas = "id-asc";

// Helper rápido para obtener elementos del DOM por ID
const $ = (id) => document.getElementById(id);

// ==========================================
// AUTENTICACIÓN Y PETICIONES
// ==========================================

// Exigir token válido al cargar el módulo; redirigir al login si no existe
if (!token) {
    window.location.replace("Login.html");
}

// Ejecutar peticiones autenticadas al API y manejar expiración, permisos o errores HTTP
async function apiRequest(endpoint, options = {}) {
    const respuesta = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            Authorization: `Bearer ${token}`,
            ...options.headers
        }
    });

    const datos = await respuesta.json().catch(() => ({}));

    // Limpiar sesión y redirigir si el token expiró o el usuario no tiene permisos
    if (respuesta.status === 401 || respuesta.status === 403) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("usuario");
        window.location.replace("Login.html");
        throw new Error("Tu sesión ha expirado o no tienes permisos.");
    }

    if (!respuesta.ok) {
        const detalle = Array.isArray(datos.message)
            ? datos.message.join(", ")
            : datos.message;

        throw new Error(detalle || `Error HTTP ${respuesta.status}`);
    }

    return datos;
}

// ==========================================
// ESTILOS DEL FORMULARIO
// ==========================================

// Inyectar estilos del modal de registro, badges de estado, botones y diseño responsivo
function agregarEstilosModal() {
    const estilos = document.createElement("style");

    estilos.textContent = `
        .modal-parada {
            position: fixed;
            inset: 0;
            z-index: 1000;
            background: rgba(15, 23, 42, .55);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }

        .modal-parada[hidden] {
            display: none;
        }

        .modal-parada__contenido {
            background: white;
            width: 100%;
            max-width: 560px;
            max-height: 90vh;
            overflow-y: auto;
            padding: 28px;
            border-radius: 16px;
            box-shadow: 0 20px 60px rgba(0,0,0,.2);
        }

        .modal-parada__contenido h2 {
            margin: 0 0 8px;
            color: #172554;
        }

        .modal-parada__contenido p {
            color: #64748b;
            margin-bottom: 20px;
        }

        .form-parada {
            display: grid;
            gap: 14px;
        }

        .form-parada label {
            display: grid;
            gap: 6px;
            font-size: 13px;
            font-weight: 700;
            color: #334155;
        }

        .form-parada input,
        .form-parada select,
        .form-parada textarea {
            width: 100%;
            padding: 11px 12px;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            font: inherit;
            box-sizing: border-box;
        }

        .form-parada__fila {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
        }

        .form-parada__acciones {
            display: flex;
            justify-content: flex-end;
            gap: 10px;
            margin-top: 8px;
        }

        .btn-parada {
            border: 0;
            border-radius: 8px;
            padding: 10px 15px;
            cursor: pointer;
            font-weight: 700;
        }

        .btn-parada--guardar {
            background: #1d4ed8;
            color: white;
        }

        .btn-parada--cancelar {
            background: #e2e8f0;
            color: #334155;
        }

        .btn-estado-parada {
            border: 0;
            border-radius: 7px;
            padding: 7px 10px;
            cursor: pointer;
            font-weight: 700;
        }

        .btn-estado-parada.activa {
            background: #fee2e2;
            color: #b91c1c;
        }

        .btn-estado-parada.inactiva {
            background: #dcfce7;
            color: #166534;
        }

        .estado-parada {
            display: inline-block;
            padding: 5px 9px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 700;
        }

        .estado-parada.activa {
            background: #dcfce7;
            color: #166534;
        }

        .estado-parada.inactiva {
            background: #fee2e2;
            color: #b91c1c;
        }

        .mensaje-paradas {
            margin: 12px 0;
            font-size: 14px;
            font-weight: 600;
        }

        @media (max-width: 600px) {
            .form-parada__fila {
                grid-template-columns: 1fr;
            }
        }
    `;

    document.head.appendChild(estilos);
}

// ==========================================
// CREAR FORMULARIO Y CONTROL DEL MODAL
// ==========================================

// Construir el modal de alta de parada en el DOM y asociar sus eventos internos
function crearModal() {
    const modal = document.createElement("div");

    modal.id = "modal-parada";
    modal.className = "modal-parada";
    modal.hidden = true;

    modal.innerHTML = `
        <section class="modal-parada__contenido">
            <h2>Registrar nueva parada</h2>
            <p>Completa los datos para agregar una parada al sistema.</p>

            <form id="form-nueva-parada" class="form-parada">

                <label>
                    Nombre de la parada
                    <input id="nombre-parada" type="text"
                        maxlength="100" required
                        placeholder="Ej. Parque La Carolina">
                </label>

                <label>
                    Dirección
                    <input id="direccion-parada" type="text"
                        maxlength="200" required
                        placeholder="Ej. Av. Amazonas, Quito">
                </label>

                <label>
                    Descripción
                    <textarea id="descripcion-parada" rows="2"
                        placeholder="Descripción opcional"></textarea>
                </label>

                <div class="form-parada__fila">
                    <label>
                        Latitud
                        <input id="latitud-parada" type="number"
                            step="any" placeholder="-0.1800">
                    </label>

                    <label>
                        Longitud
                        <input id="longitud-parada" type="number"
                            step="any" placeholder="-78.4800">
                    </label>
                </div>

                <label>
                    Ruta a la que pertenece
                    <select id="ruta-parada" required>
                        <option value="">Selecciona una ruta...</option>
                    </select>
                </label>

                <label>
                    Orden de la parada en la ruta
                    <input id="secuencia-parada" type="number"
                        min="1" step="1" value="1" required>
                </label>

                <p id="mensaje-form-parada" class="mensaje-paradas"></p>

                <div class="form-parada__acciones">
                    <button type="button" id="cancelar-parada"
                        class="btn-parada btn-parada--cancelar">
                        Cancelar
                    </button>

                    <button type="submit" id="guardar-parada"
                        class="btn-parada btn-parada--guardar">
                        Guardar parada
                    </button>
                </div>
            </form>
        </section>
    `;

    document.body.appendChild(modal);

    // Cerrar modal con botón Cancelar o al hacer clic fuera del cuadro de diálogo
    $("cancelar-parada").addEventListener("click", cerrarModal);

    modal.addEventListener("click", (evento) => {
        if (evento.target === modal) cerrarModal();
    });

    // Recalcular secuencia sugerida al cambiar de ruta y manejar envío del formulario
    $("ruta-parada").addEventListener("change", actualizarSecuencia);
    $("form-nueva-parada").addEventListener("submit", guardarParada);
}

// Reiniciar el formulario y mostrar el modal de registro de parada
function abrirModal() {
    $("form-nueva-parada").reset();
    $("mensaje-form-parada").textContent = "";
    $("modal-parada").hidden = false;
    actualizarSecuencia();
}

// Ocultar el modal de registro de parada
function cerrarModal() {
    $("modal-parada").hidden = true;
}

// ==========================================
// CARGA DE DATOS
// ==========================================

// Obtener paradas y rutas en paralelo y actualizar tabla y selector de rutas
async function cargarDatos() {
    try {
        const resultados = await Promise.all([
            apiRequest("/stops"),
            apiRequest("/routes")
        ]);

        paradas = Array.isArray(resultados[0]) ? resultados[0] : [];
        rutas = Array.isArray(resultados[1]) ? resultados[1] : [];

        mostrarParadas();
        llenarRutas();

    } catch (error) {
        console.error("Error al cargar datos:", error);
        alert(error.message || "No se pudieron cargar las paradas.");
    }
}

// ==========================================
// FILTRADO, ORDENAMIENTO Y RENDERIZADO DE PARADAS
// ==========================================

// Escapar caracteres especiales HTML para evitar inyección en plantillas de tabla
function escapar(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caracter]);
}

// Filtrar, ordenar y renderizar la tabla de paradas excluyendo nombres genéricos municipales
function mostrarParadas(filtro = "") {
    const tbody = $("tbody-paradas");
    const empty = $("empty-state");
    const contador = $("results-count");

    if (!tbody) return;

    const busqueda = filtro.toLowerCase().trim();

    // Filtrar paradas descartando placeholders "Parada municipal <id>" y aplicando búsqueda
    const filtradas = paradas.filter(parada => {
        const nombre = (parada.name || "").trim();

        // Ocultar nombres genéricos
        if (/^Parada municipal\s+\d+$/i.test(nombre)) {
            return false;
        }

        const rutasAsociadas = (parada.routeStops || [])
            .map(relacion => relacion.route?.code || "")
            .join(" ");

        const contenido = `
            ${parada.id}
            ${nombre}
            ${parada.address || ""}
            ${rutasAsociadas}
            ${parada.isActive ? "activa" : "inactiva"}
        `.toLowerCase();

        return contenido.includes(busqueda);
    });

    // Ordenar paradas filtradas según el criterio seleccionado
    filtradas.sort((a, b) => {
        switch (ordenParadas) {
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

    // Renderizar filas con rutas asociadas, badge de estado y acción de activar/desactivar
    tbody.innerHTML = filtradas.map(parada => {
        const estado = parada.isActive ? "Activa" : "Inactiva";
        const rutasAsociadas = (parada.routeStops || [])
            .map(relacion => relacion.route?.code)
            .filter(Boolean)
            .join(", ");

        return `
            <tr>
                <td>${escapar(parada.id)}</td>
                <td>
                    <strong>${escapar(parada.name)}</strong>
                    <br>
                    <small>${escapar(parada.address)}</small>
                </td>
                <td>${escapar(rutasAsociadas || "Sin ruta")}</td>
                <td>
                    <span class="estado-parada ${parada.isActive ? "activa" : "inactiva"}">
                        ${estado}
                    </span>
                </td>
                <td class="is-right">
                    <button
                        type="button"
                        class="btn-estado-parada ${parada.isActive ? "activa" : "inactiva"}"
                        data-id="${parada.id}">
                        ${parada.isActive ? "Desactivar" : "Activar"}
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    // Actualizar contador de resultados y estado vacío contextual
    if (contador) {
        contador.textContent = `${filtradas.length} resultados`;
    }

    if (empty) {
        empty.hidden = filtradas.length > 0;

        if (filtradas.length === 0) {
            empty.querySelector(".empty__title").textContent =
                paradas.length ? "No se encontraron paradas" : "Aún no hay registros";

            empty.querySelector(".empty__text").textContent =
                paradas.length
                    ? "Intenta con otro término de búsqueda."
                    : "Usa «Agregar parada» para añadir el primer registro.";
        }
    }
}

// ==========================================
// SELECTOR DE RUTAS Y SECUENCIA
// ==========================================

// Poblar el select del formulario con las rutas activas disponibles
function llenarRutas() {
    const selector = $("ruta-parada");

    selector.innerHTML = `
        <option value="">Selecciona una ruta...</option>
    `;

    rutas.filter(ruta => ruta.isActive).forEach(ruta => {
        const opcion = document.createElement("option");
        opcion.value = ruta.id;
        opcion.textContent = `${ruta.code} - ${ruta.name}`;
        selector.appendChild(opcion);
    });
}

// Sugerir el siguiente número de secuencia disponible para la ruta seleccionada
function actualizarSecuencia() {
    const rutaId = Number($("ruta-parada").value);

    if (!rutaId) {
        $("secuencia-parada").value = 1;
        return;
    }

    const secuencias = paradas.flatMap(parada =>
        (parada.routeStops || [])
            .filter(relacion => Number(relacion.route?.id) === rutaId)
            .map(relacion => Number(relacion.sequence))
    );

    const siguiente = secuencias.length
        ? Math.max(...secuencias) + 1
        : 1;

    $("secuencia-parada").value = siguiente;
}

// ==========================================
// REGISTRAR Y CAMBIAR ESTADO DE PARADAS
// ==========================================

// Validar campos del formulario, enviar POST a /stops y refrescar el listado
async function guardarParada(evento) {
    evento.preventDefault();

    const boton = $("guardar-parada");
    const mensaje = $("mensaje-form-parada");

    const datos = {
        name: $("nombre-parada").value.trim(),
        address: $("direccion-parada").value.trim(),
        description: $("descripcion-parada").value.trim(),
        routeId: Number($("ruta-parada").value),
        sequence: Number($("secuencia-parada").value),
        isActive: true
    };

    const latitud = $("latitud-parada").value;
    const longitud = $("longitud-parada").value;

    if (latitud !== "") datos.latitude = Number(latitud);
    if (longitud !== "") datos.longitude = Number(longitud);

    if (!datos.routeId || !datos.sequence) {
        mensaje.textContent = "Selecciona una ruta e indica el orden.";
        mensaje.style.color = "#b91c1c";
        return;
    }

    try {
        boton.disabled = true;
        boton.textContent = "Guardando...";
        mensaje.textContent = "";

        await apiRequest("/stops", {
            method: "POST",
            body: JSON.stringify(datos)
        });

        cerrarModal();
        await cargarDatos();

        alert("La parada se registró correctamente.");

    } catch (error) {
        mensaje.textContent = error.message;
        mensaje.style.color = "#b91c1c";

    } finally {
        boton.disabled = false;
        boton.textContent = "Guardar parada";
    }
}

// Alternar el estado isActive de una parada mediante PUT /stops/:id previa confirmación
async function cambiarEstadoParada(id) {
    const parada = paradas.find(item => item.id === id);

    if (!parada) return;

    const nuevoEstado = !parada.isActive;

    const confirmacion = confirm(
        `¿Deseas ${nuevoEstado ? "activar" : "desactivar"} la parada "${parada.name}"?`
    );

    if (!confirmacion) return;

    try {
        await apiRequest(`/stops/${id}`, {
            method: "PUT",
            body: JSON.stringify({
                isActive: nuevoEstado
            })
        });

        await cargarDatos();

    } catch (error) {
        alert(error.message || "No se pudo actualizar el estado.");
    }
}

// ==========================================
// EVENTOS E INICIALIZACIÓN
// ==========================================

// Registrar listeners de ordenamiento, modal, búsqueda, acciones de fila y cierre de sesión
function configurarEventos() {
    $("orden-paradas").addEventListener("change", (evento) => {
        ordenParadas = evento.target.value;
        mostrarParadas($("search-paradas").value);
    });

    $("btn-agregar-parada").addEventListener("click", abrirModal);

    $("search-paradas").addEventListener("input", (evento) => {
        mostrarParadas(evento.target.value);
    });

    $("tbody-paradas").addEventListener("click", (evento) => {
        const boton = evento.target.closest(".btn-estado-parada");

        if (!boton) return;

        cambiarEstadoParada(Number(boton.dataset.id));
    });

    const cerrarSesion = $("btn-logout");

    if (cerrarSesion) {
        cerrarSesion.addEventListener("click", () => {
            localStorage.removeItem("access_token");
            localStorage.removeItem("usuario");
            window.location.href = "Login.html";
        });
    }
}

// Inicializar estilos, modal, eventos y carga de datos al cargar el DOM
document.addEventListener("DOMContentLoaded", async () => {
    agregarEstilosModal();
    crearModal();
    configurarEventos();
    await cargarDatos();

    console.log("ADMIN-PARADAS.JS CARGADO CORRECTAMENTE");
});