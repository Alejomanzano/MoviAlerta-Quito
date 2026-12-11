// ==========================================
// CONFIGURACIÓN, AUTENTICACIÓN Y CLIENTE API
// ==========================================

// Resolver la URL base del backend según el entorno (local o producción en Render)
const API_URL =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
        ? "http://localhost:3000"
        : "https://movialerta-quito.onrender.com";

// Verificar que exista una sesión iniciada
const token = localStorage.getItem("access_token");

if (!token) {
    window.location.replace("Login.html");
}

// Función central para comunicarse con el backend
async function apiRequest(endpoint, options = {}) {
    const respuesta = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            ...options.headers
        }
    });

    const datos = await respuesta.json().catch(() => ({}));

    // Limpiar sesión y redirigir al login ante respuestas no autorizadas o prohibidas
    if (respuesta.status === 401 || respuesta.status === 403) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("usuario");
        window.location.replace("Login.html");
        throw new Error("La sesión ha expirado.");
    }

    if (!respuesta.ok) {
        throw new Error(
            Array.isArray(datos.message)
                ? datos.message.join(", ")
                : datos.message || "Error al comunicarse con el servidor."
        );
    }

    return datos;
}

// Disponible para las funciones de la interfaz ciudadana
window.MoviAlertaAPI = {
    API_URL,
    apiRequest
};

console.log("CIUDADANO.JS CARGADO CORRECTAMENTE");

// ==========================================
// UTILIDADES DE PARADAS Y AUTOCOMPLETADO
// ==========================================

// Resolver el nombre visible de una parada descartando etiquetas internas de importación GIS
function obtenerNombreParada(parada) {
    if (!parada) return "Parada sin nombre";

    const nombre = (parada.name || "").trim();

    // Priorizar el nombre real de la parada.
    if (nombre && !/^parada gis\b/i.test(nombre)) {
        return nombre;
    }

    // Si no tiene nombre visible, utilizar su dirección.
    const direccion = (parada.address || "").trim();

    if (direccion && !/^parada gis\b/i.test(direccion)) {
        return direccion;
    }

    return "Parada sin nombre";
}

// Bloquear temporalmente paradas municipales en la interfaz ciudadana
function esParadaBloqueada(parada) {
    const nombre = (parada.name || "").toLowerCase();
    const direccion = (parada.address || "").toLowerCase();

    return nombre.includes("parada municipal") ||
           direccion.includes("parada municipal");
}

// Configurar un campo de autocompletado con normalización de tildes y selección por clic
function configurarAutocomplete(inputId, hiddenId, sugerenciasId, paradas) {
    const input = document.getElementById(inputId);
    const hidden = document.getElementById(hiddenId);
    const sugerencias = document.getElementById(sugerenciasId);

    if (!input || !hidden || !sugerencias) return;

    function mostrarSugerencias() {
        const busqueda = input.value.trim().toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

        sugerencias.innerHTML = "";

        const resultados = paradas.filter(parada => {
            const nombre = (parada.name || "").toLowerCase()
                .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            const direccion = (parada.address || "").toLowerCase()
                .normalize("NFD").replace(/[\u0300-\u036f]/g, "");

            return `${nombre} ${direccion}`.includes(busqueda);
        }).slice(0, 10);

        if (resultados.length === 0) {
            const mensaje = document.createElement("div");
            mensaje.className = "autocomplete__empty";
            mensaje.textContent = "No se encontraron paradas.";
            sugerencias.appendChild(mensaje);
        } else {
            resultados.forEach(parada => {
                const opcion = document.createElement("div");
                opcion.className = "autocomplete__option";

                const nombre = document.createElement("strong");
                nombre.textContent = parada.name || obtenerNombreParada(parada);

                const direccion = document.createElement("small");
                direccion.textContent = parada.address || "Dirección no disponible";

                opcion.append(nombre, direccion);

                opcion.addEventListener("click", () => {
                    input.value = parada.name || obtenerNombreParada(parada);
                    hidden.value = parada.id;
                    sugerencias.classList.remove("active");
                });

                sugerencias.appendChild(opcion);
            });
        }

        sugerencias.classList.add("active");
    }

    // Limpiar el ID oculto al editar el texto para exigir una selección válida de la lista
    input.addEventListener("input", () => {
        hidden.value = "";
        mostrarSugerencias();
    });

    input.addEventListener("focus", mostrarSugerencias);

    // Cerrar el menú de sugerencias cuando se hace clic fuera del control
    document.addEventListener("click", event => {
        if (!input.contains(event.target) && !sugerencias.contains(event.target)) {
            sugerencias.classList.remove("active");
        }
    });
}

// Caché local de paradas públicas disponibles para el planificador de viajes
let paradasPublicas = [];

// ==========================================
// CARGAR RUTAS Y PARADAS DESDE EL BACKEND
// ==========================================

// Consultar rutas, paradas y paradas públicas para poblar autocompletados y selectores
async function cargarDatosIniciales() {
    try {
        const [rutas, paradas] = await Promise.all([
            apiRequest("/routes"),
            apiRequest("/stops")
        ]);

        const rutasActivas = rutas.filter(ruta => ruta.isActive);
        const paradasActivas = paradas.filter(
            parada => parada.isActive && !esParadaBloqueada(parada)
        );

        // Cargar paradas públicas para el buscador de viajes
        const respuestaParadasPublicas = await fetch(`${API_URL}/stops/public`);

        if (!respuestaParadasPublicas.ok) {
            throw new Error("No se pudieron cargar las paradas públicas.");
        }

        paradasPublicas = (await respuestaParadasPublicas.json())
            .filter(parada => !esParadaBloqueada(parada));

        // Configurar buscadores de origen y destino
        configurarAutocomplete(
            "plan-origen",
            "plan-origen-id",
            "sugerencias-origen",
            paradasPublicas
        );

        configurarAutocomplete(
            "plan-destino",
            "plan-destino-id",
            "sugerencias-destino",
            paradasPublicas
        );

        // Poblar selectores de origen y destino para incidencias y reportes
        const selectoresParadas = [
            "inc-origen",
            "inc-destino",
            "rep-parada-origen",
            "rep-parada-destino"
        ];

        selectoresParadas.forEach(id => {
            const selector = document.getElementById(id);

            if (!selector) return;

            const textoInicial = id.includes("origen")
                ? "Selecciona una parada de origen..."
                : id.includes("destino")
                    ? "Selecciona una parada de destino..."
                    : "Selecciona una parada...";

            selector.innerHTML = "";

            const opcionInicial = document.createElement("option");
            opcionInicial.value = "";
            opcionInicial.textContent = textoInicial;
            opcionInicial.disabled = true;
            opcionInicial.selected = true;

            selector.appendChild(opcionInicial);

            paradasActivas.forEach(parada => {
                const opcion = document.createElement("option");
                opcion.value = parada.id;
                opcion.textContent = obtenerNombreParada(parada);

                selector.appendChild(opcion);
            });
        });

        // Selector de rutas para reportar incidencias
        const selectorRutas = document.getElementById("rep-ruta");

        if (selectorRutas) {
            selectorRutas.innerHTML = "";

            const opcionInicial = document.createElement("option");
            opcionInicial.value = "";
            opcionInicial.textContent = "Selecciona una ruta...";
            opcionInicial.disabled = true;
            opcionInicial.selected = true;

            selectorRutas.appendChild(opcionInicial);

            rutasActivas.forEach(ruta => {
                const opcion = document.createElement("option");
                opcion.value = ruta.id;
                opcion.textContent = `${ruta.code} - ${ruta.name}`;

                selectorRutas.appendChild(opcion);
            });
        }

        console.log("Rutas cargadas:", rutasActivas.length);
        console.log("Paradas cargadas:", paradasActivas.length);

    } catch (error) {
        console.error("Error al cargar rutas y paradas:", error);
        alert("No se pudieron cargar las rutas y paradas. Intenta nuevamente.");
    }
}

// Ejecutar cuando se cargue la página
document.addEventListener("DOMContentLoaded", cargarDatosIniciales);

// ==========================================
// DIAGRAMA ESQUEMÁTICO Y BÚSQUEDA DE RUTAS
// ==========================================

// Dibujar un mapa esquemático SVG del trayecto y sus paradas para los tramos indicados
function dibujarDiagrama(tramos) {
    const contenedor = document.getElementById("route-diagram");
    if (!contenedor || !tramos?.length) return;

    contenedor.innerHTML = "";

    const NS = "http://www.w3.org/2000/svg";
    const ancho = 1100;
    const alto = 460;

    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${ancho} ${alto}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Mapa esquemático ilustrado del recorrido");

    function crearElemento(tipo, atributos, texto) {
        const elemento = document.createElementNS(NS, tipo);

        Object.entries(atributos).forEach(([clave, valor]) => {
            elemento.setAttribute(clave, valor);
        });

        if (texto) elemento.textContent = texto;
        svg.appendChild(elemento);
        return elemento;
    }

    // FONDO DEL MAPA
    crearElemento("rect", {
        x: 0, y: 0, width: ancho, height: alto,
        fill: "#eaf0e8"
    });

    // MANZANAS Y EDIFICIOS
    const edificios = [
        [35, 35, 180, 85], [260, 35, 190, 85],
        [500, 35, 180, 85], [730, 35, 320, 85],
        [35, 350, 180, 75], [270, 350, 190, 75],
        [510, 350, 180, 75], [750, 350, 300, 75]
    ];

    edificios.forEach((b, i) => {
        crearElemento("rect", {
            x: b[0], y: b[1], width: b[2], height: b[3],
            rx: 10,
            fill: i % 3 === 0 ? "#d5dfd2" : "#dce3df",
            stroke: "#c2cec3",
            "stroke-width": 2
        });
    });

    // PARQUE
    crearElemento("rect", {
        x: 850, y: 145, width: 190, height: 65,
        rx: 18, fill: "#b9d8b0"
    });

    crearElemento("text", {
        x: 945, y: 182,
        "text-anchor": "middle",
        fill: "#426b45",
        "font-size": 15,
        "font-weight": "bold"
    }, "ÁREA VERDE");

    // CALLES SECUNDARIAS DEL MAPA
    crearElemento("path", {
        d: "M0 145 H1100 M0 325 H1100 M230 0 V460 M480 0 V460 M710 0 V460",
        fill: "none",
        stroke: "#ffffff",
        "stroke-width": 24
    });

    crearElemento("path", {
        d: "M0 145 H1100 M0 325 H1100 M230 0 V460 M480 0 V460 M710 0 V460",
        fill: "none",
        stroke: "#cbd5d1",
        "stroke-width": 2,
        "stroke-dasharray": "8 8"
    });

    const colores = ["#2563eb", "#dc2626", "#059669"];

    tramos.forEach((tramo, indice) => {
        const paradas = tramo.recorrido;
        if (!paradas?.length) return;

        const color = colores[indice % colores.length];
        const puntos = paradas.map((item, i) => {
            const t = paradas.length > 1
                ? i / (paradas.length - 1)
                : 0.5;

            return {
                x: paradas.length > 1
                    ? 75 + t * 950
                    : 550,
                y: 230 + Math.sin(t * Math.PI * 2) * 45
            };
        });

        // CREAR CAMINO CURVO
        let camino = `M ${puntos[0].x} ${puntos[0].y}`;

        for (let i = 1; i < puntos.length; i++) {
            const anterior = puntos[i - 1];
            const actual = puntos[i];
            const mitadX = (anterior.x + actual.x) / 2;

            camino += ` Q ${mitadX} ${anterior.y} ${mitadX} ${(anterior.y + actual.y) / 2}`;
            camino += ` T ${actual.x} ${actual.y}`;
        }

        // BORDES DE LA CALLE
        crearElemento("path", {
            d: camino,
            fill: "none",
            stroke: "#ffffff",
            "stroke-width": 58,
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
        });

        // ASFALTO
        crearElemento("path", {
            d: camino,
            fill: "none",
            stroke: "#64748b",
            "stroke-width": 48,
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
        });

        // DIVISIÓN CENTRAL DE LA CALLE
        crearElemento("path", {
            d: camino,
            fill: "none",
            stroke: "#ffffff",
            "stroke-width": 2,
            "stroke-dasharray": "12 12",
            "stroke-linecap": "round"
        });

        // RECORRIDO DE LA RUTA
        crearElemento("path", {
            d: camino,
            fill: "none",
            stroke: color,
            "stroke-width": 6,
            "stroke-linecap": "round"
        });

        // NOMBRE DE LA RUTA
        crearElemento("rect", {
            x: 400, y: 12, width: 300, height: 38,
            rx: 12, fill: "#ffffff",
            stroke: color, "stroke-width": 2
        });

        crearElemento("text", {
            x: 550, y: 37,
            "text-anchor": "middle",
            fill: color,
            "font-size": 17,
            "font-weight": "bold"
        }, `${tramo.ruta.code} · ${tramo.ruta.name}`);

        // PARADAS
        puntos.forEach((punto, i) => {
            crearElemento("circle", {
                cx: punto.x, cy: punto.y, r: 13,
                fill: "#ffffff",
                stroke: color,
                "stroke-width": 5
            });

            crearElemento("circle", {
                cx: punto.x, cy: punto.y, r: 5,
                fill: color
            });

            const nombre = obtenerNombreParada(paradas[i].stop);
            const etiquetaY = i % 2 === 0
                ? punto.y - 43
                : punto.y + 57;

            const etiquetaAncho = Math.min(
                180,
                Math.max(105, nombre.length * 7)
            );

            crearElemento("rect", {
                x: punto.x - etiquetaAncho / 2,
                y: etiquetaY - 19,
                width: etiquetaAncho,
                height: 27,
                rx: 7,
                fill: "#ffffff",
                stroke: color,
                "stroke-width": 1.5
            });

            crearElemento("text", {
                x: punto.x,
                y: etiquetaY,
                "text-anchor": "middle",
                fill: "#1e293b",
                "font-size": 12,
                "font-weight": "bold"
            }, nombre.length > 23
                ? nombre.substring(0, 20) + "..."
                : nombre);
        });

        // TRANSBORDO
        if (indice < tramos.length - 1) {
            crearElemento("text", {
                x: 550, y: 445,
                "text-anchor": "middle",
                fill: "#334155",
                "font-size": 15,
                "font-weight": "bold"
            }, "↓ TRANSBORDO");
        }
    });

    contenedor.appendChild(svg);
}

// Buscar recorridos directos y de hasta dos transbordos mediante BFS sobre la secuencia de paradas
async function buscarRutas() {
    const origenId = Number(document.getElementById("plan-origen-id").value);
    const destinoId = Number(document.getElementById("plan-destino-id").value);

    const pasoRutas = document.getElementById("step-rutas");
    const resultado = document.getElementById("route-result");

    const sinIncidencias = document.getElementById("route-no-incidents");
    const conIncidencias = document.getElementById("route-incidents");
    const alternativas = document.getElementById("alternatives");

    pasoRutas.classList.remove("is-hidden");
    sinIncidencias.classList.add("is-hidden");
    conIncidencias.classList.add("is-hidden");
    alternativas.classList.add("is-hidden");

    if (!origenId || !destinoId) {
        resultado.innerHTML = "<p>Selecciona un origen y un destino.</p>";
        return;
    }

    if (origenId === destinoId) {
        resultado.innerHTML = "<p>El origen y el destino deben ser diferentes.</p>";
        return;
    }

    resultado.innerHTML = "<p>Buscando rutas y alternativas...</p>";

    try {
        const rutas = await apiRequest("/routes");
        const rutasActivas = rutas.filter(ruta => ruta.isActive);

        // Obtener las paradas ordenadas de todas las rutas.
        const datosRutas = await Promise.all(
            rutasActivas.map(async ruta => {
                const paradas = await apiRequest(
                    `/route-stops/route/${ruta.id}`
                );

                return {
                    ruta,
                    paradas
                };
            })
        );

        const cola = [{
            paradaActual: origenId,
            tramos: [],
            rutasVisitadas: []
        }];

        const resultados = [];
        const MAX_TRAMOS = 3;
        const MAX_RESULTADOS = 5;
        let explorados = 0;

        // Buscar recorridos directos y con transbordos.
        while (cola.length > 0 && resultados.length < MAX_RESULTADOS) {
            const estado = cola.shift();
            explorados++;

            if (explorados > 3000) break;

            for (const datos of datosRutas) {
                const { ruta, paradas } = datos;

                if (estado.rutasVisitadas.includes(ruta.id)) continue;

                const indiceInicio = paradas.findIndex(
                    item => item.stop.id === estado.paradaActual
                );

                if (indiceInicio === -1) continue;

                // Recorrer únicamente hacia adelante según la secuencia.
                for (
                    let i = indiceInicio + 1;
                    i < paradas.length;
                    i++
                ) {
                    const paradaFinal = paradas[i];
                    const recorrido = paradas.slice(indiceInicio, i + 1);

                    const nuevoTramo = {
                        ruta,
                        recorrido
                    };

                    const nuevosTramos = [
                        ...estado.tramos,
                        nuevoTramo
                    ];

                    // Llegamos al destino.
                    if (paradaFinal.stop.id === destinoId) {
                        resultados.push(nuevosTramos);

                        if (resultados.length >= MAX_RESULTADOS) break;

                        continue;
                    }

                    // Permitir hasta dos transbordos.
                    if (nuevosTramos.length < MAX_TRAMOS) {
                        cola.push({
                            paradaActual: paradaFinal.stop.id,
                            tramos: nuevosTramos,
                            rutasVisitadas: [
                                ...estado.rutasVisitadas,
                                ruta.id
                            ]
                        });
                    }
                }

                if (resultados.length >= MAX_RESULTADOS) break;
            }
        }

        if (resultados.length === 0) {
            resultado.innerHTML = `
                <p>No encontramos recorridos disponibles entre
                las paradas seleccionadas.</p>
            `;
            return;
        }

        // Mostrar primero los recorridos con menos transbordos.
        resultados.sort((a, b) => a.length - b.length);

        resultado.innerHTML = "";

        resultados.forEach((tramos, indice) => {
            if (indice === 0) {
                dibujarDiagrama(tramos);
            }
            const tarjeta = document.createElement("div");
            tarjeta.className = "route-card__content";

            const encabezado = document.createElement("div");
            encabezado.className = "route-card__top";

            const informacion = document.createElement("div");

            const titulo = document.createElement("p");
            titulo.className = "route-card__title";
            titulo.textContent = `Alternativa ${indice + 1}`;

            const meta = document.createElement("p");
            meta.className = "route-card__meta";
            meta.textContent = tramos.length === 1
                ? `Directo · ${tramos[0].recorrido.length} paradas`
                : `${tramos.length - 1} transbordo(s) · ${tramos.length} rutas`;

            informacion.append(titulo, meta);
            encabezado.appendChild(informacion);
            tarjeta.appendChild(encabezado);

            tramos.forEach((tramo, numero) => {
                const seccion = document.createElement("div");

                const nombreRuta = document.createElement("p");
                nombreRuta.className = "route-card__title";
                nombreRuta.textContent =
                    `${tramo.ruta.code} · ${tramo.ruta.name}`;

                const camino = document.createElement("p");
                camino.className = "route-card__path";

                camino.textContent =
                    `${obtenerNombreParada(tramo.recorrido[0].stop)} → ` +
                    `${obtenerNombreParada(tramo.recorrido[tramo.recorrido.length - 1].stop)}`;

                const detalles = document.createElement("details");
                const resumen = document.createElement("summary");
                resumen.textContent = "Ver paradas del recorrido";

                const lista = document.createElement("ul");
                lista.className = "stations";

                tramo.recorrido.forEach(item => {
                    const elemento = document.createElement("li");
                    elemento.textContent = obtenerNombreParada(item.stop);
                    lista.appendChild(elemento);
                });

                detalles.append(resumen, lista);
                seccion.append(nombreRuta, camino, detalles);

                if (numero > 0) {
                    const transbordo = document.createElement("p");
                    transbordo.className = "route-card__meta";
                    transbordo.textContent = "↳ Realizar transbordo";
                    tarjeta.appendChild(transbordo);
                }

                tarjeta.appendChild(seccion);
            });

            resultado.appendChild(tarjeta);
        });

    } catch (error) {
        console.error("Error al buscar rutas:", error);
        resultado.innerHTML = `
            <p>No se pudieron consultar las rutas.
            Intenta nuevamente.</p>
        `;
    }
}

// Conectar el botón de búsqueda
document.getElementById("btn-buscar-ruta")
    .addEventListener("click", buscarRutas);

// Intercambiar origen y destino
document.getElementById("btn-intercambiar")
    .addEventListener("click", () => {
        const origen = document.getElementById("plan-origen");
        const destino = document.getElementById("plan-destino");

        const origenId = document.getElementById("plan-origen-id");
        const destinoId = document.getElementById("plan-destino-id");

        const valorOrigen = origen.value;
        const valorOrigenId = origenId.value;

        origen.value = destino.value;
        origenId.value = destinoId.value;

        destino.value = valorOrigen;
        destinoId.value = valorOrigenId;
    });

// ==========================================
// CONSULTAR INCIDENCIAS DE UN TRAYECTO
// ==========================================

// Consultar incidencias activas que afecten el tramo entre origen y destino en rutas coincidentes
async function consultarIncidencias() {
    const origenId = Number(document.getElementById("inc-origen").value);
    const destinoId = Number(document.getElementById("inc-destino").value);

    const titulo = document.getElementById("inc-result-title");
    const vacio = document.getElementById("inc-empty");
    const lista = document.getElementById("inc-list");

    if (!origenId || !destinoId || origenId === destinoId) {
        alert("Selecciona un origen y un destino diferentes.");
        return;
    }

    titulo.textContent = "Consultando incidencias...";
    vacio.classList.add("is-hidden");
    lista.classList.add("is-hidden");
    lista.innerHTML = "";

    try {
        const [rutas, incidencias] = await Promise.all([
            apiRequest("/routes"),
            apiRequest("/incidences")
        ]);

        const rutasCoincidentes = [];

        for (const ruta of rutas.filter(r => r.isActive)) {
            const paradas = await apiRequest(
                `/route-stops/route/${ruta.id}`
            );

            const inicio = paradas.findIndex(
                p => p.stop?.id === origenId
            );

            const fin = paradas.findIndex(
                p => p.stop?.id === destinoId
            );

            if (inicio !== -1 && fin > inicio) {
                rutasCoincidentes.push({
                    ruta,
                    paradas: paradas.slice(inicio, fin + 1)
                });
            }
        }

        titulo.textContent = "Incidencias del trayecto";

        const encontradas = incidencias.filter(incidencia => {
            if (!incidencia.isActive) return false;

            const tramo = rutasCoincidentes.find(
                r => r.ruta.id === incidencia.route?.id
            );

            if (!tramo) return false;

            return !incidencia.stop ||
                tramo.paradas.some(p =>
                    p.stop?.id === incidencia.stop.id
                );
        });

        if (encontradas.length === 0) {
            vacio.querySelector("strong").textContent =
                "No se encontraron incidencias activas en este trayecto.";

            vacio.classList.remove("is-hidden");
            return;
        }

        encontradas.forEach(incidencia => {
            const elemento = document.createElement("li");
            elemento.className = "incident-item";

            const punto = document.createElement("span");
            punto.className = "incident-item__dot";

            const contenido = document.createElement("div");

            const nombre = document.createElement("strong");
            nombre.textContent =
                `${incidencia.type} · Gravedad ${incidencia.severity}`;

            const detalle = document.createElement("span");
            detalle.textContent =
                `${incidencia.description} · ${incidencia.route.code} - ${incidencia.route.name}` +
                (incidencia.stop
                    ? ` · ${obtenerNombreParada(incidencia.stop)}`
                    : "");

            contenido.append(nombre, detalle);
            elemento.append(punto, contenido);
            lista.appendChild(elemento);
        });

        lista.classList.remove("is-hidden");

    } catch (error) {
        console.error("Error al consultar incidencias:", error);
        titulo.textContent = "No se pudo realizar la consulta";
        vacio.querySelector("strong").textContent =
            "Ocurrió un error al consultar las incidencias.";
        vacio.classList.remove("is-hidden");
    }
}

document.getElementById("btn-consultar-trayecto")
    ?.addEventListener("click", consultarIncidencias);

// ==========================================
// REGISTRAR INCIDENCIAS EN EL BACKEND
// ==========================================

const formularioReporte = document.getElementById("report-form");
const modalReporte = document.getElementById("report-modal");
const botonCerrarModal = document.getElementById("btn-modal-close");

// Validar el formulario ciudadano, mapear severidad y enviar el reporte a /incidences
formularioReporte?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const origen = document.getElementById("rep-parada-origen");
    const destino = document.getElementById("rep-parada-destino");
    const tipo = document.getElementById("rep-tipo");
    const descripcion = document.getElementById("rep-descripcion");
    const ruta = document.getElementById("rep-ruta");

    const severidadSeleccionada =
        document.querySelector('input[name="severidad"]:checked');

    const boton = document.getElementById("btn-registrar-reporte");

    if (!origen.value || !destino.value || origen.value === destino.value) {
        alert("Selecciona dos paradas diferentes.");
        return;
    }

    if (!ruta.value || !tipo.value || !descripcion.value.trim() ||
        !severidadSeleccionada) {
        alert("Completa todos los campos del reporte.");
        return;
    }

    // Convertir la escala visual 1-10 al formato que acepta el backend.
    const valorSeveridad = Number(severidadSeleccionada.value);

    const severidad = valorSeveridad <= 3
        ? "Baja"
        : valorSeveridad <= 7
            ? "Media"
            : "Alta";

    // Guardar el tramo afectado dentro de la descripción.
    const nombreOrigen = origen.options[origen.selectedIndex].text;
    const nombreDestino = destino.options[destino.selectedIndex].text;

    const descripcionCompleta =
        `Tramo afectado: ${nombreOrigen} - ${nombreDestino}. ` +
        descripcion.value.trim();

    const reporte = {
        type: tipo.value,
        description: descripcionCompleta,
        severity: severidad,
        routeId: Number(ruta.value)
    };

    try {
        boton.disabled = true;
        boton.textContent = "Registrando reporte...";

        await apiRequest("/incidences", {
            method: "POST",
            body: JSON.stringify(reporte)
        });

        formularioReporte.reset();

        if (modalReporte) {
            modalReporte.classList.remove("is-hidden");
        } else {
            alert("¡Reporte registrado correctamente!");
        }

    } catch (error) {
        console.error("Error al registrar la incidencia:", error);
        alert(error.message || "No se pudo registrar el reporte.");

    } finally {
        boton.disabled = false;
        boton.innerHTML = "Registrar reporte";
    }
});

// Cerrar el mensaje de confirmación.
botonCerrarModal?.addEventListener("click", () => {
    modalReporte?.classList.add("is-hidden");
});