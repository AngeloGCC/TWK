# TWK — Three Wise Kings

Software multiplataforma de **Astrologia Ocidental Tradicional** (helenística, medieval e renascentista), 100% **offline-first**, com efemérides **Swiss Ephemeris** embutidas diretamente na memória do aplicativo via WebAssembly.

## Recursos Implementados

- **Efemérides Offline (Swiss Ephemeris WASM):** `swisseph.wasm` + `swisseph.data` embutidos no pacote (e pré-cacheados pelo Service Worker PWA), com suporte a calendários **Juliano** e **Gregoriano**, zodíaco **Tropical** e **Sideral** e Horário Local Médio (**LMT**).
- **Sistemas de Casas:** **Placidus** e **Regiomontanus** em destaque na barra principal, além de **Signos Inteiros (Whole Sign)**, **Alcabício (Alcabitius)**, **Porfírio** e **Campanus**.
- **Interface inspirada no Aspectarian:**
  - Temas **Escuro** e **Claro** com roda vetorial SVG de alta precisão e opção de **Mapa Quadrado Tradicional** (estilo Bonatti / Lilly).
  - Workspace com **múltiplas abas**, **Bi-Roda / Multi-Roda**, **Details Sidebar interativo** (clique em planetas, cúspides, aspectos ou estrelas na roda) e **barra de animação/retificação em tempo real**.
  - Exportação da roda em **SVG**, **PNG** e impressão/PDF limpa.
- **Núcleo Tradicional Completo:**
  - 7 planetas clássicos (com opção de ativar externos), Nodos (Médio/Verdadeiro), Seita (Diurno/Noturno), Dignidades Essenciais (Termos Egípcios, Ptolomaicos, Lilly e Caldeus; Triplicidades Doroteu, Ptolomeu e Lilly; Faces Caldeias) e Acidentais (Cazimi, Combusto, Sob os Raios, Oriental/Ocidental, Hayz/Halb, Velocidade, Fase Helíaca, Via Combusta, Cerco, Lua Fora de Curso, OOB).
  - Aspectos Ptolomaicos (Moiety, Signo Inteiro ou Orbes customizadas), Aplicação/Separação, Recepção e Recepção Mútua, Antíscia/Contra-Antíscia, Aversão e **Dinâmicas Horárias** (Translação de Luz, Coleta de Luz, Proibição/Frustração, Refrenação, Considerações Antes do Julgamento e Horas Planetárias).
  - **Partes/Lotes Árabes** com inversão diurna/noturna configurável e criador de lotes personalizados (`A + B − C`).
- **Estrelas Fixas Customizáveis (CSV & XLSX):**
  - Tabela editável manualmente com as colunas exatas: **Nome | Id | Constelação | Posição | Grau de Orbe**.
  - Marcação automática na roda do mapa e detecção de conjunções (respeitando o **Grau de Orbe** individual de cada estrela) com planetas, cúspides (1–12 / ASC / MC), partes árabes, nodos e sizígia, além de **Parans**.
  - Importação e exportação em **CSV** (UTF-8 com BOM, separador `,` ou `;`) e **XLSX** (Excel).
- **Previsões & Técnicas Avançadas:**
  - **Profecções** Anuais e Mensais, **Firdaria** (Bonatti e Abu Ma'shar), **Liberação Zodiacal (L1–L4)** com *Loosing of the Bond* e Picos, **Direções Primárias** (Regiomontanus, Placidus, Campanus, Zodiacal; chaves Naibod, Ptolomeu, Cardan, Arco Solar), **Distribuições pelos Termos (Divisor & Participante)**, **Almuten Figuris (Ibn Ezra)**, **Hyleg & Alcochoden**, **Decênios**, **Revolução Solar & Lunar**, **Retificação (Animodar & Trutina de Hermes)**, **Linha do Tempo Integrada**, **Buscador de Eleições Tradicionais** e **Mundana (Eclipses, Ingressos Sazonais e Grandes Conjunções)**.
- **Contas Pessoais Offline-First:**
  - Múltiplas contas locais (com proteção opcional por senha/PIN via PBKDF2), memória isolada de mapas, tabela própria de estrelas fixas, backup/restauração offline (`.twk.json`) e contrato `CloudSyncProvider` pronto para sincronização opcional em nuvem.

## Como Executar & Empacotar

### 1. Desenvolvimento / Web & PWA (Windows, Linux, macOS, iOS, Android)
```bash
npm install
npm run dev      # Servidor local
npm run build    # Gera pacote de produção + Service Worker PWA offline em dist/
npm run preview  # Pré-visualização local do build PWA
```

### 2. Desktop Nativo (Windows `.exe`, Linux `.AppImage`/`.deb`, macOS `.dmg`)
```bash
npm install -D electron electron-builder
npm run build
npm run electron:start   # Testar janela desktop localmente
npm run electron:build   # Gerar instaladores em release/
```

### 3. Mobile Nativo (Android `.apk`/`.aab` e iOS/iPadOS `.ipa`)
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npm run build
npx cap add android
npx cap add ios
npm run cap:sync
npx cap open android     # Abrir no Android Studio
npx cap open ios         # Abrir no Xcode (macOS)
```

### 4. Publicação Online (GitHub Pages + Supabase)

1. **Banco de dados no Supabase:**
   - Crie um projeto em [supabase.com](https://supabase.com).
   - Abra o **SQL Editor**, cole e execute todo o conteúdo de [supabase/schema.sql](supabase/schema.sql) (cria as tabelas `profiles`, `charts`, `shared_charts`, `user_state`, políticas RLS e trigger de perfil).
   - Em **Project Settings → API**, copie **Project URL** e a chave pública **anon / publishable**.
   - Em **Authentication → URL Configuration**, adicione sua URL do GitHub Pages (ex.: `https://SEU_USUARIO.github.io/twk/`) em **Site URL** e **Redirect URLs**.
2. **Deploy automático no GitHub Pages:**
   - Crie o repositório no GitHub (ex.: `twk`) e suba o código na branch `main`.
   - Em **Settings → Secrets and variables → Actions**, adicione:
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
   - Em **Settings → Pages**, em **Source**, selecione **GitHub Actions**.
   - O workflow `.github/workflows/deploy-pages.yml` roda os testes, faz o build PWA offline com `swisseph.wasm`/`swisseph.data` e publica automaticamente.

### 5. Testes Automatizados
```bash
npm test
```

## Licença
Este projeto utiliza `swisseph-wasm` (Swiss Ephemeris v2.10.03), sujeito à licença **AGPL-3.0-or-later** (ou licença comercial da Astrodienst AG para distribuição proprietária).
