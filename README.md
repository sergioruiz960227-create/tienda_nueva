# Tienda Nueva

Sistema de gestión para una tienda: ventas, inventario, clientes, créditos, usuarios y reportes.

Proyecto formativo del programa Análisis y Desarrollo de Software (SENA).
Aprendiz: Sergio Andrés Ruiz Sanabria.

## Estado actual

- **Front-end:** 14 pantallas (HTML, CSS y JavaScript).
- **API (Node.js, Express y MySQL):** autenticación, usuarios, clientes, productos e inventario, ventas, créditos,
  reportes, dashboard, configuración, respaldos e historial de actividad, ya conectadas con las 14 pantallas del sistema: Login,
  Registro de usuario, Usuarios, Clientes, Registrar Cliente, Inventario, Registrar Producto, Ventas,
  Registrar Venta, Créditos, Registrar Crédito, Reportes, Dashboard y Configuración.

- **Despliegue:** el sistema está publicado en internet con tres servicios gratuitos (base de datos, backend y
  front-end). Ver la sección [Despliegue en internet](#despliegue-en-internet).
- **Versiones:** la etiqueta `v1.0` marca la versión evaluada en la guía 11 (commit `b1a3973`). Los cambios
  posteriores están en [Mejoras después de la versión 1.0](#mejoras-después-de-la-versión-10).

## Tecnologías

Node.js, Express, MySQL / MariaDB (XAMPP), mysql2, bcryptjs, jsonwebtoken y dotenv. Las copias de seguridad
usan `mysqldump`, que viene con XAMPP. En línea se usan TiDB Cloud (base de datos), Render (backend) y
Netlify (front-end).

## Estructura del proyecto

```
backend/
  app.js                 Punto de entrada del servidor
  src/
    config/db.js         Conexión a MySQL (pool de conexiones, siempre con la hora de Colombia)
    controllers/         Lógica de cada módulo
    middlewares/         Verificación de la sesión (token + usuario activo en la base de datos) y del rol
    routes/              Rutas de la API
    services/            Reglas del negocio: transacciones (ventas, créditos) y copias de seguridad (respaldos), categorías y marcas e historial de actividad
    utils/               Validaciones, respuestas, transacciones y zona horaria compartidas
  scripts/               Utilidades para la base de datos:
                           instalar_base.cjs           crea la base y el usuario admin
                           cargar_estructura_nube.cjs  usa el instalador en la nube
                           ejecutar_sql_nube.cjs       ejecuta un solo archivo SQL
                           copiar_productos_nube.cjs   guarda la tabla productos antes de cambiar su estructura
                           corregir_hora_nube.sql      corrección única de horas ya aplicada (no volver a ejecutar)
  respaldos/             Copias de seguridad generadas (se crea sola y NO se sube a GitHub)
  .env.example           Plantilla de configuración
basededatos/             Scripts SQL (estructura, datos iniciales, configuración, categorías y marcas, historial de actividad)
docs/                    Documentación (modelo conceptual y lógico)
frontend/                Pantallas del sistema
  js/api.js              Sesión y comunicación con la API
  js/paginacion.js       Reparte en páginas las listas de Clientes e Inventario
netlify.toml             Configuración de Netlify: reenvía /api/* al backend en Render
```

## Instalación y ejecución

1. **Requisitos:** Node.js y XAMPP (MySQL).
2. **Configuración:** dentro de `backend/`, crear un archivo `.env` con el contenido de `.env.example`
   y reemplazar `JWT_SECRET` por una frase larga y secreta. En `DB_NAME` va el nombre de la base (por defecto
   `tienda_nueva`; solo letras, números y guion bajo). Para las copias de seguridad, poner en `MYSQLDUMP_PATH` la
   ruta de `mysqldump.exe` (en XAMPP: `C:\xampp\mysql\bin\mysqldump.exe`). `DB_SSL` se deja en `false` con XAMPP y se
   pone en `true` cuando la base exige conexión segura (como en TiDB Cloud).
3. **Base de datos:** encender MySQL en XAMPP y, desde la carpeta `backend/`:
   ```
   npm install
   node scripts/instalar_base.cjs
   ```
   El instalador crea la base, ejecuta en orden los scripts de `basededatos/` sin modificarlos y, si no hay un
   Administrador, pide la contraseña del usuario `admin` (entre 6 y 72 caracteres; no se muestra al escribirla).
   Se puede ejecutar de nuevo sin repetir datos ni cambiar contraseñas. Los demás usuarios los crea el
   Administrador desde la pantalla **Usuarios**.
4. **Arranque** (desde la carpeta `backend/`):
   ```
   npm run dev
   ```
5. **Abrir el sistema** en `http://localhost:3001`. El mismo servidor entrega las pantallas,
   por lo que no se debe abrir con Live Server.

   ## Pruebas automáticas

El backend usa [Jest](https://jestjs.io/) para las pruebas unitarias. Revisan las reglas del negocio sin abrir el
servidor ni conectarse a la base de datos, por eso no necesitan `.env` ni XAMPP y no tocan los datos del sistema.

Desde la carpeta `backend/`:

```
npm test               # ejecuta todas las pruebas
npm run test:cobertura # además muestra qué porcentaje del código revisan
```

| Archivo de prueba (`backend/tests/`) | Qué verifica                                                                                        |
| ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `validaciones.test.js`               | Texto, correo, id y fecha válidos; los casos vacíos y los formatos incorrectos                      |
| `auth.test.js`                       | Token JWT inválido o vencido, usuario Activo y rol leídos de la base, permiso de Administrador      |
| `ventasServicio.test.js`             | Precio tomado de la base, validación de stock, IVA del 19 % y redondeo                              |
| `creditosServicio.test.js`           | Abonos: saldo parcial, crédito Pagado, abono mayor al saldo y crédito inexistente                   |
| `zonaHoraria.test.js`                | Cada conexión a la base de datos se fija en la hora de Colombia (UTC-5)                             |
| `paginacion.test.js`                 | Páginas de las listas (`frontend/js/paginacion.js`): lista vacía, última página, página inexistente |
| `permisosPorRol.test.js`             | Qué campos protegidos conserva el servidor cuando quien edita no es Administrador                   |
| `limitesVendedor.test.js`            | Lo que guardan los controladores al editar, registrar o surtir, según el rol                        |
| `catalogo.test.js`                   | Categorías y marcas: nombres limpios, repetidos, renombrar y eliminar en uso                        |
| `actividad.test.js`                  | Registro en el historial, fallos que no interrumpen la acción y datos personales sin copiar         |
| `actividadConsulta.test.js`          | Filtros no válidos, paginación y detalle de la consulta del historial                               |
| `instalador.test.js`                 | Nombre de la base, contraseña del Administrador y que los SQL no creen usuarios                     |

Las pruebas de `auth`, `ventasServicio`, `creditosServicio`, `limitesVendedor`, `catalogo` y las dos de actividad simulan la base de datos (`jest.mock`),
de modo que solo se comprueba la lógica. Las consultas SQL, el resto de los controladores y el front-end se verifican con las
pruebas de integración (Postman) y con los casos manuales de la evidencia GA9.

La configuración está en `backend/jest.config.js`. El informe de cobertura se guarda en `backend/coverage/`, que
`.gitignore` excluye porque se genera de nuevo en cada ejecución.

## Despliegue en internet

El proyecto está publicado con tres servicios gratuitos, uno para cada capa:

| Capa          | Servicio             | Dirección                                                         | Notas                                               |
| ------------- | -------------------- | ----------------------------------------------------------------- | --------------------------------------------------- |
| Base de datos | TiDB Cloud           | Instancia `tienda-nueva` (privada, se accede con usuario y clave) | Compatible con MySQL, conexión segura (SSL)         |
| Backend       | Render (Web Service) | https://tienda-nueva.onrender.com                                 | Plan Free, Node.js y Express                        |
| Front-end     | Netlify              | https://tienda-nueva-adso.netlify.app/index/index.html            | Reenvía `/api/*` al backend mediante `netlify.toml` |

Código fuente: https://github.com/sergioruiz960227-create/tienda_nueva (rama `main`).

### Cómo se conectan

```
Navegador -> Netlify (pantallas) -- /api/* --> Render (API Express) -- SSL --> TiDB Cloud (base de datos)
```

El navegador solo habla con Netlify. Las rutas que empiezan por `/api/` se reenvían a Render, y Render consulta la
base de datos en TiDB Cloud con conexión segura.

El servidor de Render también entrega las pantallas, así que el sistema completo se puede abrir en
https://tienda-nueva.onrender.com/index/index.html. Sirve como alternativa si Netlify no ha publicado la última versión
(en el plan gratuito las publicaciones se pausan cuando se agotan los créditos del ciclo). Si un cambio subido a `main`
no aparece en Render, revisar **Events** y usar **Manual Deploy → Deploy latest commit**.

### Variables de entorno en Render

Se configuran en el panel del servicio (**Environment**), nunca en el repositorio. Los valores reales de la base de
datos los entrega TiDB Cloud en su opción **Connect**.

| Variable      | Valor                                                                      |
| ------------- | -------------------------------------------------------------------------- |
| `DB_HOST`     | Servidor que entrega TiDB Cloud                                            |
| `DB_PORT`     | Puerto que entrega TiDB Cloud (normalmente 4000)                           |
| `DB_USER`     | Usuario de la base de datos                                                |
| `DB_PASSWORD` | Contraseña de la base de datos                                             |
| `DB_NAME`     | `tienda_nueva` (la base que crean los scripts SQL)                         |
| `DB_SSL`      | `true` (TiDB Cloud exige conexión segura)                                  |
| `JWT_SECRET`  | Frase larga y secreta para firmar los tokens (distinta a la de desarrollo) |

### Cómo cargar los scripts SQL en la nube

El script `backend/scripts/cargar_estructura_nube.cjs` lee las credenciales de TiDB Cloud de variables de entorno
(`TIDB_HOST`, `TIDB_PORT`, `TIDB_USER` y `TIDB_PASSWORD`) y no de un archivo, para que nunca queden guardadas en el
repositorio.

1. Abrir una terminal en la carpeta `backend/` y definir las variables solo para esa sesión (PowerShell):
   ```
   $env:TIDB_HOST = "servidor_de_tidb_cloud"
   $env:TIDB_PORT = "4000"
   $env:TIDB_USER = "usuario_de_tidb_cloud"
   $env:TIDB_PASSWORD = "clave_de_tidb_cloud"
   ```
   (En Linux o macOS se usa `export TIDB_HOST=...`.) Los valores reales están en la opción **Connect** de TiDB Cloud.
2. Ejecutar:
   ```
   node scripts/cargar_estructura_nube.cjs
   ```
3. El script usa el mismo instalador que en local (pide la contraseña de `admin` si no hay Administrador y admite
   otro nombre de base con `$env:DB_NAME`). Ejecuta uno por uno todos los `.sql` de `basededatos/` (`01_estructura.sql`, `02_datos_iniciales.sql`,
   `03_configuracion.sql`, `04_categorias_marcas.sql` y `05_bitacora.sql`), que crean la base.
4. Cerrar la terminal: las variables desaparecen y no queda ninguna clave guardada.

### Cómo ejecutar un solo archivo SQL en la nube

Si hay que correr un archivo concreto (por ejemplo, una corrección de datos) y la instancia no ofrece un editor SQL,
el script `backend/scripts/ejecutar_sql_nube.cjs` lo ejecuta desde el computador con las mismas variables de
entorno de la sección anterior (`TIDB_HOST`, `TIDB_PORT`, `TIDB_USER` y `TIDB_PASSWORD`):

```
node scripts/ejecutar_sql_nube.cjs scripts/corregir_hora_nube.sql
```

Si el archivo termina con un `SELECT`, el script muestra su resultado. No se debe usar para los archivos de
`basededatos/` en una instalación nueva: esos los carga `cargar_estructura_nube.cjs`.

Para actualizar una base que ya tiene datos se ejecuta solo el script nuevo. Con categorías y marcas fueron estos dos
comandos, **antes** de publicar el backend que usa las tablas:

```
node scripts/copiar_productos_nube.cjs
node scripts/ejecutar_sql_nube.cjs ../basededatos/04_categorias_marcas.sql
```

La copia queda en `backend/respaldos/` y solo incluye la tabla `productos`.

El historial de actividad necesita un solo comando, también **antes** de publicar el backend (antes se sacó una copia
completa de la base con `mysqldump`):

```
node scripts/ejecutar_sql_nube.cjs ../basededatos/05_bitacora.sql
```

### Zona horaria

El servidor de TiDB Cloud trabaja en hora UTC, 5 horas adelante de Colombia. Por eso cada conexión nueva del pool
ejecuta `SET time_zone = '-05:00'` (`backend/src/utils/zonaHoraria.js`, llamada desde `config/db.js`): así `NOW()`,
`CURDATE()` y `CURRENT_TIMESTAMP` dan la hora de Colombia tanto en XAMPP como en la nube. Se usa un desfase fijo
porque Colombia no tiene horario de verano y porque no obliga a cargar la lista de zonas horarias en la base.

Las horas que ya estaban guardadas en la nube en UTC se corrigieron una sola vez, el 15 de diciembre de 2026, con
`backend/scripts/corregir_hora_nube.sql` (resta 5 horas a las columnas `DATETIME` y anota la corrección en la tabla
`ajustes_aplicados`). Ese archivo se conserva solo como registro: no se ejecuta en XAMPP, donde las horas ya eran las de
Colombia, y no debe repetirse después de publicar el cambio.

### Limitaciones del plan gratuito

- **Arranque en frío (limitación aceptada):** la demora del primer acceso se debe al plan gratuito de Render, que
  suspende el servidor tras 15 minutos sin uso. Se acepta como limitación de esta versión. Se evita con un plan de pago
  que mantenga el servidor encendido o con una instalación local. Despertar puede tardar cerca de un minuto.
- **Aviso en el inicio de sesión:** en las direcciones de Render y Netlify, si el ingreso tarda más de 5 segundos o el
  servidor no responde, la pantalla explica la espera y permite reintentar. El aviso no acelera el servidor y no
  aparece en la instalación local. Desde Netlify, que deja de esperar al backend a los 26 segundos, puede ser necesario
  volver a pulsar **Iniciar Sesión**. Si se abre la dirección de Render con el servidor suspendido, primero se ve la
  página de carga de Render.
- **Respaldos:** el módulo de Respaldos depende de `mysqldump` y de guardar archivos en el disco del servidor. En
  Render no funciona igual que en XAMPP (la herramienta puede no estar disponible y el disco del plan gratuito es
  temporal), por lo que las copias de seguridad se generan en el entorno local.

## Mejoras después de la versión 1.0

Cambios hechos sobre la versión evaluada en la guía 11 (diciembre de 2026). Cada fila indica el defecto o hallazgo
de las guías 9 y 10 que corrige.

| Mejora                                                               | Qué cambió                                                                           | Corrige        |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------- |
| Hora de Colombia en todas las conexiones                             | `SET time_zone = '-05:00'` en cada conexión; corrección única de las horas guardadas | DEF-02, H-2    |
| Paginación real en Clientes e Inventario y contador real en Usuarios | Páginas de 10 en 10 con el buscador sobre toda la lista; contador calculado          | H-1, H-3       |
| Página inexistente en Ventas y Créditos                              | Si la página pedida ya no existe, se carga la última que sí existe                   | Hallazgo nuevo |
| Ventas recientes del Dashboard                                       | Título con el número de ventas y enlace al historial completo                        | Hallazgo nuevo |
| Límites del Vendedor                                                 | No cambia stock, stock mínimo, estado ni límite de crédito                           | Hallazgo nuevo |
| Surtir respeta el bloqueo de un producto                             | Solo reactiva el producto que estaba en 0                                            | Hallazgo nuevo |
| Categorías y marcas propias                                          | Tablas, «+ Nueva…» al registrar y administración en Configuración                    | Mejora nueva   |
| Historial de actividad por usuario                                   | Registro de cada acción y pantalla de consulta para el Administrador                 | Mejora nueva   |
| Aviso de arranque del servidor en el login                           | Explica la espera y conserva lo escrito para reintentar                              | Mejora nueva   |
| Instalador con nombre de base configurable y sin claves publicadas   | El Administrador elige su contraseña al instalar                                     | Mejora nueva   |

## Usuarios y contraseñas

El repositorio no publica contraseñas. El usuario `admin` se crea al instalar, con la contraseña que escriba quien
instala, y desde la pantalla **Usuarios** crea las cuentas de Vendedor. Cada usuario puede cambiar su clave en
**Configuración → Cambiar contraseña**.

## Servicios disponibles

Las respuestas son JSON con el formato `{ "ok": true, "mensaje": "..." }`. Los listados devuelven
además `total` y `datos`. Las rutas protegidas exigen el encabezado `Authorization: Bearer <token>`,
que entrega el login. En cada petición protegida el servidor comprueba en la base de datos que el usuario
siga `Activo` (ver la nota **Sesión** más abajo).

| Método | Ruta                             | Descripción                                                                                                                          | Acceso                                                       |
| ------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| GET    | `/api/salud`                     | Comprueba que la API está activa                                                                                                     | Público                                                      |
| POST   | `/api/register`                  | Registra un usuario                                                                                                                  | Público (crea Vendedores); el Administrador elige el rol     |
| POST   | `/api/login`                     | Inicia sesión y entrega el token                                                                                                     | Público                                                      |
| GET    | `/api/usuarios`                  | Lista los usuarios                                                                                                                   | Administrador                                                |
| GET    | `/api/usuarios/:id`              | Consulta un usuario                                                                                                                  | Administrador                                                |
| PUT    | `/api/usuarios/:id`              | Edita un usuario                                                                                                                     | Administrador                                                |
| DELETE | `/api/usuarios/:id`              | Elimina un usuario (o lo desactiva si tiene historial)                                                                               | Administrador                                                |
| GET    | `/api/clientes`                  | Lista los clientes (filtros opcionales: `q`, `tipo`, `estado`)                                                                       | Administrador y Vendedor                                     |
| GET    | `/api/clientes/:id`              | Consulta un cliente                                                                                                                  | Administrador y Vendedor                                     |
| POST   | `/api/clientes`                  | Registra un cliente                                                                                                                  | Administrador y Vendedor                                     |
| PUT    | `/api/clientes/:id`              | Edita un cliente                                                                                                                     | Administrador y Vendedor                                     |
| DELETE | `/api/clientes/:id`              | Elimina un cliente (o lo desactiva si tiene historial)                                                                               | Administrador                                                |
| GET    | `/api/productos`                 | Lista los productos (filtros: `q`, `categoria`, `estado`, `stock=bajo\|agotado`)                                                     | Administrador y Vendedor                                     |
| GET    | `/api/productos/catalogo`        | Catálogo: productos disponibles con precio y existencias                                                                             | Administrador y Vendedor                                     |
| GET    | `/api/productos/bajo-stock`      | Alerta: productos con existencias iguales o menores al mínimo                                                                        | Administrador y Vendedor                                     |
| GET    | `/api/productos/:id`             | Detalle de un producto                                                                                                               | Administrador y Vendedor                                     |
| GET    | `/api/productos/:id/movimientos` | Historial de entradas y salidas de un producto                                                                                       | Administrador y Vendedor                                     |
| POST   | `/api/productos`                 | Registra un producto (el stock inicial queda como entrada)                                                                           | Administrador y Vendedor                                     |
| PUT    | `/api/productos/:id`             | Edita un producto (un cambio de stock queda como ajuste manual)                                                                      | Administrador y Vendedor                                     |
| PATCH  | `/api/productos/:id/surtir`      | Registra la llegada de mercancía (`cantidad`, y opcional `precio_compra`)                                                            | Administrador y Vendedor                                     |
| DELETE | `/api/productos/:id`             | Elimina un producto que nunca se ha vendido                                                                                          | Administrador                                                |
| POST   | `/api/ventas`                    | Registra una venta (`id_cliente`, `metodo_pago`, `productos`, y `fecha_limite` si es a crédito)                                      | Administrador y Vendedor                                     |
| GET    | `/api/ventas`                    | Historial paginado (filtros: `q`, `estado`, `metodo`, `desde`, `hasta`, `pagina`, `limite`)                                          | Administrador y Vendedor                                     |
| GET    | `/api/ventas/resumen`            | Cifras de las tarjetas: ventas y facturas de hoy y del mes, clientes activos                                                         | Administrador y Vendedor                                     |
| GET    | `/api/ventas/:id`                | Factura completa, con sus productos                                                                                                  | Administrador y Vendedor                                     |
| PATCH  | `/api/ventas/:id/anular`         | Anula una venta y devuelve el stock al inventario                                                                                    | Administrador                                                |
| GET    | `/api/creditos`                  | Listado paginado (filtros: `q` por código, cliente o factura, `estado`, `pagina`, `limite`)                                          | Administrador y Vendedor                                     |
| GET    | `/api/creditos/resumen`          | Cifras de las tarjetas: créditos activos, pendientes, en mora y saldo total                                                          | Administrador y Vendedor                                     |
| GET    | `/api/creditos/:id`              | Detalle del crédito con su historial de abonos                                                                                       | Administrador y Vendedor                                     |
| POST   | `/api/creditos`                  | Crea un crédito manual (`id_cliente`, `valor`, `fecha_limite`, `observaciones`)                                                      | Administrador                                                |
| PUT    | `/api/creditos/:id`              | Cambia la fecha límite y las observaciones                                                                                           | Administrador                                                |
| DELETE | `/api/creditos/:id`              | Elimina un crédito manual sin abonos                                                                                                 | Administrador                                                |
| POST   | `/api/creditos/:id/abonos`       | Registra un abono (`valor`, `metodo_pago`)                                                                                           | Administrador y Vendedor                                     |
| GET    | `/api/reportes`                  | Reporte de un rango de fechas (`desde` y `hasta`, AAAA-MM-DD): cifras, ventas por mes, ventas por categoría y productos más vendidos | Administrador (todas las ventas) y Vendedor (solo las suyas) |
| GET    | `/api/dashboard`                 | Cifras del Dashboard (ventas de hoy, productos, clientes, stock bajo, agotados) y las 6 ventas más recientes                         | Administrador (toda la tienda) y Vendedor (solo sus ventas)  |
| GET    | `/api/configuracion`             | Datos de la tienda, de la cuenta del usuario y del sistema; el Administrador recibe además el resumen de respaldos                   | Administrador y Vendedor                                     |
| PUT    | `/api/configuracion/tienda`      | Guarda los datos de la tienda (`nombre` obligatorio; `nit`, `telefono`, `direccion` y `correo` opcionales)                           | Administrador                                                |
| POST   | `/api/configuracion/contrasena`  | Cambia la contraseña del usuario con sesión (`actual`, `nueva` y `confirmacion`)                                                     | Administrador y Vendedor                                     |
| GET    | `/api/respaldos`                 | Estado de las copias, fecha de la última y listado de las 20 más recientes                                                           | Administrador                                                |
| POST   | `/api/respaldos`                 | Genera una copia de la base de datos con `mysqldump`                                                                                 | Administrador                                                |
| GET    | `/api/respaldos/:archivo`        | Descarga una copia (el nombre debe ser el de una copia existente)                                                                    | Administrador                                                |
| GET    | `/api/categorias`                | Lista las categorías y cuántos productos tiene cada una                                                                              | Administrador y Vendedor                                     |
| POST   | `/api/categorias`                | Crea una categoría (`nombre`)                                                                                                        | Administrador y Vendedor                                     |
| PUT    | `/api/categorias/:id`            | Cambia el nombre (también en sus productos)                                                                                          | Administrador                                                |
| DELETE | `/api/categorias/:id`            | Elimina una categoría sin productos                                                                                                  | Administrador                                                |
| GET    | `/api/marcas`                    | Lista las marcas y cuántos productos tiene cada una                                                                                  | Administrador y Vendedor                                     |
| POST   | `/api/marcas`                    | Crea una marca (`nombre`)                                                                                                            | Administrador y Vendedor                                     |
| PUT    | `/api/marcas/:id`                | Cambia el nombre (también en sus productos)                                                                                          | Administrador                                                |
| DELETE | `/api/marcas/:id`                | Elimina una marca sin productos                                                                                                      | Administrador                                                |
| GET    | `/api/actividad`                 | Historial de actividad paginado (filtros: `usuario`, `desde`, `hasta`, `pagina`, `limite`)                                           | Administrador                                                |

Notas:

- Cada cliente incluye la fecha de su última compra, su saldo pendiente y si está en mora; estos datos
  se calculan a partir de las ventas y los créditos.
- Cada producto incluye `estado_stock` (Disponible, Stock bajo o Agotado), calculado a partir de sus
  existencias y de su stock mínimo. Un producto sin existencias queda como Agotado y vuelve a Disponible
  cuando se surte. Si todavía tenía unidades y se marcó como Agotado, surtirlo suma el stock pero conserva
  el bloqueo hasta que el Administrador lo reactive (sin importar quién lo surta).
- Límites del Vendedor: al editar un producto no puede cambiar el stock, el stock mínimo ni el estado, y al
  editar un cliente no puede cambiar su límite de crédito. El servidor ignora el valor enviado y conserva el
  guardado; la pantalla además bloquea el campo. Un cliente registrado por un Vendedor queda con límite 0
  (no puede comprar a crédito hasta que el Administrador lo defina). El Vendedor sí puede cambiar precios,
  surtir y registrar productos nuevos con su stock, stock mínimo y estado.
- Categorías y marcas: cada una tiene su tabla, con nombre único sin distinguir mayúsculas ni tildes (también
  «ñ» y «n» se consideran iguales). Al guardar un producto con un nombre que no existe, se crea. El producto guarda
  el id (`id_categoria`, `id_marca`) y conserva el texto en `categoria` y `marca`, que usan los reportes. La
  categoría es obligatoria y la marca opcional. No se puede eliminar una que tenga productos. La tarjeta
  «Categorías» de Inventario cuenta las registradas, tengan productos o no.
- Todo movimiento de existencias (stock inicial, surtido, venta, anulación o ajuste) queda anotado en el
  historial del producto.
- En una venta, el servidor toma los precios de la base de datos y calcula el subtotal, el IVA (19 %) y el total.
  Todo se guarda en una transacción: la venta, su detalle, el descuento de stock y, si es a crédito, la cuenta
  por cobrar. Dos ventas simultáneas del último producto no pueden dejar el stock en negativo.
- Métodos de pago: `Efectivo`, `Transferencia`, `Tarjeta` y `Credito`. El crédito exige cupo disponible
  (límite del cliente menos su saldo pendiente); si no se indica `fecha_limite`, se asignan 30 días.
- Las facturas se numeran FV001, FV002... Las ventas no se editan ni se eliminan: se anulan. Una venta a
  crédito con abonos no se puede anular. Un Vendedor solo ve las ventas que él registró.
- Las ventas a personas no registradas se hacen al cliente **Cliente General** (límite de crédito 0, por lo que
  nunca se le vende a crédito). El servidor no deja editarlo, eliminarlo ni crear otro cliente con ese nombre,
  y no se cuenta en "Clientes Activos". En Registrar Venta aparece preseleccionado.
- El historial entrega quién registró cada venta (`vendedor`, `usuario_vendedor` y `rol_vendedor`); la pantalla de Ventas muestra
  esa columna solo al Administrador.
- El estado de una venta se calcula: Pagada, Pendiente, En mora (crédito vencido) o Anulada.
- Los créditos nacen de dos formas: al vender a crédito (se crean solos) o como crédito manual del Administrador.
  Se muestran como CR001, CR002... Su estado se calcula con la misma regla que Ventas: Pagado (saldo cero),
  En mora (hay saldo y la fecha límite ya pasó) o Pendiente.
- Un crédito manual respeta el cupo del cliente (límite de crédito menos sus saldos pendientes), igual que una
  venta a crédito. Los abonos liberan ese cupo.
- Un abono no puede superar el saldo; al llegar a cero el crédito queda Pagado. El valor y el saldo de un crédito
  no se editan: solo cambian con abonos. Un crédito que viene de una venta se cancela anulando la venta, y solo
  se pueden eliminar créditos manuales sin abonos.
- Reportes: las ventas anuladas no cuentan y el rango incluye completos los días "desde" y "hasta" (máximo un
  año). "Ventas Totales" es el total facturado con IVA, incluidas las ventas a crédito; los ingresos por producto
  y por categoría van sin IVA. "Clientes Atendidos" no cuenta al Cliente General. "Créditos Activos" es la cifra
  de hoy (no depende del rango). La gráfica de meses muestra los 6 meses que terminan en la fecha "hasta".
- Dashboard: usa las mismas reglas que las otras pantallas, para que las cifras coincidan. "Ventas Hoy" es la de
  Ventas, "Productos" y "Stock Bajo" son las de Inventario (el stock bajo no incluye los agotados, que se muestran
  aparte) y "Clientes" no cuenta al Cliente General. Las ventas recientes no incluyen las anuladas y su estado se
  calcula igual que en Ventas. Un Vendedor ve solo sus ventas; productos, clientes y stock son de toda la tienda.
  El título de la tabla dice cuántas ventas muestra (la API envía las 6 más recientes) y el enlace «Ver todas las
  ventas» lleva al historial completo.
- Paginación: Ventas y Créditos paginan en el servidor (`pagina` y `limite`). Clientes e Inventario reciben la lista
  completa y la reparten en la pantalla, de 10 en 10, con el buscador aplicado a toda la lista. Usuarios muestra el
  contador real («Mostrando X de Y Usuarios»).
- Un Vendedor ve el reporte solo con sus propias ventas (y los créditos de sus ventas). El servidor aplica el
  filtro según el usuario de la sesión, por lo que no se puede cambiar desde la pantalla ni desde la dirección.
- Todas las cifras de un reporte se calculan dentro de una misma transacción, para que salgan de la misma
  "foto" de la base de datos aunque se esté vendiendo en ese momento.
- Cada abono, creación y eliminación se hace en una transacción que bloquea la cuenta: dos abonos simultáneos al
  mismo crédito, o anular una venta mientras se abona, nunca dejan los saldos descuadrados.
- Sesión: el token solo identifica al usuario. En cada petición protegida el servidor consulta la base de datos
  y comprueba que el usuario exista y esté `Activo`; el rol que se aplica es el actual de la base, no el que
  traía el token. Por eso desactivar, eliminar o cambiar de rol a un usuario surte efecto de inmediato (antes
  su sesión seguía valiendo hasta 8 horas). Si ya no puede entrar, el servidor responde `401` y la pantalla
  cierra la sesión; si se vuelve a activar, la sesión que tenía abierta sigue valiendo. El registro público
  hace la misma comprobación: el token de un usuario inactivo no permite crear Administradores. Cada petición
  agrega una consulta a la base, un costo pequeño que en línea depende de la distancia entre Render y TiDB.
- Configuración, Mi cuenta: muestra los datos del usuario con sesión y su "último acceso", que es el del inicio
  de sesión anterior (el login guarda `acceso_anterior` y `ultimo_acceso`; si aún no se ejecutó
  `03_configuracion.sql`, el login funciona igual pero no registra accesos). Cambiar la contraseña exige la actual,
  de 6 a 72 caracteres, distinta de la actual y su confirmación. Una contraseña actual incorrecta responde `400` y no
  `401`, porque la pantalla cierra la sesión ante un `401`. Las sesiones que ya estaban abiertas siguen valiendo
  hasta que venzan (8 horas).
- Configuración, Tienda: los datos están en una sola fila (`id = 1`) de la tabla `configuracion`, con quién y cuándo
  los actualizó. Solo el Administrador los edita; el Vendedor los ve sin poder cambiarlos. El nombre es obligatorio
  (hasta 100 caracteres); el NIT (hasta 20, solo números, puntos y guion), el teléfono (hasta 20), la dirección
  (hasta 200) y el correo (hasta 100, con formato válido) son opcionales.
- Configuración, Sistema: muestra la versión de la app, el estado del servidor y de la base de datos, y valores
  fijos de solo lectura (IVA 19 %, moneda COP, idioma Español y tema Claro). El Vendedor no ve la sección Respaldos.
- Respaldos: "Generar copia ahora" ejecuta `mysqldump` sin shell (ruta en `MYSQLDUMP_PATH`; la clave de la base va
  en la variable de entorno `MYSQL_PWD`, nunca en el comando) y guarda `respaldo_AAAA-MM-DD_HH-mm-ss.sql` en
  `backend/respaldos/`, carpeta que `.gitignore` excluye porque contiene datos de clientes y contraseñas cifradas.
  Se escribe primero en un archivo temporal: una copia fallida no deja archivos a medias. Solo se conservan las 20
  más recientes, hay un máximo de 60 segundos por copia y no se generan dos a la vez (`409`). El listado informa
  `estado_copias`: "Al día" (la última tiene 7 días o menos), "Desactualizado" o "Sin respaldos". La descarga solo
  acepta nombres con el formato exacto de una copia.
- Restaurar una copia se hace a mano, con phpMyAdmin: elegir la base del sistema (por defecto `tienda_nueva`), ir a **Importar** y cargar el
  archivo `.sql` descargado. Reemplaza los datos actuales, por eso conviene generar una copia nueva antes.
  Si la copia es anterior a las categorías y marcas, después de restaurarla hay que cargar de nuevo
  `04_categorias_marcas.sql`.

- Historial de actividad: queda anotado quién hizo qué y cuándo (hora de Colombia): inicio de sesión, ventas y
  anulaciones, créditos y abonos, productos y surtidos, clientes, categorías y marcas, contraseña, datos de la tienda,
  usuarios y respaldos. Todo se escribe desde `services/actividadServicio.js`. En las acciones que cambian datos, el
  registro va en la misma transacción: se guardan los dos o ninguno. Si falla el registro de un inicio de sesión o de
  un respaldo, la acción continúa. No se guardan contraseñas, y de los datos personales (como teléfono, correo o
  cédula) solo se anota que cambiaron. El historial no se puede editar ni borrar desde el sistema, y se consulta en
  Configuración → Actividad (solo Administrador). Por eso un usuario con actividad no se elimina: queda Inactivo.

Códigos de estado: `200` correcto, `201` creado, `400` datos inválidos, `401` sin sesión, credenciales
incorrectas o usuario inactivo o eliminado, `403` sin permiso, `404` no encontrado, `409` dato repetido,
en uso o copia de respaldo en curso y `500` error del servidor.
