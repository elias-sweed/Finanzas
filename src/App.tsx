import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import './index.css';
import Dock from './components/Dock';
import { Home, Target, History, Settings, BarChart3 } from 'lucide-react';
import ActivityRibbon from './components/ActivityRibbon';
import AnimatedList from './components/AnimatedList';
import Tranquiluxe from './components/Tranquiluxe';
import SwipeToast from './components/SwipeToast';
import MagicBento from './components/MagicBento';
import { parsePlinYapeText } from './usePlinYapePrefill';
import { SpinnerArc, TextShimmer, PulseRings, PercentBar } from './components/MicroEffects';
import ElectricBorder from './components/ElectricBorder';
import { AppState, CategoriaGasto, ESTADO_INICIAL, MetaId, Movimiento } from './types';
import { exportState, loadState, resetState, saveState } from './storage';
import { clamp, formatDate, formatSoles, todayISO, uid } from './utils';

type Tab = 'dashboard' | 'resumen' | 'metas' | 'historial' | 'ajustes';
const TAB_ORDER: Tab[] = ['dashboard', 'resumen', 'metas', 'historial', 'ajustes'];

type ToastData = { id: string; type: 'success' | 'error' | 'info'; message: string } | null;

const CATEGORIAS: CategoriaGasto[] = ['Antojos', 'Gasolina', 'Pago de Deuda', 'Salidas/Otros'];

function computeTotals(state: AppState) {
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
  const [state, setState] = useState<AppState>(() => loadState());
  const [tab, setTab] = useState<Tab>('dashboard');
  const [tabDir, setTabDir] = useState<'left' | 'right'>('right');
  const goTab = (next: Tab) => {
    if (next === tab) return;
    const curr = TAB_ORDER.indexOf(tab);
    const nxt = TAB_ORDER.indexOf(next);
    setTabDir(nxt >= curr ? 'right' : 'left');
    setTab(next);
  };
  const [toast, setToast] = useState<ToastData>(null);
  const pageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targets = Array.from(root.querySelectorAll('main > section, main > div, main > article'));
    if (reduce) {
      gsap.set(targets, { clearProps: 'all', opacity: 1, y: 0 });
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        targets,
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.05, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }, root);
    return () => ctx.revert();
  }, [tab]);

  // Biometría (gate local, sin login)
  const [unlocked, setUnlocked] = useState(() => { try { return localStorage.getItem('gastos_bio_test_skip') === '1'; } catch { return false; } });
  const [bioBusy, setBioBusy] = useState(false);
  const [bioError, setBioError] = useState<string | null>(null);
  const [bioReady, setBioReady] = useState<boolean>(() => !!localStorage.getItem('gastos_bio_cred_v1'));
  const [showSplash, setShowSplash] = useState(() => { try { return localStorage.getItem('gastos_bio_test_skip') !== '1'; } catch { return true; } });
  const [splashLoaded, setSplashLoaded] = useState(false);
  const [splashLeaving, setSplashLeaving] = useState(false);
  const splashTimerRef = useRef<number | null>(null);
  const splashStartedRef = useRef(false);

  const startSplashTimer = () => {
    setSplashLoaded(true);
    if (splashStartedRef.current) return;
    splashStartedRef.current = true;
    // Duración uniforme en todos los dispositivos: 3s + salida suave estilo iOS.
    splashTimerRef.current = window.setTimeout(() => {
      setSplashLeaving(true);
      window.setTimeout(() => setShowSplash(false), 650);
    }, 3000);
  };

  useEffect(() => {
    if (!showSplash) return;
    // Si la imagen ya está en caché, arrancar timer de inmediato.
    const img = document.querySelector('img.splash-logo') as HTMLImageElement | null;
    if (img?.complete) startSplashTimer();
    // Fallback: si la imagen no dispara onLoad/onError, no dejar splash pegado.
    const fallback = window.setTimeout(() => startSplashTimer(), 1200);
    return () => {
      window.clearTimeout(fallback);
      // No limpiar splashTimerRef aquí: en StrictMode el cleanup montado/desmontado
      // cancelaría el hide y el splash se quedaría pegado. El timer se auto-limpia al disparar.
    };
  }, [showSplash]);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [canInstall, setCanInstall] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as any);
      setCanInstall(true);
    };
    const onInstalled = () => {
      setCanInstall(false);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function installApp() {
    if (!deferredPrompt) {
      setBioError('Si no aparece el instalador automático, usa el menú del navegador: "Agregar a pantalla de inicio" / "Instalar app".');
      return;
    }
    try {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      setCanInstall(false);
    } catch {
      showToast('error', 'No se pudo iniciar la instalación.');
    }
  }

  function bufToB64(buf: ArrayBuffer) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin);
  }
  function b64ToBuf(b64: string) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  async function activateBiometric() {
    setBioError(null);
    if (!window.PublicKeyCredential || !navigator.credentials) {
      setBioError('Tu dispositivo/navegador no soporta biometría (WebAuthn).');
      return;
    }
    setBioBusy(true);
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const userId = crypto.getRandomValues(new Uint8Array(16));
      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'Control de Gastos' },
          user: { id: userId, name: 'usuario-local', displayName: 'Usuario local' },
          pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
          timeout: 60000,
          attestation: 'none',
        },
      })) as PublicKeyCredential | null;

      if (!cred) throw new Error('No se creó la credencial.');
      localStorage.setItem('gastos_bio_cred_v1', bufToB64(cred.rawId));
      setBioReady(true);
      setUnlocked(true);
      showToast('success', 'Biometría activada.');
    } catch (e: any) {
      if (e?.name === 'NotAllowedError') setBioError('Activación cancelada o no permitida.');
      else setBioError('No se pudo activar la biometría en este dispositivo.');
    } finally {
      setBioBusy(false);
    }
  }

  async function unlockWithBiometric() {
    setBioError(null);
    const stored = localStorage.getItem('gastos_bio_cred_v1');
    if (!stored) {
      setBioError('Primero activa la biometría.');
      return;
    }
    if (!window.PublicKeyCredential || !navigator.credentials) {
      setBioError('Tu dispositivo/navegador no soporta biometría (WebAuthn).');
      return;
    }
    setBioBusy(true);
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [{ id: b64ToBuf(stored), type: 'public-key', transports: ['internal'] }],
          userVerification: 'required',
          timeout: 60000,
        },
      });
      if (!assertion) throw new Error('Sin autenticación');
      setUnlocked(true);
    } catch (e: any) {
      if (e?.name === 'NotAllowedError') setBioError('No se pudo verificar la biometría.');
      else setBioError('No se pudo desbloquear. Intenta de nuevo.');
    } finally {
      setBioBusy(false);
    }
  }

  // Formularios
  const [ingresoMonto, setIngresoMonto] = useState('');
  const [ingresoConcepto, setIngresoConcepto] = useState('');
  const [ingresoAhorro, setIngresoAhorro] = useState<string>('');
  const [ingresoMeta, setIngresoMeta] = useState<MetaId>('fondo-emergencia');

  const [gastoMonto, setGastoMonto] = useState('');
  const [gastoCategoria, setGastoCategoria] = useState<CategoriaGasto>('Antojos');
  const [gastoNota, setGastoNota] = useState('');
  const [yapeOpen, setYapeOpen] = useState(false);
  const [yapeText, setYapeText] = useState('');
  const [yapeMonto, setYapeMonto] = useState('');
  const [yapeNota, setYapeNota] = useState('');

  // Ajustes
  const [ajusteSaldoInicial, setAjusteSaldoInicial] = useState('');
  const [ajusteTopeAntojos, setAjusteTopeAntojos] = useState('');
  const [ajusteDeudaTotal, setAjusteDeudaTotal] = useState('');

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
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

  function showToast(type: 'success' | 'error' | 'info', message: string) {
    setToast({ id: uid(), type, message });
  }

  function addIngreso() {
    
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

    const movimiento: Movimiento = {
      id: uid(),
      tipo: 'ingreso',
      monto,
      concepto,
      fecha: todayISO(),
      montoAhorrado: ahorro,
      metaAsignada: ahorro > 0 ? ingresoMeta : undefined,
    };

    setState((prev) => {
      const metas = prev.metas.map((m) =>
        m.id === ingresoMeta ? { ...m, ahorrado: m.ahorrado + ahorro } : m
      );
      return { ...prev, metas, movimientos: [movimiento, ...prev.movimientos] };
    });

    setIngresoMonto('');
    setIngresoConcepto('');
    setIngresoAhorro('');
    setIngresoMeta('fondo-emergencia');
    
    showToast('success', 'Ingreso registrado.');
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

    const movimiento: Movimiento = {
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

  function deleteMovimiento(id: string) {
    const target = state.movimientos.find((m) => m.id === id);
    if (!target) return;

    // Confirmación simple
    const ok = window.confirm('¿Eliminar este movimiento? Esta acción no se puede deshacer.');
    if (!ok) return;

    setState((prev) => {
      let metas = prev.metas;
      // Si era ingreso con ahorro, revertir el ahorro de la meta
      if (target.tipo === 'ingreso' && target.montoAhorrado && target.metaAsignada) {
        metas = prev.metas.map((m) =>
          m.id === target.metaAsignada
            ? { ...m, ahorrado: Math.max(0, m.ahorrado - (target.montoAhorrado ?? 0)) }
            : m
        );
      }
      return { ...prev, metas, movimientos: prev.movimientos.filter((m) => m.id !== id) };
    });
    showToast('info', 'Movimiento eliminado.');
  }

  function updateMetaObjetivo(id: MetaId, objetivo: number) {
    if (!Number.isFinite(objetivo) || objetivo <= 0) return;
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
    if (!ok) return;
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
  const colorBarra =
    totals.antojosQuincena <= tope * 0.6 ? 'bg-emerald-500' :
    totals.antojosQuincena <= tope ? 'bg-amber-400' : 'bg-rose-500';

  if (!unlocked) {
    return (
      <div className="min-h-screen text-slate-100 relative overflow-x-hidden">
      {showSplash && (
        <div className={`fixed inset-0 z-[120] flex items-center justify-center bg-[#12090d] splash-overlay ${splashLeaving ? 'splash-leaving' : ''}`} aria-label="Cargando">
          <div className={`splash-construct relative flex items-center justify-center px-8 ${splashLoaded ? 'splash-play' : ''}`}>
            <div className="splash-glow absolute h-[min(86vw,390px)] w-[min(86vw,390px)] rounded-full" />
            <div className="splash-ring absolute h-[min(78vw,350px)] w-[min(78vw,350px)] rounded-[2rem]" />
            <div className="splash-ring splash-ring-delay absolute h-[min(78vw,350px)] w-[min(78vw,350px)] rounded-[2rem]" />
            <img
              src="/assets/splash_screen.png"
              alt="Control de Gastos"
              className="splash-logo relative w-[min(72vw,320px)] max-w-[320px] rounded-3xl shadow-[0_20px_80px_rgba(0,0,0,0.55)]"
              draggable={false}
              onLoad={startSplashTimer}
              onError={startSplashTimer}
            />
          </div>
        </div>
      )}
        <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
          <Tranquiluxe />
          <div className="absolute inset-0 bg-black/35" />
        </div>
        <div className="relative z-10 mx-auto flex min-h-screen max-w-md items-center px-4 py-10">
          <ElectricBorder
            color="#d4af37"
            glowColor="#f0c75e"
            speed={0.7}
            chaos={0.5}
            spread={0.5}
            strands={2}
            thickness={1.2}
            intensity={0.7}
            glow={0.55}
            arcs={1}
            flicker={0.35}
            borderRadius={24}
            className="w-full"
          >
          <div className="w-full rounded-3xl bg-slate-900/45 backdrop-blur-[8px] p-6 ring-1 ring-white/10 shadow-[0_10px_40px_rgba(0,0,0,0.35)]">
            <div className="flex flex-col items-center text-center">
              <img
                src="/assets/icon-192x192.svg"
                alt="Control de Gastos"
                className="h-20 w-20 rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.35)]"
                draggable={false}
              />
              <h1 className="mt-4 text-2xl font-bold text-white">Control de Gastos</h1>
              <p className="mt-1 text-sm text-slate-300">Entra con la biometría de tu equipo.</p>
            </div>

            <div className="mt-6 space-y-3">
              <div className="relative">
                {!bioBusy && <PulseRings />}
                <button
                  onClick={bioReady ? unlockWithBiometric : activateBiometric}
                  disabled={bioBusy}
                  className="relative w-full rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-400 active:scale-[0.99] disabled:opacity-80"
                >
                  <span className="inline-flex items-center justify-center gap-2">
                    {bioBusy && <SpinnerArc size={18} className="text-white" />}
                    {bioBusy ? <TextShimmer>Verificando…</TextShimmer> : (bioReady ? 'Entrar con biometría' : 'Activar biometría y entrar')}
                  </span>
                </button>
              </div>

              <button
                onClick={installApp}
                className="w-full rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold text-white ring-1 ring-white/15 hover:bg-white/15 active:scale-[0.99]"
              >
                {canInstall ? 'Instalar app' : 'Instalar app'}
              </button>
            </div>

            {bioError && <p className="mt-4 rounded-xl bg-rose-500/15 px-3 py-2 text-sm text-rose-200 ring-1 ring-rose-400/20">{bioError}</p>}

            <button
              onClick={() => { localStorage.setItem('gastos_bio_test_skip','1'); setUnlocked(true); }}
              className="mt-4 w-full text-center text-xs text-slate-400 underline underline-offset-2 hover:text-slate-200"
            >
              Continuar sin biometría en este dispositivo
            </button>
          </div>
          </ElectricBorder>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-slate-100 relative overflow-x-hidden">
      {showSplash && (
        <div className={`fixed inset-0 z-[120] flex items-center justify-center bg-[#12090d] splash-overlay ${splashLeaving ? 'splash-leaving' : ''}`} aria-label="Cargando">
          <div className={`splash-construct relative flex items-center justify-center px-8 ${splashLoaded ? 'splash-play' : ''}`}>
            <div className="splash-glow absolute h-[min(86vw,390px)] w-[min(86vw,390px)] rounded-full" />
            <div className="splash-ring absolute h-[min(78vw,350px)] w-[min(78vw,350px)] rounded-[2rem]" />
            <div className="splash-ring splash-ring-delay absolute h-[min(78vw,350px)] w-[min(78vw,350px)] rounded-[2rem]" />
            <img
              src="/assets/splash_screen.png"
              alt="Control de Gastos"
              className="splash-logo relative w-[min(72vw,320px)] max-w-[320px] rounded-3xl shadow-[0_20px_80px_rgba(0,0,0,0.55)]"
              draggable={false}
              onLoad={startSplashTimer}
              onError={startSplashTimer}
            />
          </div>
        </div>
      )}
      {/* Fondo animado */}
      <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
        <Tranquiluxe />
        <div className="absolute inset-0 bg-black/25" />
      </div>
      <div className="relative z-10 mx-auto max-w-3xl px-4 pb-36 pt-5">
        <header className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-slate-400">PWA Offline</p>
            <h1 className="text-2xl font-bold text-white">Control de Gastos</h1>
            <p className="text-sm text-slate-400">Todo en soles (S/) - Guardado en tu celular</p>
          </div>
          <div className="rounded-xl bg-slate-900/40 backdrop-blur-[6px] px-3 py-2 text-right ring-1 ring-white/10">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Saldo libre</p>
            <p className={`text-lg font-bold ${totals.saldoDisponible >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {formatSoles(totals.saldoDisponible)}
            </p>
          </div>
        </header>

        {/* Contenido con transición suave (GSAP) */}
        <div key={tab} ref={pageRef}>
        {tab === 'dashboard' && (
          <main className="space-y-4">
            {/* Saldo principal */}
            <section className="rounded-2xl bg-slate-900/40 backdrop-blur-[6px] p-5 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.25)]">
              <p className="text-sm text-slate-300">Saldo Libre Disponible</p>
              <p className={`mt-1 text-4xl font-extrabold ${totals.saldoDisponible >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {formatSoles(totals.saldoDisponible)}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Ingresos {formatSoles(totals.totalIngresos)} - Ahorro {formatSoles(totals.totalAhorro)} - Gastos {formatSoles(totals.totalGastos)} + Saldo inicial {formatSoles(state.config.saldoInicial)}
              </p>
            </section>

            {/* Barra de tope antojos */}
            <section className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
              <div className="mb-2 flex items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-200">Tope para Antojos (quincena)</p>
                  <p className="text-xs text-slate-400">
                    Usado: {formatSoles(totals.antojosQuincena)} / {formatSoles(tope)}
                  </p>
                </div>
                <p className={`text-sm font-semibold ${totals.antojosQuincena > tope ? 'text-rose-400' : totals.antojosQuincena > tope * 0.6 ? 'text-amber-300' : 'text-emerald-400'}`}>
                  {tope > 0 ? Math.round((totals.antojosQuincena / tope) * 100) : 0}%
                </p>
              </div>
              <PercentBar value={porcentajeAntojos} max={100} colorClass={colorBarra} trackClass="bg-slate-800" heightClass="h-3" />
              {tope > 0 && totals.antojosQuincena > tope && (
                <p className="mt-2 text-xs text-rose-400">Te pasaste del tope de antojos. Mejor pausa las compras pequeñas.</p>
              )}
              {tope > 0 && totals.antojosQuincena <= tope && totals.antojosQuincena > tope * 0.6 && (
                <p className="mt-2 text-xs text-amber-300">Ojo: ya usaste más de la mitad del tope.</p>
              )}
              {tope === 0 && (
                <p className="mt-2 text-xs text-slate-400">Configura un tope en Ajustes para controlar tus antojos.</p>
              )}
            </section>

            {/* Tarjetas resumen */}
            <section className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
                <p className="text-xs text-slate-400">Saldo Ahorrado</p>
                <p className="mt-1 text-2xl font-bold text-emerald-400">{formatSoles(totals.saldoAhorrado)}</p>
                <p className="mt-1 text-[11px] text-slate-500">En tus metas</p>
              </div>
              <div className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
                <p className="text-xs text-slate-400">Pendiente de Deuda</p>
                <p className="mt-1 text-2xl font-bold text-rose-400">{formatSoles(totals.deudaPendiente)}</p>
                <p className="mt-1 text-[11px] text-slate-500">De {formatSoles(state.config.deudaTotal)}</p>
              </div>
            </section>

            {/* Registro rápido */}
            <section className="grid gap-4 md:grid-cols-2">
              {/* Gasto */}
              <div className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
                <h2 className="mb-3 text-lg font-semibold text-white">- Registrar Gasto</h2>
                <div className="space-y-3">
                                    <div>
                    <span className="mb-1 block text-xs text-slate-400">Rápidos</span>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { label: 'S/ 10 Gasolina', monto: '10', categoria: 'Gasolina' as CategoriaGasto },
                        { label: 'S/ 5 Antojos', monto: '5', categoria: 'Antojos' as CategoriaGasto },
                        { label: 'S/ 20 Gasolina', monto: '20', categoria: 'Gasolina' as CategoriaGasto },
                      ].map((q) => (
                        <button
                          key={q.label}
                          type="button"
                          onClick={() => { setGastoMonto(q.monto); setGastoCategoria(q.categoria); }}
                          className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] text-slate-200 ring-1 ring-white/10 hover:bg-white/15"
                        >
                          {q.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setYapeOpen((v) => !v);
                          setYapeText('');
                          setYapeMonto('');
                          setYapeNota('');
                        }}
                        className="rounded-lg bg-indigo-500/15 px-2.5 py-1.5 text-[11px] text-indigo-200 ring-1 ring-indigo-400/20 hover:bg-indigo-500/25"
                      >
                        {yapeOpen ? 'Cerrar Yape/Plin' : 'Pegar Yape/Plin'}
                      </button>
                    </div>

                    {yapeOpen && (
                      <div className="mt-2 rounded-xl bg-slate-950/35 p-3 ring-1 ring-white/10 space-y-2">
                        <p className="text-[11px] text-slate-300">Pega el texto de Yape/Plin. Revisa el preview y confirma antes de aplicar.</p>
                        <textarea
                          value={yapeText}
                          onChange={(e) => {
                            const t = e.target.value;
                            setYapeText(t);
                            const p = parsePlinYapeText(t);
                            setYapeMonto(p?.monto ? String(p.monto) : '');
                            setYapeNota(p?.nota ?? '');
                          }}
                          placeholder={"Ej.\nYape\nPagaste S/ 12.50\n19/12/2026 10:45 pm"}
                          className="w-full min-h-[72px] rounded-lg bg-slate-950/40 px-3 py-2 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <label className="block">
                            <span className="mb-1 block text-[11px] text-slate-400">Monto detectado (S/)</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={yapeMonto}
                              onChange={(e) => setYapeMonto(e.target.value)}
                              className="w-full rounded-lg bg-slate-950/40 px-2 py-1.5 text-xs text-white ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[11px] text-slate-400">Nota detectada</span>
                            <input
                              type="text"
                              value={yapeNota}
                              onChange={(e) => setYapeNota(e.target.value)}
                              className="w-full rounded-lg bg-slate-950/40 px-2 py-1.5 text-xs text-white ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                            />
                          </label>
                        </div>
                        {gastoNota.trim() && yapeNota.trim() && gastoNota.trim() !== yapeNota.trim() && (
                          <p className="text-[11px] text-amber-300">Ya hay una nota escrita. Al aplicar, se reemplazará por la nota del preview (puedes editarla antes).</p>
                        )}
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (yapeMonto.trim()) setGastoMonto(yapeMonto);
                              if (yapeNota.trim()) setGastoNota(yapeNota);
                              setYapeOpen(false);
                              showToast('info', 'Datos sugeridos aplicados. Revisa y confirma antes de guardar.');
                            }}
                            className="rounded-lg bg-indigo-500 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-400"
                          >
                            Aplicar al formulario
                          </button>
                          <button
                            type="button"
                            onClick={() => { setYapeOpen(false); setYapeText(''); setYapeMonto(''); setYapeNota(''); }}
                            className="rounded-lg bg-white/10 px-3 py-1.5 text-[11px] text-slate-200 ring-1 ring-white/10 hover:bg-white/15"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

<label className="block">
                    <span className="mb-1 block text-xs text-slate-400">Monto (S/)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={gastoMonto}
                      onChange={(e) => setGastoMonto(e.target.value)}
                      className="w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                      placeholder="Ej. 12.50"
                    />
                  </label>
                  <div>
                    <span className="mb-2 block text-xs text-slate-400">Categoría (toca una)</span>
                    <div className="grid grid-cols-2 gap-2">
                      {CATEGORIAS.map((cat) => (
                        <button
                          key={cat}
                          onClick={() => setGastoCategoria(cat)}
                          className={`rounded-xl px-3 py-2 text-sm font-medium ring-1 transition ${
                            gastoCategoria === cat
                              ? 'bg-indigo-600 text-white ring-indigo-500'
                              : 'bg-slate-950/30 text-slate-200 ring-white/10 hover:bg-white/10'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block">
                    <span className="mb-1 block text-xs text-slate-400">Nota (opcional)</span>
                    <input
                      type="text"
                      value={gastoNota}
                      onChange={(e) => setGastoNota(e.target.value)}
                      className="w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                      placeholder="Ej. gaseosa"
                    />
                  </label>
                  {gastoCategoria === 'Pago de Deuda' && (
                    <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-200 ring-1 ring-amber-500/30">
                      Este gasto se descontará automáticamente de tu deuda pendiente.
                    </p>
                  )}
                  <button
                    onClick={addGasto}
                    className="w-full rounded-xl bg-rose-600 px-4 py-2.5 font-semibold text-white hover:bg-rose-500 active:scale-[0.99]"
                  >
                    Guardar gasto
                  </button>
                </div>
              </div>

              {/* Ingreso */}
              <div id="registro-ingreso" className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
                <h2 className="mb-3 text-lg font-semibold text-white">+ Registrar Ingreso</h2>
                <div className="space-y-3">
                  <label className="block">
                    <span className="mb-1 block text-xs text-slate-400">Monto (S/)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={ingresoMonto}
                      onChange={(e) => setIngresoMonto(e.target.value)}
                      className="w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                      placeholder="Ej. 150"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs text-slate-400">Concepto</span>
                    <input
                      type="text"
                      value={ingresoConcepto}
                      onChange={(e) => setIngresoConcepto(e.target.value)}
                      className="w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                      placeholder="Ej. Quincena Cinestar"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs text-slate-400">
                      Separar para ahorro (sugerido {state.config.porcentajeAhorroDefault}%: {formatSoles(ahorroSugerido)})
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={ingresoAhorro}
                      onChange={(e) => setIngresoAhorro(e.target.value)}
                      className="w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                      placeholder={ahorroSugerido.toFixed(2)}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs text-slate-400">Meta de ahorro</span>
                    <select
                      value={ingresoMeta}
                      onChange={(e) => setIngresoMeta(e.target.value as MetaId)}
                      className="w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                    >
                      {state.metas.map((m) => (
                        <option key={m.id} value={m.id}>{m.nombre}</option>
                      ))}
                    </select>
                  </label>
                  <div className="rounded-xl bg-slate-950/30 p-2 text-xs text-slate-300 ring-1 ring-white/10">
                    Se guardará: <span className="text-emerald-400">{formatSoles(Math.max(0, (Number.isFinite(ahorroEfectivo) ? ahorroEfectivo : 0)))}</span> a ahorro y{' '}
                    <span className="text-white">{formatSoles(Math.max(0, (Number.isFinite(ingresoMontoNum) ? ingresoMontoNum : 0) - (Number.isFinite(ahorroEfectivo) ? ahorroEfectivo : 0)))}</span> libre.
                  </div>
                  <button
                    onClick={addIngreso}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 font-semibold text-white hover:bg-emerald-500 active:scale-[0.99]"
                  >
                    Guardar ingreso
                  </button>
                </div>
              </div>
            </section>
          </main>
        )}

        {tab === 'metas' && (
          <main className="space-y-4">
            <section className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
              <h2 className="mb-1 text-lg font-semibold text-white">Metas de ahorro</h2>
              <p className="mb-4 text-sm text-slate-400">El ahorro se suma cuando registras un ingreso y eliges una meta.</p>
              <div className="space-y-4">
                {state.metas.map((meta) => {
                  const progreso = meta.objetivo > 0 ? clamp((meta.ahorrado / meta.objetivo) * 100, 0, 100) : 0;
                  return (
                    <div key={meta.id} className="rounded-xl bg-slate-950/35 p-4 ring-1 ring-white/10">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-medium text-white">{meta.nombre}</p>
                          <p className="text-xs text-slate-400">{formatSoles(meta.ahorrado)} de {formatSoles(meta.objetivo)}</p>
                        </div>
                        <span className="text-sm font-semibold text-emerald-400">{Math.round(progreso)}%</span>
                      </div>
                      <PercentBar value={progreso} max={100} colorClass="bg-emerald-500" trackClass="bg-slate-800" heightClass="h-3" />
                      <label className="mt-3 block">
                        <span className="mb-1 block text-xs text-slate-400">Objetivo (S/)</span>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={meta.objetivo}
                          onChange={(e) => updateMetaObjetivo(meta.id, Number(e.target.value))}
                          className="w-full rounded-xl bg-slate-900 px-3 py-2 text-white ring-1 ring-slate-700 outline-none focus:ring-indigo-500"
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
              <h2 className="mb-1 text-lg font-semibold text-white">Deuda</h2>
              <p className="text-sm text-slate-400 mb-3">Registra pagos como gasto en la categoría "Pago de Deuda".</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-950/35 p-3 ring-1 ring-white/10">
                  <p className="text-xs text-slate-400">Deuda total</p>
                  <p className="text-xl font-bold text-white">{formatSoles(state.config.deudaTotal)}</p>
                </div>
                <div className="rounded-xl bg-slate-950/35 p-3 ring-1 ring-white/10">
                  <p className="text-xs text-slate-400">Pendiente</p>
                  <p className="text-xl font-bold text-rose-400">{formatSoles(totals.deudaPendiente)}</p>
                </div>
              </div>
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-xs text-slate-400">
                  <span>Pagado: {formatSoles(totals.deudaPagada)}</span>
                  <span>{state.config.deudaTotal > 0 ? Math.round((totals.deudaPagada / state.config.deudaTotal) * 100) : 0}%</span>
                </div>
                <PercentBar value={totals.deudaPagada} max={state.config.deudaTotal || 1} colorClass="bg-indigo-500" trackClass="bg-slate-800" heightClass="h-3" />
              </div>
            </section>

          </main>
        )}

        {tab === 'historial' && (
          <main className="space-y-4">
            <section className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">Historial</h2>
                <span className="text-xs text-slate-400">{state.movimientos.length} movimientos</span>
              </div>

              {state.movimientos.length === 0 ? (
                <div className="rounded-xl bg-slate-950/35 p-6 text-center ring-1 ring-white/10">
                  <p className="text-slate-300">Aún no hay movimientos.</p>
                  <p className="mt-1 text-sm text-slate-500">Registra un ingreso o un gasto para empezar.</p>
                </div>
              ) : (
                <AnimatedList
                  items={state.movimientos.map((m) => ({
                    id: m.id,
                    title: m.tipo === 'ingreso' ? m.concepto : (m.categoria ?? 'Gasto'),
                    description: formatDate(m.fecha) + (m.tipo === 'ingreso' && m.montoAhorrado ? ` • Ahorro: ${formatSoles(m.montoAhorrado)}` : '') + (m.tipo === 'gasto' && m.nota ? ` • ${m.nota}` : ''),
                    meta: (m.tipo === 'ingreso' ? '+' : '-') + formatSoles(m.monto),
                  }))}
                  theme="dark"
                  width="100%"
                  maxHeight={420}
                  radius={14}
                  gap={10}
                  stagger={0.04}
                  fadeSize={36}
                  frame={false}
                  showGradients
                  displayScrollbar={false}
                  selectOnHover={false}
                  enableArrowNavigation
                  animateOnce={false}
                  initialSelectedIndex={-1}
                  renderItem={(_item, index) => {
                    const m = state.movimientos[index];
                    if (!m) return null;
                    const isIngreso = m.tipo === 'ingreso';
                    return (
                      <div className="flex w-full items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex h-7 w-7 flex-none items-center justify-center rounded-full text-xs font-bold ${isIngreso ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                              {isIngreso ? '+' : '-'}
                            </span>
                            <p className="truncate text-sm font-medium text-white">
                              {isIngreso ? m.concepto : (m.categoria ?? 'Gasto')}
                            </p>
                          </div>
                          <p className="mt-1 truncate text-[11px] text-slate-400 pl-9">
                            {formatDate(m.fecha)}
                            {isIngreso && m.montoAhorrado ? ` • Ahorro: ${formatSoles(m.montoAhorrado)}` : ''}
                            {!isIngreso && m.nota ? ` • ${m.nota}` : ''}
                          </p>
                        </div>
                        <div className="flex flex-none items-center gap-2">
                          <span className={`text-sm font-semibold ${isIngreso ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {isIngreso ? '+' : '-'}{formatSoles(m.monto)}
                          </span>
                          <button
                            onClick={(e) => { e.stopPropagation(); deleteMovimiento(m.id); }}
                            className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                            aria-label="Eliminar movimiento"
                            title="Eliminar"
                          >
                            Eliminar
                          </button>
                        </div>
                      </div>
                    );
                  }}
                />
              )}

            </section>
          </main>
        )}

        {tab === 'resumen' && (
          <main className="space-y-4">
            <section className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
              <h2 className="text-lg font-semibold text-white">Resumen</h2>
              <p className="text-sm text-slate-400">Mira tus gráficos y el flujo de gastos sin saturar el inicio.</p>
            </section>

            {/* Flujo de gastos */}
            <section className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-200">Flujo de gastos</p>
                  <p className="text-xs text-slate-400">Cómo se mueven tus gastos en el tiempo</p>
                </div>
              </div>
              {(() => {
                const gastos = state.movimientos
                  .filter((m) => m.tipo === 'gasto')
                  .slice()
                  .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());
                if (gastos.length === 0) {
                  return (
                    <div className="rounded-xl bg-slate-950/35 p-5 text-center ring-1 ring-white/10">
                      <p className="text-sm text-slate-300">Aún no hay gastos para mostrar.</p>
                      <p className="mt-1 text-xs text-slate-500">Registra un gasto y verás aquí su flujo.</p>
                    </div>
                  );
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
                return (
                  <div className="flex justify-center overflow-x-auto">
                    <ActivityRibbon
                      label="Flujo de gastos"
                      unit="S/"
                      data={data}
                      color="#fb7185"
                      width={Math.min(720, Math.max(320, data.length * 72))}
                      height={130}
                      strokeWidth={2.25}
                      rounded
                      showGrid
                      showDelta
                      showRange
                      formatValue={(v) => v.toFixed(2)}
                    />
                  </div>
                );
              })()}
            </section>

            {/* Resumen visual */}
            <section className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
              <div className="mb-3">
                <p className="text-sm font-medium text-slate-200">Resumen visual</p>
                <p className="text-xs text-slate-400">Gráficos simples para entender tu dinero de un vistazo</p>
              </div>
              {(() => {
                const cats = [
                  { key: 'Antojos', color: '#fb7185' },
                  { key: 'Gasolina', color: '#fbbf24' },
                  { key: 'Pago de Deuda', color: '#60a5fa' },
                  { key: 'Salidas/Otros', color: '#a78bfa' },
                ] as const;
                const catTotals = cats.map(c => ({
                  ...c,
                  total: state.movimientos.filter(m => m.tipo === 'gasto' && m.categoria === c.key).reduce((a,m)=>a+m.monto,0),
                }));
                const maxCat = Math.max(1, ...catTotals.map(c => c.total));
                const totalGastosCat = catTotals.reduce((a,c)=>a+c.total,0);

                const balanceItems = [
                  { label: 'Ingresos', value: totals.totalIngresos, color: '#34d399' },
                  { label: 'Ahorro', value: totals.totalAhorro, color: '#818cf8' },
                  { label: 'Gastos', value: totals.totalGastos, color: '#fb7185' },
                ];
                const maxBal = Math.max(1, ...balanceItems.map(i=>i.value));

                const metasItems = state.metas.map((m, idx) => ({
                  nombre: m.nombre,
                  actual: m.ahorrado,
                  objetivo: m.objetivo || 1,
                  color: idx === 0 ? '#34d399' : '#60a5fa',
                }));

                const deudaPct = state.config.deudaTotal > 0 ? Math.max(0, Math.min(100, ((state.config.deudaTotal - totals.deudaPendiente) / state.config.deudaTotal) * 100)) : 0;

                const cardBase = 'h-full flex flex-col';

                return (
                  <MagicBento
                    columns={2}
                    rowHeight={210}
                    gap={12}
                    radius={18}
                    theme="dark"
                    glowColor="#818cf8"
                    enableBorderGlow
                    enableSpotlight
                    spotlightRadius={220}
                    clickEffect
                    enableStars={false}
                    particleCount={0}
                    enableTilt={false}
                    enableMagnetism={false}
                    textAutoHide={false}
                    intro
                    items={[
                      {
                        label: 'Categorías',
                        title: 'Gastos por categoría',
                        description: totalGastosCat > 0 ? `Total: ${formatSoles(totalGastosCat)}` : 'Sin gastos registrados',
                        content: (
                          <div className={cardBase}>
                            <p className="text-[12px] font-medium text-slate-300 mb-2">Gastos por categoría</p>
                            <div className="flex-1 flex items-end gap-2 min-h-[90px]">
                              {catTotals.map(c => (
                                <div key={c.key} className="flex-1 flex flex-col items-center gap-1">
                                  <span className="text-[10px] text-slate-400 tabular-nums">{c.total > 0 ? formatSoles(c.total) : '—'}</span>
                                  <div className="w-full rounded-t-md transition-all duration-500" style={{ height: `${Math.max(6, (c.total / maxCat) * 100)}%`, background: c.total > 0 ? c.color : 'rgba(255,255,255,0.08)' }} />
                                </div>
                              ))}
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-1">
                              {catTotals.map(c => (
                                <div key={c.key} className="flex items-center gap-1.5 min-w-0">
                                  <span className="h-2 w-2 rounded-full flex-none" style={{ background: c.color }} />
                                  <span className="text-[10px] text-slate-400 truncate">{c.key}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ),
                      },
                      {
                        label: 'Balance',
                        title: 'Ingresos vs gastos',
                        description: 'Comparación rápida',
                        content: (
                          <div className={cardBase}>
                            <p className="text-[12px] font-medium text-slate-300 mb-2">Ingresos vs gastos</p>
                            <div className="flex-1 flex flex-col justify-center gap-3">
                              {balanceItems.map(item => (
                                <div key={item.label}>
                                  <div className="flex items-center justify-between text-[11px] mb-1">
                                    <span className="flex items-center gap-1.5 text-slate-300"><span className="h-2 w-2 rounded-full" style={{background:item.color}} />{item.label}</span>
                                    <span className="text-slate-200 tabular-nums">{formatSoles(item.value)}</span>
                                  </div>
                                  <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(item.value / maxBal) * 100}%`, background: item.color }} />
                                  </div>
                                </div>
                              ))}
                            </div>
                            <p className="mt-3 text-[10px] text-slate-400">Saldo libre: <span className="text-slate-200 font-medium">{formatSoles(totals.saldoDisponible)}</span></p>
                          </div>
                        ),
                      },
                      {
                        label: 'Metas',
                        title: 'Ahorro por meta',
                        description: 'Tu progreso real',
                        content: (
                          <div className={cardBase}>
                            <p className="text-[12px] font-medium text-slate-300 mb-2">Ahorro por meta</p>
                            <div className="flex-1 flex flex-col justify-center gap-3">
                              {metasItems.map(m => {
                                const pct = Math.max(0, Math.min(100, (m.actual / m.objetivo) * 100));
                                return (
                                  <div key={m.nombre}>
                                    <div className="flex items-center justify-between text-[11px] mb-1 gap-2">
                                      <span className="flex items-center gap-1.5 text-slate-300 min-w-0"><span className="h-2 w-2 rounded-full flex-none" style={{background:m.color}} /><span className="truncate">{m.nombre}</span></span>
                                      <span className="text-slate-200 tabular-nums flex-none">{pct.toFixed(0)}%</span>
                                    </div>
                                    <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: m.color }} />
                                    </div>
                                    <p className="mt-1 text-[10px] text-slate-500">{formatSoles(m.actual)} / {formatSoles(m.objetivo)}</p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ),
                      },
                      {
                        label: 'Deuda',
                        title: 'Pago de deuda',
                        description: totals.deudaPendiente <= 0 ? 'Deuda pagada' : 'Pendiente por pagar',
                        content: (
                          <div className={cardBase}>
                            <p className="text-[12px] font-medium text-slate-300 mb-2">Pago de deuda</p>
                            <div className="flex-1 flex flex-col justify-center">
                              <div className="flex items-center justify-between text-[11px] mb-2">
                                <span className="text-slate-300">Pagado</span>
                                <span className="text-slate-200 tabular-nums">{deudaPct.toFixed(0)}%</span>
                              </div>
                              <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${deudaPct}%`, background: '#60a5fa' }} />
                              </div>
                              <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                                <div className="rounded-lg bg-white/5 p-2 ring-1 ring-white/10">
                                  <p className="text-slate-400">Pagado</p>
                                  <p className="text-slate-100 font-medium">{formatSoles(Math.max(0, state.config.deudaTotal - totals.deudaPendiente))}</p>
                                </div>
                                <div className="rounded-lg bg-white/5 p-2 ring-1 ring-white/10">
                                  <p className="text-slate-400">Pendiente</p>
                                  <p className="text-rose-300 font-medium">{formatSoles(totals.deudaPendiente)}</p>
                                </div>
                              </div>
                              <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-400">
                                <span className="h-2 w-2 rounded-full bg-sky-400" /> Pagado
                                <span className="h-2 w-2 rounded-full bg-white/20 ml-2" /> Falta
                              </div>
                            </div>
                          </div>
                        ),
                      },
                    ]}
                  />
                );
              })()}
            </section>
          </main>
        )}

        {tab === 'ajustes' && (
          <main className="space-y-4">
            <section className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
              <h2 className="mb-1 text-lg font-semibold text-white">Ajustes</h2>
              <p className="mb-4 text-sm text-slate-400">Configura tus valores reales. Se guardan automáticamente.</p>

              <div className="space-y-3">
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">Saldo inicial actual (S/)</span>
                  <input
                    type="number"
                    step="0.01"
                    value={ajusteSaldoInicial}
                    onChange={(e) => setAjusteSaldoInicial(e.target.value)}
                    className="w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                    placeholder={String(state.config.saldoInicial)}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">Tope de antojos por quincena (S/)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={ajusteTopeAntojos}
                    onChange={(e) => setAjusteTopeAntojos(e.target.value)}
                    className="w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                    placeholder={String(state.config.topeAntojos)}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">Deuda total pendiente (S/)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={ajusteDeudaTotal}
                    onChange={(e) => setAjusteDeudaTotal(e.target.value)}
                    className="w-full rounded-xl bg-slate-950/35 px-3 py-2 text-white placeholder:text-slate-400 ring-1 ring-white/10 outline-none focus:ring-indigo-400/70"
                    placeholder={String(state.config.deudaTotal)}
                  />
                </label>
                <button
                  onClick={applyAjustes}
                  className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-500"
                >
                  Guardar ajustes
                </button>
              </div>
            </section>

            <section className="rounded-2xl bg-slate-900/45 backdrop-blur-[6px] p-4 ring-1 ring-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
              <h3 className="mb-2 font-semibold text-white">Datos</h3>
              <p className="mb-3 text-sm text-slate-400">Puedes exportar un respaldo o borrar todo para empezar de cero.</p>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={handleExport} className="rounded-xl bg-slate-900/50 backdrop-blur-sm px-4 py-2 text-sm font-medium text-white ring-1 ring-white/10 hover:bg-slate-800/60">
                  Exportar JSON
                </button>
                <button onClick={handleReset} className="rounded-xl bg-rose-600/20 px-4 py-2 text-sm font-medium text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-600/30">
                  Resetear todo
                </button>
              </div>
            </section>

            <section className="rounded-2xl bg-slate-900/35 backdrop-blur-[6px] p-4 text-xs text-slate-300 ring-1 ring-white/10">
              <p className="font-medium text-slate-300 mb-1">Cómo funciona (rápido)</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>El saldo libre = saldo inicial + ingresos - ahorro separado - gastos.</li>
                <li>El ahorro se suma a la meta que elijas al registrar un ingreso.</li>
                <li>Los gastos "Pago de Deuda" reducen la deuda pendiente automáticamente.</li>
                <li>Todo se guarda en tu dispositivo (localStorage), sin internet.</li>
              </ul>
            </section>
          </main>
        )}
        </div>
      </div>

      {/* Dock navbar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 h-28" style={{ paddingBottom: 'max(0px, env(safe-area-inset-bottom))' }}>
        <div className="relative h-full w-full pointer-events-auto">
          <Dock
            items={[
              { icon: <Home size="1em" strokeWidth={1.8} />, label: 'Inicio', active: tab === 'dashboard', onClick: () => goTab('dashboard') },
              { icon: <BarChart3 size="1em" strokeWidth={1.8} />, label: 'Resumen', active: tab === 'resumen', onClick: () => goTab('resumen') },
              { icon: <Target size="1em" strokeWidth={1.8} />, label: 'Metas', active: tab === 'metas', onClick: () => goTab('metas') },
              { icon: <History size="1em" strokeWidth={1.8} />, label: 'Historial', active: tab === 'historial', onClick: () => goTab('historial') },
              { icon: <Settings size="1em" strokeWidth={1.8} />, label: 'Ajustes', active: tab === 'ajustes', onClick: () => goTab('ajustes') },
            ]}
            position="bottom"
            theme="dark"
            baseItemSize={50}
            magnification={72}
            panelHeight={68}
            gap={10}
            roundness={0.5}
            bounce
            autoHide={false}
            tiles
            showLabels
            showIndicators
            showBadges
            accentColor="#818cf8"
            badgeColor="#f43f5e"
          />
        </div>
      </div>

            {/* Toast */}
      <SwipeToast
        open={!!toast}
        onClose={() => setToast(null)}
        title={toast?.message ?? ''}
        description={toast?.type === 'success' ? 'Listo.' : toast?.type === 'error' ? 'Revisa e inténtalo de nuevo.' : 'Aviso.'}
        background={toast?.type === 'error' ? '#3f1116' : toast?.type === 'info' ? '#1e293b' : '#052e1f'}
        color="#f8fafc"
        fuseColor={toast?.type === 'error' ? '#fb7185' : toast?.type === 'info' ? '#818cf8' : '#34d399'}
        width={360}
        radius={14}
        slideMs={380}
        settleBounce={0.18}
        swipeDistance={40}
        duration={2400}
        fuse="bottom"
        pauseOnHover
        closeButton={false}
        className="!bottom-[calc(112px+env(safe-area-inset-bottom,0px))]"
      />
    </div>
  );
}
