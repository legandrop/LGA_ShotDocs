import { WORDMARK, WORDMARK_CAP_HEIGHT, WORDMARK_EM } from './brandWordmark';

// El dibujo del ícono no llena su PNG (public/icons/icon-192.png): ocupa 174 de 192 px de alto, desde el px 10.
const ICON_INK_HEIGHT = 174 / 192;
const ICON_INK_TOP = 10 / 192;
// Altura de las mayúsculas de la tipografía de la interfaz, en em (Inter 0,727; las de sistema, 0,70 a 0,72).
const SIGNATURE_CAP = 0.72;

// La marca del login: el ícono, la firma «LGA» arriba y el nombre «Shot Docs» en trazos abajo.
//
// La alineación es óptica, no métrica. El bloque de texto va de la punta de la firma a la línea de base del nombre.
// El ícono es un 8 % más alto que ese bloque (a igual alto se ve más chico que el texto) y tiene el centro un 3,5 %
// más abajo (el nombre pesa más que la firma, así que el centro de peso del bloque no es su centro geométrico).
// La firma y el nombre comparten borde izquierdo por la tinta: los trazos del nombre arrancan en x=0.
const LOGIN = { name: 30, signature: 9.5, air: 8, gap: 11, icon: 1.08, drop: 0.035 };

export function BrandLockup() {
  const v = LOGIN;
  const k = v.name / WORDMARK_EM;
  const nameCap = WORDMARK_CAP_HEIGHT * k;
  const sigCap = v.signature * SIGNATURE_CAP;
  const block = sigCap + v.air + nameCap;
  const ink = block * v.icon;
  const box = ink / ICON_INK_HEIGHT;
  const iconY = (block - ink) / 2 + block * v.drop - box * ICON_INK_TOP;
  const textX = box + v.gap;
  const width = textX + WORDMARK.width * k;
  // La caja queda simétrica respecto del centro del bloque de texto: quien la centre, centra el texto.
  const top = Math.min(0, iconY + box * ICON_INK_TOP);
  const bottom = Math.max(block, iconY + box * (ICON_INK_TOP + ICON_INK_HEIGHT));
  const half = Math.max(block / 2 - top, bottom - block / 2);
  return (
    <svg
      className="brand-lockup"
      role="img"
      aria-label="LGA Shot Docs"
      width={width}
      height={half * 2}
      viewBox={`0 ${block / 2 - half} ${width} ${half * 2}`}
    >
      <image href="/icons/icon-192.png" x={0} y={iconY} width={box} height={box} />
      <text className="brand-signature" x={textX} y={sigCap} fontSize={v.signature}>
        LGA
      </text>
      <path className="brand-wordmark" d={WORDMARK.d} transform={`translate(${textX} ${block}) scale(${k})`} />
    </svg>
  );
}
