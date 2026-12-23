import { register } from '../index';
import type { Dict } from '../types';

// Los diálogos de miembros y compartir (se cargan aparte).

export const teamDialogs = {
  'team.linkCopied': {
    en: "Link copied — send it by email or WhatsApp",
    es: "Link copiado: mandalo por correo o por WhatsApp",
  },
  'team.role': { en: "Role", es: "Rol" },
  'team.access': { en: "Access", es: "Acceso" },
  'team.inviting': { en: "Inviting…", es: "Invitando…" },
  'team.inviteAndCopy': { en: "Invite and copy link", es: "Invitar y copiar el link" },
  'team.copyManually': { en: "Copy this link and send it:", es: "Copiá este link y mandalo:" },
  'members.invite': { en: "Invite someone", es: "Invitar a alguien" },
  'members.giveAccess': { en: "Give access to “{name}”", es: "Darle acceso a “{name}”" },
  'members.inviteHint': {
    en: "The app copies an invitation link for you to send.",
    es: "La app copia un link de invitación para que lo mandes.",
  },
  'members.people': { en: "People in the workspace", es: "Personas del workspace" },
  'members.you': { en: "(you)", es: "(vos)" },
  'members.removedOn': { en: "Removed {date}", es: "Quitado el {date}" },
  'members.active': { en: "Active", es: "Activo" },
  'members.roleOf': { en: "Role of {email}", es: "Rol de {email}" },
  'members.remove': { en: "Remove", es: "Quitar" },
  'members.removeConfirm': {
    en: "Remove {email} from the workspace?\n\nThey lose access right away, on every device. Projects they shared with others move to an admin, and their private projects stay hidden. Nothing is deleted. Their app offers to keep any changes that were not uploaded yet.",
    es: "¿Quitar a {email} del workspace?\n\nPierde el acceso enseguida, en todos sus dispositivos. Los proyectos que compartió con otros pasan a un admin, y sus proyectos privados quedan ocultos. No se borra nada. Su app le ofrece guardar los cambios que todavía no subió.",
  },
  'members.invitations': { en: "Invitations not used yet", es: "Invitaciones sin usar" },
  'members.invitedBy': { en: "Invited by {email}", es: "Invitado por {email}" },
  'members.invited': { en: "Invited", es: "Invitado" },
  'members.until': { en: "until {date}", es: "hasta el {date}" },
  'members.revoke': { en: "Revoke", es: "Revocar" },
  'members.revokeConfirm': {
    en: "Revoke the invitation for {email}? They can no longer join with it; nothing else changes.",
    es: "¿Revocar la invitación de {email}? Ya no va a poder entrar con ella; nada más cambia.",
  },
  // *Share scenes* (Docs/Doc_Compartir_Escenas.md, B-1).
  // Decidir el pedido de una escena desde su link (Doc_Compartir_Escenas.md, B-2): la ventana de la campana.
  'requests.scene': { en: "Scene", es: "Escena" },
  'requests.scenePick': { en: "Pick a scene", es: "Elegí una escena" },
  'requests.sceneAsked': {
    en: "The link asked for “{scene}”, which isn't a scene of this project you can find. Pick the right one, or decline.",
    es: "El link pedía «{scene}», que no aparece como escena de este proyecto. Elegí la que corresponde, o rechazá el pedido.",
  },
  'requests.sceneLinkSaid': { en: "The link said “{project}”.", es: "El link decía «{project}»." },
  'requests.sceneByWord': {
    en: "The link said “{project}”, which only matches the first word of this project's name: it may mean another project. Pick the scene yourself, or decline.",
    es: "El link decía «{project}», que coincide solo con la primera palabra del nombre de este proyecto: puede ser otro proyecto. Elegí la escena vos, o rechazá el pedido.",
  },
  'requests.sceneConfirm': {
    en: "The link asked for “{asked}”, you're giving {given}. Give access?",
    es: "El link pedía «{asked}» y estás dando {given}. ¿Dar acceso?",
  },
  'requests.giveConfirm': { en: "Yes, give access", es: "Sí, dar acceso" },
  'requests.sceneInfo': {
    en: { one: "Scene · {count} page inside", other: "Scene · {count} pages inside" },
    es: { one: "Escena · {count} página adentro", other: "Escena · {count} páginas adentro" },
  },
  'requests.sceneScope': {
    en: "They'll see this scene and the pages inside it, never the locations, the shoot days or the other scenes.",
    es: "Va a ver esta escena y las páginas de adentro, nunca las locaciones, los días de rodaje ni las otras escenas.",
  },
  'requests.sceneNoScenes': {
    en: "This project has no scenes on this device yet. Decline, or try again when it has synced.",
    es: "Este proyecto todavía no tiene escenas en este dispositivo. Rechazá el pedido, o probá de nuevo cuando termine de sincronizar.",
  },
  'scenes.share.label': { en: "Share scenes", es: "Compartir escenas" },
  'scenes.share.title': { en: "Share scenes of “{name}”", es: "Compartir escenas de “{name}”" },
  'scenes.share.lead': {
    en: "Each vendor sees its scenes and the pages inside them, plus the pages related to those scenes, whole: their shoot days, plans, scoutings, tests, locations and sets. Never the other scenes.",
    es: "Cada vendor ve sus escenas y las páginas de adentro, más las páginas relacionadas con esas escenas, enteras: sus días de rodaje, planes, scoutings, pruebas, locaciones y decorados. Nunca las otras escenas.",
  },
  'scenes.share.limits': {
    en: "What is written in a shared scene is seen too: the text of a link to another page, and the emails of whoever commented. If you take a scene away, what they already downloaded can stay on their device.",
    es: "Lo que está escrito en una escena compartida también se ve: el texto de un link a otra página y los correos de quienes comentaron. Si le sacás una escena, lo que ya bajó puede quedar en su dispositivo.",
  },
  'scenes.share.cleanOff': {
    en: "Sharing scenes needs the workspace setting that keeps deleted text out of shared pages, and it isn't on yet. Until then, nothing can be saved here.",
    es: "Compartir escenas pide el ajuste del workspace que deja afuera de lo compartido lo que se borró, y todavía no está prendido. Hasta entonces, acá no se puede guardar nada.",
  },
  'scenes.share.vendors': { en: "Vendors", es: "Vendors" },
  'scenes.share.vendorsCount': { en: "VENDORS · {count}", es: "VENDORS · {count}" },
  'scenes.share.allVendors': { en: "All vendors", es: "Todos los vendors" },
  'scenes.share.allVendorsMeta': { en: "The whole split", es: "El reparto completo" },
  'scenes.share.overview': {
    en: "The whole split of the project. To assign scenes, pick a vendor on the left.",
    es: "El reparto completo del proyecto. Para asignar escenas, elegí un vendor a la izquierda.",
  },
  'scenes.share.overviewEmpty': {
    en: "No vendors yet. Create one with New vendor: give it a name and its scenes, and add its emails when you have them.",
    es: "Todavía no hay vendors. Creá uno con Nuevo vendor: ponele nombre y sus escenas, y cargale los correos cuando los tengas.",
  },
  'scenes.share.newVendor': { en: "New vendor", es: "Nuevo vendor" },
  'scenes.share.unnamed': { en: "No name", es: "Sin nombre" },
  'scenes.share.vendorName': { en: "Vendor name", es: "Nombre del vendor" },
  'scenes.share.vendorCode': { en: "Short code", es: "Código corto" },
  'scenes.share.vendorCodeTip': {
    en: "Up to 4 letters or numbers, on its chips. Empty: the first letters of the name",
    es: "Hasta 4 letras o números, en sus chips. Vacío: las primeras letras del nombre",
  },
  'scenes.share.vendorColor': { en: "Vendor color", es: "Color del vendor" },
  'scenes.share.deleteVendor': { en: "Delete vendor", es: "Borrar vendor" },
  'scenes.share.deleteTip': {
    en: "Its emails stop seeing its scenes when you save",
    es: "Sus correos dejan de ver sus escenas al guardar",
  },
  'scenes.share.confirmDelete': {
    en: "Delete {name}? When you save, its emails stop seeing its scenes.",
    es: "¿Borrar {name}? Al guardar, sus correos dejan de ver sus escenas.",
  },
  'scenes.share.sceneCount': {
    en: { one: "{count} scene", other: "{count} scenes" },
    es: { one: "{count} escena", other: "{count} escenas" },
  },
  'scenes.share.emailCount': {
    en: { one: "{count} email", other: "{count} emails" },
    es: { one: "{count} correo", other: "{count} correos" },
  },
  'scenes.share.noEmailShort': { en: "no email", es: "sin correo" },
  'scenes.share.addEmail': { en: "Add email and press Enter", es: "Agregar correo y Enter" },
  'scenes.share.emailJoined': { en: "in", es: "adentro" },
  'scenes.share.emailInvited': { en: "invited", es: "invitado" },
  'scenes.share.emailExpired': { en: "invitation expired", es: "invitación vencida" },
  'scenes.share.emailNew': { en: "invited on save", es: "se invita al guardar" },
  'scenes.share.emailRemoved': { en: "removed on save", es: "se saca al guardar" },
  'scenes.share.reinvite': { en: "Invite again", es: "Volver a invitar" },
  'scenes.share.removeEmail': { en: "Remove {email}", es: "Sacar {email}" },
  'scenes.share.undoRemove': { en: "Keep {email}", es: "Dejar {email}" },
  'scenes.share.emailInvalid': { en: "That email doesn't look valid.", es: "Ese correo no parece válido." },
  'scenes.share.emailHere': { en: "It's already in this vendor.", es: "Ya está en este vendor." },
  'scenes.share.emailOther': {
    en: "It's already in {name}. An email goes in one vendor per project: remove it there first.",
    es: "Ya está en {name}. Un correo va en un solo vendor por proyecto: sacalo de ahí primero.",
  },
  'scenes.share.noEmail': {
    en: "No email yet. What you assign is only planning: nobody sees anything until you add an email.",
    es: "Sin correo todavía. Lo que le asignes es solo planificación: nadie ve nada hasta que le cargues un correo.",
  },
  'scenes.share.related': {
    en: {
      one: "Also sees {count} related page (shoot days, plans, scoutings, tests, locations and sets of these scenes)",
      other: "Also sees {count} related pages (shoot days, plans, scoutings, tests, locations and sets of these scenes)",
    },
    es: {
      one: "También ve {count} página relacionada (días de rodaje, planes, scoutings, pruebas, locaciones y decorados de estas escenas)",
      other: "También ve {count} páginas relacionadas (días de rodaje, planes, scoutings, pruebas, locaciones y decorados de estas escenas)",
    },
  },
  'scenes.share.search': { en: "Search number, scene, location, set or vendor", es: "Buscar número, escena, locación, decorado o vendor" },
  'scenes.share.anyLocation': { en: "All locations", es: "Todas las locaciones" },
  'scenes.share.anySet': { en: "All sets", es: "Todos los decorados" },
  'scenes.share.selectShown': { en: "Select shown", es: "Marcar las visibles" },
  'scenes.share.views': { en: "Show", es: "Mostrar" },
  'scenes.share.viewAll': { en: "All", es: "Todas" },
  'scenes.share.viewMine': { en: "Of {name}", es: "De {name}" },
  'scenes.share.viewNone': { en: "No vendor", es: "Sin vendor" },
  'scenes.share.viewMulti': { en: "2+ vendors", es: "Con 2+ vendors" },
  'scenes.share.viewBlocked': { en: "Can't be shared", es: "No se pueden compartir" },
  'scenes.share.list': { en: "Scenes", es: "Escenas" },
  'scenes.share.colCode': { en: "No.", es: "N.º" },
  'scenes.share.colName': { en: "Scene", es: "Escena" },
  'scenes.share.colLocation': { en: "Location", es: "Locación" },
  'scenes.share.colSet': { en: "Set", es: "Decorado" },
  'scenes.share.colIntExt': { en: "INT/EXT", es: "INT/EXT" },
  'scenes.share.colVendors': { en: "Vendors", es: "Vendors" },
  'scenes.share.colStatus': { en: "Status", es: "Estado" },
  'scenes.share.stShared': { en: "Seen", es: "La ven" },
  'scenes.share.stPlanned': { en: "Assigned", es: "Asignada" },
  'scenes.share.stAdding': { en: "Assigning", es: "Se asigna" },
  'scenes.share.stRemoving': { en: "Removing", es: "Se saca" },
  'scenes.share.stBlocked': { en: "Can't be shared", es: "No se puede" },
  'scenes.share.bothTip': {
    en: "{list} see it: they see each other's comments and emails",
    es: "La ven {list}: se ven entre sí los comentarios y los correos",
  },
  'scenes.share.othersTip': {
    en: { one: "Also seen by {count} person outside the team without a vendor", other: "Also seen by {count} people outside the team without a vendor" },
    es: { one: "También la ve {count} persona de afuera sin vendor", other: "También la ven {count} personas de afuera sin vendor" },
  },
  'scenes.share.othersSummary': {
    en: {
      one: "{count} scene is also seen by people outside the team without a vendor (shared from Share).",
      other: "{count} scenes are also seen by people outside the team without a vendor (shared from Share).",
    },
    es: {
      one: "{count} escena la ven además personas de afuera sin vendor (compartida desde Compartir).",
      other: "{count} escenas las ven además personas de afuera sin vendor (compartidas desde Compartir).",
    },
  },
  'scenes.share.cross': {
    en: {
      one: "{count} scene of {name} is also seen by {list} ({codes}). They see each other's comments and emails.",
      other: "{count} scenes of {name} are also seen by {list} ({codes}). They see each other's comments and emails.",
    },
    es: {
      one: "{count} escena de {name} también la ve {list} ({codes}). Se ven entre ellos los comentarios y los correos.",
      other: "{count} escenas de {name} también las ve {list} ({codes}). Se ven entre ellos los comentarios y los correos.",
    },
  },
  'scenes.share.legendSeen': { en: "they see it", es: "la ven" },
  'scenes.share.legendPlan': { en: "no email: only planning", es: "sin correo: solo planificación" },
  'scenes.share.legendBoth': { en: "two vendors see each other", es: "dos vendors se ven entre sí" },
  'scenes.share.noScenes': {
    en: "This project has no scenes yet: pages in a scenes folder, or marked as a scene with Type.",
    es: "Este proyecto todavía no tiene escenas: páginas en una carpeta de escenas, o marcadas como escena con Tipo.",
  },
  'scenes.share.noMatch': { en: "No scene matches.", es: "Ninguna escena coincide." },
  'scenes.share.blocked': {
    en: "Can't be shared: it has another scene, a location, a day or a set inside (or a page named like a scene). Move that page out first.",
    es: "No se puede compartir: tiene adentro otra escena, una locación, un día o un decorado (o una página con nombre de escena). Primero sacá esa página de ahí.",
  },
  'scenes.share.needsMark': {
    en: "Not marked as a scene yet: someone who edits the project has to share it first.",
    es: "Todavía no está marcada como escena: la tiene que compartir primero alguien que edita el proyecto.",
  },
  'scenes.share.containsEntities': {
    en: "One of the scenes has another scene, a location, a day or a set inside, so it can't be shared. Nothing was saved.",
    es: "Una de las escenas tiene adentro otra escena, una locación, un día o un decorado, así que no se puede compartir. No se guardó nada.",
  },
  'scenes.share.memberInvitation': {
    en: "This person is in the workspace but their email also has a pending invitation: accepting it would give back what you take away here. Revoke it in Members first.",
    es: "Esta persona está en el workspace pero su correo tiene además una invitación pendiente: al aceptarla le volvería lo que le sacás acá. Revocala primero en Miembros.",
  },
  'scenes.share.inOtherVendor': {
    en: "An email is in two vendors of this project. Nothing was saved: close this and try again.",
    es: "Un correo quedó en dos vendors de este proyecto. No se guardó nada: cerrá esto y probá de nuevo.",
  },
  'scenes.share.ownEmail': {
    en: "You can't add your own email to a vendor.",
    es: "No podés sumar tu propio correo a un vendor.",
  },
  'scenes.share.levelNotAllowed': {
    en: "You can give vendors up to your own access to the project.",
    es: "A los vendors les podés dar hasta tu propio acceso al proyecto.",
  },
  'scenes.share.vendorInvalid': {
    en: "A vendor has no name, or a code or color that isn't valid. Nothing was saved.",
    es: "Un vendor no tiene nombre, o tiene un código o un color que no sirven. No se guardó nada.",
  },
  'scenes.share.nameMissing': { en: "Every vendor needs a name.", es: "Cada vendor necesita un nombre." },
  'scenes.share.noChanges': { en: "No changes", es: "Sin cambios" },
  'scenes.share.vendorNew': { en: "new", es: "nuevo" },
  'scenes.share.vendorEdited': { en: "edited", es: "editado" },
  'scenes.share.vendorDeleted': { en: "deleted", es: "se borra" },
  'scenes.share.invites': {
    en: { one: "{count} email invited", other: "{count} emails invited" },
    es: { one: "se invita {count} correo", other: "se invitan {count} correos" },
  },
  'scenes.share.save': { en: "Save", es: "Guardar" },
  'scenes.share.inviteAndSave': { en: "Invite & save", es: "Invitar y guardar" },
  'scenes.share.saving': { en: "Saving…", es: "Guardando…" },
  'scenes.share.marksPending': {
    en: "The scene marks couldn't be uploaded yet. Check the connection and try again.",
    es: "Las marcas de escena todavía no se pudieron subir. Revisá la conexión y probá de nuevo.",
  },
  'scenes.share.pageInvalid': {
    en: "One of the scenes can't be shared anymore (it moved, went to the trash, or isn't a scene). Close this and try again.",
    es: "Una de las escenas ya no se puede compartir (se movió, fue a la papelera o ya no es una escena). Cerrá esto y probá de nuevo.",
  },
  'scenes.share.done': { en: "Saved.", es: "Guardado." },
  'scenes.share.donePending': {
    en: {
      one: "Saved. {count} email has to join: send them the link (it's copied). They sign in with that email and see their scenes.",
      other: "Saved. {count} emails have to join: send them the link (it's copied). They sign in with that email and see their scenes.",
    },
    es: {
      one: "Guardado. Falta que entre {count} correo: mandale el link (ya está copiado). Entra con ese correo y ve sus escenas.",
      other: "Guardado. Falta que entren {count} correos: mandales el link (ya está copiado). Entran con ese correo y ven sus escenas.",
    },
  },
  // En la ventana de vendors del proyecto: lo que armó el equipo de cada vendor (D854).
  'scenes.share.byTeam': { en: "added by {name}", es: "lo sumó {name}" },
  'scenes.share.artistsOf': { en: "{name} artists · {count}", es: "Artistas de {name} · {count}" },
  'scenes.share.artistsNote': {
    en: "The vendor sets them up. You can remove anyone.",
    es: "Los arma el vendor. Vos podés sacar a cualquiera.",
  },
  'scenes.share.artistScenes': { en: "Their scenes", es: "Sus escenas" },
  'scenes.share.deleteArtist': { en: "Delete {name}", es: "Borrar {name}" },
  'scenes.share.deleteArtistTip': {
    en: "Their emails stop seeing their scenes when you save",
    es: "Sus correos dejan de ver sus escenas al guardar",
  },
  'scenes.share.keepArtist': { en: "Keep {name}", es: "Dejar {name}" },
  'scenes.share.cascade': {
    en: {
      one: "{count} scene you take from {name} is also taken from its artists. An artist never has a scene their vendor doesn't.",
      other: "{count} scenes you take from {name} are also taken from its artists. An artist never has a scene their vendor doesn't.",
    },
    es: {
      one: "{count} escena que le sacás a {name} también se les saca a sus artistas. Un artista nunca tiene una escena que su vendor no tiene.",
      other: "{count} escenas que le sacás a {name} también se les sacan a sus artistas. Un artista nunca tiene una escena que su vendor no tiene.",
    },
  },
  'scenes.share.cascadeLevel': {
    en: "Its artists with Comment drop to View too.",
    es: "Sus artistas con Comentar también bajan a Ver.",
  },
  'scenes.share.confirmDeleteAll': {
    en: "Delete {name}? When you save, its team and its {count} artists stop seeing its scenes.",
    es: "¿Borrar {name}? Al guardar, su equipo y sus {count} artistas dejan de ver sus escenas.",
  },
  'scenes.share.artistCount': {
    en: { one: "{count} artist", other: "{count} artists" },
    es: { one: "{count} artista", other: "{count} artistas" },
  },
  // La ventana del equipo de un vendor que reparte sus escenas entre artistas (*Share scenes with artists…*, D854).
  'scenes.artists.title': { en: "Share scenes of “{name}” with artists", es: "Compartir escenas de “{name}” con artistas" },
  'scenes.artists.lead': {
    en: { one: "You only see the {count} scene {project} shared with {name}. Each artist sees only theirs.", other: "You only see the {count} scenes {project} shared with {name}. Each artist sees only theirs." },
    es: { one: "Ves solo la {count} escena que {project} compartió con {name}. Cada artista ve solo las suyas.", other: "Ves solo las {count} escenas que {project} compartió con {name}. Cada artista ve solo las suyas." },
  },
  'scenes.artists.list': { en: "Artists", es: "Artistas" },
  'scenes.artists.count': { en: "ARTISTS · {count}", es: "ARTISTAS · {count}" },
  'scenes.artists.all': { en: "All artists", es: "Todos los artistas" },
  'scenes.artists.overview': {
    en: "The whole split of your scenes. To assign scenes, pick an artist on the left.",
    es: "El reparto completo de las escenas asignadas. Para asignar escenas, elegí un artista a la izquierda.",
  },
  'scenes.artists.overviewEmpty': {
    en: "No artists yet. Create one with New artist: give them a name and their scenes, and add their emails when you have them.",
    es: "Todavía no hay artistas. Creá uno con Nuevo artista: ponele nombre y sus escenas, y cargale los correos cuando los tengas.",
  },
  'scenes.artists.new': { en: "New artist", es: "Nuevo artista" },
  'scenes.artists.name': { en: "Artist name", es: "Nombre del artista" },
  'scenes.artists.color': { en: "Artist color", es: "Color del artista" },
  'scenes.artists.delete': { en: "Delete artist", es: "Borrar artista" },
  'scenes.artists.deleteTip': {
    en: "Their emails stop seeing their scenes when you save",
    es: "Sus correos dejan de ver sus escenas al guardar",
  },
  'scenes.artists.confirmDelete': {
    en: "Delete {name}? When you save, their emails stop seeing their scenes.",
    es: "¿Borrar {name}? Al guardar, sus correos dejan de ver sus escenas.",
  },
  'scenes.artists.emailHere': { en: "It's already on this artist.", es: "Ya está en este artista." },
  'scenes.artists.emailOther': {
    en: "It already belongs to {name}: remove it there first.",
    es: "Ya es de {name}: sacalo de ahí primero.",
  },
  'scenes.artists.emailTeam': {
    en: "It's already on the team of {name}: it already sees all its scenes.",
    es: "Ya está en el equipo de {name}: ya ve todas sus escenas.",
  },
  'scenes.artists.search': { en: "Search number, scene, location, set or artist", es: "Buscar número, escena, locación, decorado o artista" },
  'scenes.artists.viewNone': { en: "No artist", es: "Sin artista" },
  'scenes.artists.viewMulti': { en: "2+ artists", es: "Con 2+ artistas" },
  'scenes.artists.col': { en: "Artists", es: "Artistas" },
  'scenes.artists.bothTip': {
    en: "{list} see it: they see each other's comments and emails",
    es: "La ven {list}: se ven entre sí los comentarios y los correos",
  },
  'scenes.artists.legendBoth': { en: "two artists see each other", es: "dos artistas se ven entre sí" },
  'scenes.artists.levelCap': {
    en: "Up to {level}: the access {project} gave {name}.",
    es: "Hasta {level}: el nivel que {project} le dio a {name}.",
  },
  'scenes.artists.nameMissing': { en: "Every artist needs a name.", es: "Cada artista necesita un nombre." },
  'scenes.artists.noScenes': {
    en: "{name} has no scenes yet: {project} hasn't shared any with it.",
    es: "{name} todavía no tiene escenas: {project} no le compartió ninguna.",
  },
  // Lo que contesta la base al equipo de un vendor (`save_vendor_team`).
  'scenes.team.emailInUse': {
    en: "That email is already on another vendor or artist of this project. Ask the project to check it.",
    es: "Ese correo ya está en otro vendor o artista de este proyecto. Pedile al proyecto que lo revise.",
  },
  'scenes.team.changed': {
    en: "You're on another vendor's team now. Nothing was saved: close this and open it again.",
    es: "Ahora estás en el equipo de otro vendor. No se guardó nada: cerrá esto y abrilo de nuevo.",
  },
  'scenes.team.artistGone': {
    en: "The project changed one of the artists in the meantime. Nothing was saved: close this and open it again.",
    es: "El proyecto cambió uno de los artistas mientras tanto. No se guardó nada: cerrá esto y abrilo de nuevo.",
  },
  'scenes.team.emailLocked': {
    en: "The project added that email: only the project can remove it.",
    es: "Ese correo lo sumó el proyecto: solo el proyecto lo puede sacar.",
  },
  'scenes.team.ownEmail': { en: "You can't add or remove your own email.", es: "No podés sumar ni sacar tu propio correo." },
  'scenes.team.gone': {
    en: "You're not on a vendor's team in this project anymore.",
    es: "Ya no estás en el equipo de un vendor de este proyecto.",
  },
  // *Share all scenes…*: el equipo de un vendor suma gente que ve todas sus escenas (D854).
  'scenes.team.title': { en: "Share all scenes of “{name}”", es: "Compartir todas las escenas de “{name}”" },
  'scenes.team.lead': {
    en: { one: "Anyone you add to the team sees {name}'s {count} scene and can share it with artists, just like you.", other: "Anyone you add to the team sees {name}'s {count} scenes and can share them with artists, just like you." },
    es: { one: "Quien sumes al equipo ve la {count} escena de {name} y puede compartirla con artistas, igual que vos.", other: "Quien sumes al equipo ve las {count} escenas de {name} y puede compartirlas con artistas, igual que vos." },
  },
  'scenes.team.level': { en: "Access: {level} · set by {project}", es: "Nivel: {level} · lo decide {project}" },
  'scenes.team.members': { en: "{name} TEAM · {count}", es: "EQUIPO DE {name} · {count}" },
  'scenes.team.you': { en: "you", es: "vos" },
  'scenes.team.addedBy': { en: "added by {name}", es: "lo sumó {name}" },
  'scenes.team.lockedTip': {
    en: "Added by {name}: only {name} can remove it.",
    es: "Lo sumó {name}: solo {name} lo puede sacar.",
  },
  'scenes.team.addEmail': { en: "Add email to the team", es: "Agregar correo al equipo" },
  'scenes.team.add': { en: "Add", es: "Agregar" },
  'scenes.team.already': { en: "It's already on the team.", es: "Ya está en el equipo." },
  'scenes.team.isArtist': {
    en: "It's already an artist ({name}): remove it there first.",
    es: "Ya es artista ({name}): sacalo de ahí primero.",
  },
  'share.label': { en: "Share", es: "Compartir" },
  'share.scenesFlag': { en: "Can share scenes", es: "Puede compartir escenas" },
  'share.scenesBadge': { en: "Shares scenes", es: "Comparte escenas" },
  'share.scenesFlagTip': {
    en: "Creates vendors and shares scenes with them, with View or Comment and never more than their own access. Never locations, shoot days or the whole project. Unticking it keeps what they shared",
    es: "Crea vendors y les comparte escenas, con Ver o Comentar y nunca más que su propio acceso. Nunca locaciones, días de rodaje ni el proyecto entero. Si se la sacás, lo que compartió queda",
  },
  'share.deletedNow': {
    en: "Text and photos deleted from these pages can still reach the people you share them with.",
    es: "El texto y las fotos que se borraron de estas páginas todavía pueden llegarles a las personas con quienes las compartís.",
  },
  'share.deletedClean': {
    en: "They'll get the page as it is when the editors' apps refresh it, not its history. Something that stayed on the page for a minute may reach them even if you delete it later.",
    es: "Les llega la página como está cuando las apps de quienes editan la actualizan, no su historia. Algo que quedó en la página un minuto les puede llegar aunque después lo borres.",
  },
  'share.unsynced': {
    en: "There are unsynced changes on these pages: what you deleted may still reach them.",
    es: "Hay cambios sin sincronizar en estas páginas: lo que borraste todavía les puede llegar.",
  },
  'share.retry': { en: "Retry", es: "Reintentar" },
  'share.anyway': { en: "Share anyway", es: "Compartir igual" },
  'share.preparing': {
    en: "Preparing {done} of {count} pages for {email}…",
    es: "Preparando {done} de {count} páginas para {email}…",
  },
  'share.title': { en: "Share “{title}”", es: "Compartir “{title}”" },
  'share.projectScope': {
    en: "Access to a project covers every page in it.",
    es: "El acceso a un proyecto incluye todas sus páginas.",
  },
  'share.pageScope': {
    en: "Access to a page covers the pages inside it, never the ones above.",
    es: "El acceso a una página incluye las de adentro, nunca las de arriba.",
  },
  'share.creatorOnly': {
    en: "You can share this because you created the project: you can change or remove the access of the people below. To add someone else, ask the owner or an admin of the workspace.",
    es: "Podés compartir esto porque creaste el proyecto: podés cambiar o quitar el acceso de las personas de abajo. Para sumar a alguien más, pedíselo al dueño o a un admin del workspace.",
  },
  'share.cannotInvite': {
    en: "{email} does not have access here yet, and only the owner or an admin can add someone new. Ask one of them to invite this person; after that you can change or remove their access here.",
    es: "{email} todavía no tiene acceso acá, y solo el dueño o un admin pueden sumar a alguien nuevo. Pediles que inviten a esta persona; después vas a poder cambiar o quitar su acceso desde acá.",
  },
  'share.emailOrMember': { en: "name@example.com or pick a member", es: "nombre@ejemplo.com o elegí un miembro" },
  'share.emailListed': { en: "Email of someone listed below", es: "Correo de alguien de la lista de abajo" },
  'share.inviteAs': { en: "New to the workspace: invite as", es: "Es nuevo en el workspace: invitar como" },
  'share.sharing': { en: "Sharing…", es: "Compartiendo…" },
  'share.share': { en: "Share", es: "Compartir" },
  'share.who': { en: "Who has access", es: "Quién tiene acceso" },
  'share.nobody': { en: "Nobody yet.", es: "Nadie todavía." },
  'share.accessOf': { en: "Access of {email}", es: "Acceso de {email}" },
  'share.via.creator': { en: "created the project", es: "(creó el proyecto)" },
  'share.via.project': { en: "from the project", es: "desde el proyecto" },
  'share.via.page': { en: "from “{title}”", es: "desde “{title}”" },
  'share.via.pageAbove': { en: "a page above", es: "una página de arriba" },
  // El link público, "General access" (Docs/Doc_Link_Publico.md, 3.11).
  'share.link.general': { en: "General access", es: "Acceso general" },
  'share.link.restricted': { en: "Restricted", es: "Restringido" },
  'share.link.anyone': { en: "Anyone with the link", es: "Cualquiera con el link" },
  'share.link.canView': { en: "Can view (and comment)", es: "Puede ver (y comentar)" },
  // Can edit por un link (entrega 2a, Docs/Doc_Link_Publico.md, E2.8).
  'share.link.canEdit': { en: "Can edit", es: "Puede editar" },
  'share.link.editOff': {
    en: "Editing through a link isn't turned on for this workspace yet.",
    es: "Editar con un link todavía no está prendido en este workspace.",
  },
  'share.link.editHint': {
    en: "Changes made through the link reach other people when someone from your team opens the app.",
    es: "Lo que se cambia con el link les llega a los demás cuando alguien de tu equipo abre la app.",
  },
  'share.link.edits': {
    en: "{added} changes added today · {waiting} waiting · {aside} set aside · {held} on hold",
    es: "{added} cambios sumados hoy · {waiting} esperando · {aside} apartados · {held} en espera",
  },
  // Lo que sube el link al Drive (entrega 2b, Docs/Doc_Link_Publico.md, E2.8).
  'share.link.files': {
    en: "Files added through the link: {today} today · {total} in all ({size} in your Drive)",
    es: "Archivos sumados con el link: {today} hoy · {total} en total ({size} en tu Drive)",
  },
  'share.link.filesBig': {
    en: "This link has uploaded {size} to your Drive. Reset link if it went too far.",
    es: "Este link ya subió {size} a tu Drive. Si se escapó, Renovar link.",
  },
  'share.link.filesTitle': {
    en: { one: "{count} file was added through this page's link", other: "{count} files were added through this page's link" },
    es: { one: "Se sumó {count} archivo con el link de esta página", other: "Se sumaron {count} archivos con el link de esta página" },
  },
  // Con la lista cortada en el tope de la base no se sabe el total: se dice «o más».
  'share.link.filesTitleCapped': {
    en: "{count} or more files were added through this page's link",
    es: "Se sumaron {count} archivos o más con el link de esta página",
  },
  'share.link.filesCappedMore': {
    en: "and {count} more, plus older ones that aren't listed. They all stay in your Drive.",
    es: "y {count} más, y otros anteriores que no se listan. Todos quedan en tu Drive.",
  },
  'share.link.filesHint': {
    en: "Also the ones in changes that were set aside. They stay in your Drive.",
    es: "También los de cambios que quedaron aparte. Quedan en tu Drive.",
  },
  'share.link.fileDownload': { en: "Download", es: "Bajar" },
  'share.link.fileNotUploaded': { en: "didn't finish uploading", es: "no terminó de subir" },
  'share.link.fileTrashed': { en: "in the trash", es: "en la papelera" },
  // Lo apartado a la vista (entrega 2c, Docs/Doc_Link_Publico.md).
  'share.link.asideTitle': {
    en: { one: "{count} change sent through this page's link was set aside", other: "{count} changes sent through this page's link were set aside" },
    es: { one: "{count} cambio mandado con el link de esta página quedó aparte", other: "{count} cambios mandados con el link de esta página quedaron aparte" },
  },
  'share.link.asideHint': {
    en: "They didn't reach the pages and nothing was lost: download them to read them.",
    es: "No llegaron a las páginas y no se perdió nada: bajalos para leerlos.",
  },
  'share.link.asideRow': { en: "{name} (via link) · {when}", es: "{name} (vía link) · {when}" },
  'share.link.asideOldLink': { en: "earlier link", es: "link anterior" },
  'share.link.asideDownloadAll': { en: "Download all", es: "Bajar todo" },
  'share.link.asideMore': {
    en: { one: "and {count} more", other: "and {count} more" },
    es: { one: "y {count} más", other: "y {count} más" },
  },
  'share.link.restrictedHint': {
    en: "Only people with access can open it. With a link, anyone who has it opens this page and the ones inside, without an account.",
    es: "Solo la abre quien tiene acceso. Con un link, cualquiera que lo tenga abre esta página y las de adentro, sin cuenta.",
  },
  'share.link.pdfHint': {
    en: "PDFs exported with this link use it in their file links: changing its level also changes what they open, and Reset link turns them off.",
    es: "Los PDF exportados con este link lo usan en sus links a archivos: cambiar su nivel cambia también lo que abren, y Reset link los apaga.",
  },
  'share.link.anyoneHint': {
    en: "Anyone with the link can open this page and the ones inside, and comment with a name. Not for sensitive material.",
    es: "Cualquiera con el link abre esta página y las de adentro, y comenta con un nombre. No es para material sensible.",
  },
  'share.link.cleanOff': {
    en: "Links need the workspace setting that keeps deleted text out of shared pages. The owner of the workspace turns it on.",
    es: "Los links necesitan el ajuste del workspace que deja afuera de lo compartido lo que se borró. Lo prende el dueño del workspace.",
  },
  'share.link.notAlive': {
    en: "This link isn't working: it expired, or whoever created it can't share this page anymore. Reset link makes a new one.",
    es: "Este link no anda: venció, o quien lo creó ya no puede compartir esta página. Renovar link crea uno nuevo.",
  },
  'share.link.copy': { en: "Copy link", es: "Copiar link" },
  'share.link.copied': { en: "Link copied", es: "Link copiado" },
  'share.link.reset': { en: "Reset link", es: "Renovar link" },
  'share.link.resetConfirm': {
    en: "The current link will stop working for everyone who has it.",
    es: "El link actual va a dejar de andar para todos los que lo tienen.",
  },
  'share.link.expires': { en: "Expires", es: "Vence" },
  'share.link.never': { en: "Never", es: "Nunca" },
  'share.link.change': { en: "Change…", es: "Cambiar…" },
  'share.link.days': {
    en: { one: "In {count} day", other: "In {count} days" },
    es: { one: "En {count} día", other: "En {count} días" },
  },
  'share.link.onDate': { en: "On a date…", es: "Una fecha…" },
  'share.link.date': { en: "Expiry date", es: "Fecha de vencimiento" },
  'share.link.setDate': { en: "Set date", es: "Poner fecha" },
  'share.link.badDate': { en: "Pick a date in the future.", es: "Elegí una fecha futura." },
  'share.link.expiresOn': { en: "on {date}", es: "el {date}" },
  'share.link.usage': {
    en: "Today: {opens} · {comments} · {mb} MB downloaded",
    es: "Hoy: {opens} · {comments} · {mb} MB bajados",
  },
  'share.link.usageOpens': {
    en: { one: "opened {count} time", other: "opened {count} times" },
    es: { one: "abierto {count} vez", other: "abierto {count} veces" },
  },
  'share.link.usageComments': {
    en: { one: "{count} comment", other: "{count} comments" },
    es: { one: "{count} comentario", other: "{count} comentarios" },
  },
  'share.link.limited': {
    en: "Daily limit reached: new visits are paused until tomorrow. Reset link if it went too far.",
    es: "Llegó al tope del día: las visitas nuevas siguen mañana. Si se escapó, Renovar link.",
  },
  'share.link.above': { en: "Anyone with the link to “{title}” can view this page.", es: "Cualquiera con el link de “{title}” puede ver esta página." },
  'share.link.aboveEdit': { en: "Anyone with the link to “{title}” can edit this page.", es: "Cualquiera con el link de “{title}” puede editar esta página." },
  // Qué link es (3.7: *created by…*): lo ve quien comparte la página.
  'share.link.createdBy': { en: "Created by {name} on {date}.", es: "Lo creó {name} el {date}." },
  'share.link.created': { en: "Created on {date}.", es: "Creado el {date}." },
  'share.link.error.gone': {
    en: "This link was turned off or reset somewhere else. Here's how it is now.",
    es: "Este link se apagó o se renovó en otro lado. Así está ahora.",
  },
  'share.link.error.invalid': { en: "The link couldn't be saved. Try again.", es: "No se pudo guardar el link. Probá de nuevo." },
  'share.link.error.trash': {
    en: "This page is in the trash, so its link doesn't work. Restoring the page turns the link back on: restore it to change the link or turn it off.",
    es: "Esta página está en la papelera, así que su link no anda. Al restaurarla el link vuelve a andar: restaurala para cambiarlo o apagarlo.",
  },
  'share.link.goAbove': { en: "Go to it", es: "Ir a esa" },
  'share.link.visitors': { en: "the link", es: "el link" },
  'share.link.deleteComments': {
    en: { one: "Delete {count} comment from this link…", other: "Delete {count} comments from this link…" },
    es: { one: "Borrar {count} comentario de este link…", other: "Borrar {count} comentarios de este link…" },
  },
  'share.link.deleteCommentsConfirm': {
    en: { one: "Delete {count} comment written through this link?", other: "Delete {count} comments written through this link?" },
    es: { one: "¿Borrar {count} comentario escrito con este link?", other: "¿Borrar {count} comentarios escritos con este link?" },
  },
} satisfies Dict;

// Se suma al diccionario cuando se carga la parte que lo usa (viaja con ella, no en la primera carga).
register(teamDialogs);
