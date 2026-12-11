// ============================================
// CONFIGURACIÓN Y UTILIDADES DE AUTENTICACIÓN
// ============================================

// URL base del backend en producción para registro e inicio de sesión
const API_URL = "https://movialerta-quito.onrender.com";
console.log("AUTH.JS CARGADO CORRECTAMENTE");

// Mostrar notificaciones simples al usuario mediante alerta del navegador
function mostrarMensaje(mensaje) {
    alert(mensaje);
}

// ============================================
// REGISTRO DE USUARIO
// ============================================

// Gestionar envío del formulario de registro, validaciones locales y petición POST a /auth/register
const formularioRegistro = document.getElementById("register-form");

if (formularioRegistro) {
    formularioRegistro.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        console.log("BOTÓN CREAR CUENTA PRESIONADO");

        const nombre = document.getElementById("reg-nombres").value.trim();
        const apellido = document.getElementById("reg-apellidos").value.trim();
        const email = document.getElementById("reg-email").value.trim();
        const password = document.getElementById("reg-password").value;
        const confirmarPassword = document.getElementById("reg-password2").value;
        const aceptaTerminos = document.getElementById("accept-terms").checked;

        console.log("DATOS DE REGISTRO:", {
            nombre,
            apellido,
            email,
            passwordLength: password.length,
            aceptaTerminos
        });

        console.log("CONTRASEÑA COINCIDE:", password === confirmarPassword);
        console.log("TÉRMINOS ACEPTADOS:", aceptaTerminos);

        // Validar coincidencia de contraseñas y aceptación de términos antes de enviar al API
        if (password !== confirmarPassword) {
            mostrarMensaje("Las contraseñas no coinciden.");
            return;
        }

        if (!aceptaTerminos) {
            mostrarMensaje("Debes aceptar los términos y condiciones.");
            return;
        }

        try {
            console.log("ENVIANDO PETICIÓN A:", `${API_URL}/auth/register`);

            const respuesta = await fetch(`${API_URL}/auth/register`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: nombre,
                    lastname: apellido,
                    email: email,
                    password: password
                })
            });

            console.log("RESPUESTA HTTP:", respuesta.status);

            const datos = await respuesta.json();

            console.log("RESPUESTA API:", datos);

            if (!respuesta.ok) {
                const mensaje = Array.isArray(datos.message)
                    ? datos.message.join("\n")
                    : datos.message || "No se pudo completar el registro.";

                mostrarMensaje(mensaje);
                return;
            }

            // Redirigir al login tras completar el registro
            mostrarMensaje("¡Registro exitoso! Ahora puedes iniciar sesión.");
            window.location.href = "Login.html";

        } catch (error) {
            console.error("Error en el registro:", error);
            mostrarMensaje("No se pudo conectar con el servidor.");
        }
    });
}

// ============================================
// INICIO DE SESIÓN
// ============================================

// Autenticar credenciales en /auth/login, persistir token/usuario y redirigir según rol
const formularioLogin = document.getElementById("login-form");

if (formularioLogin) {
    formularioLogin.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        const email = document.getElementById("login-email").value.trim();
        const password = document.getElementById("login-password").value;

        try {
            const respuesta = await fetch(`${API_URL}/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email: email,
                    password: password
                })
            });

            const datos = await respuesta.json();

            if (!respuesta.ok) {
                const mensaje = Array.isArray(datos.message)
                    ? datos.message.join("\n")
                    : datos.message || "Correo o contraseña incorrectos.";

                mostrarMensaje(mensaje);
                return;
            }

            // Guardar token JWT y datos del usuario en localStorage
            localStorage.setItem("access_token", datos.access_token);
            localStorage.setItem("usuario", JSON.stringify(datos.user));

            // Redirigir al panel administrativo o al portal ciudadano según el rol
            const rol = datos.user?.role?.toLowerCase();

            if (rol === "admin" || rol === "administrador") {
                window.location.href = "admin.html";
            } else {
                window.location.href = "Ciudadano.html";
            }

        } catch (error) {
            console.error("Error en el inicio de sesión:", error);
            mostrarMensaje("No se pudo conectar con el servidor.");
        }
    });
}

// ============================================
// INDICADOR DE SEGURIDAD DE CONTRASEÑA
// ============================================

// Evaluar longitud de la contraseña en registro y actualizar nivel e indicador visual
const campoPasswordRegistro = document.getElementById("reg-password");
const barraSeguridad = document.getElementById("password-strength");
const textoSeguridad = document.getElementById("strength-text");

if (campoPasswordRegistro && barraSeguridad && textoSeguridad) {
    campoPasswordRegistro.addEventListener("input", () => {
        const password = campoPasswordRegistro.value;

        if (password.length === 0) {
            barraSeguridad.dataset.level = "0";
            textoSeguridad.textContent = "—";
            return;
        }

        let nivel = 1;
        let texto = "Baja";

        if (password.length >= 6) {
            nivel = 2;
            texto = "Media";
        }

        if (password.length >= 10) {
            nivel = 3;
            texto = "Alta";
        }

        barraSeguridad.dataset.level = nivel;
        textoSeguridad.textContent = texto;
    });
}

// ============================================
// MOSTRAR / OCULTAR CONTRASEÑAS
// ============================================

// Alternar entre tipo password y text en un campo de contraseña y actualizar atributos ARIA
function configurarVisibilidadPassword(idCampo, idBoton) {
    const campo = document.getElementById(idCampo);
    const boton = document.getElementById(idBoton);

    if (!campo || !boton) return;

    boton.addEventListener("click", () => {
        const mostrar = campo.type === "password";

        campo.type = mostrar ? "text" : "password";

        boton.setAttribute(
            "aria-label",
            mostrar ? "Ocultar contraseña" : "Mostrar contraseña"
        );

        boton.setAttribute("aria-pressed", String(mostrar));
    });
}

// Configurar botones de visibilidad para login y campos de contraseña del registro
configurarVisibilidadPassword(
    "login-password",
    "toggle-login-password"
);

configurarVisibilidadPassword(
    "reg-password",
    "toggle-reg-password"
);

configurarVisibilidadPassword(
    "reg-password2",
    "toggle-reg-password2"
);