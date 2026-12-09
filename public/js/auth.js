
const API_URL = "https://movialerta-quito.onrender.com";
console.log("AUTH.JS CARGADO CORRECTAMENTE");

// Mostrar mensajes al usuario
function mostrarMensaje(mensaje) {
    alert(mensaje);
}

// REGISTRO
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

            mostrarMensaje("¡Registro exitoso! Ahora puedes iniciar sesión.");
            window.location.href = "Login.html";

        } catch (error) {
            console.error("Error en el registro:", error);
            mostrarMensaje("No se pudo conectar con el servidor.");
        }
    });
}


// INICIO DE SESIÓN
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

            // Guardar la sesión
            localStorage.setItem("access_token", datos.access_token);
            localStorage.setItem("usuario", JSON.stringify(datos.user));

            // Redirigir según el rol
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



// INDICADOR DE SEGURIDAD DE CONTRASEÑA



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

// Login
configurarVisibilidadPassword(
    "login-password",
    "toggle-login-password"
);

// Registro: contraseña
configurarVisibilidadPassword(
    "reg-password",
    "toggle-reg-password"
);

// Registro: confirmar contraseña
configurarVisibilidadPassword(
    "reg-password2",
    "toggle-reg-password2"
);


