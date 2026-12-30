import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Code2, ExternalLink, Search, X } from 'lucide-react';

interface HelpGuideModalProps {
  onClose: () => void;
}

interface GuideItem {
  title: string;
  forBeginners: string;
  howToUse: string;
  where: string;
  details: string[];
  technical?: string[];
  manualAnchor?: string;
}

interface GuideSection {
  id: string;
  label: string;
  icon: string;
  items: GuideItem[];
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'beginners',
    label: 'Para Iniciantes',
    icon: '🌱',
    items: [
      {
        title: 'Astrologia Ocidental Tradicional vs. Moderna',
        forBeginners:
          'Serve para entender o mapa do céu de forma objetiva e prática, como faziam Ptolomeu, Doroteu, Bonatti, William Lilly e Culpeper — avaliando caráter, acontecimentos concretos, saúde e previsões.',
        howToUse:
          'Comece sempre olhando a aba "Resumo" (Seita, Temperamento e Planeta Mais Forte) antes de mergulhar em aspectos e previsões.',
        where: 'Base de todo o TWK',
        manualAnchor: 'preface',
        details: [
          'Usa os 7 planetas clássicos (Sol, Lua, Mercúrio, Vênus, Marte, Júpiter e Saturno) como regentes dos 12 signos.',
          'Urano e Netuno só entram como "estrelas fixas moventes" em conjunção ou oposição exata a um planeta clássico (configurável em ⚙).',
        ],
        technical: [
          'Motor offline Swiss Ephemeris v2.10.03 (swisseph.wasm + swisseph.data em memória), anos −3000 a +3000.',
          'Calendário auto: Juliano antes de 15/10/1582 (15821015), Gregoriano a partir dessa data.',
          'Zodíaco Tropical (padrão) ou Sideral (Fagan-Bradley, Lahiri, Aldebaran 15° Touro).',
        ],
      },
      {
        title: 'Os 5 Tipos de Mapa (Natal, Horário, Elecional, Rev. Solar e Mundano)',
        forBeginners:
          'Serve para escolher qual tipo de mapa levantar conforme sua necessidade: vida (Natal), pergunta pontual (Horária), escolher uma data (Elecional), o ano do aniversário (Rev. Solar) ou o ano de um país (Mundano).',
        howToUse:
          'Clique em "+ Novo Mapa", escolha a Categoria e digite data, hora e cidade (ou use "Meu Local" para levantar na hora atual).',
        where: 'Botão "+ Novo Mapa" e abas do cabeçalho',
        manualAnchor: 'ch01',
        details: [
          'Natal: hora e cidade exatas do nascimento.',
          'Horária: instante exato em que surge uma pergunta séria.',
          'Elecional: escolha de um momento favorável futuro para iniciar um projeto.',
          'Revolução Solar: retorno exato do Sol ao grau natal a cada aniversário.',
          'Mundano: ingresso do Sol em 0° de Áries calculado para a capital de um país.',
        ],
        technical: [
          'Categorias suportadas: natal, horary, electional, mundane, return e event, com classificação Rodden (AA/A/B/C/DD/X).',
          'Fuso histórico offline via IANA/ICU (Intl.DateTimeFormat, passo 0,25 h); antes de 1884 usa LMT (lon / 15).',
        ],
      },
      {
        title: 'Signos, Casas e Ângulos (AC, MC, DC, IC)',
        forBeginners:
          'Serve para ler o básico de qualquer mapa: o Signo mostra "como" o planeta age, a Casa mostra "em qual área da vida" ele atua e os 4 Ângulos são os pontos mais fortes do mapa.',
        howToUse:
          'Clique em qualquer planeta ou linha de casa diretamente na roda do mapa para abrir o cartão explicativo no topo da coluna direita.',
        where: 'Roda do Mapa e aba "Resumo"',
        manualAnchor: 'ch01',
        details: [
          'AC (Casa 1): corpo, temperamento, aparência e início de tudo.',
          'MC (Casa 10): carreira, honra, reputação e realizações públicas.',
          'DC (Casa 7): casamento, noivos, sócios e adversários declarados.',
          'IC (Casa 4): família, lar, pais, raízes e bens imóveis.',
        ],
        technical: [
          '6 sistemas de casas via Swiss Ephemeris: Placidus (P), Regiomontanus (R), Signos Inteiros (W), Alcabício (B), Porfírio (O) e Campanus (C).',
          '4 predefinições em 1 clique: Clássico (Placidus), Horária/Lilly (Regiomontanus), Helenístico/Valens (Whole Sign) e Medieval/Bonatti (Alcabício).',
        ],
      },
    ],
  },
  {
    id: 'wheel_time',
    label: 'Mapa & Tempo Real',
    icon: '⏱',
    items: [
      {
        title: 'Arrastar Astros e Ângulos (+ Ctrl para parar signos)',
        forBeginners:
          'Serve para avançar ou recuar o tempo visualmente mexendo diretamente num astro da roda — ótimo para ver quando um planeta muda de signo, forma um aspecto exato ou ajustar o Ascendente.',
        howToUse:
          'Clique e segure em qualquer planeta (ou em AC/MC) e arraste no sentido anti-horário para avançar o tempo (ou horário para voltar). Segure Ctrl para travar o anel dos signos parado e Shift para ajuste 10× mais fino.',
        where: 'Roda do Mapa',
        manualAnchor: 'ch02',
        details: [
          '1° do Sol ≈ 1 dia; 1° da Lua ≈ 1h50m; 1° de AC ou MC ≈ 4 minutos.',
          'Um clique rápido sem arrastar apenas seleciona o astro sem alterar o horário.',
        ],
        technical: [
          'Limiar de ativação: 4 px; Shift reduz sensibilidade para 0,1×; clamp máximo de ±400 anos.',
          'Newton-Raphson em tempo real: Sol/Lua (4 iter., tol. 0,0004°), AC/MC (5 iter., derivada central eps 0,0005 d, tol. 0,001°), planetas lentos (3 iter. se diretos e |Δ| ≤ 12°).',
        ],
      },
      {
        title: 'Modo "Ao Vivo (1s)" e Aceleração (1× a 10×)',
        forBeginners:
          'Serve para ver o céu se movendo em tempo real (a cada segundo) ou assistir aos planetas caminharem acelerados na sua frente para localizar trânsitos e janelas favoráveis.',
        howToUse:
          'Na barra inferior, clique em "● Ao Vivo" para atualizar a cada 1 segundo (exibindo segundos de arco do AC e da Lua), ou escolha um passo (1 seg até 1 ano) e clique em ◀ / ▶ ou 1×, 2×, 3×, 5×, 10×.',
        where: 'Barra inferior de tempo',
        manualAnchor: 'ch02',
        details: [
          'Segure Ctrl durante animações rápidas (dias/meses) para manter o zodíaco imóvel enquanto os planetas orbitam.',
          'Use −5m, −1m, +1m, +5m, "Salvar Hora" para retificação fina e "Capturar Aba" para congelar o instante sem parar o Ao Vivo.',
        ],
        technical: [
          '10 passos: 1s, 10s, 1m, 4m (~1° MC), 15m, 1h, 1d, 7d, 1 mês (30,4375 d) e 1 ano (365,2422 d).',
          'Reprodução em 10 FPS (100 ms) com acumulação fracionária acima de 1s; pausa automática ao iniciar arrasto na roda.',
        ],
      },
      {
        title: 'Camadas, Multi-Abas, Zoom, SVG/PNG e Mapa Quadrado',
        forBeginners:
          'Serve para adaptar a visualização à escola desejada, controlar quais anéis/estrelas aparecem e trabalhar com vários mapas abertos ao mesmo tempo.',
        howToUse:
          'Troque casas no cabeçalho ("Placidus | Regiomontanus | Outros"), abra novas abas em "+ Aba", ajuste em "👁 Camadas", dê zoom em −/100%/+ ou clique no ícone de grade para o Mapa Quadrado medieval.',
        where: 'Cabeçalho, Barra de Abas e canto superior direito da roda',
        manualAnchor: 'ch02',
        details: [
          'Botão "Expandir" recolhe o painel lateral para deixar a roda em tela ampla.',
          'Botões SVG, PNG e Impressora exportam o mapa em alta resolução ou PDF limpo.',
        ],
        technical: [
          'ChartWheel SVG 1020×820: anti-colisão spreadAngles() (16 passadas) e relaxamento vertical das etiquetas estelares (8 passadas).',
          'Exportação PNG rasteriza em 1840×1520 px; Zoom de 85% a 160% (passos de 15%); SquareChart em 600×600 px.',
        ],
      },
    ],
  },
  {
    id: 'overview_tab',
    label: 'Resumo, Temp. & Fisiognomia',
    icon: '📋',
    items: [
      {
        title: 'Seita do Mapa (Diurno / Noturno) e Regente de Seita',
        forBeginners:
          'Serve para saber qual "equipe" de planetas age de forma mais construtiva no mapa. A mesma posição de Marte ou Saturno muda bastante entre um mapa de dia e um mapa de noite.',
        howToUse:
          'Verifique o cartão "Seita do Mapa" logo no topo do Resumo: Diurno (Sol acima do horizonte, Casas 7–12) ou Noturno (Sol abaixo, Casas 1–6).',
        where: 'Painel lateral → Resumo',
        manualAnchor: 'ch03',
        details: [
          'Equipe Diurna: Sol (chefe), Júpiter (maior benéfico) e Saturno (maléfico mais moderado de dia).',
          'Equipe Noturna: Lua (chefe), Vênus (maior benéfico) e Marte (maléfico mais moderado à noite).',
        ],
        technical: [
          'Calculada geometricamente contra o eixo ASC/DSC (180° ≤ norm360(Sol − ASC) < 360° → diurno), garantindo precisão mesmo em Signos Inteiros.',
        ],
      },
      {
        title: 'Dia Planetário e Horas Planetárias Desiguais',
        forBeginners:
          'Serve para identificar o planeta que rege o dia e a hora exata do mapa — essencial na Astrologia Horária (radicalidade), na Elecional e na medicina tradicional.',
        howToUse:
          'Consulte o cartão "Dia & Hora Planetária" no Resumo. O TWK calcula automaticamente o nascer e o pôr do Sol reais na cidade do mapa e divide o dia e a noite em 12 horas desiguais cada.',
        where: 'Painel lateral → Resumo',
        manualAnchor: 'ch01',
        details: [
          'Se o Regente da Hora for o mesmo planeta (ou do mesmo elemento) do Regente do Ascendente, o mapa horário é considerado "radical" (apto para julgamento).',
        ],
        technical: [
          'Usa swe.rise_trans (1013,25 hPa, 15 °C, 0 m). Antes do nascer do Sol, recua para o dia planetário anterior; segue Ordem Caldeia (♄ ♃ ♂ ☉ ♀ ☿ ☽).',
        ],
      },
      {
        title: 'Sizígia Pré-Natal (SAN) e 28 Mansões Lunares',
        forBeginners:
          'A Sizígia é a última Lua Nova ou Cheia antes do nascimento (usada no Almuten, Hyleg e Animodar). A Mansão Lunar divide o zodíaco em 28 casas árabes ideais para Astrologia Elecional.',
        howToUse:
          'Consulte os cartões "Sizígia Pré-Natal" e "Ângulos & Mansão Lunar" na aba Resumo.',
        where: 'Painel lateral → Resumo',
        manualAnchor: 'ch03',
        details: [
          'Cada Mansão cobre 12°51′26″ do zodíaco (360° ÷ 28).',
          'Na retificação Animodar, o grau do regente da Sizígia tende a espelhar o grau do ASC ou do MC.',
        ],
        technical: [
          'SAN refinada por até 6 iterações de Newton/secante (vel. sinódica média 12,19075°/d) até erro < 10⁻⁶°.',
        ],
      },
      {
        title: 'Planeta Mais Bem Dignificado (e Desempate)',
        forBeginners:
          'Serve para apontar o planeta mais forte por dignidade essencial do mapa (também usado como 5º pilar na Fórmula TWK de Temperamento).',
        howToUse:
          'Veja o cartão dourado "Planeta Mais Bem Dignificado" no Resumo e clique no planeta para destacá-lo na roda.',
        where: 'Painel lateral → Resumo e Dignidades',
        manualAnchor: 'ch03',
        details: [
          'Se persistir empate após os critérios abaixo, o TWK lista todos os planetas empatados e divide proporcionalmente o peso do 5º pilar.',
        ],
        technical: [
          'Desempate: +1 signo do mesmo elemento; −1 elemento oposto (Fogo↔Água, Ar↔Terra); −1 casa maléfica (C8, C6 exceto ♂, C12 exceto ♄); −1 combusto (Cazimi isento).',
        ],
      },
      {
        title: 'Cálculo de Temperamentos (9 Modos & Fórmula TWK)',
        forBeginners:
          'Serve para descobrir o humor predominante (Colérico, Sanguíneo, Melancólico ou Fleumático), o secundário e a porcentagem dos 4 humores — base do caráter e da saúde na tradição.',
        howToUse:
          'Clique em "Detalhes / Config ▾" no card Temperamento para alternar entre os 9 modos ou clique em "⚙ Personalizar" para ajustar pesos e pilares.',
        where: 'Painel lateral → Resumo → card Temperamento',
        manualAnchor: 'ch05',
        details: [
          'Inclui: TWK (±2 / ≤±1), TWK Equilibrada (±1 / ≤±1), William Lilly, Ptolomeu/Greenbaum, John Frawley, Bonatti/Ibn Ezra, Robert Zoller, Consenso/Mediana e Personalizada.',
        ],
        technical: [
          'Fórmula TWK: 5 pilares (ASC, Regente, Fase Lunar, Estação do Sol, Mais Forte), exclui sextis, Mercúrio pelo elemento do signo, teto proporcional das secundárias (escala = minorCap / max(|rawC|, |rawU|)).',
          'Percentuais conjuntos: Col. = pHot×pDry, Sang. = pHot×pMoist, Mel. = pCold×pDry, Fleum. = pCold×pMoist (arredondamento pelo Maior Resto = 100%).',
          'Consenso/Mediana: roda os 7 métodos clássicos, descarta outliers opostos à maioria em cada eixo e calcula a mediana reescalada para [−4, +4].',
        ],
      },
      {
        title: 'Fisiognomia Tradicional (Testa, Maxilar & Queixo)',
        forBeginners:
          'Serve para detalhar o perfil temperamental em 3 registros: Testa (mente / forma de pensar), Maxilar (sustentação e ação a longo prazo) e Queixo (impulso no aqui e agora).',
        howToUse:
          'Logo abaixo do Temperamento na aba Resumo, expanda o cartão "Perfil Facial (Fisiognomia)" para ver o humor de cada segmento e os fatores que o compõem.',
        where: 'Painel lateral → Resumo → PhysiognomyProfileCard',
        manualAnchor: 'ch06',
        details: [
          'Divergências entre os segmentos explicam traços complementares (ex.: Testa Melancólica analítica com Queixo Colérico de ação rápida).',
          'Também suporta modo Consenso/Mediana entre as 7 escolas clássicas.',
        ],
        technical: [
          'Testa: ☿ (majorW) + signo ☿ (1) + Parte do Espírito (1) + Reg. Espírito (0,5) + aspectos a ☿ (0,5).',
          'Maxilar: ♄ (majorW) + signo ♄ (1) + Estação do Sol (1) + Almuten Figuris (1; Zoller = 2) + aspectos a ♄ (0,5).',
          'Queixo: ASC (majorW) + Reg. ASC (1) + ♂ (0,75) + Fase Lunar (1) + planetas na C1 (1 cada). Na Mediana Facial, métodos neutros são incluídos (apenas opostos estritos saem).',
        ],
      },
    ],
  },
  {
    id: 'dignities_tab',
    label: 'Aba Dignidades',
    icon: '⚖',
    items: [
      {
        title: 'Dignidades Essenciais (+5, +4, +3, +2, +1, −5, −4)',
        forBeginners:
          'Serve para medir a qualidade intrínseca de cada planeta: um planeta bem dignificado age com nobreza e autonomia; um debilitado (Exílio/Queda) ou Peregrino precisa de ajuda externa.',
        howToUse:
          'Abra a aba "Dignidades" para ver a pontuação essencial e acidental de cada planeta, os regentes do grau e a tabela expansível de referência.',
        where: 'Painel lateral → Dignidades',
        manualAnchor: 'ch03',
        details: [
          'Domicílio (+5), Exaltação (+4), Triplicidade (+3), Termo (+2), Face (+1), Exílio (−5) e Queda (−4).',
          'Penalidade adicional de −5 para Peregrino é opcional em ⚙ Configurações.',
        ],
        technical: [
          '4 sistemas de Termos: Egípcios, Ptolomaicos, Lilly (mesmos graus de Ptolomeu) e Caldeus (8-7-6-5-4).',
          '3 sistemas de Triplicidades: Doroteu, Ptolomeu e Lilly. Faces: ciclo caldeu de 10° iniciando em ♂ em 0° Áries.',
          'Em Almuten do Grau (Doroteu), primário, secundário e participante recebem +3 cada se distintos.',
        ],
      },
      {
        title: 'Júbilo Planetário, Hayz e Halb',
        forBeginners:
          'Serve para identificar reforços acidentais preciosos: planetas na casa onde se alegram (Júbilo) ou harmonizados com o dia/noite e gênero do signo (Hayz/Halb).',
        howToUse:
          'Observe as etiquetas douradas "Júbilo", "Hayz" e "Halb" nos cartões da aba Dignidades.',
        where: 'Painel lateral → Dignidades',
        manualAnchor: 'ch03',
        details: [
          'Júbilos clássicos: Mercúrio C1, Lua C3, Vênus C5, Marte C6, Sol C9, Júpiter C11 e Saturno C12.',
        ],
        technical: [
          'Júbilo: +2 pts. Hayz (+2) e Halb (+1) não acumulam. Halb exige seita + hemisfério adequado; Hayz exige ainda signo do mesmo gênero (masc./fem.).',
        ],
      },
      {
        title: 'Cazimi, Combustão, Sob os Raios, Velocidade, Fase Helíaca e OOB',
        forBeginners:
          'Serve para ver se um planeta está fortalecido no coração do Sol (Cazimi), enfraquecido pelo brilho solar (Combusto/Sob os Raios), rápido, lento, retrógrado ou Fora dos Limites.',
        howToUse:
          'Confira as etiquetas laranja/amarela na aba Dignidades, a linha inferior (Vel, Lat, Decl, fase helíaca) e o símbolo ℞ na roda.',
        where: 'Painel lateral → Dignidades e Roda do Mapa',
        manualAnchor: 'ch03',
        details: [
          'Superiores (♄, ♃, ♂) preferem ser Orientais ao Sol; inferiores (♀, ☿) e Lua preferem ser Ocidentais.',
          'OOB (Fora dos Limites): declinação maior que a obliquidade da eclíptica (~23°27′).',
        ],
        technical: [
          'Cazimi ≤ 0°17′ (+5) · Combusto ≤ 8°30′ (−5) · Sob os Raios ≤ 15° (−4) · Livre > 15° (+5).',
          'Casas (Lilly): C1/C10 +5, C4/C7/C11 +4, C2/C5 +3, C9 +2, C3 +1, C8 −2, C6 −3, C12 −5.',
          'Direto +4, Retrógrado −5, Rápido (>1,05× média) +2, Lento (<0,92× média) −2; Estacionário: |vel| < 0,008 (♄), 0,015 (♃) ou 0,05 (outros).',
        ],
      },
      {
        title: 'Via Combusta, Lua Fora de Curso e Assédio (Besieged)',
        forBeginners:
          'Serve como sinal de alerta clássico (sobretudo em Horária e Elecional) de instabilidade, impasse ou falta de resultado prático.',
        howToUse:
          'Fique atento às etiquetas "Fora de Curso" na aba Dignidades e aos cartões de alerta no topo da aba Aspectos.',
        where: 'Painel lateral → Dignidades e Aspectos',
        manualAnchor: 'ch03',
        details: [
          'Via Combusta: 15° de Libra a 15° de Escorpião — penaliza a Lua.',
          'Lua Fora de Curso: não completa nenhum aspecto ptolomaico antes de sair do signo atual.',
          'Assédio: planeta preso entre Marte e Saturno sem ajuda de benéficos.',
        ],
        technical: [
          'Via Combusta (195°–225°): −3 pts apenas na Lua. Lua VoC: −2 pts. Assédio (exclui ♂/♄): ♂ e ♄ em lados opostos dentro de 8,5° (−5 pts).',
        ],
      },
    ],
  },
  {
    id: 'aspects_tab',
    label: 'Aspectos & Horária',
    icon: '🔺',
    items: [
      {
        title: 'Considerações Antes do Julgamento (Horária)',
        forBeginners:
          'Serve para checar, antes de responder a uma pergunta horária, se o mapa está maduro para leitura ou pede cautela (William Lilly e Bonatti).',
        howToUse:
          'Abra a aba "Aspectos" e leia o bloco superior "Dinâmicas Horárias & Considerações Clássicas".',
        where: 'Painel lateral → Aspectos (topo)',
        manualAnchor: 'ch04',
        details: [
          'ASC < 3°: pergunta prematura. ASC > 27°: assunto já definido.',
          'Saturno na C1 ou C7: atrasos ou cautela de leitura. Hora Planetária igual ao Reg. do ASC: mapa radical.',
        ],
      },
      {
        title: 'Translação, Coleta, Proibição/Frustração e Refrenação',
        forBeginners:
          'Serve para ver se um terceiro planeta une dois significadores (Translação/Coleta) ou impede um evento prestes a se concretizar (Proibição/Refrenação).',
        howToUse:
          'Observe os cartões verdes (positivos) e amarelos (alertas) no topo da aba Aspectos.',
        where: 'Painel lateral → Aspectos',
        manualAnchor: 'ch04',
        details: [
          'Translação: rápido separa de A e aplica a B. Coleta: dois rápidos aplicam ao mesmo lento.',
          'Proibição: terceiro planeta intercepta antes da perfeição. Refrenação: aplicador fica estacionário antes de concluir.',
        ],
        technical: [
          'Translação: |vel(T)| > |vel(A,B)|, sep. ≤ 6°, apl. ≤ 8° (até 3). Proibição: outro apl. com orb < asp.orb − 0,3° (até 3).',
          'Nodos excluídos de todas as dinâmicas horárias clássicas; perfeição mais próxima é applyingAspects[0].',
        ],
      },
      {
        title: 'Aspectos Ptolomaicos, AspectGrid, Recepção, Antíscia & Aversões',
        forBeginners:
          'Mostra quais planetas se veem, se o aspecto é futuro (linha contínua) ou passado (tracejada), se há boa vontade (Recepção), conexões ocultas (Antíscia) ou falta de contato (Aversão).',
        howToUse:
          'Clique em qualquer aspecto na lista, na grade triangular (AspectGrid) ou diretamente na linha colorida no centro da roda.',
        where: 'Painel lateral → Aspectos e centro da roda',
        manualAnchor: 'ch04',
        details: [
          'Recepção Mútua (dois planetas um na dignidade do outro) suaviza até aspectos tensos.',
          'Antíscia espelha pelo eixo Câncer/Capricórnio (conjunção oculta); Contra-Antíscia pelo eixo Áries/Libra (oposição oculta).',
        ],
        technical: [
          '3 modos de orbe: Moiety (☉8,5° · ☽6,25° · ☿3,5° · ♀4° · ♂4° · ♃6° · ♄5°), Signos Inteiros (até 30°) ou Custom (8/6/7/8/8°).',
          'Aplicação avaliada em dt = 1 hora. Antíscia: 180° − λ; Contra-Antíscia: 360° − λ (orbe padrão 1,5°, incl. ASC e MC).',
          'Recepção verifica Domicílio, Exaltação, Triplicidade e Termo (não verifica Face). Aversão: 1 ou 5 signos de distância.',
        ],
      },
    ],
  },
  {
    id: 'stars_parts',
    label: 'Estrelas & Partes',
    icon: '★',
    items: [
      {
        title: '110 Estrelas Fixas, Orbe Proporcional, Predominante & CSV/XLSX',
        forBeginners:
          'Verifica conjunções entre estrelas reais do céu (Sirius, Regulus, Spica, Algol, Aldebaran, etc.) e seus planetas, cúspides, partes árabes, nodos e sizígia.',
        howToUse:
          'Veja as conjunções na aba lateral "Estrelas" ou abra a aba superior "Estrelas" para editar, importar/exportar CSV/XLSX ou recalcular orbes pela magnitude.',
        where: 'Aba superior "Estrelas" e painel lateral → Estrelas',
        manualAnchor: 'ch07',
        details: [
          'Catálogo padrão atual: 110 estrelas fixas (Época Tropical 2026) com deduplicação automática.',
          'Suporta CSV (UTF-8 com BOM, separador , ou ;) e XLSX estilizado (ExcelJS), além de precessão opcional.',
        ],
        technical: [
          'Escala linear de orbe pela magnitude: Sirius (mv −1,46) → 2,50° até Terebellum (mv +4,70) → 0,75° (piso para céu profundo).',
          'Predominância (0–100): 50% exatidão + 35% brilho + 15% proximidade da eclíptica (|lat|).',
          'Precessão geral: 50,290966″/ano. Edição manual marca orbAuto = false (badge "man").',
        ],
      },
      {
        title: 'Parans & Estrelas Fixas Moventes (♅ e ♆)',
        forBeginners:
          'Parans encontram estrelas e planetas que ocupam ângulos locais ao mesmo tempo. Urano e Netuno atuam opcionalmente apenas em conjunção ou oposição exata a planetas clássicos.',
        howToUse:
          'Role até "Parans" na aba lateral "Estrelas". Configure modo e orbe de Urano/Netuno em ⚙ Configurações.',
        where: 'Roda do Mapa, aba "Estrelas" e Configurações (⚙)',
        manualAnchor: 'ch07',
        details: [
          'Diferente da conjunção zodiacal, os Parans usam a latitude real da estrela e a latitude geográfica da cidade.',
        ],
        technical: [
          'Parans: 16 pares angulares {ASC,MC,DSC,IC} × {ASC,MC,DSC,IC}, orbe padrão 1,5° (top 60), trata corpos circumpolares.',
          'Urano & Netuno (Plutão só em modo "all"): apenas 0° e 180° a planetas clássicos (nodos fora), orbe padrão 2,0°.',
        ],
      },
      {
        title: '15 Partes Árabes (Lotes) e Fórmulas Personalizadas',
        forBeginners:
          'Investiga temas específicos (prosperidade pela Fortuna, vocação pelo Espírito, casamento, filhos, doença, etc.) e permite criar suas próprias fórmulas.',
        howToUse:
          'Abra a aba lateral "Partes" e use "+ Nova Parte" no rodapé para criar fórmulas A + B − C. Escolha quais aparecem na roda em "👁 Camadas".',
        where: 'Painel lateral → Partes',
        manualAnchor: 'ch08',
        details: [
          'Fortuna (⊗) e Espírito (⊕) aparecem na roda por padrão e invertem à noite (exceto Fortuna no modo Ptolomaico).',
        ],
        technical: [
          'Tokens de resolvePartPoint(): asc, mc, dsc, ic, cusp1..12, exalt_sun (19°), exalt_moon (33°), planetas e lotes anteriores.',
        ],
      },
    ],
  },
  {
    id: 'forecasts_all',
    label: 'Previsões (9 Técnicas)',
    icon: '⏳',
    items: [
      {
        title: 'Profecções Anuais e Mensais',
        forBeginners:
          'Mostra qual casa e qual planeta ("Senhor do Ano" / Cronocrator) comandam cada ano da vida — a técnica preditiva tradicional mais direta para começar.',
        howToUse:
          'Em Previsões → "Profecções", clique em qualquer idade para ver a Casa, o Senhor do Ano, os planetas ativados e o desdobramento mês a mês.',
        where: 'Painel lateral → Previsões → Profecções',
        manualAnchor: 'ch09',
        details: ['Retorna à Casa 1 aos 12, 24, 36, 48, 60, 72, 84 e 96 anos.'],
        technical: ['Casa = (idade % 12) + 1; Signo = (ASC + idade) % 12; Mensais = 1/12 igual do ano.'],
      },
      {
        title: 'Firdaria (Bonatti e Abu Ma’shar)',
        forBeginners:
          'Divide a vida em grandes ciclos planetários de 7 a 13 anos (total 75 anos solares), cada um subdividido em 7 subperíodos menores.',
        howToUse:
          'Em Previsões → "Firdaria", clique no período maior para expandir os 7 subperíodos. Troque a ordem noturna em ⚙ Configurações.',
        where: 'Painel lateral → Previsões → Firdaria',
        manualAnchor: 'ch09',
        details: ['Diurno começa pelo Sol (10a); Noturno começa pela Lua (9a).'],
        technical: ['Ano solar = 365,24219 d; subperíodos iguais em ordem caldeia descendente (Nodos 3a/2a sem subperíodos).'],
      },
      {
        title: 'Liberação Zodiacal (L1–L4, Picos & LB)',
        forBeginners:
          'Mapeia grandes capítulos de carreira (Espírito) ou saúde/riqueza (Fortuna), destacando os Picos e as viradas súbitas de rumo (Loosing of the Bond).',
        howToUse:
          'Em Previsões → "Lib. Zodiacal", escolha Fortuna ou Espírito e clique em L1 → L2 → L3 → L4 para descer até dias.',
        where: 'Painel lateral → Previsões → Lib. Zodiacal',
        manualAnchor: 'ch09',
        details: ['Picos: signos angulares (1º, 4º, 7º, 10º) à Fortuna. LB: salto para o signo oposto após 12 signos.'],
        technical: ['Ano egípcio de 360 d. unitDays: L1 = 360, L2 = 30, L3 = 2,5, L4 = 2,5/12 (~0,2083 d). 1º L2 tem flag isForeshadowing.'],
      },
      {
        title: 'Direções Primárias, Termos (Divisor) & Decênios',
        forBeginners:
          'Direções Primárias usam a rotação diurna (~4 min = 1 ano) para datar grandes marcos. Termos (Divisor) mostram o cenário de fundo pelos limites. Decênios dividem a vida em blocos de 10a 9m.',
        howToUse:
          'Use as sub-abas "Dir. Primárias", "Termos (Divisor)" e "Decênios" dentro de Previsões.',
        where: 'Painel lateral → Previsões',
        manualAnchor: 'ch10',
        details: ['Direções exigem hora precisa: 4 min de erro deslocam datas em ~1 ano.'],
        technical: [
          'Chaves (°/ano): Naibod 0,98564736 · Ptolomeu 1,0 · Cardan 0,98630137 · Arco Solar (vel. ☉ natal em Dir. Prim.).',
          'Decênios: 129 meses egípcios (3.870 d) iniciando pelo luminar da seita.',
          'Nota: Placidus em Dir. Prim. compartilha a fórmula de Ascensão Oblíqua com Regiomontanus.',
        ],
      },
      {
        title: 'Almuten Figuris, Hyleg, Alcochoden & Retificação',
        forBeginners:
          'Identifica o planeta guardião geral da natividade (Ibn Ezra), os significadores de vitalidade (Hyleg/Alcochoden) e oferece 2 técnicas clássicas para conferir horários incertos.',
        howToUse:
          'Consulte "Almuten/Hyleg" e "Retificação" em Previsões (use ±15m até ±10s e clique em "Salvar Hora").',
        where: 'Painel lateral → Previsões',
        manualAnchor: 'ch10',
        details: ['Animodar (Ptolomeu) e Trutina de Hermes ajudam a validar horários aproximados.'],
        technical: [
          'Almuten Figuris: 5 lugares (☉, ☽, ASC, ⊗, SAN) + força de casa (C1=12..C6=1) + Dia (+7) + Hora (+6).',
          'Hyleg nas casas aféticas [1,10,11,7,9]; Alcochoden exige aspecto ptolomaico ≤ 9°. Trutina usa gestação lunar média de 273,2166 d.',
        ],
      },
      {
        title: 'Revoluções (Solar & Lunar) e Linha do Tempo',
        forBeginners:
          'Gera automaticamente o mapa do aniversário (RS com relocalização e Cronocrator), o retorno lunar mensal (RL) e o gráfico Gantt sincronizado de 0 a 84 anos.',
        howToUse:
          'Use a sub-aba "Revoluções", a aba superior "Rev. Solar" e a aba superior "Linha do Tempo".',
        where: 'Abas superiores "Rev. Solar" e "Linha do Tempo"',
        manualAnchor: 'ch11',
        details: ['Na RS, clique em "Abrir sobre o Natal em Bi-Roda" ou desmarque "Usar local natal" para relocalizar.'],
        technical: [
          'Usa swe.solcross_ut (folga −15 d p/ virada de ano) e swe.mooncross_ut. Timeline cruza Prof., Fird., ZR, Divisor e Dir. Primárias (±1,2 a).',
        ],
      },
    ],
  },
  {
    id: 'compare_med_more',
    label: 'Comparar, Medicina & Dados',
    icon: '🧭',
    items: [
      {
        title: 'Comparação de 2 a 4 Mapas (Sinastria Lilly & Ptolomeu)',
        forBeginners:
          'Sobrepõe até 4 mapas na mesma roda (A/B/C/D) e calcula a consonância para Noivos, Amizade, Sociedade ou Geral segundo autores clássicos.',
        howToUse:
          'Clique em "Comparar" (ou "+ Trânsitos") acima do mapa e adicione mapas salvos, abas abertas ou do Acervo Histórico.',
        where: 'Botão "Comparar" e aba lateral "Comparar"',
        manualAnchor: 'ch12',
        details: [
          'Com 3 ou 4 mapas, exibe Matriz Multi-Mapas par-a-par e Signos Quentes Compartilhados.',
        ],
        technical: [
          'Base 52 (clamp 5–99) em 7 blocos: Luminares (7,5°), ASC/C1/C7, ♀×♂ (6,5°), benéf./maléf. nos ângulos/luminares, Fortuna (6°), Recepções Mútuas (+6 cada, teto +12) e Temperamentos (+10/+8/+6/−4).',
          'Grades: ≥76 Excelente · 58–75 Boa · 42–57 Mista · <42 Atrito.',
        ],
      },
      {
        title: 'Astrologia Medicinal (8 Métodos, Melotesia, Decúbito & Ptolomeu #20)',
        forBeginners:
          'Estudo histórico e simbólico da constituição humoral, regiões corporais (Homem Zodiacal), Dias Críticos (Decúbito) e cautela lunar para cirurgias eletivas.',
        howToUse:
          'Abra a aba superior "Medicina", escolha o autor/método e navegue entre Constituição, Decúbito (+ Novo Decúbito Agora), Homem Zodiacal e Cirurgias Eletivas.',
        where: 'Aba superior "Medicina"',
        manualAnchor: 'ch14',
        details: [
          'Não substitui diagnóstico ou tratamento médico.',
          '8 métodos: Galeno/Lilly/Culpeper, Saunders (1677), Hofman (2009), Blagrave (1671), Ptolomeu III.12, Ficino (1489), Lehman (2011) e Judith Hill (1997).',
        ],
        technical: [
          'Dias Críticos: 8 marcos exatos de 45° a 360° da Lua (Newton ≤ 0,001°), avaliando aspectos 6° e conjunções 5°.',
          'Melotesia: exibe signos com score ≥ 2 (alta se ≥ 4); Parte da Doença soma +2. Ptolomeu #20 prefere Lua Minguante sem aflição maléfica/VoC.',
        ],
      },
      {
        title: 'Buscador Elecional & Astrologia Mundana (Guido Bonatti)',
        forBeginners:
          'Eleições varrem datas futuras buscando janelas favoráveis. Mundana levanta o ingresso em 0°00′00″ de Áries para a capital de um país, eclipses e Grandes Conjunções.',
        howToUse:
          'Use as abas superiores "Eleições" (marque filtros e busque) e "Mundana" (escolha capital/ano).',
        where: 'Abas superiores "Eleições" e "Mundana"',
        manualAnchor: 'ch13',
        details: ['33 capitais mundiais pré-carregadas + busca livre no atlas offline.'],
        technical: [
          'Eleições: até 500 passos (mín. 0,5 h), 8 filtros/bônus (Lua VoC +4/−10, Crescente 12–178° +4, benéficos ang. +6, estrela fixa +10).',
          'Bonatti: ASC Fixo = 12 m, Mutável = 6 m (+Libra), Cardinal = 3 m (4 ingressos). ♃☌♄ refinada por 20 iterações de bissecção.',
        ],
      },
      {
        title: 'Acervo Histórico (38 Mapas), Atlas (29.295), Contas & Compartilhamento',
        forBeginners:
          'Estude personalidades famosas com classificação Rodden, guarde seus mapas em perfis locais protegidos por senha/PIN e compartilhe por @handle, código TWK1: ou nuvem Supabase.',
        howToUse:
          'Use "Acervo Histórico" no menu lateral, o botão de Perfil para Backup/Sync e "Compartilhar" na barra de abas.',
        where: 'Trilho lateral, Perfil e botão "Compartilhar"',
        manualAnchor: 'ch15',
        details: [
          '38 mapas (25 personalidades + 13 eventos; 27 AA, 10 A, 1 B) incluindo Lilly, Newton, Einstein, Dom Pedro II, Senna e Bitcoin.',
          'Atlas offline completo: 5.571 municípios brasileiros + 23.724 cidades mundiais (209 países).',
        ],
        technical: [
          'IndexedDB/Dexie v2 (6 stores); PBKDF2/SHA-256 (100.000 iter., salt 16 bytes, 256 bits).',
          'Backup .twk.json (twk-backup-v1); código TWK1: (Base64 URL-safe). Supabase com RLS (profiles, charts, shared_charts, user_state) e sync last-write-wins.',
        ],
      },
    ],
  },
];

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [activeSectionId, setActiveSectionId] = useState<string>('all');
  const [showAllTechnical, setShowAllTechnical] = useState(false);
  const [expandedTech, setExpandedTech] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GUIDE_SECTIONS.filter(
      (sec) => activeSectionId === 'all' || sec.id === activeSectionId
    )
      .map((sec) => {
        if (!q) return sec;
        const matchingItems = sec.items.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.forBeginners.toLowerCase().includes(q) ||
            item.howToUse.toLowerCase().includes(q) ||
            item.where.toLowerCase().includes(q) ||
            item.details.some((d) => d.toLowerCase().includes(q)) ||
            (item.technical ?? []).some((t) => t.toLowerCase().includes(q))
        );
        return { ...sec, items: matchingItems };
      })
      .filter((sec) => sec.items.length > 0);
  }, [query, activeSectionId]);

  const totalFeatures = useMemo(
    () => GUIDE_SECTIONS.reduce((sum, s) => sum + s.items.length, 0),
    []
  );

  const manualBaseUrl = `${import.meta.env.BASE_URL}manual.html`;

  const toggleTech = (title: string) => {
    setExpandedTech((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="twk-card rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[var(--twk-gold)]/35">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--twk-border)] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[var(--twk-surface)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--twk-gold-soft)] border border-[var(--twk-gold)]/40 flex items-center justify-center text-[var(--twk-gold)] shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-base text-[var(--twk-gold)] truncate">
                Guia Rápido &amp; Técnico — TWK
              </h2>
              <p className="text-[11px] text-[var(--twk-text-muted)]">
                {totalFeatures} tópicos pesquisáveis com explicação simples, uso prático e fórmulas técnicas
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={manualBaseUrl}
              target="_blank"
              rel="noopener"
              className="px-3 py-1.5 rounded-lg bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-xs flex items-center gap-1.5 hover:opacity-90"
              title="Abrir o Manual Técnico Completo em HTML (16 capítulos, diagramas SVG, tabelas e capturas)"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Manual Completo</span>
            </a>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] hover:bg-[var(--twk-surface-2)] cursor-pointer shrink-0"
              title="Fechar guia (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search + Category Filter Bar */}
        <div className="px-5 py-3 border-b border-[var(--twk-border-subtle)] bg-[var(--twk-surface-2)]/60 space-y-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--twk-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar técnica, fórmula ou termo (ex.: Firdaria, Fisiognomia, PBKDF2, Hayz, Cazimi, Naibod, Decúbito, Parans...)"
                className="w-full pl-9 pr-8 py-1.5 rounded-lg bg-[var(--twk-surface)] border border-[var(--twk-border)] focus:border-[var(--twk-gold)] outline-none text-xs"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] cursor-pointer"
                  title="Limpar busca"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              onClick={() => setShowAllTechnical((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
                showAllTechnical
                  ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)]'
                  : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
              }`}
              title="Mostrar ou ocultar fórmulas, pesos e thresholds em todos os cartões"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{showAllTechnical ? 'Ocultar Fórmulas' : 'Ver Fórmulas'}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <button
              onClick={() => setActiveSectionId('all')}
              className={`px-2.5 py-1 rounded-full border cursor-pointer transition-colors ${
                activeSectionId === 'all'
                  ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-semibold'
                  : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
              }`}
            >
              Todas ({totalFeatures})
            </button>
            {GUIDE_SECTIONS.map((sec) => (
              <button
                key={sec.id}
                onClick={() => setActiveSectionId(sec.id)}
                className={`px-2.5 py-1 rounded-full border cursor-pointer transition-colors ${
                  activeSectionId === sec.id
                    ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-semibold'
                    : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
                }`}
              >
                {sec.icon} {sec.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {filteredSections.length === 0 ? (
            <div className="text-center py-12 text-xs text-[var(--twk-text-muted)]">
              Nenhuma técnica encontrada para “{query}”.
            </div>
          ) : (
            filteredSections.map((sec) => (
              <section key={sec.id} className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--twk-gold)] flex items-center gap-1.5 border-b border-[var(--twk-border-subtle)] pb-1">
                  <span>{sec.icon}</span>
                  <span>{sec.label}</span>
                  <span className="text-[10px] font-normal text-[var(--twk-text-muted)]">
                    ({sec.items.length})
                  </span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {sec.items.map((item) => {
                    const isTechOpen = showAllTechnical || Boolean(expandedTech[item.title]);
                    return (
                      <div
                        key={item.title}
                        className="twk-panel rounded-xl p-3.5 border border-[var(--twk-border-subtle)] space-y-2 flex flex-col"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-xs text-[var(--twk-text)]">
                              {item.title}
                            </div>
                            <div className="text-[10.5px] text-[var(--twk-gold)]/90 font-medium mt-0.5">
                              Onde acessar: {item.where}
                            </div>
                          </div>
                          {item.manualAnchor && (
                            <a
                              href={`${manualBaseUrl}#${item.manualAnchor}`}
                              target="_blank"
                              rel="noopener"
                              title="Abrir capítulo completo no Manual HTML"
                              className="text-[10px] px-2 py-0.5 rounded border border-[var(--twk-border)] hover:border-[var(--twk-gold)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] flex items-center gap-1 shrink-0"
                            >
                              <span>Capítulo</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>

                        <div className="rounded-lg bg-[var(--twk-gold-soft)]/60 border border-[var(--twk-gold)]/25 px-2.5 py-1.5 text-[11px] leading-relaxed">
                          <span className="font-semibold text-[var(--twk-gold)]">Para que serve: </span>
                          <span className="text-[var(--twk-text)]">{item.forBeginners}</span>
                        </div>

                        <div className="rounded-lg bg-sky-500/10 border border-sky-500/25 px-2.5 py-1.5 text-[11px] leading-relaxed">
                          <span className="font-semibold text-sky-300">Como usar: </span>
                          <span className="text-[var(--twk-text)]/95">{item.howToUse}</span>
                        </div>

                        <ul className="space-y-1 text-[11px] text-[var(--twk-text-muted)] list-disc pl-4">
                          {item.details.map((d, idx) => (
                            <li key={idx} className="leading-relaxed">
                              {d}
                            </li>
                          ))}
                        </ul>

                        {item.technical && item.technical.length > 0 && (
                          <div className="pt-1 mt-auto">
                            <button
                              type="button"
                              onClick={() => toggleTech(item.title)}
                              className="text-[10.5px] font-semibold text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] flex items-center gap-1 cursor-pointer"
                            >
                              {isTechOpen ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                              <span>Detalhes técnicos &amp; fórmulas</span>
                            </button>
                            {isTechOpen && (
                              <ul className="mt-1.5 rounded-lg bg-[var(--twk-surface)] border border-[var(--twk-border)] px-2.5 py-2 space-y-1 text-[10.5px] font-mono-deg text-[var(--twk-text-muted)] list-disc pl-5">
                                {item.technical.map((t, idx) => (
                                  <li key={idx} className="leading-relaxed">
                                    {t}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 border-t border-[var(--twk-border)] bg-[var(--twk-surface)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--twk-text-muted)] shrink-0">
          <span>
            Precisa de tabelas completas, diagramas SVG e capturas? Abra o{' '}
            <a
              href={manualBaseUrl}
              target="_blank"
              rel="noopener"
              className="text-[var(--twk-gold)] hover:underline font-medium"
            >
              Manual Técnico Completo (HTML)
            </a>
            .
          </span>
          <button
            onClick={onClose}
            className="px-3 py-1 rounded-md bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-xs cursor-pointer"
          >
            Fechar Guia
          </button>
        </div>
      </div>
    </div>
  );
};
