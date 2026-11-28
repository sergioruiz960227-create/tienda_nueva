// Pantalla de Configuración: Mi cuenta, Tienda, Respaldos y Sistema.
// Todo lo que viene del servidor se muestra con textContent y createElement (nunca con innerHTML), por seguridad.

// ---------- Utilidades de la pantalla ----------

function porId(id) {
  return document.getElementById(id);
}

// Crea un elemento con clase y texto; el texto nunca se interpreta como HTML
function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) {
    elemento.className = clase;
  }
  if (texto !== undefined) {
    elemento.textContent = texto;
  }
  return elemento;
}

function vaciar(elemento) {
  while (elemento.firstChild) {
    elemento.removeChild(elemento.firstChild);
  }
}

// Muestra un mensaje dentro de la pantalla; el tipo es "ok" o "error"
function mostrarMensaje(texto, tipo) {
  const caja = porId("mensaje");
  caja.textContent = texto;
  caja.className = "mensaje mensaje-" + tipo;
  caja.hidden = false;
  if (caja.scrollIntoView) {
    caja.scrollIntoView({ block: "nearest" });
  }
}

function ocultarMensaje() {
  const caja = porId("mensaje");
  caja.hidden = true;
  caja.textContent = "";
}

// Convierte "AAAA-MM-DD HH:mm:ss" en "DD/MM/AAAA HH:mm" (sin usar Date, para no cambiar la hora por zonas).
// Con conSegundos agrega los segundos: sirve para distinguir copias hechas en el mismo minuto.
function formatearFecha(texto, conSegundos) {
  const partes =
    /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(
      texto || "",
    );
  if (!partes) {
    return "—";
  }
  const dia = partes[3] + "/" + partes[2] + "/" + partes[1];
  if (!partes[4]) {
    return dia;
  }
  const segundos = conSegundos && partes[6] ? ":" + partes[6] : "";
  return dia + " " + partes[4] + ":" + partes[5] + segundos;
}

// Tamaño en B, KB o MB, con coma decimal
function formatearTamano(bytes) {
  if (bytes < 1024) {
    return bytes + " B";
  }
  if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(1).replace(".", ",") + " KB";
  }
  return (bytes / (1024 * 1024)).toFixed(1).replace(".", ",") + " MB";
}

// Texto o guion cuando el dato no existe
function textoODash(valor) {
  return valor ? String(valor) : "—";
}

// Cambia el texto y el color de una insignia de estado ("ok", "alerta", "error" o "" para neutro)
function ponerInsignia(elemento, texto, tipo) {
  elemento.textContent = texto;
  elemento.className = tipo ? "insignia insignia-" + tipo : "insignia";
}

function esAdministrador() {
  const sesion = leerSesion();
  return Boolean(sesion && sesion.usuario.rol === "Administrador");
}

// ---------- Secciones ----------

function mostrarSeccion(nombre) {
  document.querySelectorAll(".opcion-config").forEach(function (boton) {
    const activa = boton.dataset.seccion === nombre;
    boton.classList.toggle("activa", activa);
    if (activa) {
      boton.setAttribute("aria-current", "true");
    } else {
      boton.removeAttribute("aria-current");
    }
  });
  document.querySelectorAll(".panel-config").forEach(function (panel) {
    panel.hidden = panel.id !== "seccion-" + nombre;
  });
  ocultarMensaje();
}

// ---------- 1. Mi cuenta ----------

function llenarCuenta(cuenta) {
  porId("cuentaNombre").textContent = textoODash(
    cuenta.nombres + " " + cuenta.apellidos,
  );
  porId("cuentaUsuario").textContent = textoODash(cuenta.usuario);
  porId("cuentaRol").textContent = textoODash(cuenta.rol);
  porId("cuentaCorreo").textContent = textoODash(cuenta.correo);
  porId("cuentaTelefono").textContent = textoODash(cuenta.telefono);
  porId("cuentaAcceso").textContent = cuenta.ultimo_acceso
    ? formatearFecha(cuenta.ultimo_acceso)
    : "Primer acceso (no hay uno anterior)";
}

// Califica la contraseña nueva: nivel 0 a 4 y su texto. Es solo una ayuda visual; las reglas las aplica el servidor.
function nivelSeguridad(clave) {
  if (clave === "") {
    return { nivel: 0, texto: "Seguridad: —" };
  }
  if (clave.length < 6) {
    return { nivel: 1, texto: "Muy corta" };
  }
  let puntos = 0;
  if (clave.length >= 8) {
    puntos++;
  }
  if (clave.length >= 12) {
    puntos++;
  }
  if (/[a-z]/.test(clave) && /[A-Z]/.test(clave)) {
    puntos++;
  }
  if (/\d/.test(clave)) {
    puntos++;
  }
  if (/[^A-Za-z0-9]/.test(clave)) {
    puntos++;
  }
  if (puntos <= 1) {
    return { nivel: 2, texto: "Débil" };
  }
  return puntos <= 3
    ? { nivel: 3, texto: "Media" }
    : { nivel: 4, texto: "Fuerte" };
}

function actualizarIndicador() {
  const resultado = nivelSeguridad(porId("claveNueva").value);
  porId("barraSeguridad").className = "nivel-" + resultado.nivel;
  porId("textoSeguridad").textContent =
    resultado.nivel === 0 ? resultado.texto : "Seguridad: " + resultado.texto;
}

// Muestra u oculta el texto de un campo de contraseña
function alternarVisibilidad(boton) {
  const campo = porId(boton.dataset.campo);
  const mostrar = campo.type === "password";
  campo.type = mostrar ? "text" : "password";
  boton.textContent = mostrar ? "Ocultar" : "Ver";
  boton.setAttribute("aria-pressed", mostrar ? "true" : "false");
}

// Revisa la contraseña antes de enviarla (mismas reglas del servidor); devuelve el problema o null
function problemaContrasena(actual, nueva, confirmacion) {
  if (
    actual.trim() === "" ||
    nueva.trim() === "" ||
    confirmacion.trim() === ""
  ) {
    return "Escriba la contraseña actual, la nueva y su confirmación";
  }
  if (nueva.length < 6) {
    return "La contraseña nueva debe tener al menos 6 caracteres";
  }
  if (nueva.length > 72) {
    return "La contraseña nueva no puede superar 72 caracteres";
  }
  if (nueva !== confirmacion) {
    return "La confirmación no coincide con la contraseña nueva";
  }
  if (nueva === actual) {
    return "La contraseña nueva debe ser distinta de la actual";
  }
  return null;
}

async function enviarContrasena(evento) {
  evento.preventDefault();
  const actual = porId("claveActual").value;
  const nueva = porId("claveNueva").value;
  const confirmacion = porId("claveConfirmar").value;
  const problema = problemaContrasena(actual, nueva, confirmacion);
  if (problema) {
    mostrarMensaje(problema, "error");
    return;
  }
  const boton = porId("btnCambiarClave");
  boton.disabled = true;
  boton.textContent = "Guardando...";
  const respuesta = await llamarApi("/configuracion/contrasena", "POST", {
    actual,
    nueva,
    confirmacion,
  });
  boton.disabled = false;
  boton.textContent = "Cambiar contraseña";
  if (!respuesta.ok) {
    mostrarMensaje(
      respuesta.mensaje || "No se pudo cambiar la contraseña.",
      "error",
    );
    return;
  }
  porId("formContrasena").reset();
  document
    .querySelectorAll(".btn-ver[aria-pressed='true']")
    .forEach(alternarVisibilidad);
  actualizarIndicador();
  mostrarMensaje(
    "Contraseña actualizada correctamente. Las sesiones que ya estaban abiertas " +
      "siguen valiendo hasta que venzan (8 horas).",
    "ok",
  );
}

// ---------- 2. Tienda ----------

const CAMPOS_TIENDA = {
  nombre: "tiendaNombre",
  nit: "tiendaNit",
  telefono: "tiendaTelefono",
  direccion: "tiendaDireccion",
  correo: "tiendaCorreo",
};

function llenarTienda(tienda) {
  Object.keys(CAMPOS_TIENDA).forEach(function (campo) {
    porId(CAMPOS_TIENDA[campo]).value = tienda[campo] || "";
  });
  if (tienda.fecha_actualizacion) {
    const quien = tienda.actualizado_por
      ? " por " + tienda.actualizado_por
      : "";
    porId("tiendaActualizacion").textContent =
      "Última actualización: " +
      formatearFecha(tienda.fecha_actualizacion) +
      quien +
      ".";
  } else {
    porId("tiendaActualizacion").textContent =
      "Todavía no se han guardado cambios.";
  }
}

// Solo el Administrador puede editar: para los demás los campos quedan de solo lectura y sin botón
function prepararTiendaSegunRol(esAdmin) {
  Object.keys(CAMPOS_TIENDA).forEach(function (campo) {
    porId(CAMPOS_TIENDA[campo]).readOnly = !esAdmin;
  });
  porId("btnGuardarTienda").hidden = !esAdmin;
  porId("avisoSoloLectura").hidden = esAdmin;
}

// Revisa los datos de la tienda (mismas reglas del servidor); devuelve el problema o null
function problemaTienda(datos) {
  if (datos.nombre === "") {
    return "El nombre es obligatorio";
  }
  if (datos.nit !== "" && !/^[0-9][0-9.-]*$/.test(datos.nit)) {
    return "El NIT solo puede tener números, puntos y guion";
  }
  if (datos.telefono !== "" && !/^[0-9+()\s-]+$/.test(datos.telefono)) {
    return "El teléfono solo puede tener números, espacios, + y paréntesis";
  }
  if (datos.correo !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo)) {
    return "El correo no es válido";
  }
  return null;
}

async function guardarTienda(evento) {
  evento.preventDefault();
  const datos = {};
  Object.keys(CAMPOS_TIENDA).forEach(function (campo) {
    datos[campo] = porId(CAMPOS_TIENDA[campo]).value.trim();
  });
  const problema = problemaTienda(datos);
  if (problema) {
    mostrarMensaje(problema, "error");
    return;
  }
  const boton = porId("btnGuardarTienda");
  boton.disabled = true;
  boton.textContent = "Guardando...";
  const respuesta = await llamarApi("/configuracion/tienda", "PUT", datos);
  boton.disabled = false;
  boton.textContent = "Guardar cambios";
  if (!respuesta.ok) {
    mostrarMensaje(
      respuesta.mensaje || "No se pudieron guardar los cambios.",
      "error",
    );
    return;
  }
  llenarTienda(respuesta.datos);
  mostrarMensaje(respuesta.mensaje, "ok");
}

// ---------- 3. Respaldos (solo Administrador) ----------

const TIPO_INSIGNIA_COPIAS = {
  "Al día": "ok",
  Desactualizado: "alerta",
  "Sin respaldos": "error",
};

// Descarga una copia: el token viaja en el encabezado, por eso no se puede usar un enlace común
async function descargarCopia(archivo, boton) {
  boton.disabled = true;
  ocultarMensaje();
  let respuesta;
  try {
    respuesta = await fetch(
      API_URL + "/respaldos/" + encodeURIComponent(archivo),
      {
        headers: { Authorization: "Bearer " + leerSesion().token },
      },
    );
  } catch (error) {
    boton.disabled = false;
    mostrarMensaje("No se pudo conectar con el servidor.", "error");
    return;
  }
  if (!respuesta.ok) {
    boton.disabled = false;
    if (respuesta.status === 401) {
      borrarSesion();
      irA("../index/index.html");
      return;
    }
    let texto = "No se pudo descargar la copia.";
    try {
      texto = (await respuesta.json()).mensaje || texto;
    } catch (error) {
      // se deja el mensaje por defecto
    }
    mostrarMensaje(texto, "error");
    return;
  }
  const archivoBinario = await respuesta.blob();
  const direccion = URL.createObjectURL(archivoBinario);
  const enlace = document.createElement("a");
  enlace.href = direccion;
  enlace.download = archivo;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  setTimeout(function () {
    URL.revokeObjectURL(direccion);
  }, 1000);
  boton.disabled = false;
}

function llenarRespaldos(datos) {
  ponerInsignia(
    porId("estadoCopias"),
    datos.estado_copias,
    TIPO_INSIGNIA_COPIAS[datos.estado_copias] || "",
  );
  porId("ultimaCopia").textContent = datos.ultima_copia
    ? "Última copia: " +
      formatearFecha(datos.ultima_copia, true) +
      ". Se considera al día si tiene 7 días o menos."
    : 'Todavía no hay copias. Pulse "Generar copia ahora" para crear la primera.';

  const lista = porId("listaCopias");
  vaciar(lista);
  if (datos.datos.length === 0) {
    lista.appendChild(crear("li", "copia-vacia", "No hay copias guardadas."));
    return;
  }
  datos.datos.forEach(function (copia) {
    const fila = crear("li", "copia");
    const textos = crear("div");
    textos.appendChild(
      crear("span", "copia-fecha", formatearFecha(copia.fecha, true)),
    );
    textos.appendChild(
      crear("span", "copia-tamano", formatearTamano(copia.tamano)),
    );
    const boton = crear("button", "btn-copia", "Descargar");
    boton.type = "button";
    boton.setAttribute(
      "aria-label",
      "Descargar la copia del " + formatearFecha(copia.fecha, true),
    );
    boton.addEventListener("click", function () {
      descargarCopia(copia.archivo, boton);
    });
    fila.appendChild(textos);
    fila.appendChild(boton);
    lista.appendChild(fila);
  });
}

async function cargarRespaldos() {
  const respuesta = await llamarApi("/respaldos");
  if (!respuesta.ok) {
    ponerInsignia(porId("estadoCopias"), "—", "");
    mostrarMensaje(
      respuesta.mensaje || "No se pudieron cargar las copias.",
      "error",
    );
    return;
  }
  llenarRespaldos(respuesta);
}

async function generarCopia() {
  const boton = porId("btnGenerarCopia");
  ocultarMensaje();
  boton.disabled = true;
  boton.textContent = "Generando copia...";
  const respuesta = await llamarApi("/respaldos", "POST");
  boton.disabled = false;
  boton.textContent = "Generar copia ahora";
  if (!respuesta.ok) {
    mostrarMensaje(
      respuesta.mensaje || "No se pudo generar la copia.",
      "error",
    );
    return;
  }
  await cargarRespaldos();
  mostrarMensaje(respuesta.mensaje, "ok");
}

// ---------- 4. Sistema ----------

function llenarSistema(sistema) {
  porId("sisVersion").textContent = textoODash(sistema.version);
  ponerInsignia(
    porId("sisServidor"),
    sistema.servidor.estado,
    sistema.servidor.estado === "En línea" ? "ok" : "error",
  );
  ponerInsignia(
    porId("sisBaseDatos"),
    sistema.base_datos.estado,
    sistema.base_datos.estado === "Conectada" ? "ok" : "error",
  );
  porId("sisIva").textContent = sistema.iva + " %";
  porId("sisMoneda").textContent = textoODash(sistema.moneda);
  porId("sisIdioma").textContent = textoODash(sistema.idioma);
  porId("sisTema").textContent = textoODash(sistema.tema);
}

// ---------- Carga inicial ----------

async function cargarConfiguracion() {
  const respuesta = await llamarApi("/configuracion");
  if (!respuesta.ok) {
    mostrarMensaje(
      respuesta.mensaje || "No se pudo cargar la configuración.",
      "error",
    );
    return;
  }
  llenarCuenta(respuesta.datos.cuenta);
  llenarTienda(respuesta.datos.tienda);
  llenarSistema(respuesta.datos.sistema);
  if (esAdministrador()) {
    await cargarRespaldos();
  }
}

document.addEventListener("DOMContentLoaded", function () {
  // MENÚ HAMBURGUESA (MÓVIL)
  const btnMenu = document.getElementById("btnMenu");
  const sidebarMenu = document.querySelector(".sidebar");
  const overlayMenu = document.getElementById("overlayMenu");

  if (btnMenu && sidebarMenu && overlayMenu) {
    btnMenu.addEventListener("click", function () {
      sidebarMenu.classList.add("activo");
      overlayMenu.classList.add("activo");
    });

    overlayMenu.addEventListener("click", function () {
      sidebarMenu.classList.remove("activo");
      overlayMenu.classList.remove("activo");
    });
  }

  // 1. CERRAR SESIÓN CON VENTANA DE CONFIRMACIÓN OBLIGATORIA
  const cerrarSesion = document.getElementById("cerrarSesion");
  if (cerrarSesion) {
    cerrarSesion.addEventListener("click", function (e) {
      e.preventDefault(); // Evita la redirección inmediata
      let confirmar = confirm("¿Desea cerrar sesión?");
      if (confirmar) {
        window.location.href = "../index/index.html";
      }
    });
  }

  // 2. MENÚ LATERAL INTERACTIVO REAL UNIFICADO
  const DESTINOS = {
    Dashboard: "../dashboard/dashboard.html",
    Inventario: "../inventario/inventario.html",
    Ventas: "../ventas/ventas.html",
    Clientes: "../clientes/clientes.html",
    Créditos: "../creditos/creditos.html",
    Reportes: "../reportes/reportes.html",
    Usuarios: "../usuarios/usuarios.html",
  };
  document.querySelectorAll(".sidebar nav a").forEach(function (enlace) {
    enlace.addEventListener("click", function (e) {
      e.preventDefault();
      const destino = DESTINOS[this.textContent.trim()];
      if (destino) {
        window.location.href = destino; // "Configuración" no está en la lista: ya estamos aquí
      }
    });
  });

  // 3. SECCIONES DE CONFIGURACIÓN
  const sesion = leerSesion();
  if (!sesion) {
    return; // api.js ya envía al inicio de sesión
  }
  const esAdmin = sesion.usuario.rol === "Administrador";

  // El Vendedor no ve la sección Respaldos (el servidor también se la niega)
  porId("opcionRespaldos").hidden = !esAdmin;
  prepararTiendaSegunRol(esAdmin);

  document.querySelectorAll(".opcion-config").forEach(function (boton) {
    boton.addEventListener("click", function () {
      mostrarSeccion(boton.dataset.seccion);
    });
  });
  document.querySelectorAll(".btn-ver").forEach(function (boton) {
    boton.addEventListener("click", function () {
      alternarVisibilidad(boton);
    });
  });
  porId("claveNueva").addEventListener("input", actualizarIndicador);
  porId("formContrasena").addEventListener("submit", enviarContrasena);
  porId("formTienda").addEventListener("submit", guardarTienda);
  porId("btnGenerarCopia").addEventListener("click", generarCopia);

  cargarConfiguracion();
});
