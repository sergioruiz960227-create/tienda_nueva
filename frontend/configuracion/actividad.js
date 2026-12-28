// Configuración → Actividad (solo Administrador): historial de lo que hizo cada usuario. Solo consulta.
// Usa las utilidades de configuracion.js (porId, crear, vaciar, mostrarMensaje, ocultarMensaje, formatearFecha).

const POR_PAGINA = 10;
let paginaActividad = 1;

// Nombres que se muestran para los datos guardados en el detalle de cada registro
const ETIQUETAS = {
    nombre: "Nombre",
    nombres: "Nombres",
    apellidos: "Apellidos",
    usuario: "Usuario",
    cedula: "Cédula",
    fecha_nacimiento: "Fecha de nacimiento",
    correo: "Correo",
    telefono: "Teléfono",
    direccion: "Dirección",
    ciudad: "Ciudad",
    nit: "NIT",
    observaciones: "Observaciones",
    contrasena: "Contraseña",
    rol: "Rol",
    estado: "Estado",
    tipo_cliente: "Tipo de cliente",
    limite_credito: "Límite de crédito",
    categoria: "Categoría",
    marca: "Marca",
    precio_compra: "Precio de compra",
    precio_venta: "Precio de venta",
    stock_actual: "Stock",
    stock_minimo: "Stock mínimo",
    factura: "Factura",
    codigo: "Crédito",
    archivo: "Archivo",
    total: "Total",
    valor: "Valor",
    cantidad: "Cantidad",
    metodo_pago: "Método de pago",
    fecha_limite: "Fecha límite",
    saldo_pendiente: "Saldo",
};
const CAMPOS_DINERO = ["total", "valor", "limite_credito", "precio_compra", "precio_venta", "saldo_pendiente"];
const ENTIDADES = { credito: "crédito", categoria: "categoría" };
// Acciones cuyo nombre ya se entiende solo, sin agregar sobre qué se hicieron
const ACCIONES_COMPLETAS = ["Iniciar sesión", "Cambiar contraseña", "Generar copia", "Descargar copia"];

function formatearValor(campo, valor) {
    if (valor === null || valor === "") {
        return "—";
    }
    if (CAMPOS_DINERO.includes(campo)) {
        return "$" + Number(valor).toLocaleString("es-CO");
    }
    return /^fecha/.test(campo) ? formatearFecha(valor) : String(valor);
}

function tituloAccion(registro) {
    if (ACCIONES_COMPLETAS.includes(registro.accion)) {
        return registro.accion;
    }
    return registro.accion + " " + (ENTIDADES[registro.entidad] || registro.entidad);
}

// Convierte el detalle en líneas de texto: primero los datos y después los cambios (antes → después)
function lineasDetalle(detalle) {
    const lineas = [];
    Object.entries(detalle || {}).forEach(function ([campo, valor]) {
        if (campo !== "cambios" && ETIQUETAS[campo]) {
            lineas.push(ETIQUETAS[campo] + ": " + formatearValor(campo, valor));
        }
    });
    Object.entries((detalle && detalle.cambios) || {}).forEach(function ([campo, cambio]) {
        const texto =
            cambio === "cambiado"
                ? "cambiado"
                : formatearValor(campo, cambio.antes) + " → " + formatearValor(campo, cambio.despues);
        lineas.push((ETIQUETAS[campo] || campo) + ": " + texto);
    });
    return lineas;
}

function crearRegistro(registro) {
    const fila = crear("li", "registro");
    fila.appendChild(crear("span", "copia-fecha", tituloAccion(registro)));
    fila.appendChild(
        crear(
            "span",
            "copia-tamano",
            formatearFecha(registro.fecha, true) + " · " + registro.nombre + " (" + registro.rol + ")",
        ),
    );
    lineasDetalle(registro.detalle).forEach(function (linea) {
        fila.appendChild(crear("span", "registro-detalle", linea));
    });
    return fila;
}

// Arma la dirección con los filtros escritos en la pantalla
function rutaActividad() {
    const parametros = new URLSearchParams({ pagina: paginaActividad, limite: POR_PAGINA });
    [
        ["usuario", "actividadUsuario"],
        ["desde", "actividadDesde"],
        ["hasta", "actividadHasta"],
    ].forEach(function ([nombre, id]) {
        if (porId(id).value) {
            parametros.set(nombre, porId(id).value);
        }
    });
    return "/actividad?" + parametros.toString();
}

async function cargarActividad() {
    const respuesta = await llamarApi(rutaActividad());
    const lista = porId("listaActividad");
    vaciar(lista);
    if (!respuesta.ok) {
        porId("paginacionActividad").hidden = true;
        mostrarMensaje(respuesta.mensaje || "No se pudo cargar la actividad.", "error");
        return;
    }
    ocultarMensaje();
    if (respuesta.datos.length === 0) {
        lista.appendChild(crear("li", "copia-vacia", "No hay actividad con esos filtros."));
    }
    respuesta.datos.forEach(function (registro) {
        lista.appendChild(crearRegistro(registro));
    });
    porId("paginacionActividad").hidden = false;
    porId("textoPagina").textContent =
        "Página " + respuesta.pagina + " de " + respuesta.paginas + " · " + respuesta.total + " registros";
    porId("actividadAnterior").disabled = respuesta.pagina <= 1;
    porId("actividadSiguiente").disabled = respuesta.pagina >= respuesta.paginas;
}

// Llena la lista desplegable con los usuarios, conservando el que estuviera elegido
async function cargarUsuariosActividad() {
    const respuesta = await llamarApi("/usuarios");
    if (!respuesta.ok) {
        return;
    }
    const lista = porId("actividadUsuario");
    const elegido = lista.value;
    vaciar(lista);
    lista.appendChild(new Option("Todos", ""));
    respuesta.datos.forEach(function (u) {
        lista.appendChild(new Option(u.nombres + " " + u.apellidos + " (" + u.usuario + ")", u.id_usuario));
    });
    lista.value = elegido;
}

function irAPagina(pagina) {
    paginaActividad = pagina;
    cargarActividad();
}

document.addEventListener("DOMContentLoaded", function () {
    if (!esAdministrador()) {
        return;
    }
    porId("opcionActividad").hidden = false;
    porId("opcionActividad").addEventListener("click", async function () {
        await cargarUsuariosActividad();
        irAPagina(1);
    });
    porId("formActividad").addEventListener("submit", function (evento) {
        evento.preventDefault();
        irAPagina(1);
    });
    porId("actividadLimpiar").addEventListener("click", function () {
        porId("formActividad").reset();
        irAPagina(1);
    });
    porId("actividadAnterior").addEventListener("click", function () {
        irAPagina(paginaActividad - 1);
    });
    porId("actividadSiguiente").addEventListener("click", function () {
        irAPagina(paginaActividad + 1);
    });
});
