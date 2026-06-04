// Cliente de baixo nível para os endpoints internos da versão web do Instagram.
//
// AVISO: isto usa endpoints privados/não-documentados, acessados com a SUA
// sessão logada. É acesso automatizado e contra os Termos de Uso do Instagram.
// Use uma conta descartável, em volume baixo e ritmo lento. Coleta única.

import type { Follower, IgSession, ProfileInfo } from "./types";

// App id público usado pelo app web do Instagram.
const IG_APP_ID = "936619743392459";
const BASE = "https://www.instagram.com";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

/** Erro que indica que o Instagram bloqueou/limitou a sessão. */
export class RateLimitedError extends Error {
  constructor(
    message: string,
    readonly kind: "rate_limit" | "checkpoint" | "login_required",
  ) {
    super(message);
    this.name = "RateLimitedError";
  }
}

export class IgClient {
  constructor(private readonly session: IgSession) {}

  private headers(referer: string): Record<string, string> {
    const { sessionId, csrfToken, dsUserId } = this.session;
    return {
      "user-agent": USER_AGENT,
      "x-ig-app-id": IG_APP_ID,
      "x-csrftoken": csrfToken,
      "x-requested-with": "XMLHttpRequest",
      accept: "application/json",
      referer,
      cookie: `sessionid=${sessionId}; csrftoken=${csrfToken}; ds_user_id=${dsUserId}`,
    };
  }

  private async getJson(url: string, referer: string): Promise<any> {
    const res = await fetch(url, { headers: this.headers(referer) });

    if (res.status === 401 || res.status === 403) {
      // Sessão inválida/expirada, ou bloqueio momentâneo.
      const body = await res.text().catch(() => "");
      if (body.includes("checkpoint")) {
        throw new RateLimitedError(
          "Instagram exigiu checkpoint (verificação). Pare e resolva no app.",
          "checkpoint",
        );
      }
      if (body.includes("login_required") || res.status === 401) {
        throw new RateLimitedError(
          "Sessão inválida/expirada. Refaça o login e atualize o cookie.",
          "login_required",
        );
      }
      throw new RateLimitedError(`Acesso negado (HTTP ${res.status}).`, "rate_limit");
    }

    if (res.status === 429) {
      throw new RateLimitedError("Rate limit (HTTP 429). Pare por um tempo.", "rate_limit");
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} em ${url}`);
    }

    const data: any = await res.json();
    if (data?.status === "fail" || data?.message === "feedback_required") {
      throw new RateLimitedError(
        `Instagram retornou feedback_required (bloqueio temporário).`,
        "rate_limit",
      );
    }
    return data;
  }

  /** Resolve handle -> metadados do perfil (id, privado, se você segue, etc.). */
  async getProfile(handle: string): Promise<ProfileInfo> {
    const url = `${BASE}/api/v1/users/web_profile_info/?username=${encodeURIComponent(handle)}`;
    const data = await this.getJson(url, `${BASE}/${handle}/`);
    const user = data?.data?.user;
    if (!user) {
      throw new Error(`Perfil "${handle}" não encontrado (ou resposta inesperada).`);
    }
    return {
      userId: String(user.id),
      username: String(user.username),
      fullName: String(user.full_name ?? ""),
      isPrivate: Boolean(user.is_private),
      followedByViewer: Boolean(user.followed_by_viewer),
      followerCount: Number(user.edge_followed_by?.count ?? 0),
    };
  }

  /**
   * Busca uma página de seguidores. Retorna os seguidores e o cursor da
   * próxima página (`null` quando acabou).
   */
  async getFollowersPage(
    userId: string,
    maxId: string | null,
    count = 50,
  ): Promise<{ followers: Follower[]; nextMaxId: string | null }> {
    const params = new URLSearchParams({ count: String(count) });
    if (maxId) params.set("max_id", maxId);
    const url = `${BASE}/api/v1/friendships/${userId}/followers/?${params.toString()}`;
    const data = await this.getJson(url, `${BASE}/`);

    const users: any[] = Array.isArray(data?.users) ? data.users : [];
    const followers: Follower[] = users.map((u) => ({
      pk: String(u.pk ?? u.id),
      username: String(u.username ?? ""),
      fullName: String(u.full_name ?? ""),
      isPrivate: Boolean(u.is_private),
      isVerified: Boolean(u.is_verified),
    }));

    const nextMaxId =
      data?.next_max_id != null && data?.next_max_id !== ""
        ? String(data.next_max_id)
        : null;

    return { followers, nextMaxId };
  }
}
