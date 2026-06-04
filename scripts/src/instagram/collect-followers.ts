// Coletor ONE-SHOT de seguidores do Instagram.
//
// Lê uma lista de perfis-alvo, pagina os seguidores de cada um devagar e
// salva tudo em JSON. É resumível: se cair (ou se o IG bloquear), basta rodar
// de novo que ele retoma de onde parou.
//
// Como rodar:
//   1. Copie scripts/ig-data/session.example.json para scripts/ig-data/session.json
//      e preencha com os cookies da sua sessão logada (sessionid, csrftoken,
//      ds_user_id) — veja o README.
//   2. Liste os handles-alvo (um por linha) em scripts/ig-data/targets.txt
//   3. pnpm --filter @workspace/scripts run collect:ig
//
// A pasta scripts/ig-data/ é ignorada pelo git (contém cookies e dados pessoais).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { IgClient, RateLimitedError } from "./client";
import type { Checkpoint, IgSession, ProfileFollowers } from "./types";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(HERE, "..", "..", "ig-data");
const OUT_DIR = join(DATA_DIR, "out");
const CHECKPOINT_DIR = join(DATA_DIR, "checkpoints");

// Ritmo conservador: pausa aleatória entre páginas (ms) e entre perfis.
const PAGE_DELAY_MS = [3500, 7000] as const;
const PROFILE_DELAY_MS = [15000, 30000] as const;
const PAGE_SIZE = 50;

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function jitter([min, max]: readonly [number, number]): number {
  return Math.floor(min + Math.random() * (max - min));
}

async function loadSession(): Promise<IgSession> {
  // Prioriza variáveis de ambiente; cai para o arquivo session.json.
  const env = process.env;
  if (env.IG_SESSIONID && env.IG_CSRFTOKEN && env.IG_DS_USER_ID) {
    return {
      sessionId: env.IG_SESSIONID,
      csrfToken: env.IG_CSRFTOKEN,
      dsUserId: env.IG_DS_USER_ID,
    };
  }
  const file = join(DATA_DIR, "session.json");
  if (!existsSync(file)) {
    throw new Error(
      `Sessão não encontrada. Defina IG_SESSIONID/IG_CSRFTOKEN/IG_DS_USER_ID ` +
        `ou crie ${file} (veja session.example.json).`,
    );
  }
  const raw = JSON.parse(await readFile(file, "utf8"));
  if (!raw.sessionId || !raw.csrfToken || !raw.dsUserId) {
    throw new Error(`${file} precisa ter sessionId, csrfToken e dsUserId.`);
  }
  return raw as IgSession;
}

async function loadTargets(): Promise<string[]> {
  const file = join(DATA_DIR, "targets.txt");
  if (!existsSync(file)) {
    throw new Error(`Liste os handles-alvo (um por linha) em ${file}.`);
  }
  const raw = await readFile(file, "utf8");
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => l.replace(/^@/, "").replace(/\/+$/, ""));
}

function checkpointPath(handle: string): string {
  return join(CHECKPOINT_DIR, `${handle}.json`);
}

async function loadCheckpoint(handle: string): Promise<Checkpoint | null> {
  const file = checkpointPath(handle);
  if (!existsSync(file)) return null;
  return JSON.parse(await readFile(file, "utf8")) as Checkpoint;
}

async function saveCheckpoint(cp: Checkpoint): Promise<void> {
  await writeFile(checkpointPath(cp.handle), JSON.stringify(cp, null, 2));
}

async function collectProfile(client: IgClient, handle: string): Promise<void> {
  let cp = await loadCheckpoint(handle);

  if (cp?.done) {
    console.log(`  ✓ ${handle}: já coletado (${cp.followers.length} seguidores). Pulando.`);
    return;
  }

  if (!cp) {
    const profile = await client.getProfile(handle);
    console.log(
      `  → ${handle}: id=${profile.userId}, ${profile.followerCount} seguidores, ` +
        `${profile.isPrivate ? "PRIVADO" : "público"}` +
        (profile.isPrivate ? (profile.followedByViewer ? " (você segue)" : " (você NÃO segue)") : ""),
    );

    if (profile.isPrivate && !profile.followedByViewer) {
      console.log(`  ⚠ ${handle}: privado e você não segue — impossível ler seguidores. Pulando.`);
      cp = {
        handle,
        userId: profile.userId,
        isPrivate: true,
        reportedFollowerCount: profile.followerCount,
        nextMaxId: null,
        done: true,
        followers: [],
      };
      await saveCheckpoint(cp);
      return;
    }

    cp = {
      handle,
      userId: profile.userId,
      isPrivate: profile.isPrivate,
      reportedFollowerCount: profile.followerCount,
      nextMaxId: null,
      done: false,
      followers: [],
    };
  } else {
    console.log(`  ↻ ${handle}: retomando (${cp.followers.length} já coletados)...`);
  }

  const seen = new Set(cp.followers.map((f) => f.pk));

  // Pagina até o cursor acabar.
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { followers, nextMaxId } = await client.getFollowersPage(
      cp.userId,
      cp.nextMaxId,
      PAGE_SIZE,
    );

    for (const f of followers) {
      if (!seen.has(f.pk)) {
        seen.add(f.pk);
        cp.followers.push(f);
      }
    }

    cp.nextMaxId = nextMaxId;
    await saveCheckpoint(cp);
    process.stdout.write(
      `\r  … ${handle}: ${cp.followers.length}/${cp.reportedFollowerCount} seguidores`,
    );

    if (!nextMaxId) break;
    await sleep(jitter(PAGE_DELAY_MS));
  }

  cp.done = true;
  await saveCheckpoint(cp);

  const out: ProfileFollowers = {
    handle: cp.handle,
    userId: cp.userId,
    isPrivate: cp.isPrivate,
    collectedAt: new Date().toISOString(),
    reportedFollowerCount: cp.reportedFollowerCount,
    followers: cp.followers,
  };
  await writeFile(join(OUT_DIR, `${handle}.json`), JSON.stringify(out, null, 2));
  console.log(`\n  ✓ ${handle}: ${cp.followers.length} seguidores salvos.`);
}

async function main(): Promise<void> {
  await mkdir(OUT_DIR, { recursive: true });
  await mkdir(CHECKPOINT_DIR, { recursive: true });

  const session = await loadSession();
  const targets = await loadTargets();
  const client = new IgClient(session);

  console.log(`Coletando seguidores de ${targets.length} perfil(is). Ritmo lento — segura.\n`);

  for (let i = 0; i < targets.length; i++) {
    const handle = targets[i]!;
    console.log(`[${i + 1}/${targets.length}] @${handle}`);
    try {
      await collectProfile(client, handle);
    } catch (err) {
      if (err instanceof RateLimitedError) {
        console.error(`\n  ✗ ${handle}: ${err.message}`);
        console.error(
          `  Progresso salvo no checkpoint. Pare agora, espere algumas horas ` +
            `e rode de novo para retomar.`,
        );
        if (err.kind === "login_required" || err.kind === "checkpoint") process.exit(1);
        // rate limit: encerra educadamente para não piorar o bloqueio.
        process.exit(1);
      }
      console.error(`\n  ✗ ${handle}: ${(err as Error).message}`);
    }

    if (i < targets.length - 1) await sleep(jitter(PROFILE_DELAY_MS));
  }

  console.log(`\nPronto. Saída em ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
