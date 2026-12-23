import { Component, createElement, lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { t } from '../i18n';
import { optionalImportPending } from '../lib/optionalImport';
import { confirmDraftLoss, getDraftRevision, hasDrafts, withdrawDraftLoss } from './commentsUi';
import { notify } from './notice';

// Partes de la app que se cargan aparte (roadmap B.4): el editor, el carrete y los diálogos. La primera
// pantalla (login, barra lateral, árbol) sale sin esperarlas. El service worker precachea también estos
// pedazos, así que sin red se abren igual desde la caché (ver Docs/Doc_Sincronizacion.md).
//
// Si un pedazo no se puede bajar es casi siempre porque se publicó una versión nueva: el service worker
// nuevo toma la pestaña abierta y borra los archivos de la versión vieja, que ya tampoco están en el
// servidor. Entonces se recarga una vez con un aviso, después de esperar a que lo escrito esté guardado en
// el dispositivo. No se recarga sola si queda algo sin guardar (o un comentario escrito sin mandar), si no
// hay red ni service worker, o si ya se recargó hace un momento: la parte muestra un aviso con "Reload" en
// su lugar y el resto de la app sigue andando. Volver a abrirla (o que vuelva la red) lo intenta de nuevo.

type FailReason = 'failed' | 'unsaved';

/** Una parte que no se pudo bajar. Solo este error lo atrapa `PartBoundary`: los demás siguen de largo. */
export class PartLoadError extends Error {
  /** `unsaved`: había una versión nueva pero quedaba algo sin guardar, así que no se recargó sola. */
  readonly reason: FailReason;
  constructor(cause: unknown, reason: FailReason = 'failed') {
    // Queda en inglés a propósito: es el mensaje técnico del error, no lo que se muestra (ver `failureText`).
    super(`A part of the app could not be loaded: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'PartLoadError';
    this.reason = reason;
  }
}

/** El aviso antes de recargar por una versión nueva. */
export function newVersionNotice(): string {
  return t('lazy.newVersion');
}

const RELOAD_KEY = 'shotdocs-part-reload';
/** Otra falla dentro de este tiempo después de recargar no vuelve a recargar (evita un bucle). */
const RELOAD_GUARD_MS = 60_000;

/** Los tiempos de la recarga (aparte para que las pruebas no esperen de verdad). */
export const reloadTimings = {
  /** Lo que se muestra el aviso antes de recargar; también cubre un título a medio escribir (300 ms). */
  noticeMs: 1500,
  /** Lo máximo que se espera a que lo escrito termine de guardarse; si no, no se recarga sola. */
  saveWaitMs: 8000,
  /** Si la página no se va en este tiempo, la persona eligió quedarse en el aviso del navegador. */
  pagehideMs: 2000,
};

export interface PendingWrites {
  /** Hay algo que todavía no llegó a IndexedDB. */
  unsaved: () => boolean;
  /** Espera las escrituras en curso. */
  flush: () => Promise<void>;
  /** Lo que frena exportar: lo mismo que `unsaved` sin las subidas de carpetas, cuyo contenido no va en lo exportado. */
  unsavedForExport?: () => boolean;
  /**
   * Por qué no se puede exportar ahora aunque todo esté guardado (una importación o un reemplazo en curso), ya como
   * texto para la persona; `null` si nada lo impide. Esperar el guardado no lo resuelve: se avisa en el acto.
   */
  exportBlocked?: () => string | null;
  /** Dueño montado y preparación del título, sólo para las salidas controladas. */
  owner?: object;
  current?: () => boolean;
  prepare?: () => Promise<void>;
  stamp?: () => unknown;
}

let pendingWrites: PendingWrites | null = null;
let hadOwner = false;

/** La app abierta avisa cómo saber si hay algo sin guardar (lo mismo que mira su `beforeunload`). */
export function watchPendingWrites(writes: PendingWrites): () => void {
  pendingWrites = writes;
  hadOwner ||= !!writes.owner;
  return () => {
    if (pendingWrites === writes) pendingWrites = null;
  };
}

/**
 * Por qué no se puede exportar ahora (ver `exportBlocked`), o `null`. Se sabe en el acto: quien necesita pedir un
 * selector en el mismo click lo mira antes, para no hacer elegir un destino y recién después decir que no se puede.
 */
export function exportBlockedNow(owner: object | null): string | null {
  return pendingWrites && pendingWrites.owner === owner ? (pendingWrites.exportBlocked?.() ?? null) : null;
}

let reloading: Promise<never> | null = null;

/** Recargar la página (aparte para las pruebas: jsdom no deja reemplazar `location.reload`). */
export const pageReload = { now: (): void => location.reload() };

/** El botón "Reload" de los avisos: un comentario sin mandar se pierde, así que pregunta antes. */
let manualAttempt = 0;
export function reloadByHand(): Promise<void> {
  const draftRevision = getDraftRevision();
  // Con un «sí», la pregunta del navegador al recargar no repite esta (`confirmDraftLoss`, commentsUi.ts).
  if (!confirmDraftLoss(t('lazy.draftQuestion'))) return Promise.resolve();
  const attempt = ++manualAttempt;
  return untilLeft(saveBeforeExit(pendingWrites?.owner ?? null, () => attempt === manualAttempt && getDraftRevision() === draftRevision, () => pageReload.now()));
}

/**
 * El «sí» a perder un comentario a medio escribir vale para la salida que se pidió. Si la salida no ocurre (no se pudo
 * guardar lo demás, o la página sigue acá un rato después), deja de valer: la próxima vuelve a preguntar.
 */
export async function untilLeft(exit: Promise<boolean>): Promise<void> {
  if (!(await exit) || !(await leavesWithin(reloadTimings.pagehideMs))) withdrawDraftLoss();
}

/**
 * Prepara una vez, espera sólo guardado local y ejecuta la salida sin otro await después del control final. Con
 * `forExport`, lo pendiente es lo que frena exportar (`unsavedForExport`), no todo lo que frena salir.
 *
 * La espera es para lo que se está guardando. Lo que esperar no arregla corta en el acto, sin gastar el plazo: que la
 * preparación (el título abierto) ya falló, o, al exportar, que hay una importación o un reemplazo en curso
 * (`exportBlocked`), que además se avisa con su causa en lugar del aviso general.
 */
export async function saveBeforeExit(owner: object | null, current: () => boolean, action: () => void, ready: () => boolean = () => true, forExport = false): Promise<boolean> {
  const writes = pendingWrites;
  let cause: string | null = null;
  try {
    if (!writes && !hadOwner && owner === null && current() && ready()) { action(); return true; }
    if (!writes || writes.owner !== owner || !current() || !writes.current?.()) throw new Error('Salida obsoleta');
    const blocked = () => (cause = forExport ? (writes.exportBlocked?.() ?? null) : null);
    if (blocked()) throw new Error('Exportación frenada');
    const stamp = writes.stamp?.();
    const pending = () => (forExport && writes.unsavedForExport ? writes.unsavedForExport() : writes.unsaved());
    const deadline = Date.now() + reloadTimings.saveWaitMs;
    let preparing = true;
    let failed = false;
    const preparation = (writes.prepare?.() ?? Promise.resolve()).then(
      () => { preparing = false; },
      () => { preparing = false; failed = true; },
    );
    const participant: PendingWrites = {
      unsaved: () => preparing || failed || pending() || !ready(),
      flush: async () => { await preparation; if (!failed) await writes.flush(); },
    };
    if (!(await waitForSaved(participant, deadline, () => failed || !!blocked())) || pendingWrites !== writes || !writes.current?.() ||
        !current() || writes.stamp?.() !== stamp || participant.unsaved() || blocked()) throw new Error('Guardado local pendiente');
    action();
    return true;
  } catch {
    if (current()) {
      const text = cause ?? t('leave.unsaved');
      if (writes?.owner) notify(text);
      else alert(text);
    }
    return false;
  }
}

function canReloadNow(): boolean {
  // Sin red y sin service worker, recargar dejaría la pantalla del navegador sin conexión en lugar de la app.
  const controlled = typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller;
  if (typeof navigator !== 'undefined' && navigator.onLine === false && !controlled) return false;
  try {
    return Date.now() - Number(sessionStorage.getItem(RELOAD_KEY) ?? 0) >= RELOAD_GUARD_MS;
  } catch {
    // Sin sessionStorage no hay cómo evitar un bucle de recargas: se deja el botón para hacerlo a mano.
    return false;
  }
}

function markReload(): void {
  try {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    // canReloadNow ya lo leyó; si ahora no se puede escribir, la próxima falla no recarga.
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Hay algo que todavía no llegó al dispositivo, o un comentario escrito sin mandar. */
export function hasUnsavedWork(): boolean {
  return !!pendingWrites?.unsaved() || hasDrafts();
}

/**
 * Espera a que lo escrito llegue al dispositivo. Devuelve si quedó todo guardado. `hopeless`: ya se sabe que no va a
 * quedar por más que se espere; corta ahí.
 */
export async function waitForSaved(writes = pendingWrites, deadline = Date.now() + reloadTimings.saveWaitMs, hopeless: () => boolean = () => false): Promise<boolean> {
  if (!writes) return true;
  for (;;) {
    const remaining = deadline - Date.now();
    if (remaining <= 0 || hopeless()) return false;
    await Promise.race([writes.flush().catch(() => undefined), sleep(Math.min(500, remaining))]);
    if (Date.now() >= deadline || hopeless()) return false;
    if (!writes.unsaved()) return true;
    await sleep(Math.min(100, deadline - Date.now()));
  }
}

/** Se resuelve con `true` si la página se va (`pagehide`) antes de `ms`. */
function leavesWithin(ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const onHide = () => {
      clearTimeout(timer);
      resolve(true);
    };
    const timer = setTimeout(() => {
      window.removeEventListener('pagehide', onHide);
      resolve(false);
    }, ms);
    window.addEventListener('pagehide', onHide, { once: true });
  });
}

/**
 * Recarga la app una sola vez con un aviso. Mientras la página se va, la promesa no termina (la parte
 * sigue con su esqueleto). Si no se puede recargar, si queda algo sin guardar o si la persona se queda en
 * el aviso del navegador, rechaza con `PartLoadError` y la parte muestra el aviso con "Reload".
 */
export function reloadForNewVersion(cause: unknown): Promise<never> {
  if (reloading) return reloading;
  if (!canReloadNow()) return Promise.reject(new PartLoadError(cause));
  // Un comentario escrito sin mandar no está en ningún lado: nunca se recarga solo encima de él.
  if (hasDrafts()) return Promise.reject(new PartLoadError(cause, 'unsaved'));
  const run = (async (): Promise<never> => {
    try {
      // Primero, en silencio, que lo escrito esté guardado: el aviso de recargar sale solo si de verdad se va a
      // recargar (si no, quedaría prometiendo una recarga que no pasa).
      if (!(await waitForSaved()) || hasDrafts()) throw new PartLoadError(cause, 'unsaved');
      notify(newVersionNotice());
      await sleep(reloadTimings.noticeMs);
      if (!(await waitForSaved()) || hasDrafts()) throw new PartLoadError(cause, 'unsaved');
      markReload();
      const leaving = leavesWithin(reloadTimings.pagehideMs);
      pageReload.now();
      if (await leaving) return await new Promise<never>(() => undefined);
      throw new PartLoadError(cause);
    } catch (err) {
      reloading = null;
      throw err instanceof PartLoadError ? err : new PartLoadError(err);
    }
  })();
  reloading = run;
  return run;
}

/**
 * Vite avisa con `vite:preloadError` cuando no puede bajar un archivo que necesita un `import()` (también
 * los de adentro del editor). Se trata igual: recargar una vez, con las mismas protecciones. El error sigue
 * su camino (la parte que lo pidió muestra su aviso si no se recarga). Menos el de un import opcional.
 */
export function listenForMissingFiles(): () => void {
  const onPreloadError = (e: Event) => {
    // Un import opcional (el decodificador de fotos HEIC, sin red y sin haberlo bajado nunca) no es una versión
    // nueva: quien lo pidió se arregla con el error, sin recargar (lib/optionalImport.ts).
    if (optionalImportPending()) return;
    void reloadForNewVersion((e as Event & { payload?: unknown }).payload ?? e).catch(() => undefined);
  };
  window.addEventListener('vite:preloadError', onPreloadError);
  return () => window.removeEventListener('vite:preloadError', onPreloadError);
}

/** Las partes que fallaron, para volver a intentar (ver `PartBoundary`). */
const failedParts = new Set<() => void>();

/** Las partes que no bajaron se vuelven a intentar la próxima vez que se muestren. */
function retryFailedParts(): void {
  for (const reset of [...failedParts]) reset();
  failedParts.clear();
}

export type LazyPart<P> = ComponentType<P> & {
  /** Empieza a bajarla sin mostrarla (sin avisos si falla: se vuelve a intentar al mostrarla). */
  preload: () => void;
};

/**
 * Un componente que se baja la primera vez que se muestra (o antes, con `preload`). Una vez bajado se
 * dibuja directo, sin pasar por `Suspense`. Va adentro de `<Part>`, que pone el esqueleto y el aviso.
 */
export function lazyPart<P extends object>(load: () => Promise<ComponentType<P>>): LazyPart<P> {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const start = () => {
    pending ??= load().then(
      (component) => (loaded = component),
      (err: unknown) => {
        pending = null;
        throw err;
      },
    );
    return pending;
  };
  // `lazy` guarda el error para siempre: para reintentar se arma uno nuevo. Se cambia solo desde
  // `retryFailedParts`, que corre al confirmar (nunca mientras React dibuja, que puede repetir un dibujo).
  const makeLazy = () =>
    lazy(async () => {
      try {
        return { default: await start() };
      } catch (err) {
        try {
          return await reloadForNewVersion(err);
        } catch (failure) {
          failedParts.add(() => (Lazy = makeLazy()));
          throw failure;
        }
      }
    });
  let Lazy = makeLazy();
  function Loaded(props: P) {
    return loaded ? createElement(loaded, props) : createElement(Lazy as unknown as ComponentType<P>, props);
  }
  Loaded.preload = () => void start().catch(() => undefined);
  return Loaded;
}

/** Cuando el navegador está libre, empieza a bajar estas partes (así ya están listas al abrir una página). */
export function preloadWhenIdle(...parts: { preload: () => void }[]): () => void {
  const run = () => parts.forEach((p) => p.preload());
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(run, { timeout: 3000 });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(run, 1500);
  return () => clearTimeout(id);
}

interface PartProps {
  /** Lo que se ve mientras baja. */
  fallback?: ReactNode;
  /**
   * Para un diálogo o algo que se abre encima (el carrete): el aviso sale como diálogo, con "Close" y
   * "Reload". Sin esto, el aviso ocupa el lugar de la parte (el cuerpo de la página, por ejemplo).
   */
  onClose?: () => void;
  children: ReactNode;
}

/** El lugar de una parte que se carga aparte: el esqueleto mientras baja y un aviso si no se pudo. */
export function Part({ fallback = null, onClose, children }: PartProps) {
  return (
    <PartBoundary onClose={onClose}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </PartBoundary>
  );
}

function failureText(error: PartLoadError): string {
  if (error.reason === 'unsaved') return t('lazy.unsaved');
  if (navigator.onLine === false) return t('lazy.offline');
  return t('lazy.failed');
}

class PartBoundary extends Component<{ onClose?: () => void; children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  componentDidMount() {
    window.addEventListener('online', this.retry);
  }

  componentWillUnmount() {
    window.removeEventListener('online', this.retry);
    // Cerrar el aviso y volver a abrir la parte lo intenta de nuevo.
    if (this.state.error instanceof PartLoadError) retryFailedParts();
  }

  /** Volvió la red: la parte que no bajó se intenta de nuevo. */
  retry = () => {
    if (!(this.state.error instanceof PartLoadError)) return;
    retryFailedParts();
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (error === null) return this.props.children;
    // Cualquier otro error sigue como antes de cargar aparte (esta caja solo explica lo que no bajó).
    if (!(error instanceof PartLoadError)) throw error;
    const { onClose } = this.props;
    if (onClose) {
      return (
        <div className="modal-backdrop" onClick={onClose}>
          <div
            className="modal part-error-dialog"
            role="alertdialog"
            aria-label={t('lazy.couldNotOpen')}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>{t('lazy.couldNotOpenTitle')}</h2>
            <p>{failureText(error)}</p>
            <div className="modal-actions">
              <button onClick={onClose}>{t('common.close')}</button>
              <button className="primary" onClick={reloadByHand}>
                {t('shell.lost.reload')}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="banner part-error" role="alert">
        <p>{failureText(error)}</p>
        <button className="link" onClick={reloadByHand}>
          {t('shell.lost.reload')}
        </button>
      </div>
    );
  }
}
