import { register } from '../index';
import type { Dict } from '../types';

// La página de práctica y la recorrida (Docs/Doc_Tutorial.md, secciones 3 y 4): se bajan aparte, con
// PracticeView.tsx y TourLayer.tsx. Los atajos van como `{nombre}` y salen del registro (shortcuts.ts).

export const tutorial = {
  // --- La página de práctica ---
  'practice.banner': {
    en: "Practice page: nothing you do here is saved or seen by anyone.",
    es: "Página de práctica: lo que hagas acá no se guarda ni lo ve nadie.",
  },
  'practice.startOver': { en: "Start over", es: "Empezar de nuevo" },
  'practice.exit': { en: "Exit", es: "Salir" },
  'practice.exitLong': { en: "Exit the practice page", es: "Salir de la práctica" },
  'practice.crumb': { en: "Practice", es: "Práctica" },
  'practice.noFiles': {
    en: "Files aren't uploaded on the practice page: try the sample photos.",
    es: "En la práctica no se suben archivos: probá con las fotos de ejemplo.",
  },

  // --- La recorrida ---
  'tour.label': { en: "Tour", es: "Recorrida" },
  // «Cap. 1/9 · Paso 2/7»: arriba del globito, y lo que dice el lector de pantalla con el título.
  'tour.where': { en: "Ch. {ch}/{chapters} · Step {n}/{total}", es: "Cap. {ch}/{chapters} · Paso {n}/{total}" },
  'tour.next': { en: "Next", es: "Siguiente" },
  'tour.back': { en: "Back", es: "Atrás" },
  'tour.finish': { en: "Finish", es: "Terminar" },
  'tour.skipChapter': { en: "Skip chapter", es: "Saltear capítulo" },
  'tour.exit': { en: "Exit tour", es: "Salir del recorrido" },
  'tour.exitAsk': {
    en: "Exit the tour? You can pick it up again from the help (?).",
    es: "¿Salís del recorrido? Lo retomás cuando quieras desde la ayuda (?).",
  },
  'tour.keepGoing': { en: "Keep going", es: "Seguir" },
  // Un paso de acción: lo que hay que hacer en la app (Next no lo hace), y cuando se hizo.
  'tour.doThis': { en: "Do this:", es: "Hacé esto:" },
  'tour.alreadyDone': { en: "Already done", es: "Ya está hecho" },
  // Antes de un capítulo se prepara lo que necesita del anterior (Skip chapter, o entrar por el medio).
  'tour.preparing': { en: "Getting this chapter ready…", es: "Preparando el capítulo…" },
  'tour.prepFailed': { en: "This chapter couldn't be prepared: {error}", es: "No se pudo preparar el capítulo: {error}" },
  'tour.tryAgain': { en: "Try again", es: "Probar de nuevo" },
  'tour.replay': {
    en: "You can take the tour again from the help (?).",
    es: "Podés volver a verla desde la ayuda (?).",
  },
  'tour.paused': { en: "Tour paused", es: "Recorrida en pausa" },
  'tour.continue': { en: "Continue", es: "Seguir" },
  'tour.resume': { en: "Continue the tour?", es: "¿Seguimos la recorrida?" },
  'tour.resumeAt': { en: "Ch. {ch} · {title}", es: "Cap. {ch} · {title}" },
  'tour.end': { en: "End", es: "Terminar" },
  'tour.invite': { en: "First time here? A two-minute tour", es: "¿Primera vez? Recorrida de 2 minutos" },
  'tour.start': { en: "Start", es: "Empezar" },
  'tour.notNow': { en: "Not now", es: "Ahora no" },
  // "Mostrame" de la ayuda (entrega 3): un solo paso, y vuelta a donde estaba la persona.
  'tour.showMe': { en: "Show me", es: "Mostrame" },
  'tour.done': { en: "Done", es: "Listo" },
  'tour.liveShowMe': { en: "Show me: {title}", es: "Mostrame: {title}" },

  // --- Los pasos (src/tutorial/steps.ts) ---
  'tour.hello.title': { en: "Hi!", es: "¡Hola!" },
  'tour.hello.text': {
    en: "This is a practice page: write, move and delete anything, nothing is saved and nobody else sees it. Here's the tour, two minutes.",
    es: "Esta es una página de práctica: podés escribir, mover y borrar lo que quieras, no se guarda ni lo ve nadie. Te muestro lo principal en dos minutos.",
  },
  'tour.pages.title': { en: "Your pages", es: "Tus páginas" },
  'tour.pages.text': {
    en: "Your project's pages live here, nested. Clicking a page shows its subpages by default. + creates one; drag to reorder.",
    es: "Acá están las páginas del proyecto, unas adentro de otras. De fábrica, un click en la página muestra sus subpáginas. Con + creás una; arrastrándolas las ordenás.",
  },
  'tour.projects.title': { en: "Projects", es: "Proyectos" },
  'tour.projects.text': {
    en: "A workspace has several projects. Switch or create one here; the Trash is here too. Each project has its color dot, and its ⋯ shares, exports or renames it. The field at the top searches every page of the open project ({search}).",
    es: "Un workspace tiene varios proyectos. Acá cambiás de proyecto o creás uno, y está la papelera. Cada proyecto tiene su punto de color, y su ⋯ lo comparte, lo exporta o lo renombra. El campo de arriba busca en todas las páginas del proyecto abierto ({search}).",
  },
  'tour.projects.textPhone': {
    en: "A workspace has several projects. Switch or create one here; the Trash is here too. Each project's ⋯ shares, exports or renames it. The field at the top searches every page of the open project.",
    es: "Un workspace tiene varios proyectos. Acá cambiás de proyecto o creás uno, y está la papelera. El ⋯ de cada proyecto lo comparte, lo exporta o lo renombra. El campo de arriba busca en todas las páginas del proyecto abierto.",
  },
  'tour.slash.title': { en: "The / menu", es: "El menú /" },
  'tour.slash.text': {
    en: "Type / on an empty line: headings, lists, tables, script, questions and images. Drag a block by its ⋮⋮ handle.",
    es: "Escribí / en un renglón vacío: títulos, listas, tablas, guion, preguntas y fotos. Con ⋮⋮, al costado, arrastrás un bloque.",
  },
  'tour.slash.turn': { en: "type **/** on the empty line and pick something", es: "escribí **/** en el renglón vacío y elegí algo" },
  'tour.photos.title': { en: "Images", es: "Fotos" },
  'tour.photos.text': {
    en: "Photos go in the line, like letters: you can write right next to them. One click selects one, another opens it full screen; its bar sets the size or arranges them in rows.",
    es: "Las fotos van en el renglón, como letras: podés escribir al lado. Un click elige una y otro la abre en grande; en su barra elegís el tamaño o las acomodás en filas.",
  },
  'tour.photos.textDrive': {
    en: "Photos go in the line, like letters: you can write right next to them. One click selects one, another opens it full screen; its bar sets the size or arranges them in rows. With Google Drive connected, drop any file (PDF, zip) to attach it.",
    es: "Las fotos van en el renglón, como letras: podés escribir al lado. Un click elige una y otro la abre en grande; en su barra elegís el tamaño o las acomodás en filas. Con Google Drive conectado, soltá cualquier archivo (PDF, zip) y queda como tarjeta.",
  },
  'tour.photos.textPhone': {
    en: "Photos go in the line, like letters. Tap one to see it full screen; back on the page, tap it again for its bar: size, or arrange them in rows.",
    es: "Las fotos van en el renglón, como letras. Tocá una para verla en grande; de vuelta en la página, tocala otra vez y aparece su barra: tamaño o acomodarlas en filas.",
  },
  'tour.comments.title': { en: "Comments and questions", es: "Comentarios y preguntas" },
  'tour.comments.text': {
    en: "Comment on any block ({comment}); all threads are here. Type @ to mention someone. A question, like the one above, can be answered by anyone who can comment.",
    es: "Comentá cualquier bloque ({comment}) y acá ves todos los hilos. Con @ mencionás a alguien. Una pregunta, como la del ejemplo, la puede contestar quien solo comenta.",
  },
  'tour.comments.textPhone': {
    en: "Comment on any block; all threads are here. Type @ to mention someone. A question, like the one above, can be answered by anyone who can comment.",
    es: "Comentá cualquier bloque y acá ves todos los hilos. Con @ mencionás a alguien. Una pregunta, como la del ejemplo, la puede contestar quien solo comenta.",
  },
  'tour.find.title': { en: "Find", es: "Buscar" },
  'tour.find.text': { en: "Find and replace in the page ({find}). In a project's pages, Page | Project takes what you typed to the whole project.", es: "Buscá y reemplazá en la página ({find}). En las páginas de un proyecto, Página | Proyecto lleva lo que escribiste a todo el proyecto." },
  // Solo lo usa "Mostrame" en el teléfono (la recorrida entera no tiene este paso ahí): sin atajo.
  'tour.find.textPhone': { en: "Find and replace in the page. In a project's pages, Page | Project takes what you typed to the whole project.", es: "Buscá y reemplazá en la página. En las páginas de un proyecto, Página | Proyecto lleva lo que escribiste a todo el proyecto." },
  'tour.pageMenu.title': { en: "The page", es: "La página" },
  'tour.pageMenu.text': {
    en: "Share, move, page size, Save as template and Export PDF ({print}).",
    es: "Compartir, mover, tamaño de hoja, Guardar como plantilla y Exportar PDF ({print}).",
  },
  'tour.pageMenu.textPhone': {
    en: "Share, move, page size, Save as template and Export PDF.",
    es: "Compartir, mover, tamaño de hoja, Guardar como plantilla y Exportar PDF.",
  },
  'tour.sync.title': { en: "Always saved", es: "Siempre guardado" },
  'tour.sync.text': {
    en: "Everything is saved on your device first and uploads by itself, even offline. This shows if anything is pending.",
    es: "Todo se guarda primero en tu dispositivo y se sube solo, también sin red. Acá ves si falta subir algo.",
  },
  'tour.help.title': { en: "Help", es: "Ayuda" },
  'tour.help.text': {
    en: "Everything is explained here, with every shortcut. You can replay this tour from here.",
    es: "Acá está todo explicado, con todos los atajos. Desde acá podés volver a ver esta recorrida.",
  },
} satisfies Dict;

// Se suma al diccionario cuando se carga la parte que lo usa (viaja con ella, no en la primera carga).
register(tutorial);
