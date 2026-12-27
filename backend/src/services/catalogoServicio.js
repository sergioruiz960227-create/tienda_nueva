// Categorías y marcas: las dos listas funcionan igual, cada una en su tabla
const TIPOS = {
    categoria: { tabla: 'categorias', id: 'id_categoria', columna: 'categoria', largo: 50, titulo: 'La categoría' },
    marca: { tabla: 'marcas', id: 'id_marca', columna: 'marca', largo: 80, titulo: 'La marca' },
};

// Quita los espacios sobrantes: " Aseo   hogar " queda como "Aseo hogar"
function limpiarNombre(valor) {
    return typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ') : '';
}

// Devuelve { id, nombre } de la categoría o marca con ese nombre y la crea si no existe.
// La base compara sin distinguir mayúsculas ni tildes, así "lacteos" encuentra "Lácteos".
// Sin nombre (un producto sin marca) devuelve { id: null, nombre: null }.
async function resolver(conexion, tipo, valor) {
    const { tabla, id } = TIPOS[tipo];
    const nombre = limpiarNombre(valor);
    if (!nombre) {
        return { id: null, nombre: null };
    }
    await conexion.query(`INSERT IGNORE INTO ${tabla} (nombre) VALUES (?)`, [nombre]);
    // FOR UPDATE: lee también lo que otra persona acabe de guardar con el mismo nombre
    const [filas] = await conexion.query(`SELECT ${id} AS id, nombre FROM ${tabla} WHERE nombre = ? FOR UPDATE`, [
        nombre,
    ]);
    return filas[0];
}

module.exports = { TIPOS, limpiarNombre, resolver };
