const API_URL = "https://movialerta-quito.onrender.com";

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

        // Selectores de origen y destino
        const selectoresParadas = [
            "plan-origen",
            "plan-destino",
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
                opcion.textContent = parada.name;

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

