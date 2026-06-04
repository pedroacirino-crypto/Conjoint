# Coletor de seguidores do Instagram (one-shot)

Coleta **única** da lista de seguidores de um conjunto de perfis-alvo, para
depois cruzar quem aparece em comum. Roda **na sua máquina**, com a **sua
sessão logada**.

> ⚠️ **Leia antes de usar.**
> - Isto acessa endpoints internos/não-documentados do Instagram usando a sua
>   sessão. É **acesso automatizado e vai contra os Termos de Uso** do
>   Instagram. Use por sua conta e risco, preferencialmente com uma **conta
>   descartável** (não a sua principal).
> - O coletor já vai **devagar de propósito** (pausas aleatórias entre páginas e
>   entre perfis). Não acelere — é isso que reduz o risco de bloqueio.
> - Para perfis **privados** que a sua conta **não segue**, é impossível ler os
>   seguidores: o coletor detecta e pula.
> - Para perfis **muito grandes**, o Instagram não deixa paginar a lista inteira;
>   você obtém só uma parte.
> - A ferramenta infere uma característica privada de terceiros. Pense em quem
>   terá acesso ao resultado e trate tudo como **probabilidade**, não verdade.

## 1. Pegar os cookies da sua sessão

Logado no `instagram.com` pelo navegador, abra o DevTools → Application →
Cookies → `https://www.instagram.com` e copie três valores:

- `sessionid`
- `csrftoken`
- `ds_user_id`

Copie `scripts/ig-data/session.example.json` para `scripts/ig-data/session.json`
e cole os valores. (Alternativa: exportar como variáveis de ambiente
`IG_SESSIONID`, `IG_CSRFTOKEN`, `IG_DS_USER_ID`.)

## 2. Listar os perfis-alvo

Crie `scripts/ig-data/targets.txt` com um handle por linha (veja
`targets.example.txt`).

## 3. Rodar

```bash
pnpm --filter @workspace/scripts run collect:ig
```

A coleta é **resumível**: se cair ou o Instagram bloquear, o progresso fica
salvo em `scripts/ig-data/checkpoints/`. Espere algumas horas e rode de novo —
ele retoma de onde parou e pula o que já terminou.

## Saída

Um arquivo por perfil em `scripts/ig-data/out/<handle>.json`:

```json
{
  "handle": "fulano",
  "userId": "123",
  "isPrivate": false,
  "collectedAt": "2026-06-04T12:00:00.000Z",
  "reportedFollowerCount": 1234,
  "followers": [{ "pk": "...", "username": "...", "fullName": "...", "isPrivate": false, "isVerified": false }]
}
```

Toda a pasta `scripts/ig-data/` é ignorada pelo git (contém cookies e dados
pessoais). É sobre esses JSONs que o cruzamento n-pra-n vai rodar depois.
