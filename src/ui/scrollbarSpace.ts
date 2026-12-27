import { useLayoutEffect } from 'react';

// Cuánto lugar ocupa la barra de desplazamiento fina (`.sidebar-scroll` y `.help-scroll`), en `--scrollbar-space` (D863):
// 8 px en la compu y nada donde el sistema la dibuja encima (iPhone, iPad). Los márgenes de la derecha la descuentan, así
// los dos lados quedan iguales. Se mide porque no se puede preguntar con CSS: un navegador puede decir que sabe
// `scrollbar-gutter` y no reservar nada.

const PROPERTY = '--scrollbar-space';

/** Mide la barra con un elemento de prueba que tiene su mismo estilo y lo saca enseguida. */
export function measureScrollbarSpace(): void {
  const probe = document.createElement('div');
  probe.className = 'scrollbar-probe';
  document.body.append(probe);
  const width = probe.offsetWidth;
  const space = width - probe.clientWidth;
  probe.remove();
  // Sin diseño (una pestaña que todavía no se dibujó): queda lo de styles.css.
  if (width > 0) document.documentElement.style.setProperty(PROPERTY, `${space}px`);
}

let users = 0;

/** Antes de dibujar, y otra vez si cambia la ventana (el zoom o pasar a otra pantalla pueden cambiarla). */
export function useScrollbarSpace(): void {
  useLayoutEffect(() => {
    if (users++ === 0) window.addEventListener('resize', measureScrollbarSpace);
    measureScrollbarSpace();
    return () => {
      if (--users === 0) window.removeEventListener('resize', measureScrollbarSpace);
    };
  }, []);
}
