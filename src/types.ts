export type CategoriaGasto = 'Antojos' | 'Gasolina' | 'Pago de Deuda' | 'Salidas/Otros';

export type TipoMovimiento = 'ingreso' | 'gasto';

export type MetaId = 'fondo-emergencia' | 'capital-negocio';

export interface Movimiento {
  id: string;
  tipo: TipoMovimiento;
  monto: number;
  concepto: string;
  categoria?: CategoriaGasto;
  nota?: string;
  fecha: string;
  montoAhorrado?: number;
  metaAsignada?: MetaId;
}

export interface Meta {
  id: MetaId;
  nombre: string;
  objetivo: number;
  ahorrado: number;
}

export interface Config {
  saldoInicial: number;
  topeAntojos: number;
  porcentajeAhorroDefault: number;
  deudaTotal: number;
}

export interface AppState {
  config: Config;
  metas: Meta[];
  movimientos: Movimiento[];
}

export const ESTADO_INICIAL: AppState = {
  config: {
    saldoInicial: 179.87,
    topeAntojos: 30,
    porcentajeAhorroDefault: 35,
    deudaTotal: 0,
  },
  metas: [
    { id: 'fondo-emergencia', nombre: 'Fondo de Emergencia', objetivo: 500, ahorrado: 0 },
    { id: 'capital-negocio', nombre: 'Capital para Negocio', objetivo: 500, ahorrado: 0 },
  ],
  movimientos: [],
};