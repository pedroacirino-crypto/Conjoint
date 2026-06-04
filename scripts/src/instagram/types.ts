// Tipos compartilhados do coletor de seguidores do Instagram.

/** Credenciais de uma sessão logada do Instagram (web). */
export interface IgSession {
  /** Cookie `sessionid`. */
  sessionId: string;
  /** Cookie `csrftoken`. */
  csrfToken: string;
  /** Cookie `ds_user_id` (id numérico da conta logada). */
  dsUserId: string;
}

/** Um seguidor, no formato mínimo que nos interessa. */
export interface Follower {
  /** Id numérico estável (`pk`). */
  pk: string;
  username: string;
  fullName: string;
  isPrivate: boolean;
  isVerified: boolean;
}

/** Metadados públicos de um perfil-alvo. */
export interface ProfileInfo {
  userId: string;
  username: string;
  fullName: string;
  isPrivate: boolean;
  /** Se a conta logada já segue este perfil. */
  followedByViewer: boolean;
  followerCount: number;
}

/** Resultado da coleta de um perfil. */
export interface ProfileFollowers {
  handle: string;
  userId: string;
  isPrivate: boolean;
  /** ISO timestamp do momento em que terminou de coletar. */
  collectedAt: string;
  /** Total reportado pelo Instagram (pode ser maior que `followers.length`). */
  reportedFollowerCount: number;
  followers: Follower[];
}

/** Estado de checkpoint para retomar uma coleta interrompida. */
export interface Checkpoint {
  handle: string;
  userId: string;
  isPrivate: boolean;
  reportedFollowerCount: number;
  /** Cursor para a próxima página; `null` quando terminou. */
  nextMaxId: string | null;
  done: boolean;
  followers: Follower[];
}
