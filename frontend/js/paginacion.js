// Paginación compartida por las pantallas que cargan toda la lista de una vez (Clientes e Inventario).
// Se carga después de api.js y ANTES del script propio de cada pantalla.

// Reparte una lista en páginas. Siempre hay al menos una página, aunque la lista esté vacía, y si se pide una
// página que no existe (por ejemplo, después de eliminar el último registro de la última página) se usa la
// más cercana.
function paginar(lista, pagina, porPagina) {
    const total = lista.length;
    const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
    const actual = Math.min(Math.max(1, pagina), totalPaginas);
    const inicio = (actual - 1) * porPagina;

    return { elementos: lista.slice(inicio, inicio + porPagina), pagina: actual, totalPaginas, total };
}

// En el navegador "module" no existe; en Node (las pruebas de Jest) permite importar la función
if (typeof module !== "undefined") {
    module.exports = { paginar };
}
