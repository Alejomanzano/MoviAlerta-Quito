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

function obtenerNombreParada(parada) {
    if (parada.externalId != null) {
        const latitud = Number(parada.latitude).toFixed(5);
        const longitud = Number(parada.longitude).toFixed(5);

        return `Parada GIS #${parada.externalId} (${latitud}, ${longitud})`;
    }

    return parada.name;
}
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

                opcion.appendChild(nombre);
                opcion.appendChild(direccion);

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

    input.addEventListener("input", () => {
        hidden.value = "";
        mostrarSugerencias();
    });

    input.addEventListener("focus", mostrarSugerencias);

    document.addEventListener("click", event => {
        if (!input.contains(event.target) && !sugerencias.contains(event.target)) {
            sugerencias.classList.remove("active");
        }
    });
}



let paradasPublicas = [];

// ==========================================
// CARGAR RUTAS Y PARADAS DESDE EL BACKEND
// ==========================================

async function cargarDatosIniciales() {
    try {
        const [rutas, paradas] = await Promise.all([
            apiRequest("/routes"),
            apiRequest("/stops")
        ]);

        const rutasActivas = rutas.filter(ruta => ruta.isActive);
        const paradasActivas = paradas.filter(parada => parada.isActive);
        // Cargar paradas públicas para el buscador de viajes
        const respuestaParadasPublicas = await fetch(`${API_URL}/stops/public`);

        if (!respuestaParadasPublicas.ok) {
            throw new Error("No se pudieron cargar las paradas públicas.");
        }

        paradasPublicas = await respuestaParadasPublicas.json();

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

        // Selectores de origen y destino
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
// BUSCAR RUTAS ENTRE ORIGEN Y DESTINO
// ==========================================


function dibujarDiagrama(tramos) {
    const contenedor = document.getElementById("route-diagram");

    if (!contenedor) return;

    contenedor.innerHTML = "";

    const colores = ["#2563eb", "#dc2626", "#059669"];
    const ancho = 1000;
    const altoTramo = 160;
    const alto = tramos.length * altoTramo + 60;

    const svg = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg"
    );

    svg.setAttribute("viewBox", `0 0 ${ancho} ${alto}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Diagrama esquemático del recorrido");

    tramos.forEach((tramo, indice) => {
        const paradas = tramo.recorrido;
        const color = colores[indice % colores.length];
        const y = 55 + indice * altoTramo;

        const inicioX = 80;
        const espacio = paradas.length > 1
            ? (ancho - 120) / (paradas.length - 1)
            : 0;

        const finalX = inicioX + espacio * (paradas.length - 1);

// Calle gris
const calle = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "line"
);

calle.setAttribute("x1", inicioX);
calle.setAttribute("x2", finalX);
calle.setAttribute("y1", y);
calle.setAttribute("y2", y);
calle.setAttribute("stroke", "#94a3b8");
calle.setAttribute("stroke-width", "24");
calle.setAttribute("stroke-linecap", "round");

svg.appendChild(calle);

// Línea discontinua de la calle
const divisoria = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "line"
);

divisoria.setAttribute("x1", inicioX);
divisoria.setAttribute("x2", finalX);
divisoria.setAttribute("y1", y);
divisoria.setAttribute("y2", y);
divisoria.setAttribute("stroke", "#ffffff");
divisoria.setAttribute("stroke-width", "2");
divisoria.setAttribute("stroke-dasharray", "10 8");

svg.appendChild(divisoria);

        // Recorrido de la ruta
        const recorrido = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "line"
        );

        recorrido.setAttribute("x1", inicioX);
        recorrido.setAttribute("x2", finalX);
        recorrido.setAttribute("y1", y - 4);
        recorrido.setAttribute("y2", y - 4);
        recorrido.setAttribute("stroke", color);
        recorrido.setAttribute("stroke-width", "5");
        recorrido.setAttribute("stroke-linecap", "round");

        svg.appendChild(recorrido);

        const etiqueta = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "text"
        );

        etiqueta.setAttribute("x", inicioX);
        etiqueta.setAttribute("y", y - 25);
        etiqueta.setAttribute("fill", color);
        etiqueta.setAttribute("font-size", "15");
        etiqueta.setAttribute("font-weight", "bold");
        etiqueta.textContent = `${tramo.ruta.code} · ${tramo.ruta.name}`;

        svg.appendChild(etiqueta);

        paradas.forEach((item, posicion) => {
            const x = inicioX + espacio * posicion;

            const circulo = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "circle"
            );

            circulo.setAttribute("cx", x);
            circulo.setAttribute("cy", y);
            circulo.setAttribute("r", "9");
            circulo.setAttribute("fill", "#ffffff");
            circulo.setAttribute("stroke", color);
            circulo.setAttribute("stroke-width", "4");

            svg.appendChild(circulo);
            const centro = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "circle"
            );

            centro.setAttribute("cx", x);
            centro.setAttribute("cy", y);
            centro.setAttribute("r", "3");
            centro.setAttribute("fill", color);

            svg.appendChild(centro);

            const nombre = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "text"
            );

            nombre.setAttribute("x", x);
            nombre.setAttribute("y", y + 32);
            nombre.setAttribute("text-anchor", "middle");
            nombre.setAttribute("fill", "#1e293b");
            nombre.setAttribute("font-size", "12");
            nombre.setAttribute("font-weight", "600");

            const texto = obtenerNombreParada(item.stop);
            nombre.textContent = texto.length > 22
                ? texto.substring(0, 19) + "..."
                : texto;

            svg.appendChild(nombre);
        });

        if (indice < tramos.length - 1) {
            const transbordo = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "text"
            );

            transbordo.setAttribute("x", ancho / 2);
            transbordo.setAttribute("y", y + 65);
            transbordo.setAttribute("text-anchor", "middle");
            transbordo.setAttribute("fill", "#64748b");
            transbordo.setAttribute("font-size", "12");
            transbordo.textContent = "↓ Transbordo";

            svg.appendChild(transbordo);
        }
    });

    contenedor.appendChild(svg);
}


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
