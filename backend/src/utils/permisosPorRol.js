// Campos que solo puede cambiar el Administrador. Cuando quien edita es un Vendedor, el servidor ignora el valor
// que llegue en la petición y conserva el que ya estaba guardado. Así el bloqueo no depende de la pantalla: aunque
// alguien envíe la petición por otro medio, el valor protegido no cambia. Cualquier rol distinto de Administrador
// (o la ausencia de rol) se trata como Vendedor.
const ROL_ADMINISTRADOR = 'Administrador';

function soloAdministrador(rol, valorPedido, valorGuardado) {
    return rol === ROL_ADMINISTRADOR ? valorPedido : valorGuardado;
}

// Stock actual de un producto ya registrado: solo el Administrador lo ajusta al editar.
// Las entradas (surtido) y las salidas (ventas) siguen su propio camino y no pasan por aquí.
function stockPermitido(rol, stockPedido, stockGuardado) {
    return soloAdministrador(rol, stockPedido, stockGuardado);
}

// Stock mínimo de un producto ya registrado: de él depende la alerta de «Stock bajo», por eso solo el
// Administrador lo cambia al editar.
function stockMinimoPermitido(rol, minimoPedido, minimoGuardado) {
    return soloAdministrador(rol, minimoPedido, minimoGuardado);
}

// Estado de un producto ya registrado (Disponible o Agotado): un producto marcado como Agotado no se puede vender,
// por eso solo el Administrador lo cambia al editar. (Surtir un producto agotado lo vuelve a dejar Disponible.)
function estadoPermitido(rol, estadoPedido, estadoGuardado) {
    return soloAdministrador(rol, estadoPedido, estadoGuardado);
}

// Límite de crédito de un cliente: solo el Administrador lo define o lo cambia.
// Al registrar un cliente no hay valor guardado, por eso el que lo registra un Vendedor queda en 0.
function limiteCreditoPermitido(rol, limitePedido, limiteGuardado) {
    return soloAdministrador(rol, limitePedido, limiteGuardado);
}

module.exports = { stockPermitido, stockMinimoPermitido, estadoPermitido, limiteCreditoPermitido };
