// ==========================================
// CONFIGURACIÓN, ESTADO Y REFERENCIAS DEL DOM
// ==========================================

// Resolver URL base del API según entorno (origen local en desarrollo o Render en producción)
const API = window.location.hostname === "localhost"
    ? window.location.origin
    : "https://movialerta-quito.onrender.com";

// Estado en memoria de autenticación y colecciones del sistema
let token = "";

let rutas = [];
let paradas = [];
let incidencias = [];
let conexiones = [];

// Helper rápido para consultar elementos HTML por ID
const $ = (id) => document.getElementById(id);

// Referencias a vistas principales y contenedor de mensajes globales
const pantallaAccesos = $("login");
const pantallaAdministrador = $("loginAdministrador");
const pantallaUsuario = $("loginUsuario");
const panelAdministracion = $("administracion");

const mensaje = $("mensaje");

// ==========================================
// UTILIDADES DE INTERFAZ Y ESCAPADO
// ==========================================

// Escapar caracteres especiales HTML para prevenir inyección en plantillas
function escapar(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caracter]);
}

// Mostrar mensaje de estado o error en el banner principal del panel
function mostrarMensaje(texto, error = false) {
    mensaje.textContent = texto;
    mensaje.style.color = error ? "#e52535" : "#087443";
}

// Crear o actualizar el aviso de error dentro del formulario de login
function mostrarErrorLogin(texto) {
    let elemento = $("mensajeLogin");

    if (!elemento) {
        elemento = document.createElement("p");
        elemento.id = "mensajeLogin";
        elemento.style.marginTop = "15px";
        elemento.style.fontWeight = "600";
        elemento.style.fontSize = "13px";

        $("formLogin").appendChild(elemento);
    }

    elemento.textContent = texto;
    elemento.style.color = "#e52535";
}

// Limpiar el mensaje de error del formulario de login si existe
function limpiarErrorLogin() {
    const elemento = $("mensajeLogin");

    if (elemento) {
        elemento.textContent = "";
    }
}

// ==========================================
// PETICIONES AL BACKEND
// ==========================================

// Ejecutar peticiones HTTP al backend adjuntando JSON y Bearer token cuando aplique
async function peticion(url, opciones = {}) {
    const respuesta = await fetch(`${API}${url}`, {
        ...opciones,
        headers: {
            ...(opciones.body ? {
                "Content-Type": "application/json"
            } : {}),
            ...(token ? {
                Authorization: `Bearer ${token}`
            } : {}),
            ...opciones.headers
        }
    });

    const datos = await respuesta.json().catch(() => ({}));

    if (!respuesta.ok) {
        const detalle = Array.isArray(datos.message)
            ? datos.message.join(", ")
            : datos.message;

        throw new Error(detalle || `Error HTTP ${respuesta.status}`);
    }

    return datos;
}

// ==========================================
// NAVEGACIÓN ENTRE PANTALLAS DE ACCESO
// ==========================================

// Alternar entre selección de rol, login de administrador y acceso de usuario
$("btnAdministrador").addEventListener("click", () => {
    pantallaAccesos.hidden = true;
    pantallaAdministrador.hidden = false;
});

$("btnUsuario").addEventListener("click", () => {
    pantallaAccesos.hidden = true;
    pantallaUsuario.hidden = false;
});

$("volverAccesos").addEventListener("click", () => {
    pantallaAdministrador.hidden = true;
    pantallaAccesos.hidden = false;
    limpiarErrorLogin();
});

$("volverAccesosUsuario").addEventListener("click", () => {
    pantallaUsuario.hidden = true;
    pantallaAccesos.hidden = false;
});

// ==========================================
// PORTAL DE USUARIO PROVISIONAL
// ==========================================

// Redirigir al portal de usuario (y mostrar aviso si la navegación no interrumpe la ejecución)
$("btnEntrarUsuario").addEventListener("click", () => {
    window.location.href = "usuario.html";
    let aviso = $("avisoUsuario");

    if (!aviso) {
        aviso = document.createElement("p");
        aviso.id = "avisoUsuario";
        aviso.style.marginTop = "20px";
        aviso.style.fontWeight = "600";

        $("btnEntrarUsuario").after(aviso);
    }

    aviso.textContent =
        "El portal de usuario se encuentra en desarrollo.";

    aviso.style.color = "#0756a8";
});

// ==========================================
// AUTENTICACIÓN Y CARGA INICIAL
// ==========================================

// Autenticar al administrador, cargar datos protegidos y mostrar el panel
$("formLogin").addEventListener("submit", async (evento) => {
    evento.preventDefault();

    limpiarErrorLogin();

    const email = $("email").value.trim();
    const password = $("password").value;

    try {
        const resultado = await peticion("/auth/login", {
            method: "POST",
            body: JSON.stringify({
                email,
                password
            })
        });

        token = resultado.access_token;

        if (!token) {
            throw new Error("El servidor no devolvió un token de acceso.");
        }

        // Cargar información protegida
        await cargarTodo();

        pantallaAdministrador.hidden = true;
        panelAdministracion.hidden = false;

        mostrarMensaje("Bienvenido al panel de administración.");

    } catch (error) {
        token = "";

        mostrarErrorLogin(
            error.message || "No fue posible iniciar sesión."
        );
    }
});

// Consultar rutas, paradas e incidencias en paralelo, refrescar vistas y cargar conexiones
async function cargarTodo() {
    const resultados = await Promise.all([
        peticion("/routes"),
        peticion("/stops"),
        peticion("/incidences")
    ]);

    rutas = Array.isArray(resultados[0]) ? resultados[0] : [];
    paradas = Array.isArray(resultados[1]) ? resultados[1] : [];
    incidencias = Array.isArray(resultados[2]) ? resultados[2] : [];

    actualizarIndicadores();
    actualizarSelectores();

    mostrarRutas();
    mostrarParadas();
    mostrarIncidencias();

    await cargarConexiones();
}

// ==========================================
// INDICADORES Y SELECTORES DEL PANEL
// ==========================================

// Actualizar contadores numéricos de rutas, paradas e incidencias
function actualizarIndicadores() {
    $("totalRutas").textContent = rutas.length;
    $("totalParadas").textContent = paradas.length;
    $("totalIncidencias").textContent = incidencias.length;
}

// Poblar un elemento <select> con una opción inicial y una lista de opciones mapeadas
function llenarSelect(selector, elementos, textoInicial, obtenerNombre) {
    selector.innerHTML = "";

    const inicial = document.createElement("option");
    inicial.value = "";
    inicial.textContent = textoInicial;

    selector.appendChild(inicial);

    elementos.forEach(elemento => {
        const opcion = document.createElement("option");

        opcion.value = elemento.id;
        opcion.textContent = obtenerNombre(elemento);

        selector.appendChild(opcion);
    });
}

// Sincronizar todos los selectores de rutas y paradas dependientes de ruta
function actualizarSelectores() {
    llenarSelect(
        $("rutaParada"),
        rutas,
        "Selecciona una ruta",
        ruta => `${ruta.code} - ${ruta.name}`
    );

    llenarSelect(
        $("rutaConexion"),
        rutas,
        "Selecciona una ruta",
        ruta => `${ruta.code} - ${ruta.name}`
    );

    llenarSelect(
        $("rutaIncidencia"),
        rutas,
        "Selecciona una ruta",
        ruta => `${ruta.code} - ${ruta.name}`
    );

    llenarSelect(
        $("paradaConexion"),
        [],
        "Primero selecciona una ruta",
        parada => parada.name
    );

    llenarSelect(
        $("paradaIncidencia"),
        [],
        "Primero selecciona una ruta",
        parada => parada.name
    );
}

// ==========================================
// GESTIÓN DE RUTAS
// ==========================================

// Renderizar el listado de rutas registradas con su estado e identificador
function mostrarRutas() {
    const contenedor = $("listaRutas");

    if (rutas.length === 0) {
        contenedor.innerHTML = "<p>No hay rutas registradas.</p>";
        return;
    }

    contenedor.innerHTML = rutas.map(ruta => `
        <div class="item">
            <strong>
                ${escapar(ruta.code)} - ${escapar(ruta.name)}
            </strong>

            <p>
                ${escapar(ruta.description || "Sin descripción")}
            </p>

            <small>
                ID: ${escapar(ruta.id)} |
                Estado: ${ruta.isActive ? "Activa" : "Inactiva"}
            </small>
        </div>
    `).join("");
}

// Enviar nueva ruta al backend y recargar los datos del panel
$("formRuta").addEventListener("submit", async (evento) => {
    evento.preventDefault();

    try {
        await peticion("/routes", {
            method: "POST",
            body: JSON.stringify({
                code: $("codigoRuta").value.trim(),
                name: $("nombreRuta").value.trim()
            })
        });

        $("formRuta").reset();

        await cargarTodo();

        mostrarMensaje("Ruta registrada correctamente.");

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
});

// ==========================================
// GESTIÓN DE PARADAS
// ==========================================

// Renderizar el listado de paradas con direcciones, códigos de ruta asociados y estado
function mostrarParadas() {
    const contenedor = $("listaParadas");

    if (paradas.length === 0) {
        contenedor.innerHTML = "<p>No hay paradas registradas.</p>";
        return;
    }

    contenedor.innerHTML = paradas.map(parada => {
        const nombresRutas = (parada.routeStops || [])
            .map(relacion => relacion.route?.code)
            .filter(Boolean)
            .join(", ");

        return `
            <div class="item">
                <strong>${escapar(parada.name)}</strong>

                <p>${escapar(parada.address)}</p>

                <small>
                    Rutas: ${escapar(nombresRutas || "Sin asociación")}
                </small>

                <br>

                <small>
                    ID: ${escapar(parada.id)} |
                    Estado: ${parada.isActive ? "Activa" : "Inactiva"}
                </small>
            </div>
        `;
    }).join("");
}

// Registrar una nueva parada vinculada a una ruta y secuencia, luego refrescar el panel
$("formParada").addEventListener("submit", async (evento) => {
    evento.preventDefault();

    try {
        await peticion("/stops", {
            method: "POST",
            body: JSON.stringify({
                name: $("nombreParada").value.trim(),
                address: $("direccionParada").value.trim(),
                description: $("descripcionParada").value.trim(),
                routeId: Number($("rutaParada").value),
                sequence: Number($("secuenciaParada").value)
            })
        });

        $("formParada").reset();

        await cargarTodo();

        mostrarMensaje("Parada registrada correctamente.");

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
});

// ==========================================
// CONEXIONES ENTRE RUTAS Y PARADAS
// ==========================================

// Extraer el ID de ruta de una relación routeStop independientemente del formato del campo
function obtenerRutaId(relacion) {
    return Number(
        relacion.route?.id ??
        relacion.routeId ??
        relacion.route_id
    );
}

// Obtener todas las paradas actualmente asociadas a una ruta específica
function obtenerParadasDeRuta(rutaId) {
    return paradas.filter(parada =>
        (parada.routeStops || []).some(
            relacion => obtenerRutaId(relacion) === rutaId
        )
    );
}

// Filtrar paradas aún no asignadas a la ruta elegida para crear una nueva conexión
$("rutaConexion").addEventListener("change", () => {
    const rutaId = Number($("rutaConexion").value);

    if (!rutaId) {
        llenarSelect(
            $("paradaConexion"),
            [],
            "Primero selecciona una ruta",
            parada => parada.name
        );
        return;
    }

    const asociadas = obtenerParadasDeRuta(rutaId);

    const disponibles = paradas.filter(parada =>
        !asociadas.some(asociada => asociada.id === parada.id)
    );

    llenarSelect(
        $("paradaConexion"),
        disponibles,
        disponibles.length
            ? "Selecciona una parada"
            : "No hay paradas disponibles",
        parada => parada.name
    );
});

// Guardar una nueva relación ruta-parada con su orden de secuencia
$("formConexion").addEventListener("submit", async (evento) => {
    evento.preventDefault();

    try {
        await peticion("/route-stops", {
            method: "POST",
            body: JSON.stringify({
                routeId: Number($("rutaConexion").value),
                stopId: Number($("paradaConexion").value),
                sequence: Number($("secuenciaConexion").value)
            })
        });

        $("formConexion").reset();

        await cargarTodo();

        mostrarMensaje("Conexión registrada correctamente.");

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
});

// Consultar las conexiones registradas por ruta en paralelo y renderizarlas
async function cargarConexiones() {
    conexiones = [];

    try {
        const resultados = await Promise.all(
            rutas.map(async ruta => {
                const datos = await peticion(
                    `/route-stops/route/${ruta.id}`
                );

                return (Array.isArray(datos) ? datos : []).map(conexion => ({
                    ...conexion,
                    ruta
                }));
            })
        );

        conexiones = resultados.flat();

        mostrarConexiones();

    } catch (error) {
        $("listaConexiones").innerHTML =
            `<p>No se pudieron consultar las conexiones: ${escapar(error.message)}</p>`;
    }
}

// Renderizar las asociaciones ruta-parada y su orden en el recorrido
function mostrarConexiones() {
    const contenedor = $("listaConexiones");

    if (conexiones.length === 0) {
        contenedor.innerHTML = "<p>No hay conexiones registradas.</p>";
        return;
    }

    contenedor.innerHTML = conexiones.map(conexion => `
        <div class="item">
            <strong>
                ${escapar(conexion.ruta?.code)} -
                ${escapar(conexion.ruta?.name)}
            </strong>

            <p>
                Parada:
                ${escapar(conexion.stop?.name || "Parada no disponible")}
            </p>

            <small>
                Orden: ${escapar(conexion.sequence)}
            </small>
        </div>
    `).join("");
}

// ==========================================
// GESTIÓN DE INCIDENCIAS Y CIERRE DE SESIÓN
// ==========================================

// Cargar en el selector de incidencias solo las paradas asociadas a la ruta seleccionada
$("rutaIncidencia").addEventListener("change", () => {
    const rutaId = Number($("rutaIncidencia").value);

    if (!rutaId) {
        llenarSelect(
            $("paradaIncidencia"),
            [],
            "Primero selecciona una ruta",
            parada => parada.name
        );
        return;
    }

    const asociadas = obtenerParadasDeRuta(rutaId);

    llenarSelect(
        $("paradaIncidencia"),
        asociadas,
        asociadas.length
            ? "Selecciona una parada"
            : "Esta ruta no tiene paradas",
        parada => parada.name
    );
});

// Renderizar el listado de incidencias con ruta, parada, severidad y estado
function mostrarIncidencias() {
    const contenedor = $("listaIncidencias");

    if (incidencias.length === 0) {
        contenedor.innerHTML = "<p>No hay incidencias registradas.</p>";
        return;
    }

    contenedor.innerHTML = incidencias.map(incidencia => `
        <div class="item">
            <strong>${escapar(incidencia.type)}</strong>

            <p>${escapar(incidencia.description)}</p>

            <small>
                Ruta: ${escapar(incidencia.route?.code || "Sin ruta")} |
                Parada: ${escapar(incidencia.stop?.name || "Sin parada")}
            </small>

            <br>

            <small>
                Severidad: ${escapar(incidencia.severity)} |
                Estado: ${incidencia.isActive ? "Activa" : "Inactiva"}
            </small>
        </div>
    `).join("");
}

// Registrar una nueva incidencia activa vinculada a ruta y parada
$("formIncidencia").addEventListener("submit", async (evento) => {
    evento.preventDefault();

    try {
        await peticion("/incidences", {
            method: "POST",
            body: JSON.stringify({
                type: $("tipoIncidencia").value.trim(),
                description: $("descripcionIncidencia").value.trim(),
                severity: $("severidadIncidencia").value,
                isActive: true,
                routeId: Number($("rutaIncidencia").value),
                stopId: Number($("paradaIncidencia").value)
            })
        });

        $("formIncidencia").reset();

        await cargarTodo();

        mostrarMensaje("Incidencia registrada correctamente.");

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
});

// Restablecer estado en memoria, limpiar sesión y volver a la pantalla de accesos
$("btnCerrarSesion").addEventListener("click", () => {
    token = "";

    rutas = [];
    paradas = [];
    incidencias = [];
    conexiones = [];

    panelAdministracion.hidden = true;
    pantallaAccesos.hidden = false;

    $("formLogin").reset();

    mostrarMensaje("Sesión cerrada correctamente.");
});