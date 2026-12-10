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

        const paradasPublicas = await respuestaParadasPublicas.json();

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

    resultado.innerHTML = "<p>Buscando rutas disponibles...</p>";

    try {
        const rutas = await apiRequest("/routes");
        const rutasActivas = rutas.filter(ruta => ruta.isActive);

        const resultados = [];

        for (const ruta of rutasActivas) {
            const paradasRuta = await apiRequest(
                `/route-stops/route/${ruta.id}`
            );

            const indiceOrigen = paradasRuta.findIndex(
                item => item.stop.id === origenId
            );

            const indiceDestino = paradasRuta.findIndex(
                item => item.stop.id === destinoId
            );

            // La ruta debe contener ambos puntos
            // y el origen debe aparecer antes que el destino.
            if (
                indiceOrigen !== -1 &&
                indiceDestino !== -1 &&
                indiceOrigen < indiceDestino
            ) {
                const recorrido = paradasRuta.slice(
                    indiceOrigen,
                    indiceDestino + 1
                );

                resultados.push({
                    ruta,
                    recorrido
                });
            }
        }

        if (resultados.length === 0) {
            resultado.innerHTML = `
                <p>No encontramos rutas directas entre
                las paradas seleccionadas.</p>
            `;
            return;
        }

        resultado.innerHTML = "";

        resultados.forEach(({ ruta, recorrido }) => {
            const tarjeta = document.createElement("div");
            tarjeta.className = "route-card__content";

            const encabezado = document.createElement("div");
            encabezado.className = "route-card__top";

            const informacion = document.createElement("div");

            const titulo = document.createElement("p");
            titulo.className = "route-card__title";
            titulo.textContent = `${ruta.code} · ${ruta.name}`;

            const meta = document.createElement("p");
            meta.className = "route-card__meta";
            meta.textContent = `Directo · ${recorrido.length} paradas`;

            informacion.append(titulo, meta);
            encabezado.appendChild(informacion);

            const camino = document.createElement("p");
            camino.className = "route-card__path";
            camino.textContent =
                `${obtenerNombreParada(recorrido[0].stop)} → ${obtenerNombreParada(recorrido[recorrido.length - 1].stop)}`;

            const detalles = document.createElement("details");
            const resumen = document.createElement("summary");
            resumen.textContent = "Ver paradas del recorrido";

            const lista = document.createElement("ul");
            lista.className = "stations";

            recorrido.forEach(item => {
                const elemento = document.createElement("li");
                elemento.textContent = obtenerNombreParada(item.stop);
                lista.appendChild(elemento);
            });

            detalles.append(resumen, lista);
            tarjeta.append(encabezado, camino, detalles);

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
