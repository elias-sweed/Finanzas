# Flujo de la App (PWA Control de Gastos)

## 1) Qué es esta app
Es una **PWA offline-first** para controlar gastos personales desde el celular.
- **Sin backend**: no hay servidor ni base de datos externa.
- **Sin internet**: funciona offline.
- **Persistencia**: todo se guarda en localStorage del navegador.
- **Moneda**: Soles (S/).
- **Idioma**: Español.
- **UI**: mobile-first, modo oscuro.

---

## 2) Estructura de pantallas (tabs)

La app tiene 4 secciones en la navegación superior:

1. **Inicio**
2. **Metas**
3. **Historial**
4. **Ajustes**

La navegación se maneja por estado interno (	ab) en src/App.tsx (no depende de rutas para la vista principal).

---

## 3) Datos que maneja (modelo)

Definidos en src/types.ts.

### Configuración (config)
- saldoInicial: saldo real con el que empiezas (ej. 179.87).
- 	opeAntojos: límite de antojos por quincena (ej. 30).
- porcentajeAhorroDefault: porcentaje sugerido para ahorrar en ingresos (default 35).
- deudaTotal: deuda total configurada.

### Metas (metas)
Hay 2 metas por defecto:
- Fondo de Emergencia (objetivo S/ 500)
- Capital para Negocio (objetivo S/ 500)

Cada meta guarda:
- id
- 
ombre
- objetivo
- horrado

### Movimientos (movimientos)
Cada movimiento puede ser:
- **Ingreso**: monto, concepto, fecha, montoAhorrado, metaAsignada.
- **Gasto**: monto, categoría, nota opcional, fecha.

Categorías de gasto:
- Antojos
- Gasolina
- Pago de Deuda
- Salidas/Otros

---

## 4) Flujo principal (Inicio / Dashboard)

Al abrir la app (src/main.tsx + src/App.tsx):
1. Se carga el estado desde localStorage (loadState() en src/storage.ts).
2. Si no hay datos válidos, se usa ESTADO_INICIAL (src/types.ts).
3. Se renderiza el dashboard con los totales calculados.

### Cálculos automáticos (función computeTotals)
- **Total ingresos** = suma de movimientos tipo ingreso.
- **Total ahorro (separado de ingresos)** = suma de montoAhorrado de ingresos.
- **Total gastos** = suma de movimientos tipo gasto.
- **Saldo ahorrado** = suma de horrado de las metas.
- **Saldo libre disponible** = saldoInicial + totalIngresos - totalAhorro - totalGastos.
- **Deuda pagada** = suma de gastos con categoría Pago de Deuda.
- **Deuda pendiente** = max(0, deudaTotal - deudaPagada).
- **Antojos de quincena** = suma de gastos Antojos de los últimos 15 días.

### Qué se muestra en Inicio
- **Saldo Libre Disponible** (grande).
- **Barra de tope para Antojos** (quincena):
  - Verde: <= 60% del tope.
  - Amarillo: > 60% y <= 100%.
  - Rojo: > 100% (se pasó del tope).
- **Tarjeta Saldo Ahorrado**.
- **Tarjeta Pendiente de Deuda**.
- Formularios rápidos de **+ Ingreso** y **- Gasto**.

---

## 5) Flujo de registro de ingreso (+ Ingreso)

Ubicación: sección Inicio.

### Entradas del usuario
- Monto (S/)
- Concepto (ej. "Quincena Cinestar")
- Separar para ahorro (editable)
- Meta de ahorro (Fondo de Emergencia / Capital para Negocio)

### Comportamiento
1. Al escribir el monto, la app calcula una sugerencia automática de ahorro:
   - sugerido = monto * porcentajeAhorroDefault / 100 (por defecto 35%).
2. Si el campo "Separar para ahorro" está vacío, se usa el sugerido.
3. El usuario puede cambiar manualmente el monto a ahorrar.
4. Se muestra una vista previa:
   - cuánto se va a ahorro
   - cuánto queda libre

### Validaciones (guard clauses)
- Monto debe ser número > 0.
- Concepto obligatorio.
- Ahorro debe estar entre 0 y el monto del ingreso.

### Al guardar
1. Se crea un movimiento 	ipo: "ingreso" con fecha ISO.
2. Se agrega al historial (al inicio de la lista).
3. Si hay ahorro > 0:
   - se suma montoAhorrado a la meta seleccionada (metas[].ahorrado).
4. Se guarda el estado en localStorage.
5. Se muestra toast de éxito y vuelve/permanece en el flujo de Inicio.

### Efecto en el saldo
- El ahorro separado **no queda libre**: se descuenta del saldo disponible y se acumula en metas.
- La parte no ahorrada queda como saldo disponible.

---

## 6) Flujo de registro de gasto (- Gasto)

Ubicación: sección Inicio.

### Entradas del usuario
- Monto (S/)
- Categoría (botones grandes): Antojos / Gasolina / Pago de Deuda / Salidas/Otros
- Nota (opcional)

### Validaciones
- Monto debe ser número > 0.
- Debe haber categoría seleccionada.

### Al guardar
1. Se crea un movimiento 	ipo: "gasto" con categoría, nota y fecha.
2. Se agrega al historial.
3. Se guarda en localStorage.
4. Se muestra toast de éxito.

### Regla especial: "Pago de Deuda"
- Si la categoría es **Pago de Deuda**, ese gasto **se cuenta como deuda pagada**.
- Esto reduce automáticamente la **deuda pendiente** mostrada en Dashboard/Metas.
- (La deuda pendiente se calcula, no se descuenta "a mano" en un campo separado).

---

## 7) Flujo de Metas y Deuda

Ubicación: tab **Metas**.

### Metas
- Se muestran las 2 metas con barra de progreso:
  - horrado / objetivo
  - porcentaje
- El usuario puede editar el **objetivo** de cada meta.
- El horrado sube automáticamente cuando registras ingresos con ahorro asignado a esa meta.

### Deuda
- Se muestra:
  - Deuda total
  - Pendiente
  - Pagado
  - Barra de progreso de pago
- La deuda pendiente baja cuando registras gastos con categoría **Pago de Deuda**.

---

## 8) Flujo de Historial

Ubicación: tab **Historial**.

### Qué muestra
- Lista de movimientos (ingresos y gastos), más recientes primero.
- Para cada movimiento:
  - tipo (+ ingreso / - gasto)
  - concepto o categoría
  - fecha/hora
  - monto
  - ahorro (si fue ingreso con ahorro)
  - nota (si fue gasto con nota)
- Botón **Eliminar** por movimiento.

### Eliminar movimiento (con confirmación)
1. El usuario pulsa "Eliminar".
2. Se pide confirmación (window.confirm).
3. Si confirma:
   - se quita el movimiento del estado.
   - si el movimiento eliminado era un **ingreso con ahorro asignado a una meta**, se revierte ese ahorro de la meta (sin bajar de 0).
4. Se guarda el nuevo estado en localStorage.
5. Se muestra toast informativo.

Esto mantiene la consistencia entre historial y metas.

---

## 9) Flujo de Ajustes

Ubicación: tab **Ajustes**.

### Configurar valores reales
El usuario puede guardar:
- Saldo inicial actual (ej. 179.87)
- Tope de antojos por quincena (ej. 30)
- Deuda total pendiente

Al guardar:
- se validan números
- se actualiza config
- se persiste en localStorage
- se muestra toast

### Exportar datos
- Botón **Exportar JSON**.
- Genera un archivo .json con el estado completo (backup).
- Descarga el archivo al dispositivo.

### Resetear todo
- Botón **Resetear todo** con confirmación.
- Borra el estado guardado (localStorage) y vuelve a ESTADO_INICIAL.
- Limpia campos de ajustes en pantalla.

---

## 10) Persistencia (offline-first)

Implementada en src/storage.ts.

- Clave de almacenamiento: gastos-pwa-state-v1
- loadState():
  - lee localStorage
  - parsea JSON
  - valida estructura mínima
  - si falla, devuelve estado inicial (fallback seguro)
- saveState():
  - guarda el estado completo en JSON
  - si falla, la app sigue funcionando en memoria
- esetState():
  - elimina la clave y devuelve estado inicial

La app guarda automáticamente cada vez que cambia el estado (useEffect en App.tsx).

---

## 11) PWA (instalable/offline)

### Manifest (public/manifest.json)
Define:
- nombre, nombre corto
- colores/tema oscuro
- display: standalone
- íconos

### Service Worker (public/sw.js)
- Cachea recursos base (HTML, manifest, íconos).
- Estrategia simple: intenta cache primero y luego red.
- Permite abrir la app con experiencia offline.

### Registro del SW (src/main.tsx)
- Al cargar la página, registra /sw.js si el navegador soporta Service Worker.

---

## 12) Flujo técnico resumido (de punta a punta)

1. Usuario abre la app.
2. main.tsx monta React y registra el Service Worker.
3. App.tsx carga estado desde localStorage.
4. Usuario registra ingreso/gasto o cambia ajustes/metas.
5. App.tsx valida entrada (guard clauses).
6. Se actualiza el estado de forma inmutable (setState(prev => ...)).
7. useEffect detecta cambios y guarda en localStorage.
8. La UI se recalcula con computeTotals() y se re-renderiza.
9. El usuario ve saldos, barras y listas actualizadas al instante.

---

## 13) Casos borde contemplados

- Monto inválido (vacío, NaN, <= 0) => muestra error y no guarda.
- Ahorro mayor al monto del ingreso => bloqueado.
- Concepto vacío en ingreso => bloqueado.
- localStorage corrupto o inválido => vuelve a estado inicial.
- Sin movimientos => historial muestra estado vacío.
- Deuda pagada mayor que deuda total => pendiente se limita a 0.
- Tope de antojos en 0 => no rompe la barra (muestra 0% / mensaje).

---

## 14) Qué haría un usuario típico (ejemplo)

1. En **Ajustes** pone saldo inicial S/ 179.87 y tope de antojos S/ 30.
2. En **Inicio** registra ingreso "Quincena" por S/ 500 y separa 35% a Fondo de Emergencia.
3. La app guarda S/ 175 en ahorro y deja S/ 325 como parte libre de ese ingreso.
4. Registra un gasto S/ 12 en Antojos.
5. La barra de antojos cambia según cuánto del tope ya usó.
6. Si paga deuda, registra gasto en Pago de Deuda y la deuda pendiente baja.
7. Cierra la app, la vuelve a abrir: todo sigue ahí (localStorage + PWA).
