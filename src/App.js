import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import './index.css';
import Dock from './components/Dock';
import { Home, Target, History, Settings } from 'lucide-react';
import ActivityRibbon from './components/ActivityRibbon';
import AnimatedList from './components/AnimatedList';
import { exportState, loadState, resetState, saveState } from './storage';
import { clamp, formatDate, formatSoles, todayISO, uid } from './utils';
const TAB_ORDER = ['dashboard', 'metas', 'historial', 'ajustes'];
const CATEGORIAS = ['Antojos', 'Gasolina', 'Pago de Deuda', 'Salidas/Otros'];
function computeTotals(state) {
    const ingresos = state.movimientos.filter((m) => m.tipo === 'ingreso');
    const gastos = state.movimientos.filter((m) => m.tipo === 'gasto');
    const totalIngresos = ingresos.reduce((sum, m) => sum + m.monto, 0);
    const totalAhorro = ingresos.reduce((sum, m) => sum + (m.montoAhorrado ?? 0), 0);
    const totalGastos = gastos.reduce((sum, m) => sum + m.monto, 0);
    // Deuda pagada = suma de gastos categoría Pago de Deuda
    const deudaPagada = gastos
        .filter((m) => m.categoria === 'Pago de Deuda')
        .reduce((sum, m) => sum + m.monto, 0);
    const saldoAhorrado = state.metas.reduce((sum, m) => sum + m.ahorrado, 0);
    const saldoDisponible = state.config.saldoInicial + totalIngresos - totalAhorro - totalGastos;
    const deudaPendiente = Math.max(0, state.config.deudaTotal - deudaPagada);
    // Antojos en la quincena actual (simple: últimos 15 días)
    const now = new Date();
    const quinceDiasAtras = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000);
    const antojosQuincena = gastos
        .filter((m) => m.categoria === 'Antojos')
        .filter((m) => {
        const d = new Date(m.fecha);
        return !Number.isNaN(d.getTime()) && d >= quinceDiasAtras;
    })
        .reduce((sum, m) => sum + m.monto, 0);
    return {
        totalIngresos,
        totalAhorro,
        totalGastos,
        saldoDisponible,
        saldoAhorrado,
        deudaPendiente,
        deudaPagada,
        antojosQuincena,
    };
}
export default function App() {
    const [state, setState] = useState(() => loadState());
    const [tab, setTab] = useState('dashboard');
    const [tabDir, setTabDir] = useState('right');
    const goTab = (next) => {
        if (next === tab)
            return;
        const curr = TAB_ORDER.indexOf(tab);
        const nxt = TAB_ORDER.indexOf(next);
        setTabDir(nxt >= curr ? 'right' : 'left');
        setTab(next);
    };
    const [toast, setToast] = useState(null);
    // Formularios
    const [ingresoMonto, setIngresoMonto] = useState('');
    const [ingresoConcepto, setIngresoConcepto] = useState('');
    const [ingresoAhorro, setIngresoAhorro] = useState('');
    const [ingresoMeta, setIngresoMeta] = useState('fondo-emergencia');
    const [ingresoTouched, setIngresoTouched] = useState(false);
    const [gastoMonto, setGastoMonto] = useState('');
    const [gastoCategoria, setGastoCategoria] = useState('Antojos');
    const [gastoNota, setGastoNota] = useState('');
    // Ajustes
    const [ajusteSaldoInicial, setAjusteSaldoInicial] = useState('');
    const [ajusteTopeAntojos, setAjusteTopeAntojos] = useState('');
    const [ajusteDeudaTotal, setAjusteDeudaTotal] = useState('');
    useEffect(() => {
        saveState(state);
    }, [state]);
    useEffect(() => {
        if (!toast)
            return;
        const t = setTimeout(() => setToast(null), 2500);
        return () => clearTimeout(t);
    }, [toast]);
    const totals = useMemo(() => computeTotals(state), [state]);
    // Sugerencia de ahorro por defecto (35%) cuando se escribe monto de ingreso
    const ingresoMontoNum = Number(ingresoMonto);
    const ahorroSugerido = Number.isFinite(ingresoMontoNum) && ingresoMontoNum > 0
        ? (ingresoMontoNum * state.config.porcentajeAhorroDefault) / 100
        : 0;
    const ahorroEfectivo = ingresoAhorro.trim() === '' ? ahorroSugerido : Number(ingresoAhorro);
    function showToast(type, message) {
        setToast({ id: uid(), type, message });
    }
    function addIngreso() {
        setIngresoTouched(true);
        const monto = Number(ingresoMonto);
        const concepto = ingresoConcepto.trim();
        const ahorro = Number.isFinite(Number(ahorroEfectivo)) ? Number(ahorroEfectivo) : 0;
        if (!Number.isFinite(monto) || monto <= 0) {
            showToast('error', 'Ingresa un monto válido mayor a 0.');
            return;
        }
        if (!concepto) {
            showToast('error', 'Escribe un concepto para el ingreso.');
            return;
        }
        if (ahorro < 0 || ahorro > monto) {
            showToast('error', 'El ahorro debe ser entre 0 y el monto del ingreso.');
            return;
        }
        const movimiento = {
            id: uid(),
            tipo: 'ingreso',
            monto,
            concepto,
            fecha: todayISO(),
            montoAhorrado: ahorro,
            metaAsignada: ahorro > 0 ? ingresoMeta : undefined,
        };
        setState((prev) => {
            const metas = prev.metas.map((m) => m.id === ingresoMeta ? { ...m, ahorrado: m.ahorrado + ahorro } : m);
            return { ...prev, metas, movimientos: [movimiento, ...prev.movimientos] };
        });
        setIngresoMonto('');
        setIngresoConcepto('');
        setIngresoAhorro('');
        setIngresoMeta('fondo-emergencia');
        setIngresoTouched(false);
        showToast('success', 'Ingreso registrado.');
        goTab('dashboard');
    }
    function addGasto() {
        const monto = Number(gastoMonto);
        if (!Number.isFinite(monto) || monto <= 0) {
            showToast('error', 'Ingresa un monto válido mayor a 0.');
            return;
        }
        if (!gastoCategoria) {
            showToast('error', 'Selecciona una categoría.');
            return;
        }
        const movimiento = {
            id: uid(),
            tipo: 'gasto',
            monto,
            concepto: gastoCategoria,
            categoria: gastoCategoria,
            nota: gastoNota.trim() || undefined,
            fecha: todayISO(),
        };
        setState((prev) => ({ ...prev, movimientos: [movimiento, ...prev.movimientos] }));
        setGastoMonto('');
        setGastoNota('');
        setGastoCategoria('Antojos');
        showToast('success', 'Gasto registrado.');
        goTab('dashboard');
    }
    function deleteMovimiento(id) {
        const target = state.movimientos.find((m) => m.id === id);
        if (!target)
            return;
        // Confirmación simple
        const ok = window.confirm('¿Eliminar este movimiento? Esta acción no se puede deshacer.');
        if (!ok)
            return;
        setState((prev) => {
            let metas = prev.metas;
            // Si era ingreso con ahorro, revertir el ahorro de la meta
            if (target.tipo === 'ingreso' && target.montoAhorrado && target.metaAsignada) {
                metas = prev.metas.map((m) => m.id === target.metaAsignada
                    ? { ...m, ahorrado: Math.max(0, m.ahorrado - (target.montoAhorrado ?? 0)) }
                    : m);
            }
            return { ...prev, metas, movimientos: prev.movimientos.filter((m) => m.id !== id) };
        });
        showToast('info', 'Movimiento eliminado.');
    }
    function updateMetaObjetivo(id, objetivo) {
        if (!Number.isFinite(objetivo) || objetivo <= 0)
            return;
        setState((prev) => ({
            ...prev,
            metas: prev.metas.map((m) => (m.id === id ? { ...m, objetivo } : m)),
        }));
    }
    function applyAjustes() {
        const saldoInicial = ajusteSaldoInicial.trim() === '' ? state.config.saldoInicial : Number(ajusteSaldoInicial);
        const topeAntojos = ajusteTopeAntojos.trim() === '' ? state.config.topeAntojos : Number(ajusteTopeAntojos);
        const deudaTotal = ajusteDeudaTotal.trim() === '' ? state.config.deudaTotal : Number(ajusteDeudaTotal);
        if (!Number.isFinite(saldoInicial) || !Number.isFinite(topeAntojos) || !Number.isFinite(deudaTotal)) {
            showToast('error', 'Revisa los valores de ajustes.');
            return;
        }
        if (topeAntojos < 0 || deudaTotal < 0) {
            showToast('error', 'El tope y la deuda no pueden ser negativos.');
            return;
        }
        setState((prev) => ({
            ...prev,
            config: {
                ...prev.config,
                saldoInicial,
                topeAntojos,
                deudaTotal,
            },
        }));
        showToast('success', 'Ajustes guardados.');
    }
    function handleReset() {
        const ok = window.confirm('¿Seguro que quieres borrar todos los datos? Esto no se puede deshacer.');
        if (!ok)
            return;
        const fresh = resetState();
        setState(fresh);
        setAjusteSaldoInicial('');
        setAjusteTopeAntojos('');
        setAjusteDeudaTotal('');
        showToast('info', 'Datos reiniciados.');
        setTab('dashboard');
    }
    function handleExport() {
        const data = exportState(state);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `gastos-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('success', 'Datos exportados.');
    }
    const tope = state.config.topeAntojos;
    const porcentajeAntojos = tope > 0 ? clamp((totals.antojosQuincena / tope) * 100, 0, 100) : 0;
    const colorBarra = totals.antojosQuincena <= tope * 0.6 ? 'bg-emerald-500' :
        totals.antojosQuincena <= tope ? 'bg-amber-400' : 'bg-rose-500';
    return (_jsxs("div", { className: "min-h-screen bg-slate-950 text-slate-100", children: [_jsxs("div", { className: "relative z-10 mx-auto max-w-3xl px-4 pb-36 pt-5", children: [_jsxs("header", { className: "mb-5 flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("p", { className: "text-xs uppercase tracking-widest text-slate-400", children: "PWA Offline" }), _jsx("h1", { className: "text-2xl font-bold text-white", children: "Control de Gastos" }), _jsx("p", { className: "text-sm text-slate-400", children: "Todo en soles (S/) - Guardado en tu celular" })] }), _jsxs("div", { className: "rounded-xl bg-slate-900/40 backdrop-blur-[6px] px-3 py-2 text-right ring-1 ring-white/10", children: [_jsx("p", { className: "text-[10px] uppercase tracking-wider text-slate-400", children: "Saldo libre" }), _jsx("p", { className: `text-lg font-bold ${totals.saldoDisponible >= 0 ? 'text-emerald-400' : 'text-rose-400'}`, children: formatSoles(totals.saldoDisponible) })] })] }), _jsxs("div", { className: tabDir === 'right' ? 'page-enter-right' : 'page-enter-left', children: [tab === 'dashboard' && (_jsxs("main", { className: "space-y-4", children: [_jsxs("section", { className: "rounded-2xl bg-slate-900/40 backdrop-blur-[6px] p-5 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.25)]", children: [_jsx("p", { className: "text-sm text-slate-300", children: "Saldo Libre Disponible" }), _jsx("p", { className: `mt-1 text-4xl font-extrabold ${totals.saldoDisponible >= 0 ? 'text-emerald-400' : 'text-rose-400'}`, children: formatSoles(totals.saldoDisponible) }), _jsxs("p", { className: "mt-2 text-xs text-slate-400", children: ["Ingresos ", formatSoles(totals.totalIngresos), " - Ahorro ", formatSoles(totals.totalAhorro), " - Gastos ", formatSoles(totals.totalGastos), " + Saldo inicial ", formatSoles(state.config.saldoInicial)] })] }), _jsxs("section", { className: "rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]", children: [_jsxs("div", { className: "mb-2 flex items-end justify-between gap-3", children: [_jsxs("div", { children: [_jsx("p", { className: "text-sm font-medium text-slate-200", children: "Tope para Antojos (quincena)" }), _jsxs("p", { className: "text-xs text-slate-400", children: ["Usado: ", formatSoles(totals.antojosQuincena), " / ", formatSoles(tope)] })] }), _jsxs("p", { className: `text-sm font-semibold ${totals.antojosQuincena > tope ? 'text-rose-400' : totals.antojosQuincena > tope * 0.6 ? 'text-amber-300' : 'text-emerald-400'}`, children: [tope > 0 ? Math.round((totals.antojosQuincena / tope) * 100) : 0, "%"] })] }), _jsx("div", { className: "h-3 w-full overflow-hidden rounded-full bg-slate-800", children: _jsx("div", { className: `h-full ${colorBarra} transition-all duration-500`, style: { width: `${porcentajeAntojos}%` } }) }), tope > 0 && totals.antojosQuincena > tope && (_jsx("p", { className: "mt-2 text-xs text-rose-400", children: "Te pasaste del tope de antojos. Mejor pausa las compras peque\u00F1as." })), tope > 0 && totals.antojosQuincena <= tope && totals.antojosQuincena > tope * 0.6 && (_jsx("p", { className: "mt-2 text-xs text-amber-300", children: "Ojo: ya usaste m\u00E1s de la mitad del tope." })), tope === 0 && (_jsx("p", { className: "mt-2 text-xs text-slate-400", children: "Configura un tope en Ajustes para controlar tus antojos." }))] }), _jsxs("section", { className: "grid grid-cols-2 gap-3", children: [_jsxs("div", { className: "rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]", children: [_jsx("p", { className: "text-xs text-slate-400", children: "Saldo Ahorrado" }), _jsx("p", { className: "mt-1 text-2xl font-bold text-emerald-400", children: formatSoles(totals.saldoAhorrado) }), _jsx("p", { className: "mt-1 text-[11px] text-slate-500", children: "En tus metas" })] }), _jsxs("div", { className: "rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]", children: [_jsx("p", { className: "text-xs text-slate-400", children: "Pendiente de Deuda" }), _jsx("p", { className: "mt-1 text-2xl font-bold text-rose-400", children: formatSoles(totals.deudaPendiente) }), _jsxs("p", { className: "mt-1 text-[11px] text-slate-500", children: ["De ", formatSoles(state.config.deudaTotal)] })] })] }), _jsxs("section", { className: "rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]", children: [_jsx("div", { className: "mb-3 flex items-center justify-between gap-3", children: _jsxs("div", { children: [_jsx("p", { className: "text-sm font-medium text-slate-200", children: "Flujo de gastos" }), _jsx("p", { className: "text-xs text-slate-400", children: "C\u00F3mo se mueven tus gastos en el tiempo" })] }) }), (() => {
                                                const gastos = state.movimientos
                                                    .filter((m) => m.tipo === 'gasto')
                                                    .slice()
                                                    .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());
                                                if (gastos.length === 0) {
                                                    return (_jsxs("div", { className: "rounded-xl bg-slate-950/35 p-5 text-center ring-1 ring-white/10", children: [_jsx("p", { className: "text-sm text-slate-300", children: "A\u00FAn no hay gastos para mostrar." }), _jsx("p", { className: "mt-1 text-xs text-slate-500", children: "Registra un gasto y ver\u00E1s aqu\u00ED su flujo." })] }));
                                                }
                                                let acumulado = 0;
                                                const data = gastos.map((g) => {
                                                    acumulado += g.monto;
                                                    const d = new Date(g.fecha);
                                                    const label = isNaN(d.getTime())
                                                        ? 'Gasto'
                                                        : d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
                                                    return { label, value: acumulado };
                                                });
                                                return (_jsx("div", { className: "flex justify-center overflow-x-auto", children: _jsx(ActivityRibbon, { label: "Flujo de gastos", unit: "S/", data: data, color: "#fb7185", width: Math.min(720, Math.max(320, data.length * 72)), height: 130, strokeWidth: 2.25, rounded: true, showGrid: true, showDelta: true, showRange: true, formatValue: (v) => v.toFixed(2) }) }));
                                            })()] }), _jsxs("section", { className: "grid gap-4 md:grid-cols-2", children: [_jsxs("div", { className: "rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]", children: [_jsx("h2", { className: "mb-3 text-lg font-semibold text-white", children: "+ Registrar Ingreso" }), _jsxs("div", { className: "space-y-3", children: [_jsxs("label", { className: "block", children: [_jsx("span", { className: "mb-1 block text-xs text-slate-400", children: "Monto (S/)" }), _jsx("input", { type: "number", min: "0", step: "0.01", value: ingresoMonto, onChange: (e) => { setIngresoMonto(e.target.value); if (!ingresoTouched)
                                                                            setIngresoTouched(true); }, className: "w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70", placeholder: "Ej. 150" })] }), _jsxs("label", { className: "block", children: [_jsx("span", { className: "mb-1 block text-xs text-slate-400", children: "Concepto" }), _jsx("input", { type: "text", value: ingresoConcepto, onChange: (e) => setIngresoConcepto(e.target.value), className: "w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70", placeholder: "Ej. Quincena Cinestar" })] }), _jsxs("label", { className: "block", children: [_jsxs("span", { className: "mb-1 block text-xs text-slate-400", children: ["Separar para ahorro (sugerido ", state.config.porcentajeAhorroDefault, "%: ", formatSoles(ahorroSugerido), ")"] }), _jsx("input", { type: "number", min: "0", step: "0.01", value: ingresoAhorro, onChange: (e) => setIngresoAhorro(e.target.value), className: "w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70", placeholder: ahorroSugerido.toFixed(2) })] }), _jsxs("label", { className: "block", children: [_jsx("span", { className: "mb-1 block text-xs text-slate-400", children: "Meta de ahorro" }), _jsx("select", { value: ingresoMeta, onChange: (e) => setIngresoMeta(e.target.value), className: "w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70", children: state.metas.map((m) => (_jsx("option", { value: m.id, children: m.nombre }, m.id))) })] }), _jsxs("div", { className: "rounded-xl bg-slate-950/30 p-2 text-xs text-slate-300 ring-1 ring-white/10", children: ["Se guardar\u00E1: ", _jsx("span", { className: "text-emerald-400", children: formatSoles(Math.max(0, (Number.isFinite(ahorroEfectivo) ? ahorroEfectivo : 0))) }), " a ahorro y", ' ', _jsx("span", { className: "text-white", children: formatSoles(Math.max(0, (Number.isFinite(ingresoMontoNum) ? ingresoMontoNum : 0) - (Number.isFinite(ahorroEfectivo) ? ahorroEfectivo : 0))) }), " libre."] }), _jsx("button", { onClick: addIngreso, className: "w-full rounded-xl bg-emerald-600 px-4 py-2.5 font-semibold text-white hover:bg-emerald-500 active:scale-[0.99]", children: "Guardar ingreso" })] })] }), _jsxs("div", { className: "rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]", children: [_jsx("h2", { className: "mb-3 text-lg font-semibold text-white", children: "- Registrar Gasto" }), _jsxs("div", { className: "space-y-3", children: [_jsxs("label", { className: "block", children: [_jsx("span", { className: "mb-1 block text-xs text-slate-400", children: "Monto (S/)" }), _jsx("input", { type: "number", min: "0", step: "0.01", value: gastoMonto, onChange: (e) => setGastoMonto(e.target.value), className: "w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70", placeholder: "Ej. 12.50" })] }), _jsxs("div", { children: [_jsx("span", { className: "mb-2 block text-xs text-slate-400", children: "Categor\u00EDa (toca una)" }), _jsx("div", { className: "grid grid-cols-2 gap-2", children: CATEGORIAS.map((cat) => (_jsx("button", { onClick: () => setGastoCategoria(cat), className: `rounded-xl px-3 py-2 text-sm font-medium ring-1 transition ${gastoCategoria === cat
                                                                                ? 'bg-indigo-600 text-white ring-indigo-500'
                                                                                : 'bg-slate-950/30 text-slate-200 ring-white/10 hover:bg-white/10'}`, children: cat }, cat))) })] }), _jsxs("label", { className: "block", children: [_jsx("span", { className: "mb-1 block text-xs text-slate-400", children: "Nota (opcional)" }), _jsx("input", { type: "text", value: gastoNota, onChange: (e) => setGastoNota(e.target.value), className: "w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70", placeholder: "Ej. gaseosa" })] }), gastoCategoria === 'Pago de Deuda' && (_jsx("p", { className: "rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-200 ring-1 ring-amber-500/30", children: "Este gasto se descontar\u00E1 autom\u00E1ticamente de tu deuda pendiente." })), _jsx("button", { onClick: addGasto, className: "w-full rounded-xl bg-rose-600 px-4 py-2.5 font-semibold text-white hover:bg-rose-500 active:scale-[0.99]", children: "Guardar gasto" })] })] })] })] })), tab === 'metas' && (_jsxs("main", { className: "space-y-4", children: [_jsxs("section", { className: "rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]", children: [_jsx("h2", { className: "mb-1 text-lg font-semibold text-white", children: "Metas de ahorro" }), _jsx("p", { className: "mb-4 text-sm text-slate-400", children: "El ahorro se suma cuando registras un ingreso y eliges una meta." }), _jsx("div", { className: "space-y-4", children: state.metas.map((meta) => {
                                                    const progreso = meta.objetivo > 0 ? clamp((meta.ahorrado / meta.objetivo) * 100, 0, 100) : 0;
                                                    return (_jsxs("div", { className: "rounded-xl bg-slate-950/35 p-4 ring-1 ring-white/10", children: [_jsxs("div", { className: "mb-2 flex items-center justify-between gap-3", children: [_jsxs("div", { children: [_jsx("p", { className: "font-medium text-white", children: meta.nombre }), _jsxs("p", { className: "text-xs text-slate-400", children: [formatSoles(meta.ahorrado), " de ", formatSoles(meta.objetivo)] })] }), _jsxs("span", { className: "text-sm font-semibold text-emerald-400", children: [Math.round(progreso), "%"] })] }), _jsx("div", { className: "h-3 w-full overflow-hidden rounded-full bg-slate-800", children: _jsx("div", { className: "h-full bg-emerald-500 transition-all", style: { width: `${progreso}%` } }) }), _jsxs("label", { className: "mt-3 block", children: [_jsx("span", { className: "mb-1 block text-xs text-slate-400", children: "Objetivo (S/)" }), _jsx("input", { type: "number", min: "1", step: "1", value: meta.objetivo, onChange: (e) => updateMetaObjetivo(meta.id, Number(e.target.value)), className: "w-full rounded-xl bg-slate-900 px-3 py-2 text-white ring-1 ring-slate-700 outline-none focus:ring-indigo-500" })] })] }, meta.id));
                                                }) })] }), _jsxs("section", { className: "rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]", children: [_jsx("h2", { className: "mb-1 text-lg font-semibold text-white", children: "Deuda" }), _jsx("p", { className: "text-sm text-slate-400 mb-3", children: "Registra pagos como gasto en la categor\u00EDa \"Pago de Deuda\"." }), _jsxs("div", { className: "grid grid-cols-2 gap-3", children: [_jsxs("div", { className: "rounded-xl bg-slate-950/35 p-3 ring-1 ring-white/10", children: [_jsx("p", { className: "text-xs text-slate-400", children: "Deuda total" }), _jsx("p", { className: "text-xl font-bold text-white", children: formatSoles(state.config.deudaTotal) })] }), _jsxs("div", { className: "rounded-xl bg-slate-950/35 p-3 ring-1 ring-white/10", children: [_jsx("p", { className: "text-xs text-slate-400", children: "Pendiente" }), _jsx("p", { className: "text-xl font-bold text-rose-400", children: formatSoles(totals.deudaPendiente) })] })] }), _jsxs("div", { className: "mt-3", children: [_jsxs("div", { className: "mb-1 flex justify-between text-xs text-slate-400", children: [_jsxs("span", { children: ["Pagado: ", formatSoles(totals.deudaPagada)] }), _jsxs("span", { children: [state.config.deudaTotal > 0 ? Math.round((totals.deudaPagada / state.config.deudaTotal) * 100) : 0, "%"] })] }), _jsx("div", { className: "h-3 w-full overflow-hidden rounded-full bg-slate-800", children: _jsx("div", { className: "h-full bg-indigo-500", style: { width: `${state.config.deudaTotal > 0 ? clamp((totals.deudaPagada / state.config.deudaTotal) * 100, 0, 100) : 0}%` } }) })] })] })] })), tab === 'historial' && (_jsx("main", { className: "space-y-4", children: _jsxs("section", { className: "rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]", children: [_jsxs("div", { className: "mb-3 flex items-center justify-between", children: [_jsx("h2", { className: "text-lg font-semibold text-white", children: "Historial" }), _jsxs("span", { className: "text-xs text-slate-400", children: [state.movimientos.length, " movimientos"] })] }), state.movimientos.length === 0 ? (_jsxs("div", { className: "rounded-xl bg-slate-950/35 p-6 text-center ring-1 ring-white/10", children: [_jsx("p", { className: "text-slate-300", children: "A\u00FAn no hay movimientos." }), _jsx("p", { className: "mt-1 text-sm text-slate-500", children: "Registra un ingreso o un gasto para empezar." })] })) : (_jsx(AnimatedList, { items: state.movimientos.map((m) => ({
                                                id: m.id,
                                                title: m.tipo === 'ingreso' ? m.concepto : (m.categoria ?? 'Gasto'),
                                                description: formatDate(m.fecha) + (m.tipo === 'ingreso' && m.montoAhorrado ? ` • Ahorro: ${formatSoles(m.montoAhorrado)}` : '') + (m.tipo === 'gasto' && m.nota ? ` • ${m.nota}` : ''),
                                                meta: (m.tipo === 'ingreso' ? '+' : '-') + formatSoles(m.monto),
                                            })), theme: "dark", width: "100%", maxHeight: 420, radius: 14, gap: 10, stagger: 0.04, fadeSize: 36, frame: false, showGradients: true, displayScrollbar: false, selectOnHover: false, enableArrowNavigation: true, animateOnce: false, initialSelectedIndex: -1, renderItem: (_item, index) => {
                                                const m = state.movimientos[index];
                                                if (!m)
                                                    return null;
                                                const isIngreso = m.tipo === 'ingreso';
                                                return (_jsxs("div", { className: "flex w-full items-center justify-between gap-3", children: [_jsxs("div", { className: "min-w-0", children: [_jsxs("div", { className: "flex items-center gap-2", children: [_jsx("span", { className: `inline-flex h-7 w-7 flex-none items-center justify-center rounded-full text-xs font-bold ${isIngreso ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`, children: isIngreso ? '+' : '-' }), _jsx("p", { className: "truncate text-sm font-medium text-white", children: isIngreso ? m.concepto : (m.categoria ?? 'Gasto') })] }), _jsxs("p", { className: "mt-1 truncate text-[11px] text-slate-400 pl-9", children: [formatDate(m.fecha), isIngreso && m.montoAhorrado ? ` • Ahorro: ${formatSoles(m.montoAhorrado)}` : '', !isIngreso && m.nota ? ` • ${m.nota}` : ''] })] }), _jsxs("div", { className: "flex flex-none items-center gap-2", children: [_jsxs("span", { className: `text-sm font-semibold ${isIngreso ? 'text-emerald-400' : 'text-rose-400'}`, children: [isIngreso ? '+' : '-', formatSoles(m.monto)] }), _jsx("button", { onClick: (e) => { e.stopPropagation(); deleteMovimiento(m.id); }, className: "rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-rose-300", "aria-label": "Eliminar movimiento", title: "Eliminar", children: "Eliminar" })] })] }));
                                            } }))] }) })), tab === 'ajustes' && (_jsxs("main", { className: "space-y-4", children: [_jsxs("section", { className: "rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]", children: [_jsx("h2", { className: "mb-1 text-lg font-semibold text-white", children: "Ajustes" }), _jsx("p", { className: "mb-4 text-sm text-slate-400", children: "Configura tus valores reales. Se guardan autom\u00E1ticamente." }), _jsxs("div", { className: "space-y-3", children: [_jsxs("label", { className: "block", children: [_jsx("span", { className: "mb-1 block text-xs text-slate-400", children: "Saldo inicial actual (S/)" }), _jsx("input", { type: "number", step: "0.01", value: ajusteSaldoInicial, onChange: (e) => setAjusteSaldoInicial(e.target.value), className: "w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70", placeholder: String(state.config.saldoInicial) })] }), _jsxs("label", { className: "block", children: [_jsx("span", { className: "mb-1 block text-xs text-slate-400", children: "Tope de antojos por quincena (S/)" }), _jsx("input", { type: "number", step: "0.01", min: "0", value: ajusteTopeAntojos, onChange: (e) => setAjusteTopeAntojos(e.target.value), className: "w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70", placeholder: String(state.config.topeAntojos) })] }), _jsxs("label", { className: "block", children: [_jsx("span", { className: "mb-1 block text-xs text-slate-400", children: "Deuda total pendiente (S/)" }), _jsx("input", { type: "number", step: "0.01", min: "0", value: ajusteDeudaTotal, onChange: (e) => setAjusteDeudaTotal(e.target.value), className: "w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70", placeholder: String(state.config.deudaTotal) })] }), _jsx("button", { onClick: applyAjustes, className: "w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-500", children: "Guardar ajustes" })] })] }), _jsxs("section", { className: "rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]", children: [_jsx("h3", { className: "mb-2 font-semibold text-white", children: "Datos" }), _jsx("p", { className: "mb-3 text-sm text-slate-400", children: "Puedes exportar un respaldo o borrar todo para empezar de cero." }), _jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsx("button", { onClick: handleExport, className: "rounded-xl bg-slate-900/50 backdrop-blur-sm px-4 py-2 text-sm font-medium text-white ring-1 ring-white/10 hover:bg-slate-800/60", children: "Exportar JSON" }), _jsx("button", { onClick: handleReset, className: "rounded-xl bg-rose-600/20 px-4 py-2 text-sm font-medium text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-600/30", children: "Resetear todo" })] })] }), _jsxs("section", { className: "rounded-2xl bg-slate-900/35 backdrop-blur-[6px] p-4 text-xs text-slate-300 ring-1 ring-white/10", children: [_jsx("p", { className: "font-medium text-slate-300 mb-1", children: "C\u00F3mo funciona (r\u00E1pido)" }), _jsxs("ul", { className: "list-disc space-y-1 pl-4", children: [_jsx("li", { children: "El saldo libre = saldo inicial + ingresos - ahorro separado - gastos." }), _jsx("li", { children: "El ahorro se suma a la meta que elijas al registrar un ingreso." }), _jsx("li", { children: "Los gastos \"Pago de Deuda\" reducen la deuda pendiente autom\u00E1ticamente." }), _jsx("li", { children: "Todo se guarda en tu dispositivo (localStorage), sin internet." })] })] })] }))] }, tab)] }), _jsx("div", { className: "pointer-events-none fixed inset-x-0 bottom-0 z-40 h-28", style: { paddingBottom: 'max(0px, env(safe-area-inset-bottom))' }, children: _jsx("div", { className: "relative h-full w-full pointer-events-auto", children: _jsx(Dock, { items: [
                            { icon: _jsx(Home, { size: "1em", strokeWidth: 1.8 }), label: 'Inicio', active: tab === 'dashboard', onClick: () => goTab('dashboard') },
                            { icon: _jsx(Target, { size: "1em", strokeWidth: 1.8 }), label: 'Metas', active: tab === 'metas', onClick: () => goTab('metas') },
                            { icon: _jsx(History, { size: "1em", strokeWidth: 1.8 }), label: 'Historial', active: tab === 'historial', onClick: () => goTab('historial') },
                            { icon: _jsx(Settings, { size: "1em", strokeWidth: 1.8 }), label: 'Ajustes', active: tab === 'ajustes', onClick: () => goTab('ajustes') },
                        ], position: "bottom", theme: "dark", baseItemSize: 50, magnification: 72, panelHeight: 68, gap: 10, roundness: 0.5, bounce: true, autoHide: false, tiles: true, showLabels: true, showIndicators: true, showBadges: true, accentColor: "#818cf8", badgeColor: "#f43f5e" }) }) }), toast && (_jsx("div", { className: "fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2", children: _jsx("div", { className: `rounded-xl px-4 py-3 text-sm font-medium shadow-lg ring-1 ${toast.type === 'success' ? 'bg-emerald-600 text-white ring-emerald-400/30' :
                        toast.type === 'error' ? 'bg-rose-600 text-white ring-rose-400/30' :
                            'bg-slate-800 text-white ring-slate-600'}`, children: toast.message }) }))] }));
}
