import type {RepositoryIndex} from './repositoryIndex.mjs'
import type {DependencyGraph} from './dependencyGraph.mjs'
export const REPOSITORY_RELATIONSHIP_KEY:string
export function saveRelationshipSnapshot(index:RepositoryIndex,graph:DependencyGraph,storage?:Pick<Storage,'setItem'>|null):boolean
export function loadRelationshipSnapshot(index:RepositoryIndex|null,storage?:Pick<Storage,'getItem'>|null):DependencyGraph|null
export function clearRelationshipSnapshot(storage?:Pick<Storage,'removeItem'>|null):boolean
