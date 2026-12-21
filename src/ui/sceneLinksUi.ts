import { useEffect, useSyncExternalStore } from 'react';
import { useLinkMode } from '../linkMode';
import type { LiveSource } from '../relations/liveView';
import { SceneLinksPublisher, type PublishOutcome } from '../relations/sceneLinksPublisher';
import { useServices, useSyncStatus } from '../services';
import { LEVEL_EDIT, Permissions } from '../sync/access';
import type { SceneLinksRemote } from '../sync/remote';
import { useCurrentProject } from './project';
import { existingRelationsSession, relationsSession, relationsStamp } from './relationsUi';

// El publicador de relaciones de una sesión (D857, `src/relations/sceneLinksPublisher.ts`): corre solo, sin interfaz, en
// la app de quien es miembro (no invitado) con Editar o más sobre el proyecto entero. Con un link público, nunca.

type Services = Pick<ReturnType<typeof useServices>, 'remote' | 'engine' | 'access' | 'tree' | 'user' | 'docs'>;

/** Dónde se guarda en el dispositivo lo ya mandado de un proyecto (una marca corta por escena), por persona. */
const sentKey = (userId: string, projectId: string): string => `shotdocs-scene-links-sent.${userId}.${projectId}`;

const publishers = new WeakMap<object, SceneLinksPublisher>();

/** El publicador de estos servicios, o `null` si la base de esta sesión no tiene a quién publicarle (un link público). */
export function sceneLinksPublisher(services: Services): SceneLinksPublisher | null {
  const { remote, engine, access, tree, user } = services;
  const api = remote as Partial<SceneLinksRemote> | undefined;
  if (!api || typeof api.sceneLinksDigest !== 'function' || typeof api.sceneLinksList !== 'function' || typeof api.setSceneLinks !== 'function') return null;
  let publisher = publishers.get(engine);
  if (!publisher) {
    publisher = new SceneLinksPublisher({
      api: {
        sceneLinksDigest: (projectId) => api.sceneLinksDigest!(projectId),
        sceneLinksList: (projectId) => api.sceneLinksList!(projectId),
        setSceneLinks: (projectId, scenes, links) => api.setSceneLinks!(projectId, scenes, links),
      },
      status: () => engine.getStatus(),
      canPublish: (projectId) => {
        const perms = new Permissions(tree, access.get(), user.id);
        const role = perms.role;
        return perms.known && !perms.viaLink && !!role && role !== 'guest' && perms.projectLevel(projectId) >= LEVEL_EDIT;
      },
      source: (projectId): LiveSource | null => {
        const session = existingRelationsSession(services);
        // Nunca con una foto vieja: solo la que se armó después de la última sincronización y del último cambio del
        // árbol que conoce este dispositivo (y nunca antes del primer ciclo de la sesión). Una foto anterior puede decir
        // «completa» y no tener lo que acaba de bajar: publicarla le sacaría páginas a un vendor.
        if (!session?.caughtUp(projectId, relationsStamp(engine.getStatus().lastSyncAt, tree.getRevision()))) return null;
        const snap = session.relations.snapshot(projectId);
        return snap ? { snap, title: (id) => tree.get(id)?.title, content: (id) => session.index.content(id) } : null;
      },
      tree,
      memory: {
        load: (projectId) => {
          try {
            const raw = localStorage.getItem(sentKey(user.id, projectId));
            const value: unknown = raw ? JSON.parse(raw) : null;
            return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, string>) : null;
          } catch {
            return null;
          }
        },
        save: (projectId, marks) => {
          try {
            localStorage.setItem(sentKey(user.id, projectId), JSON.stringify(marks));
          } catch {
            // Sin lugar o sin permiso: la memoria queda en la sesión.
          }
        },
      },
    });
    publishers.set(engine, publisher);
  }
  return publisher;
}

/** Publica ya lo que cambió (después de guardar en *Share scenes*). Sin publicador o sin nada que hacer, no hace nada. */
export function publishSceneLinksNow(services: Services, projectId: string): Promise<PublishOutcome> {
  return sceneLinksPublisher(services)?.run(projectId, { force: true }) ?? Promise.resolve('off');
}

/**
 * Mantiene publicadas las relaciones del proyecto abierto: prueba con cada sincronización y cada vez que el índice de
 * relaciones cambia (el publicador mismo espera sus 10 minutos y a que el índice esté completo). No dibuja nada.
 */
export function SceneLinksRunner(): null {
  const services = useServices();
  const viaLink = useLinkMode() !== null;
  const status = useSyncStatus();
  const projectId = useCurrentProject();
  const relations = relationsSession(services).relations;
  const session = relationsSession(services);
  const revision = useSyncExternalStore(relations.subscribe, relations.getRevision);
  // El índice quedó al día con lo último que se conoce: recién ahí hay algo que publicar.
  const caught = useSyncExternalStore(session.subscribeCaught, session.getCaughtRevision);
  const publisher = viaLink ? null : sceneLinksPublisher(services);
  useEffect(() => {
    if (publisher && projectId) void publisher.run(projectId);
  }, [publisher, projectId, status.lastSyncAt, status.schemaVersion, revision, caught]);
  return null;
}
