# Cambio: no cambiar de pestaña al guardar ingreso

## Objetivo
Evitar que `addIngreso()` fuerce la navegación al guardar un ingreso, para que el usuario permanezca en la pestaña donde estaba.

## Cambio realizado
- `src/App.tsx`
  - Se eliminó `goTab('dashboard')` dentro de `addIngreso()`.
  - Ahora, al guardar un ingreso, se limpian los campos y se muestra el toast de éxito, pero **no se cambia la pestaña activa**.

## Limpieza relacionada (solicitada)
- Eliminados: `_c19.cjs`, `_c20.cjs`, `_c21.cjs`.
- `.gitignore`: se agregó `_c*.cjs` para ignorar scripts temporales.

## Verificación
- `npm run build`: OK
- `npx playwright test`: 5 passed
