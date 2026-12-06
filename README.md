[![Capa do RPG Linguagem de Programas: montanhas e pinheiros low-poly, um dado D20 com o símbolo de código e o título do jogo](public/og-image.png)](https://meusestudos.github.io/RPG-LP-Mundos/)

[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](LICENSE.md)

Um universo em que as linguagens de programação são personagens. Cada uma tem personalidade, habilidades, forças e fraquezas inspiradas nas suas características técnicas e nos seus usos reais. As batalhas são problemas de verdade do mundo da programação, e só avança quem aprende, entende o código e resolve o desafio.

**Jogar:** https://meusestudos.github.io/RPG-LP-Mundos/ · **Repositório:** [meusestudos/RPG-LP-Mundos](https://github.com/meusestudos/RPG-LP-Mundos)

PWA de RPG 3D low-poly, **offline-first**, feito para arte-educação em programação. Um projeto **Arte & Tecnologia**.

> **Portfólio Arte & Tecnologia:** o texto oficial da descrição deste projeto na seção [#projetos](https://arte-tecnologia.github.io/_/#projetos) ainda não foi integrado. Há um espaço reservado em `src/data/project.js` (`PORTFOLIO_DESCRIPTION`), exibido na tela "Sobre o projeto".

## O que tem no jogo

- **3 mapas low-poly** (Three.js + física cannon-es)
  - **Floresta da Sintaxe** (iniciante, lógica): relevo montanhoso, pinheiros facetados, trilha de pedra, cubos de dados luminosos.
  - **Arquipélago Assíncrono** (intermediário, web e APIs): ilhas flutuantes, pontes de energia (uma delas exige salto preciso), checkpoints ao cair no vazio.
  - **Cidadela do Kernel & Memória** (avançado, baixo nível): relevo geométrico, monolitos de dados e zonas de gravidade alterada que levam às plataformas.
- **3 personagens-linguagem** com fichas, ilustrações SVG em estilo mangá (classificação livre) e mecânicas que espelham a linguagem real:
  - **Pyra, a Alquimista Versátil** (Python): crítico no primeiro acerto (prototipagem), `pip install` elimina alternativas, fraca em performance, sofre *Runtime TypeError* sem o escudo de Type Hints.
  - **Kaito, o Tecelão Assíncrono** (JavaScript/TypeScript): dano x1,5 em assíncrono, web e DOM, `Promise.all` dá golpe duplo, fica confuso com coerção de tipos sem a Armadura TypeScript, mais lento no mapa (node_modules).
  - **Valkyrie Ferrum, a Guardiã da Memória** (Rust): dano x1,6 e resistência em memória e concorrência (Borrow Checker), mas gasta o primeiro golpe compilando e é inflexível com erros.
- **Mestre do Jogo (Game Master Engine)**: narra, administra turnos, adapta a dificuldade (dicas e inimigos mais fracos se você erra seguido; inimigos mais fortes em sequências de acertos) e registra o Diário de Bordo.
- **14 batalhas com problemas reais** (versões técnicas e infantis): laço infinito, off-by-one, recursão sem caso base, memoização, tipagem, event loop, coerção, `fetch` e CORS, `Promise.all`, DOM e XSS, vazamento de memória, ponteiro pendente, condição de corrida, cache e Big-O, deadlock.
- **"O que aprendi até agora?"**: botão no HUD (atalho `J`) que pausa o jogo com GSAP e traduz cada evento vivido para a prática real.
- **Grimório do Mestre**: importar roteiros `.json`, criar roteiros em formulário visual, exportar e remover. Tudo salvo no `localStorage`.
- **Certificado Simbólico de Trajetória** em PDF (jsPDF), gerado offline, com nome, data, mapa, personagem e competências dominadas.
- **Perfis de jogador** no mesmo aparelho, cada um com faixa etária, partida salva, **histórico de partidas** e **ranking de pontos** (acertos com bônus de sequência, cubos, bugs derrotados e campanhas concluídas).
- **Perfil infantil (até 15 anos)**: perguntas próprias (`kidsChallenges`) com explicações passo a passo e analogias do dia a dia, fichas de personagem em linguagem simples, dicas automáticas e bugs mais fracos.
- **Perguntas únicas**: cada pergunta aparece uma só vez por partida (3 por batalha, 84 no total entre os dois perfis). Se as perguntas acabam antes do inimigo cair, ele recua e a pessoa segue em frente; ninguém perde a partida.
- **Retomar de onde parou**: o jogo salva a tela e a partida (posição, inimigos, cubos, pontos) e reabre no mesmo lugar. Sair pelo botão voltar, fechar a aba ou encerrar uma partida pede confirmação.
- **Pontuação**: acerto 100 pts + bônus de sequência (20 por acerto seguido, até +100), dica pedida −25, cubo de dados 30, bug derrotado 150 (60 se ele recuar), poção do Mestre −50 e campanha concluída 300 + 2× a taxa de acerto. Os valores ficam em `POINTS`, no topo de `src/engine/gameMaster.js`.
- **PWA**: manifest, service worker (Workbox) com precache de todos os scripts e assets, instalável e 100% offline após o primeiro acesso.

## Onde os dados ficam salvos

Tudo o que é cadastrado no jogo fica salvo **somente no aparelho de quem joga**, dentro do navegador, no **armazenamento local (`localStorage`)**. O jogo não tem servidor nem banco de dados: **nenhum dado é enviado para a internet**.

| O que é salvo | Chave no `localStorage` |
| --- | --- |
| Perfis dos jogadores (nome, faixa etária, cor) e o perfil atual | `rpg-ldp:profiles` |
| Partida em andamento e última tela de cada perfil | `rpg-ldp:save:<id-do-perfil>` |
| Histórico de partidas (base do ranking) | `rpg-ldp:history` |
| Roteiros criados ou importados no Grimório do Mestre | `rpg-ldp:custom-campaigns` |
| Última tela aberta (tela inicial ou perfil) | `rpg-ldp:last-screen` |
| (legado) Nome único da primeira versão, migrado para um perfil e depois ignorado | `rpg-ldp:name` |

As chaves estão definidas em `src/engine/profiles.js` (`PROFILES_KEY`, `HISTORY_KEY`, `SAVE_PREFIX`), `src/engine/campaigns.js` (`STORAGE_KEY`) e `src/main.js` (`LAST_SCREEN_KEY`). **Não mude o prefixo `rpg-ldp:`** sem criar uma migração, senão os dados já salvos nos aparelhos deixam de ser encontrados.

Em linguagem simples (a mesma explicação aparece no app: tela inicial › "Onde meus dados ficam?", na criação de jogador, no ranking e em "Sobre o projeto"):

- Os dados moram **neste aparelho e neste navegador**, como um caderno guardado dentro do celular ou do computador.
- **Limpar os dados de navegação** (cache, cookies e dados de sites) ou desinstalar o app **apaga** perfis, partidas, histórico, ranking e roteiros do Grimório.
- Em **outro aparelho ou outro navegador**, o jogo começa do zero: os dados não são sincronizados.
- **Abas anônimas/privadas** apagam tudo ao serem fechadas.
- Para guardar um roteiro do Grimório, use **⬇ JSON** para exportá-lo e importe-o de novo onde quiser.
- O **certificado em PDF** é gerado no aparelho e salvo na pasta de downloads.
- O **service worker** guarda no cache do navegador apenas os arquivos do jogo (código, imagens e ícones) para funcionar offline, sem dados pessoais.

## Estrutura de pastas

```
├── index.html                  # HTML de entrada (título, meta de compartilhamento Open Graph/Twitter, favicon)
├── vite.config.js              # base path do GitHub Pages + PWA (manifest.json e sw.js)
├── package.json                # dependências e scripts (dev, build, preview, icons)
├── LICENSE.md                  # licença CC BY-NC-SA 4.0 (cabeçalho + texto legal oficial)
├── public/                     # copiado como está para a raiz do site publicado
│   ├── favicon.svg             # emblema D20 low-poly + </>
│   ├── thumbnail.svg           # capa de compartilhamento 1200x630 (fonte vetorial editável)
│   ├── og-image.png            # capa rasterizada usada nas redes sociais (gerada do SVG)
│   ├── badges/                 # selo da licença usado no rodapé (local, funciona offline)
│   ├── apple-touch-icon.png    # ícone da tela inicial no iPhone/iPad
│   └── icons/                  # ícones PWA 192, 512 e maskable
├── scripts/generate-icons.mjs  # regenera os PNGs a partir dos SVGs (Playwright)
├── src/
│   ├── main.js                 # ponto de entrada: telas, HUD, batalha, diário, ranking, conclusão, rodapé, salvar/retomar
│   ├── data/
│   │   ├── characters.js       # fichas (técnica e infantil), forças, fraquezas e habilidades
│   │   ├── maps.js             # metadados dos mapas (nome, nível, descrição, cores)
│   │   ├── project.js          # resumo + ESPAÇO RESERVADO do texto do portfólio
│   │   └── campaigns/*.json    # Roteiros do Mestre oficiais (um por mapa)
│   ├── engine/
│   │   ├── gameMaster.js       # narração, dificuldade adaptativa, pontos, diário, salvar/retomar
│   │   ├── battle.js           # motor de batalha por turnos (forças e fraquezas aplicadas aqui)
│   │   ├── campaigns.js        # carregar, validar, importar e salvar roteiros
│   │   └── profiles.js         # perfis, partida salva por perfil, histórico e ranking
│   ├── world/
│   │   ├── World.js            # cena, física, câmera GSAP, gatilhos
│   │   ├── maps.js             # construção dos 3 mapas
│   │   ├── props.js            # pinheiros, cubos, inimigos, portal, avatares
│   │   └── input.js            # teclado, mouse e toque
│   ├── ui/
│   │   ├── portraits.js        # ilustrações SVG estilo mangá (personagens, bugs e Mestre)
│   │   ├── grimoire.js         # Grimório do Mestre
│   │   ├── certificate.js      # certificado em PDF
│   │   └── dom.js              # modais, toasts, escape de HTML, destaque de código
│   └── styles/main.css         # todo o visual (cores em variáveis no topo, em :root)
└── .github/workflows/deploy.yml # build + deploy automático no GitHub Pages
```

## Rodar localmente

Requer Node.js 20 ou mais recente.

```bash
npm install
npm run dev       # servidor de desenvolvimento em http://localhost:5173/RPG-LP-Mundos/
npm run build     # gera a pasta dist/ (com manifest.json e sw.js)
npm run preview   # serve o build para testar o modo offline/PWA
```

Para servir na raiz de um domínio próprio, use `BASE_PATH=/ npm run build`.

## Publicar no GitHub Pages

1. Envie o código para a branch `main` do repositório.
2. No GitHub, abra **Settings → Pages** e, em **Build and deployment → Source**, escolha **GitHub Actions** (só na primeira vez).
3. O workflow `.github/workflows/deploy.yml` roda a cada push na `main`: instala, faz o build com o base path do repositório e publica `dist/`.
4. O jogo fica em `https://<usuario-ou-org>.github.io/RPG-LP-Mundos/`.

## Criar novos roteiros (Grimório do Mestre)

No jogo, abra **Grimório do Mestre** e use o formulário ou importe um `.json`. O botão **Baixar modelo** gera um exemplo completo. Formato resumido:

```json
{
  "title": "Meu Roteiro",
  "mapId": "floresta",
  "intro": ["Fala de abertura do Mestre"],
  "outro": "Fala de encerramento",
  "lore": [{ "title": "Conceito", "text": "Revelado ao tocar em um cubo de dados" }],
  "encounters": [
    {
      "enemy": { "name": "Bug de Exemplo", "hp": 100, "attack": 20, "color": "#e0525b", "shape": "golem" },
      "intro": "Um bug aparece!",
      "challenges": [
        {
          "tag": "logic",
          "prompt": "Qual é o resultado de 2 + 2 * 3?",
          "language": "python",
          "code": "print(2 + 2 * 3)",
          "options": ["8", "12", "10", "7"],
          "answer": 0,
          "hint": "Multiplicação antes da soma.",
          "explanation": "A precedência faz 2 * 3 primeiro."
        }
      ],
      "lesson": { "event": "Você derrotou o Bug de Exemplo.", "practice": "Você aprendeu precedência de operadores." },
      "skills": ["Precedência de operadores"]
    }
  ]
}
```

- `mapId`: `floresta`, `arquipelago` ou `cidadela`.
- `shape`: `golem`, `ghost`, `hydra`, `fairy` ou `kraken`.
- `tag` ativa forças e fraquezas: `logic`, `readability`, `types`, `performance`, `data`, `async`, `web`, `dom`, `memory`, `concurrency`.
- `answer` é o índice (a partir de 0) da alternativa correta. As alternativas são embaralhadas no jogo.
- Campos opcionais de cada encontro: `id`, `kidsChallenges` (mesmo formato de `challenges`, usado no perfil infantil; sem ele, crianças recebem as perguntas técnicas) e `lesson.kidsPractice` (explicação simples no Diário).
- Campos opcionais do roteiro: `id`, `level`, `author`, `description`, `version` e `skills`. A validação completa, com mensagens de erro em português, está em `validateCampaign` (`src/engine/campaigns.js`).
- Cada pergunta aparece uma vez por partida, então coloque **pelo menos 3 desafios por encontro** (os roteiros oficiais têm 3 técnicos e 3 infantis).

## Manutenção manual

Guia rápido de onde mexer para as alterações mais comuns. Depois de qualquer mudança, rode `npm run build` para conferir se nada quebrou e faça o push na `main` para publicar.

| Quero mudar... | Onde |
| --- | --- |
| Perguntas, falas do Mestre, inimigos e lições dos mapas oficiais | `src/data/campaigns/*.json` (mesmo formato do Grimório; perguntas infantis em `kidsChallenges`) |
| Fichas, forças e fraquezas dos personagens | textos em `src/data/characters.js`; o efeito real de cada força/fraqueza está em `src/engine/battle.js` |
| Nome, nível e descrição dos mapas | `src/data/maps.js` (a geometria 3D fica em `src/world/maps.js`) |
| Pontos e regras de dificuldade | `POINTS` e `onTurn` em `src/engine/gameMaster.js` |
| Textos das telas, rodapé e "Onde meus dados ficam?" | `src/main.js` (rodapé em `FOOTER_HTML`, perto da função `screen`) |
| Cores e visual | variáveis em `:root`, no topo de `src/styles/main.css` |
| Texto oficial do portfólio na tela "Sobre o projeto" | `PORTFOLIO_DESCRIPTION` em `src/data/project.js` |
| Nome e descrição do app instalado (PWA) | `manifest` em `vite.config.js` |

### Imagem de compartilhamento (thumbnail)

- A capa que aparece ao compartilhar o link (WhatsApp, LinkedIn, redes sociais) é `public/og-image.png`, 1200x630, declarada em `index.html` nas tags `og:image` e `twitter:image`.
- Para mudar a arte, edite `public/thumbnail.svg` e rode `npm run icons` (precisa do Playwright: `npm install --no-save playwright && npx playwright install chromium`). O script também regenera os ícones do PWA a partir de `public/favicon.svg`.
- As URLs dessas tags precisam ser **absolutas** (com `https://...`). Se o repositório mudar de nome, atualize `og:url`, `og:image`, `twitter:image` e `canonical` em `index.html`, o base path em `vite.config.js` e os links deste README.
- As redes guardam a capa em cache. Depois de trocar a imagem, force a atualização em [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) ou [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/).

### Depuração

No console do navegador, `window.__RPG__` dá acesso ao Mestre (`gm`), ao estado das telas (`state`) e ao mundo 3D (`world`). Para começar do zero, limpe as chaves `rpg-ldp:*` em **DevTools › Application › Local Storage**.

## Controles

- `W A S D` ou setas: andar · `Espaço`: pular
- Arrastar o mouse ou `Q`/`E`: girar a câmera · roda do mouse: zoom
- `J`: O que aprendi · `Esc`: pausa
- Celular: joystick à esquerda, arrastar à direita para girar, botão de pulo

## Tecnologias

[Vite](https://vite.dev) · [Three.js](https://threejs.org) · [cannon-es](https://github.com/pmndrs/cannon-es) · [GSAP](https://gsap.com) · [vite-plugin-pwa / Workbox](https://vite-pwa-org.netlify.app) · [jsPDF](https://github.com/parallax/jsPDF)

## Licença

[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](LICENSE.md)

Copyright © 2026 [Marina Micas Jardim](https://www.linkedin.com/in/marinamicas/) | marinamicas

Este projeto está licenciado sob a Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0).

O que você pode e deve fazer:

- ✅ **Compartilhar e adaptar:** você pode copiar, redistribuir e criar modificações a partir deste código.
- 📌 **Dar os devidos créditos:** é obrigatório atribuir a autoria original a Marina Micas Jardim | marinamicas, indicar se foram feitas alterações e incluir um link para este repositório original: https://github.com/meusestudos/RPG-LP-Mundos.
- 🚫 **Uso não comercial:** você não pode usar este material ou suas modificações para fins comerciais.
- 🔄 **Compartilha igual (Share Alike):** se você modificar ou criar algo baseado neste código, deverá distribuir a sua contribuição sob esta mesma licença.

Para mais detalhes, consulte o arquivo [LICENSE.md](LICENSE.md) ou acesse o [texto oficial da licença](https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode).

No jogo, o rodapé de todas as telas mostra o selo da licença (link para o `LICENSE.md`) e o crédito "© 2026 Desenvolvido por Marina Micas Jardim.". Para alterá-lo, edite `FOOTER_HTML` e `LICENSE_URL` em `src/main.js`.
