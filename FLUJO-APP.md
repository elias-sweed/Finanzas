# Flujo de la App (PWA Control de Gastos)

## 1) Qué es esta app
Es una **PWA offline-first** para controlar gastos personales desde el celular.

- **Sin backend**: no hay servidor ni base de datos externa.
- **Sin login**: no usa cuentas ni contraseña.
- **Acceso con biometría del dispositivo** (huella/rostro/PIN del sistema) como puerta de entrada local.
- **Offline**: funciona sin internet.
- **Persistencia**: todo se guarda en `localStorage` del navegador.
- **Moneda**: Soles (`S/`).
- **Idioma**: Español.
- **UI**: mobile-first, modo oscuro, estilo glass, con fondo animado.

---

## 2) Pantalla de entrada (antes de entrar a la app)

Al abrir la app, **no entra directo**. Primero aparece una pantalla de acceso.

### Qué muestra
- Nombre de la app: “Control de Gastos”.
- Botón principal de biometría.
- Botón **“Instalar app”**.
- Mensaje de estado/error si algo falla.

### Flujo de biometría (local, sin login)
- **Primera vez (no activada):** botón **“Activar biometría y entrar”**.
  - La app registra una credencial local (WebAuthn / autenticador de plataforma).
  - Si se activa correctamente, entra a la app.
- **Siguientes veces (ya activada):** botón **“Entrar con biometría”**.
  - Pide verificación biométrica del dispositivo para desbloquear.
- **Sin login:** no se crea cuenta, no se pide correo, no se envían datos a un servidor.
- **Respaldo:** existe la opción “Continuar sin biometría en este dispositivo” por compatibilidad.

### Ejemplo
1. Abres la app por primera vez.
2. Tocas **“Activar biometría y entrar”**.
3. El celular pide huella/rostro/PIN.
4. Si valida, entras al Dashboard.

---

## 3) Instalación de la app (PWA)

En la pantalla de entrada hay un botón **“Instalar app”**.

- Si el navegador soporta el prompt de instalación (`beforeinstallprompt`), se muestra el instalador.
- Si no está disponible, la app muestra una indicación para instalar desde el menú del navegador (“Agregar a pantalla de inicio” / “Instalar app”).

---

## 4) Estructura de navegación (tabs)

La app tiene 5 secciones en el **Dock** inferior (componente React Bits `Dock`):

1. **Inicio**
2. **Resumen**
3. **Metas**
4. **Historial**
5. **Ajustes**

La navegación se maneja por estado interno (`tab`) en `src/App.tsx` (no por rutas para la vista principal).

---

## 5) Datos que maneja (modelo)

Definidos en `src/types.ts`.

### Configuración (`config`)
- `saldoInicial`: saldo real con el que empiezas (ej. `179.87`).
- `topeAntojos`: límite de antojos por quincena (ej. `30`).
- `porcentajeAhorroDefault`: porcentaje sugerido para ahorrar en ingresos (default `35`).
- `deudaTotal`: deuda total configurada.

### Metas (`metas`)
Hay 2 metas por defecto:
- Fondo de Emergencia (objetivo `S/ 500`)
- Capital para Negocio (objetivo `S/ 500`)

Cada meta guarda:
- `id`
- `nombre`
- `objetivo`
- `ahorrado`

### Movimientos (`movimientos`)
Cada movimiento puede ser:
- **Ingreso**: `monto`, `concepto`, `fecha`, `montoAhorrado`, `metaAsignada`.
- **Gasto**: `monto`, `categoria`, `nota` (opcional), `fecha`.

Categorías de gasto:
- Antojos
- Gasolina
- Pago de Deuda
- Salidas/Otros

---

## 6) Inicio (pantalla principal, simplificada)

La pantalla principal está pensada para abrir rápido y **registrar gastos al instante**.

### Qué se muestra en Inicio
- **Saldo Libre Disponible** (tarjeta principal).
- **Barra “Tope para antojos (quincena)”** con color según nivel:
  - Verde: <= 60% del tope.
  - Amarillo: > 60% y <= 100%.
  - Rojo: > 100% (te pasaste).
- Tarjetas pequeñas:
  - **Saldo Ahorrado**
  - **Pendiente de Deuda**
- **Registro rápido** (formularios), con **Gasto primero** y luego Ingreso.

### Ejemplo visual de lógica
- Tope de antojos: `S/ 30`
- Gastaste en antojos: `S/ 12` -> barra verde
- Gastaste en antojos: `S/ 25` -> barra amarilla
- Gastaste en antojos: `S/ 35` -> barra roja

---

## 7) Registro rápido de gasto (lo primero al entrar)

Ubicación: **Inicio** (primer formulario).

### Campos
- Monto (`S/`)
- Categoría (botones): Antojos / Gasolina / Pago de Deuda / Salidas/Otros
- Nota (opcional)

### Al guardar
1. Valida que el monto sea > 0.
2. Valida que haya categoría.
3. Crea un movimiento tipo `gasto` con fecha.
4. Lo guarda en el historial (arriba).
5. Actualiza saldos y barras.
6. Muestra toast de confirmación.

### Regla especial: “Pago de Deuda”
- Si la categoría es **Pago de Deuda**, ese gasto cuenta como **deuda pagada**.
- La **deuda pendiente** baja automáticamente (se calcula con base en esos pagos).

### Ejemplo
- Registras `S/ 12.50` en **Antojos**, nota “gaseosa”.
- Resultado: baja tu saldo libre, sube el total de gastos y la barra de antojos se actualiza.

---

## 8) Registro de ingreso (+ Ingreso)

Ubicación: **Inicio** (segundo formulario).

### Campos
- Monto (`S/`)
- Concepto (ej. “Quincena Cinestar”)
- “Separar para ahorro (S/)” (editable)
- Meta de ahorro (Fondo de Emergencia / Capital para Negocio)

### Comportamiento automático
- Calcula ahorro sugerido según `porcentajeAhorroDefault` (default 35%).
- Si dejas el ahorro vacío, usa el sugerido.
- Muestra vista previa de:
  - cuánto se va a ahorro
  - cuánto queda libre

### Validaciones
- Monto > 0.
- Concepto obligatorio.
- Ahorro entre 0 y el monto del ingreso.

### Al guardar
1. Crea movimiento tipo `ingreso`.
2. Si hay ahorro > 0, suma ese ahorro a la meta seleccionada.
3. Guarda en `localStorage`.
4. Actualiza dashboard y metas.
5. Muestra toast.

### Ejemplo
- Ingreso: `S/ 500`
- Ahorro 35% sugerido: `S/ 175` (a Fondo de Emergencia)
- Libre de ese ingreso: `S/ 325`

---

## 9) Resumen (gráficos y flujo)

Ubicación: tab **Resumen** (Dock).

Esta sección se separó del Inicio para que la pantalla principal no sea extensa.

### Qué muestra
1. **Flujo de gastos** (gráfico interactivo, `ActivityRibbon`)
   - Muestra la evolución/acumulado de tus gastos en el tiempo.
   - Si no hay gastos, muestra estado vacío.
2. **Resumen visual** (tarjetas gráficas, `MagicBento`)
   - **Gastos por categoría** (barras simples + leyenda)
   - **Ingresos vs gastos** (comparación con barras + saldo libre)
   - **Ahorro por meta** (progreso por meta)
   - **Pago de deuda** (progreso pagado/pendiente)

### Ejemplo
- Gastos: Antojos `S/ 20`, Gasolina `S/ 30`, Salidas/Otros `S/ 10`.
- El gráfico de categorías muestra cuál pesa más.
- El flujo de gastos muestra cómo sube el acumulado con el tiempo.

---

## 10) Metas y Deuda

Ubicación: tab **Metas**.

### Metas
- Muestra progreso de cada meta (`ahorrado / objetivo`).
- Permite editar el **objetivo** de cada meta.
- El ahorro aumenta automáticamente cuando registras ingresos con ahorro asignado.

### Deuda
- Muestra:
  - Deuda total
  - Pendiente
  - Pagado
  - Barra de progreso
- La pendiente baja cuando registras gastos con categoría **Pago de Deuda**.

### Ejemplo
- Deuda total: `S/ 200`
- Registras un gasto `S/ 50` como “Pago de Deuda”
- Pendiente pasa a `S/ 150`

---

## 11) Historial

Ubicación: tab **Historial**.

### Qué muestra
- Lista de movimientos (ingresos y gastos), más recientes primero.
- Cada item muestra:
  - tipo (+ ingreso / - gasto)
  - concepto o categoría
  - fecha/hora
  - monto
  - ahorro (si aplica)
  - nota (si aplica)
- Botón **Eliminar** por movimiento.

La lista usa el componente React Bits `AnimatedList` para animación/fluidez.

### Eliminar movimiento
1. Tocas **Eliminar**.
2. Confirmas.
3. Se quita del historial.
4. Si era un ingreso con ahorro asignado a una meta, ese ahorro se revierte en la meta (sin bajar de 0).
5. Se guarda el nuevo estado.

---

## 12) Ajustes

Ubicación: tab **Ajustes**.

### Configurar valores reales
Puedes guardar:
- Saldo inicial actual (ej. `179.87`)
- Tope de antojos por quincena (ej. `30`)
- Deuda total pendiente

Al guardar:
- valida números
- actualiza configuración
- guarda en `localStorage`
- muestra confirmación

### Exportar datos
- Botón **Exportar JSON**: descarga un backup del estado completo.

### Resetear todo
- Botón **Resetear todo** (con confirmación): borra datos y vuelve al estado inicial.

---

## 13) Cálculos automáticos (cómo se obtiene todo)

Lógica en `src/App.tsx` (`computeTotals`).

- **Total ingresos** = suma de movimientos tipo ingreso.
- **Total ahorro (separado de ingresos)** = suma de `montoAhorrado` en ingresos.
- **Total gastos** = suma de movimientos tipo gasto.
- **Saldo ahorrado** = suma de `ahorrado` de todas las metas.
- **Saldo libre disponible** = `saldoInicial + totalIngresos - totalAhorro - totalGastos`.
- **Deuda pagada** = suma de gastos con categoría `Pago de Deuda`.
- **Deuda pendiente** = `max(0, deudaTotal - deudaPagada)`.
- **Antojos de quincena** = gastos `Antojos` de los últimos 15 días.

---

## 14) Persistencia (offline-first)

Implementada en `src/storage.ts`.

- Clave: `gastos-pwa-state-v1`
- `loadState()`: lee, parsea y valida; si falla, usa estado inicial.
- `saveState()`: guarda el estado completo en JSON.
- `resetState()`: borra y vuelve al estado inicial.

La app guarda automáticamente cuando cambia el estado (`useEffect` en `src/App.tsx`).

---

## 15) PWA (instalable/offline)

### Manifest (`public/manifest.json`)
- Nombre, nombre corto, colores
- `display: standalone`
- Íconos SVG

### Service Worker (`public/sw.js`)
- Cache de recursos base (app shell)
- Estrategia segura (network-first para navegación, cache fallback)
- Limpieza de caches viejos

### Registro del SW (`src/main.tsx`)
- Se registra **solo en producción**.
- En desarrollo se desregistra/limpia para evitar problemas con Vite.

---

## 16) UI / Componentes y experiencia

- **Dock (React Bits):** navegación inferior (Inicio, Resumen, Metas, Historial, Ajustes).
- **ActivityRibbon (React Bits):** gráfico de flujo de gastos (Resumen).
- **MagicBento (React Bits):** tarjetas visuales con gráficos simples (Resumen).
- **AnimatedList (React Bits):** lista animada del historial.
- **SwipeToast (React Bits):** notificaciones/toasts.
- **Fondo Tranquiluxe (uvcanvas, adaptado localmente):** fondo animado con paleta negro intenso + rojo vino + dorado.
- **Glass UI:** tarjetas semitransparentes para que el fondo se vea sin perder legibilidad.

---

## 17) Flujo técnico resumido (de punta a punta)

1. Usuario abre la app.
2. Se muestra la pantalla de acceso (biometría / instalar app).
3. Usuario activa o valida biometría y entra.
4. `App.tsx` carga estado desde `localStorage`.
5. Usuario registra gasto/ingreso, edita metas o ajustes.
6. Se validan datos (guard clauses).
7. Se actualiza estado de forma inmutable.
8. `useEffect` guarda en `localStorage`.
9. `computeTotals()` recalcula saldos/progresos.
10. La UI se actualiza al instante.

---

## 18) Casos borde contemplados

- Monto inválido (vacío, NaN, <= 0) => no guarda.
- Ahorro mayor al monto del ingreso => bloqueado.
- Concepto vacío en ingreso => bloqueado.
- `localStorage` corrupto o inválido => vuelve a estado inicial.
- Sin movimientos => estados vacíos en historial/resumen.
- Deuda pagada mayor que total => pendiente se limita a 0.
- Tope de antojos en 0 => la barra no se rompe.
- Sin soporte biométrico / error WebAuthn => muestra mensaje (y hay opción de respaldo).

---

## 19) Ejemplo de uso típico

1. Abres la app y entras con biometría.
2. En **Ajustes** configuras saldo inicial `S/ 179.87`, tope `S/ 30` y deuda total.
3. En **Inicio** registras un gasto rápido: `S/ 12.50` (Antojos).
4. Registras un ingreso `S/ 500` y separas `35%` a Fondo de Emergencia.
5. Vas a **Resumen** para ver gráficos (categorías, balance, metas, deuda y flujo).
6. Vas a **Metas** para revisar progreso.
7. Vas a **Historial** para revisar/eliminar movimientos.
8. Cierras y vuelves a abrir: todo sigue guardado offline.
