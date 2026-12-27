// Configuración → Categorías y marcas (solo Administrador): agregar, renombrar y eliminar.
// Usa las utilidades de configuracion.js (porId, crear, vaciar, mostrarMensaje).

function botonFila(texto, etiqueta, alPulsar) {
    const boton = crear("button", "btn-copia", texto);
    boton.type = "button";
    boton.setAttribute("aria-label", etiqueta);
    boton.addEventListener("click", alPulsar);
    return boton;
}

// Envía un cambio, avisa el resultado y vuelve a cargar la lista
async function cambiarCatalogo(tipo, ruta, metodo, datos) {
    const respuesta = await llamarApi(ruta, metodo, datos);
    if (respuesta.ok) {
        await cargarCatalogo(tipo);
    }
    mostrarMensaje(respuesta.mensaje || "No se pudo guardar el cambio.", respuesta.ok ? "ok" : "error");
    return respuesta.ok;
}

// Cambia la fila por un campo de texto con Guardar y Cancelar
function editarFila(tipo, fila, elemento) {
    vaciar(fila);
    const campo = crear("input", "campo-nombre");
    campo.type = "text";
    campo.value = elemento.nombre;
    campo.maxLength = tipo === "categorias" ? 50 : 80;
    campo.setAttribute("aria-label", "Nuevo nombre de " + elemento.nombre);
    const botones = crear("div", "botones-fila");
    botones.appendChild(
        botonFila("Guardar", "Guardar el nuevo nombre", function () {
            cambiarCatalogo(tipo, "/" + tipo + "/" + elemento.id, "PUT", {
                nombre: campo.value,
            });
        }),
    );
    botones.appendChild(
        botonFila("Cancelar", "Cancelar el cambio de nombre", function () {
            cargarCatalogo(tipo);
        }),
    );
    fila.appendChild(campo);
    fila.appendChild(botones);
    campo.focus();
}

function crearFila(tipo, elemento) {
    const fila = crear("li", "copia");
    const textos = crear("div");
    textos.appendChild(crear("span", "copia-fecha", elemento.nombre));
    textos.appendChild(
        crear("span", "copia-tamano", elemento.productos === 1 ? "1 producto" : elemento.productos + " productos"),
    );
    const botones = crear("div", "botones-fila");
    botones.appendChild(
        botonFila("Renombrar", "Renombrar " + elemento.nombre, function () {
            editarFila(tipo, fila, elemento);
        }),
    );
    const eliminar = botonFila("Eliminar", "Eliminar " + elemento.nombre, function () {
        if (confirm("¿Eliminar «" + elemento.nombre + "»?")) {
            cambiarCatalogo(tipo, "/" + tipo + "/" + elemento.id, "DELETE");
        }
    });
    eliminar.disabled = elemento.productos > 0;
    botones.appendChild(eliminar);
    fila.appendChild(textos);
    fila.appendChild(botones);
    return fila;
}

// tipo es "categorias" o "marcas": coincide con la ruta de la API y con los id de la pantalla
async function cargarCatalogo(tipo) {
    const respuesta = await llamarApi("/" + tipo);
    if (!respuesta.ok) {
        mostrarMensaje(respuesta.mensaje || "No se pudo cargar la lista.", "error");
        return;
    }
    const lista = porId("lista-" + tipo);
    vaciar(lista);
    respuesta.datos.forEach(function (elemento) {
        lista.appendChild(crearFila(tipo, elemento));
    });
}

document.addEventListener("DOMContentLoaded", function () {
    if (!esAdministrador()) {
        return;
    }
    porId("opcionCatalogo").hidden = false;
    // Se recarga al abrir la sección, para ver los conteos al día
    porId("opcionCatalogo").addEventListener("click", function () {
        cargarCatalogo("categorias");
        cargarCatalogo("marcas");
    });
    ["categorias", "marcas"].forEach(function (tipo) {
        porId("form-" + tipo).addEventListener("submit", async function (evento) {
            evento.preventDefault();
            const campo = porId("nuevo-" + tipo);
            const guardado = await cambiarCatalogo(tipo, "/" + tipo, "POST", {
                nombre: campo.value,
            });
            if (guardado) {
                campo.value = "";
            }
        });
    });
});
