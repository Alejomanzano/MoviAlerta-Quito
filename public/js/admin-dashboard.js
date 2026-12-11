// =========================================================
// CONFIGURACIÓN Y REFERENCIAS DEL DASHBOARD
// =========================================================

// Seleccionar backend local en desarrollo o Render en producción
const API_URL = ["localhost", "127.0.0.1"].includes(location.hostname)
    ? "http://localhost:3000"
    : "https://movialerta-quito.onrender.com";

// Obtener el token JWT de la sesión actual
const token = localStorage.getItem("access_token");

// Referencias a indicadores, tabla de actividad y estado vacío del dashboard
const statRutas = document.getElementById("stat-rutas");
const statParadas = document.getElementById("stat-paradas");
const statActivas = document.getElementById("stat-activas");
const statRegistradas = document.getElementById("stat-registradas");
const tbodyActividad = document.getElementById("tbody-actividad");
const emptyState = document.getElementById("empty-state");

// Formatear y mostrar la fecha actual preservando íconos o nodos hijos existentes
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

// Consultar un endpoint autenticado y normalizar respuestas en array o { data: [] }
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

// Actualizar los contadores de rutas, paradas e incidencias (activas y totales)
function actualizarEstadisticas(rutas, paradas, incidencias) {
    statRutas.textContent = rutas.length;
    statParadas.textContent = paradas.length;

    const incidenciasActivas = incidencias.filter(
        incidencia => incidencia.isActive === true
    );

    statActivas.textContent = incidenciasActivas.length;
    statRegistradas.textContent = incidencias.length;
}

// Crear una celda <td> asignando el valor como texto plano para evitar XSS
function crearCelda(valor) {
    const td = document.createElement("td");
    td.textContent = valor ?? "—";
    return td;
}

// Renderizar hasta cinco incidencias recientes en la tabla de actividad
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

// Dibujar gráfico de barras horizontales con las paradas con más incidencias geolocalizadas
function mostrarGraficoIncidencias(incidencias) {
    const canvas = document.getElementById("grafico-incidencias-ubicacion");
    const mensajeVacio = document.getElementById("chart-empty");

    if (!canvas || !mensajeVacio) return;

    // Solo considerar incidencias asociadas a paradas con coordenadas válidas
    const ubicadas = incidencias.filter(i =>
        i.stop &&
        i.stop.name &&
        i.stop.latitude !== null &&
        i.stop.latitude !== undefined &&
        i.stop.longitude !== null &&
        i.stop.longitude !== undefined &&
        String(i.stop.latitude).trim() !== "" &&
        String(i.stop.longitude).trim() !== "" &&
        Number.isFinite(Number(i.stop.latitude)) &&
        Number.isFinite(Number(i.stop.longitude))
    );

    // Agrupar por parada y contar incidencias
    const agrupadas = {};

    ubicadas.forEach(i => {
        const id = i.stop.id ?? i.stop.name;

        if (!agrupadas[id]) {
            agrupadas[id] = {
                nombre: i.stop.name,
                cantidad: 0
            };
        }

        agrupadas[id].cantidad++;
    });

    // Tomar el top 8 de paradas ordenadas de mayor a menor frecuencia
    const datos = Object.values(agrupadas)
        .sort((a, b) => b.cantidad - a.cantidad)
        .slice(0, 8);

    if (datos.length === 0) {
        canvas.style.display = "none";
        mensajeVacio.hidden = false;
        return;
    }

    canvas.style.display = "block";
    mensajeVacio.hidden = true;

    // Ajustar resolución interna del canvas según devicePixelRatio para mantener nitidez
    const ancho = canvas.clientWidth;
    const alto = Math.max(280, datos.length * 42 + 50);
    const escala = window.devicePixelRatio || 1;

    canvas.width = ancho * escala;
    canvas.height = alto * escala;
    canvas.style.height = `${alto}px`;

    const ctx = canvas.getContext("2d");
    ctx.scale(escala, escala);

    const espacioEtiqueta = Math.min(150, ancho * 0.38);
    const espacioBarra = ancho - espacioEtiqueta - 45;
    const maximo = Math.max(...datos.map(d => d.cantidad));

    // Renderizar etiqueta, barra horizontal y conteo por cada parada
    datos.forEach((dato, indice) => {
        const y = 25 + indice * 42;
        const largo = (dato.cantidad / maximo) * espacioBarra;

        // Truncar nombres largos para evitar desborde en el eje izquierdo
        let nombre = dato.nombre;
        if (nombre.length > 22) {
            nombre = nombre.substring(0, 20) + "...";
        }

        ctx.fillStyle = "#4b5567";
        ctx.font = "12px Arial";
        ctx.textAlign = "right";
        ctx.fillText(nombre, espacioEtiqueta - 10, y + 15);

        // Barra de frecuencia
        ctx.fillStyle = "#1d4ed8";
        ctx.fillRect(espacioEtiqueta, y, largo, 20);

        // Valor numérico al final de la barra
        ctx.fillStyle = "#374151";
        ctx.textAlign = "left";
        ctx.fillText(
            dato.cantidad,
            espacioEtiqueta + largo + 7,
            y + 15
        );
    });
}

// Orquestar la carga paralela de rutas, paradas e incidencias al iniciar el dashboard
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
        mostrarGraficoIncidencias(incidencias);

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


// =========================================================
// MODAL PARA GENERAR INFORME
// =========================================================

// Controlar apertura, cierre por botón, clic exterior o tecla Escape del modal de informe
(() => {
  const modal = document.getElementById('modal-informe');
  const btnAbrir = document.getElementById('btn-imprimir-informe');
  const btnCerrar = document.getElementById('cerrar-modal-informe');
  const btnCancelar = document.getElementById('cancelar-informe');

  if (!modal || !btnAbrir || !btnCerrar || !btnCancelar) {
    console.error('No se encontraron los elementos del modal de informe.');
    return;
  }

  // Abrir modal
  btnAbrir.addEventListener('click', () => {
    modal.classList.add('is-open');
  });

  // Cerrar modal
  function cerrarModal() {
    modal.classList.remove('is-open');
  }

  btnCerrar.addEventListener('click', cerrarModal);
  btnCancelar.addEventListener('click', cerrarModal);

  // Cerrar al hacer clic fuera del contenido
  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      cerrarModal();
    }
  });

  // Cerrar al presionar Escape
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      cerrarModal();
    }
  });
})();


// =========================================================
// CONSULTAR DATOS DEL INFORME
// =========================================================

// Solicitar reporte de incidencias por período (en meses) y mostrar desgloses en consola
(() => {
  const btnGenerar = document.getElementById('generar-informe');
  const selectorPeriodo = document.getElementById('periodo-informe');
  const modal = document.getElementById('modal-informe');

  if (!btnGenerar || !selectorPeriodo) {
    console.error('No se encontraron los elementos para generar el informe.');
    return;
  }

  btnGenerar.addEventListener('click', async () => {
    const meses = Number(selectorPeriodo.value);

    // Validar que el período seleccionado esté dentro de las opciones permitidas
    if (![1, 3, 6, 12].includes(meses)) {
      alert('Selecciona un período válido.');
      return;
    }

    if (!token) {
      alert('Tu sesión ha expirado. Inicia sesión nuevamente.');
      return;
    }

    const textoOriginal = btnGenerar.textContent;

    try {
      btnGenerar.disabled = true;
      btnGenerar.textContent = 'Consultando datos...';

      const respuesta = await fetch(
        `${API_URL}/incidences/report?months=${meses}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!respuesta.ok) {
        throw new Error(`Error del servidor: ${respuesta.status}`);
      }

      const informe = await respuesta.json();

      // Validar la estructura básica del informe
      if (!informe || typeof informe !== 'object' ||
          !informe.summary || !Array.isArray(informe.incidences)) {
        throw new Error('El servidor devolvió un informe con formato inesperado.');
      }

      console.log(' DATOS DEL INFORME ');
      console.log('Período:', meses, 'mes(es)');
      console.log('Resumen:', informe.summary);
      console.log('Por gravedad:', informe.bySeverity);
      console.log('Por tipo:', informe.byType);
      console.log('Por ruta:', informe.byRoute);
      console.log('Por parada:', informe.byStop);
      console.log('Evolución mensual:', informe.monthly);
      console.log('Detalle de incidencias:', informe.incidences);
      console.log('Informe completo:', informe);

      alert(
        'Los datos del informe se obtuvieron correctamente. ' +
        'Revisa la consola del navegador para ver el resultado.'
      );

      modal.classList.remove('is-open');

    } catch (error) {
      console.error('Error al generar los datos del informe:', error);
      alert(`No se pudo obtener el informe: ${error.message}`);

    } finally {
      btnGenerar.disabled = false;
      btnGenerar.textContent = textoOriginal;
    }
  });
})();