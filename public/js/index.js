// ==========================================
// NAVEGACIÓN DE ACCESOS Y LLAMADOS A LA ACCIÓN
// ==========================================

// Asociar un evento de clic a un elemento por ID para redirigir a la vista destino
function navegar(id, destino) {
    const elemento = document.getElementById(id);

    if (!elemento) return;

    elemento.addEventListener("click", (evento) => {
        evento.preventDefault();
        window.location.href = destino;
    });
}

// Acceso al inicio de sesión
navegar("btn-login", "Login.html");
navegar("link-login-cta", "Login.html");

// Acceso al registro
navegar("btn-register", "Register.html");
navegar("btn-crear-cuenta", "Register.html");

// Redirigir acciones protegidas de la landing hacia el inicio de sesión
navegar("btn-planificar", "Login.html");
navegar("btn-incidencias", "Login.html");
navegar("btn-buscar-rutas", "Login.html");
navegar("link-planificar", "Login.html");
navegar("link-incidencias", "Login.html");
navegar("link-reportar", "Login.html");