// Pruebas de la zona horaria de las conexiones a la base de datos
const { DESFASE_COLOMBIA, fijarZonaHoraria } = require('../src/utils/zonaHoraria');

describe('fijarZonaHoraria', () => {
    test('el desfase del negocio es el de Colombia (UTC-5)', () => {
        expect(DESFASE_COLOMBIA).toBe('-05:00');
    });

    test('envía SET time_zone con el desfase de Colombia', () => {
        const conexion = { query: jest.fn() };
        fijarZonaHoraria(conexion);
        expect(conexion.query).toHaveBeenCalledWith('SET time_zone = ?', ['-05:00'], expect.any(Function));
    });

    test('si la consulta falla solo avisa en el servidor y no lanza el error', () => {
        const aviso = jest.spyOn(console, 'error').mockImplementation(() => {});
        const conexion = { query: jest.fn((sql, valores, alTerminar) => alTerminar(new Error('sin permiso'))) };
        expect(() => fijarZonaHoraria(conexion)).not.toThrow();
        expect(aviso).toHaveBeenCalled();
        aviso.mockRestore();
    });
});
