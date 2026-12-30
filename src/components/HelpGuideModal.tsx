import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';

interface HelpGuideModalProps {
  onClose: () => void;
}

interface GuideItem {
  title: string;
  forBeginners: string;
  howToUse: string;
  where: string;
  details: string[];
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
        details: [
          'Usa os 7 planetas clássicos (Sol, Lua, Mercúrio, Vênus, Marte, Júpiter e Saturno) como regentes dos 12 signos.',
          'Urano e Netuno só entram como "estrelas fixas moventes" em conjunção ou oposição exata a um planeta clássico.',
        ],
      },
      {
        title: 'Os 5 Tipos de Mapa (Natal, Horário, Elecional, Rev. Solar e Mundano)',
        forBeginners:
          'Serve para escolher qual tipo de mapa levantar conforme sua necessidade: vida (Natal), pergunta pontual (Horária), escolher uma data (Elecional), o ano do aniversário (Rev. Solar) ou o ano de um país (Mundano).',
        howToUse:
          'Clique em "+ Novo Mapa", escolha a Categoria e digite data, hora e cidade (ou use "Meu Local" para levantar na hora atual).',
        where: 'Botão "+ Novo Mapa" e abas do cabeçalho',
        details: [
          'Natal: hora e cidade exatas do nascimento.',
          'Horária: instante exato em que surge uma pergunta séria.',
          'Elecional: escolha de um momento favorável futuro para iniciar um projeto.',
          'Revolução Solar: retorno exato do Sol ao grau natal a cada aniversário.',
          'Mundano: ingresso do Sol em 0° de Áries calculado para a capital de um país.',
        ],
      },
      {
        title: 'Signos, Casas e Ângulos (AC, MC, DC, IC)',
        forBeginners:
          'Serve para ler o básico de qualquer mapa: o Signo mostra "como" o planeta age, a Casa mostra "em qual área da vida" ele atua e os 4 Ângulos são os pontos mais fortes do mapa.',
        howToUse:
          'Clique em qualquer planeta ou linha de casa diretamente na roda do mapa para abrir o cartão explicativo no topo da coluna direita.',
        where: 'Roda do Mapa e aba "Resumo"',
        details: [
          'AC (Casa 1): corpo, temperamento, aparência e início de tudo.',
          'MC (Casa 10): carreira, honra, reputação e realizações públicas.',
          'DC (Casa 7): casamento, noivos, sócios e adversários declarados.',
          'IC (Casa 4): família, lar, pais, raízes e bens imóveis.',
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
        details: [
          '1° do Sol ≈ 1 dia; 1° da Lua ≈ 1h50m; 1° de AC ou MC ≈ 4 minutos.',
          'Um clique rápido sem arrastar apenas seleciona o astro sem alterar o horário.',
        ],
      },
      {
        title: 'Modo "Ao Vivo (1s)" e Aceleração (1× a 10×)',
        forBeginners:
          'Serve para ver o céu se movendo em tempo real (a cada segundo) ou assistir aos planetas caminharem acelerados na sua frente para localizar trânsitos e janelas favoráveis.',
        howToUse:
          'Na barra inferior, clique em "● Ao Vivo" para atualizar a cada 1 segundo (exibindo segundos de arco do AC e da Lua), ou escolha um passo (1 seg até 1 ano) e clique em ◀ / ▶ ou 1×, 2×, 3×, 5×, 10×.',
        where: 'Barra inferior de tempo',
        details: [
          'Segure Ctrl durante animações rápidas (dias/meses) para manter o zodíaco imóvel enquanto os planetas orbitam.',
          'Use −5m, −1m, +1m, +5m e "Salvar Hora" para retificação fina.',
        ],
      },
      {
        title: 'Sistemas de Casas, Multi-Abas, Zoom e Mapa Quadrado',
        forBeginners:
          'Serve para adaptar o cálculo à escola desejada (Placidus para natal, Regiomontanus para horária, Signos Inteiros para helenística) e trabalhar com vários mapas abertos ao mesmo tempo.',
        howToUse:
          'Troque casas no seletor compacto do cabeçalho ("Placidus | Regiomontanus | Outros"), abra novas abas em "+ Aba", dê zoom em −/100%/+ ou clique no ícone de grade para o Mapa Quadrado medieval.',
        where: 'Cabeçalho, Barra de Abas e canto superior direito da roda',
        details: [
          'Botão "Expandir" recolhe o painel lateral para deixar a roda em tela ampla.',
          'Botões SVG, PNG e Impressora exportam o mapa em alta resolução ou PDF.',
        ],
      },
    ],
  },
  {
    id: 'overview_tab',
    label: 'Aba Resumo',
    icon: '📋',
    items: [
      {
        title: 'Seita do Mapa (Diurno / Noturno) e Regente de Seita',
        forBeginners:
          'Serve para saber qual "equipe" de planetas age de forma mais construtiva no mapa. A mesma posição de Marte ou Saturno muda bastante entre um mapa de dia e um mapa de noite.',
        howToUse:
          'Verifique o cartão "Seita do Mapa" logo no topo do Resumo: Diurno (Sol acima do horizonte, Casas 7–12) ou Noturno (Sol abaixo, Casas 1–6).',
        where: 'Painel lateral → Resumo',
        details: [
          'Equipe Diurna: Sol (chefe), Júpiter (maior benéfico) e Saturno (maléfico mais moderado de dia).',
          'Equipe Noturna: Lua (chefe), Vênus (maior benéfico) e Marte (maléfico mais moderado à noite).',
        ],
      },
      {
        title: 'Dia Planetário e Horas Planetárias Desiguais',
        forBeginners:
          'Serve para identificar o planeta que rege o dia e a hora exata do mapa — essencial na Astrologia Horária (para testar a radicalidade da pergunta), na Elecional e na magia/medicina tradicional.',
        howToUse:
          'Consulte o cartão "Dia & Hora Planetária" no Resumo. O TWK calcula automaticamente o nascer e o pôr do Sol reais na cidade do mapa e divide o dia e a noite em 12 horas desiguais cada.',
        where: 'Painel lateral → Resumo',
        details: [
          'Se o Regente da Hora for o mesmo planeta (ou do mesmo elemento) do Regente do Ascendente, o mapa horário é considerado "radical" (apto para julgamento).',
        ],
      },
      {
        title: 'Sizígia Pré-Natal (SAN — Lua Nova ou Cheia Anterior)',
        forBeginners:
          'Serve como um dos 5 pontos vitais (hylegiacos) usados para calcular o Almuten Figuris, o Hyleg e a retificação pelo método Animodar de Ptolomeu.',
        howToUse:
          'Veja o grau e a casa no cartão "Sizígia Pré-Natal". O programa encontra automaticamente o último eclipse/lunação (Lua Nova ou Lua Cheia) exato anterior ao nascimento.',
        where: 'Painel lateral → Resumo',
        details: [
          'Na retificação Animodar, o grau do regente da Sizígia tende a espelhar o grau do Ascendente ou do Meio do Céu.',
        ],
      },
      {
        title: 'Mansão Lunar (28 Mansões Árabes)',
        forBeginners:
          'Serve sobretudo em Astrologia Elecional (escolher boas datas para viagens, casamentos, cura, estudos ou comércio) conforme a posição exata da Lua nas 28 divisões do zodíaco.',
        howToUse:
          'Leia o nome árabe, nome em português e indicação tradicional da mansão no cartão "Ângulos & Mansão Lunar" no Resumo.',
        where: 'Painel lateral → Resumo',
        details: [
          'Cada Mansão cobre 12°51′26″ do zodíaco (360° ÷ 28).',
        ],
      },
      {
        title: 'Planeta Mais Bem Dignificado (e Desempate)',
        forBeginners:
          'Serve para apontar o planeta mais forte por dignidade essencial do mapa (também usado como 5º pilar na Fórmula TWK de Temperamento).',
        howToUse:
          'Veja o cartão dourado "Planeta Mais Bem Dignificado" no Resumo e clique no planeta para destacá-lo na roda. Em caso de empate na dignidade essencial, o cartão mostra o detalhe do desempate.',
        where: 'Painel lateral → Resumo e Dignidades',
        details: [
          'Desempate: +1 signo do mesmo elemento (confortável); −1 temperamento oposto; −1 casa maléfica (respeitando júbilo de Marte na C6 e Saturno na C12); −1 combusto.',
          'Se ainda houver empate, o TWK lista todos os planetas empatados na disputa.',
        ],
      },
      {
        title: 'Cálculo de Temperamentos (8 Fórmulas)',
        forBeginners:
          'Serve para descobrir o humor predominante (Colérico, Sanguíneo, Melancólico ou Fleumático), o secundário e a porcentagem dos 4 humores — base do caráter e da saúde na tradição.',
        howToUse:
          'Clique em "Detalhes / Config ▾" no card Temperamento para trocar entre as 8 fórmulas (a escolha já fica salva como padrão da conta) ou clique em "⚙ Personalizar" para ajustar pesos e pilares.',
        where: 'Painel lateral → Resumo → card Temperamento',
        details: [
          'Fórmula TWK (±2 / ≤±1): 5 pilares (ASC, Regente, Fase Lunar, Estação do Sol, Planeta Mais Forte); secundárias (sem sextis) com média até ±1; Mercúrio pelo signo.',
          'Fórmula TWK Equilibrada (±1 / ≤±1): mesma estrutura com principais reduzidas para ±1 (ex.: ASC Virgem = −1 calor, −1 umidez).',
          'Outras fórmulas clássicas: William Lilly, Ptolomeu/Dorian Greenbaum, John Frawley, Guido Bonatti/Ibn Ezra, Robert Zoller e Personalizada.',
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
          'Abra a aba "Dignidades" para ver a pontuação essencial e acidental de cada planeta, os regentes do grau (Domicílio, Termo e Face) e a tabela expansível de referência.',
        where: 'Painel lateral → Dignidades',
        details: [
          'Domicílio (+5): planeta "em casa". Exaltação (+4): "hóspede de honra". Triplicidade (+3): apoio do elemento. Termo (+2) e Face (+1): dignidades menores.',
          'Exílio (−5) e Queda (−4): debilidades essenciais. Peregrino: sem nenhuma das 5 dignidades essenciais.',
        ],
      },
      {
        title: 'Júbilo Planetário, Hayz e Halb',
        forBeginners:
          'Serve para identificar reforços acidentais preciosos: planetas que estão na casa onde se alegram (Júbilo) ou perfeitamente harmonizados com o dia/noite e o gênero do signo (Hayz/Halb).',
        howToUse:
          'Observe as etiquetas douradas "Júbilo", "Hayz" e "Halb" nos cartões da aba Dignidades.',
        where: 'Painel lateral → Dignidades',
        details: [
          'Júbilos clássicos: Mercúrio C1, Lua C3, Vênus C5, Marte C6, Sol C9, Júpiter C11 e Saturno C12.',
          'Hayz: planeta na sua seita, no hemisfério correto (acima de dia / abaixo à noite) e em signo do seu gênero (masculino/feminino).',
        ],
      },
      {
        title: 'Cazimi, Combustão e Sob os Raios do Sol',
        forBeginners:
          'Serve para ver se um planeta está invisível/enfraquecido pelo brilho do Sol (Combusto ou Sob os Raios) ou extraordinariamente fortalecido no coração exato do Sol (Cazimi).',
        howToUse:
          'Confira as etiquetas laranja/amarela na aba Dignidades e a distância angular ao Sol ao clicar no planeta na roda.',
        where: 'Painel lateral → Dignidades e inspetor da roda',
        details: [
          'Cazimi (≤ 0°17′ do Sol): "no trono do rei", altíssima força.',
          'Combusto (0°17′ a 8°30′ do Sol): grande debilidade acidental (queimado pelo Sol).',
          'Sob os Raios (8°30′ a 17° do Sol): enfraquecimento moderado.',
        ],
      },
      {
        title: 'Velocidade, Retrogradação (℞), Orientalidade, Fases Helíacas e OOB',
        forBeginners:
          'Serve para julgar se um planeta age com rapidez e firmeza (rápido e direto) ou se atrasa, volta atrás ou age fora do padrão (retrógrado, estacionário ou Fora dos Limites).',
        howToUse:
          'Leia a linha inferior de cada planeta na aba Dignidades (Vel, Lat, Decl e fase helíaca) e o símbolo vermelho ℞ na roda.',
        where: 'Painel lateral → Dignidades e Roda do Mapa',
        details: [
          'Planetas superiores (♄, ♃, ♂) preferem ser Orientais ao Sol (nascem antes dele); inferiores (♀, ☿) preferem ser Ocidentais.',
          'OOB (Fora dos Limites): declinação > 23°27′, indicando comportamento incomum ou fora da curva.',
        ],
      },
      {
        title: 'Via Combusta, Lua Fora de Curso e Assédio (Besieged)',
        forBeginners:
          'Serve como sinal de alerta clássico (especialmente em Horária e Elecional) de instabilidade, impasse ou falta de resultado prático.',
        howToUse:
          'Fique atento às etiquetas "Fora de Curso" na aba Dignidades e aos cartões de alerta amarelo no topo da aba Aspectos.',
        where: 'Painel lateral → Dignidades e Aspectos',
        details: [
          'Via Combusta: 15° de Libra a 15° de Escorpião — área tradicional de turbulência para a Lua.',
          'Lua Fora de Curso: a Lua não completa nenhum aspecto ptolomaico antes de sair do signo atual ("nada resultará do assunto").',
          'Assédio: planeta preso entre Marte e Saturno sem ajuda de benéficos.',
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
          'Serve para checar, antes de responder a uma pergunta horária, se o mapa está claro e maduro para leitura ou se pede cautela (conforme William Lilly e Bonatti).',
        howToUse:
          'Abra a aba "Aspectos" e leia o bloco superior "Dinâmicas Horárias & Considerações Clássicas".',
        where: 'Painel lateral → Aspectos (topo)',
        details: [
          'ASC < 3°: pergunta prematura. ASC > 27°: assunto já definido ou tarde demais.',
          'Saturno na C1 ou C7: atrasos, receio do consulente ou risco de erro de leitura.',
          'Hora Planetária igual ao Regente do ASC: mapa fortemente radical.',
        ],
      },
      {
        title: 'Translação de Luz e Coleta de Luz',
        forBeginners:
          'Serve para ver se uma terceira pessoa (ou mediador) vai conseguir unir dois significadores que NÃO fazem aspecto direto entre si — técnica clássica que muitas vezes vira um "não" em "sim" na Horária!',
        howToUse:
          'Verifique cartões verdes "Translação de Luz" ou "Coleta de Luz" no topo da aba Aspectos.',
        where: 'Painel lateral → Aspectos',
        details: [
          'Translação de Luz: um planeta rápido (geralmente a Lua) separa-se do significador A e aplica logo em seguida ao significador B, levando a "luz" de um ao outro.',
          'Coleta de Luz: dois significadores mais rápidos aplicam ambos a um planeta mais lento, que os reúne (ex.: juiz, padrinho ou instituição).',
        ],
      },
      {
        title: 'Proibição, Frustração e Refrenação',
        forBeginners:
          'Serve para descobrir se algo vai impedir ou atravessar um acontecimento que parecia prestes a dar certo.',
        howToUse:
          'Observe cartões de alerta "Proibição / Frustração" e "Refrenação" no topo da aba Aspectos.',
        where: 'Painel lateral → Aspectos',
        details: [
          'Proibição / Frustração: o planeta A está aplicando ao planeta B, mas um planeta C se mete no caminho e completa um aspecto antes, atrapalhando ou mudando o desfecho.',
          'Refrenação: o planeta que aplicava fica estacionário e retrocede antes de completar o aspecto — alguém desiste na hora H.',
        ],
      },
      {
        title: 'Aspectos Ptolomaicos, Recepção e Recepção Mútua',
        forBeginners:
          'Serve para ver quais planetas interagem entre si, se o evento está por acontecer (Aplicativo) ou já passou (Separativo) e se há boa vontade entre eles (Recepção).',
        howToUse:
          'Clique em qualquer aspecto na lista da aba "Aspectos" (ou diretamente na linha colorida no centro da roda) para destacá-lo e ver orbe e recepção.',
        where: 'Painel lateral → Aspectos e centro da roda',
        details: [
          'Linhas contínuas na roda = aspecto Aplicativo; linhas tracejadas = Separativo.',
          'Recepção Mútua (dois planetas um no signo/exaltação do outro): cria cooperação forte e salva até aspectos tensos.',
        ],
      },
      {
        title: 'Antíscia, Contra-Antíscia e Aversões',
        forBeginners:
          'Serve para enxergar conexões "ocultas" ou indiretas (Antíscia = pontos espelho de mesma duração de luz solar) e identificar planetas que simplesmente "não se enxergam" (Aversão).',
        howToUse:
          'Role até a parte inferior da aba "Aspectos" para conferir os pares em Antíscia/Contra-Antíscia (orbe de 1°30′) e a lista de Aversões (⊘).',
        where: 'Painel lateral → Aspectos (parte inferior)',
        details: [
          'Antíscia espelha os signos pelo eixo Câncer/Capricórnio (ex.: 10° Gêmeos ↔ 20° Câncer) e funciona como uma conjunção oculta/discreta.',
          'Contra-Antíscia espelha pelo eixo Áries/Libra e atua como oposição oculta.',
          'Aversão: signos separados por 1 ou 5 casas (semiótica/inconjuntos) — falta de contato natural.',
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
        title: 'Estrelas Fixas, Magnitude Visual, Orbe Proporcional e Predominante',
        forBeginners:
          'Serve para verificar se alguma estrela real do céu (Sirius, Regulus, Spica, Algol, Aldebaran, etc.) está colada a um planeta ou ângulo, adicionando marcas especiais de brilho, fama, talento ou alerta.',
        howToUse:
          'Consulte as conjunções ativas na aba lateral "Estrelas" ou abra a aba superior "Estrelas" para editar, importar/exportar CSV/XLSX ou recalcular os orbes pela magnitude.',
        where: 'Aba superior "Estrelas" e painel lateral → Estrelas',
        details: [
          'Orbe proporcional automático: Sirius (mv −1,46) tem 2,50° e a menos brilhante (padrão Terebellum, ω Sagittarii, mv +4,70) tem 0,75°.',
          'Conjunção múltipla: quando 2+ estrelas tocam o mesmo ponto, o TWK elege a Estrela Predominante por exatidão (50%), brilho visual (35%) e proximidade da eclíptica (15%).',
        ],
      },
      {
        title: 'Parans (Estrelas × Planetas nos Ângulos Locais)',
        forBeginners:
          'Serve para encontrar estrelas fixas que nasciam, culminavam ou se punham no mesmo instante exato que um planeta no local do nascimento — técnica helenística muito valorizada por Bernadette Brady e autores antigos.',
        howToUse:
          'Abra a aba lateral "Estrelas" e role até a seção "Parans" para ver cada estrela e ângulo correspondente.',
        where: 'Painel lateral → Estrelas (rodapé)',
        details: [
          'Diferente da conjunção zodiacal (por longitude), os Parans consideram a latitude real da estrela e a latitude geográfica da cidade do mapa.',
        ],
      },
      {
        title: 'Urano e Netuno como "Estrelas Fixas Moventes"',
        forBeginners:
          'Serve para manter o mapa limpo na tradição clássica (7 planetas) sem perder eventos súbitos quando Urano ou Netuno tocam exatamente (0° ou 180°) um planeta clássico.',
        howToUse:
          'Quando ativos, aparecem na borda externa da roda e no bloco azul da aba "Estrelas". Você pode ajustar a orbe ou o modo de exibição nas Configurações (⚙).',
        where: 'Roda do Mapa, aba "Estrelas" e Configurações (⚙)',
        details: [
          'Se não houver conjunção ou oposição dentro da orbe configurada (padrão 2°), permanecem ocultos.',
        ],
      },
      {
        title: 'Partes Árabes (Lotes) e Fórmulas Personalizadas',
        forBeginners:
          'Serve para investigar temas específicos com precisão cirúrgica (prosperidade material pela Parte da Fortuna, vocação/mente pelo Espírito, casamento, filhos, doença, etc.).',
        howToUse:
          'Abra a aba lateral "Partes" para ver signo, casa e regente de cada lote clássico. No final da aba, use "+ Nova Parte" para criar e salvar suas próprias fórmulas (A + B − C).',
        where: 'Painel lateral → Partes',
        details: [
          'Parte da Fortuna (⊗) e Parte do Espírito (⊕) aparecem marcadas na roda e invertem automaticamente a fórmula em mapas noturnos (configurável em ⚙).',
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
        title: '1. Profecções (Anuais e Mensais)',
        forBeginners:
          'Serve para saber qual área da vida (casa) e qual planeta ("Senhor do Ano" / Cronocrator) estão no comando de um ano específico da sua vida — é a técnica de previsão tradicional mais fácil e eficaz para começar!',
        howToUse:
          'Em Previsões → "Profecções", veja a linha destacada da sua idade atual (ou clique em qualquer idade) para conferir a Casa Profectada, o Senhor do Ano, os planetas ativados e o desdobramento mês a mês.',
        where: 'Painel lateral → Previsões → Profecções',
        details: [
          'Começa na Casa 1 aos 0 anos e avança 1 casa a cada aniversário (12 anos volta à Casa 1, 24, 36, 48...).',
          'Sempre combine o Senhor do Ano da Profecção com o mapa da Revolução Solar daquele mesmo ano.',
        ],
      },
      {
        title: '2. Firdaria (Bonatti / Al-Biruni e Abu Ma\'shar)',
        forBeginners:
          'Serve para enxergar os grandes ciclos de 7 a 13 anos da vida (como "estações" biográficas), divididos em subperíodos menores para localizar fases de trabalho, estudo, relacionamento ou testes.',
        howToUse:
          'Em Previsões → "Firdaria", clique no período maior correspondente à sua idade para expandir os 7 subperíodos internos com datas exatas. Você pode escolher a ordem noturna (Bonatti ou Abu Ma\'shar) em Configurações (⚙).',
        where: 'Painel lateral → Previsões → Firdaria',
        details: [
          'Mapas diurnos começam pelo Sol (10 anos); mapas noturnos começam pela Lua (9 anos).',
          'Inclui também os períodos dos Nodos Lunares (Cabeça do Dragão 3 anos, Cauda 2 anos).',
        ],
      },
      {
        title: '3. Liberação Zodiacal (Lib. Zodiacal — L1 a L4)',
        forBeginners:
          'Serve para mapear grandes capítulos de carreira/ações (pela Parte do Espírito) ou saúde/fortuna material (pela Parte da Fortuna), destacando os "Picos" de maior atividade e as viradas súbitas de rumo.',
        howToUse:
          'Em Previsões → "Lib. Zodiacal", escolha Fortuna ou Espírito, clique em um período Nível 1 (L1) para abrir o Nível 2 (L2), e continue clicando até o Nível 3 e 4 para ver meses e dias.',
        where: 'Painel lateral → Previsões → Lib. Zodiacal',
        details: [
          'Picos (Peak): signos angulares (1º, 4º, 7º ou 10º) a partir da Fortuna — períodos de alta intensidade e acontecimentos marcantes.',
          'LB (Loosing of the Bond): salto para o signo oposto dentro de um ciclo longo — sinal clássico de mudança radical de direção na vida.',
        ],
      },
      {
        title: '4. Direções Primárias (Dir. Primárias)',
        forBeginners:
          'Serve para previsões de precisão histórica (muito usada por Ptolomeu, Placidus e Lilly): move o céu pela rotação da Terra logo após o nascimento (~4 minutos = 1 ano de vida) para marcar idades exatas de grandes eventos.',
        howToUse:
          'Em Previsões → "Dir. Primárias", escolha o método (Regiomontanus, Placidus, Campanus ou Zodiacal) e a chave temporal (Naibod, Ptolomeu, Cardan ou Arco Solar) e filtre os encontros por idade.',
        where: 'Painel lateral → Previsões → Dir. Primárias',
        details: [
          'Diretas: o promissor avança até o significador (ASC, MC, Sol, Lua). Conversas: movimento no sentido inverso.',
          'Exige hora de nascimento bem precisa (erro de 4 minutos altera as datas em ~1 ano!).',
        ],
      },
      {
        title: '5. Termos / Circunambulações (Termos — Divisor)',
        forBeginners:
          'Serve para saber qual planeta governa o "cenário de fundo" de cada fase de vários anos conforme o Ascendente (ou Sol/Lua) caminha pelos Termos/Limites zodiacais por direção primária.',
        howToUse:
          'Em Previsões → "Termos (Divisor)", escolha o significador (geralmente Ascendente) e veja qual planeta é o "Divisor" (Senhor do Termo atual) e quais planetas "Participantes" projetam aspectos durante aquele período.',
        where: 'Painel lateral → Previsões → Termos (Divisor)',
        details: [
          'Quando o Divisor muda para um planeta mais dignificado (ou benéfico), o tom geral da fase de vida melhora sensivelmente.',
        ],
      },
      {
        title: '6. Revoluções (Solar e Lunar)',
        forBeginners:
          'Serve para levantar rapidamente o mapa do ano (Revolução Solar) ou do mês lunar (Revolução Lunar) a partir do mapa natal, vendo os temas imediatos do período.',
        howToUse:
          'Em Previsões → "Revoluções", digite o ano desejado e clique em "Calcular Rev. Solar" ou "Calcular Rev. Lunar" para abrir em nova aba ou sobrepor em Bi-Roda. Para a análise completa com idade e Cronocrator, use também a aba superior "Rev. Solar".',
        where: 'Painel lateral → Previsões → Revoluções (e aba superior "Rev. Solar")',
        details: [
          'A Revolução Solar vale de aniversário a aniversário; a Revolução Lunar vale por ~27,3 dias (retorno exato da Lua ao grau natal).',
        ],
      },
      {
        title: '7. Almuten Figuris, Hyleg e Alcochoden (Almuten/Hyleg)',
        forBeginners:
          'Serve para descobrir o "planeta guardião" geral da natividade (Almuten Figuris de Ibn Ezra — liga-se à vocação profunda e caráter) e os significadores tradicionais de vitalidade (Hyleg e Alcochoden).',
        howToUse:
          'Em Previsões → "Almuten/Hyleg", confira a tabela de pontuação nos 5 lugares hylegiacos (Sol, Lua, ASC, Fortuna e Sizígia) + Dia/Hora Planetária, e leia a determinação automática do Hyleg e do Alcochoden.',
        where: 'Painel lateral → Previsões → Almuten/Hyleg',
        details: [
          'Almuten Figuris (Ibn Ezra): soma dignidades essenciais nos 5 pontos vitais + bônus de regência do dia e da hora.',
          'Hyleg (Apheta): ponto doador de vitalidade; Alcochoden: planeta com maior dignidade no grau do Hyleg que o aspecta.',
        ],
      },
      {
        title: '8. Decênios (Decennials)',
        forBeginners:
          'Serve como mais um Senhor do Tempo helenístico (usado por Firmicus Maternus e Hephaistio): divide a vida em grandes blocos de 10 anos e 9 meses (129 meses) subdivididos entre os 7 planetas.',
        howToUse:
          'Em Previsões → "Decênios", localize o bloco correspondente à idade atual e clique para ver os subperíodos planetários internos com as datas exatas.',
        where: 'Painel lateral → Previsões → Decênios',
        details: [
          'Começa pelo luminar da seita (Sol de dia, Lua de noite) ou planeta seguinte em ordem zodiacal.',
        ],
      },
      {
        title: '9. Retificação (Minuto a Minuto, Animodar e Trutina de Hermes)',
        forBeginners:
          'Serve para corrigir horários de nascimento incertos ou arredondados (ex.: "nasci por volta das 14h"), testando minuto a minuto o Ascendente e conferindo duas técnicas clássicas de verificação.',
        howToUse:
          'Em Previsões → "Retificação", use os botões de −15m até +15m (ou ±10s) para mover a hora ao vivo e clique em "Salvar Hora" quando encontrar o encaixe ideal. Confira abaixo o Δ do Animodar e a nota da Trutina de Hermes.',
        where: 'Painel lateral → Previsões → Retificação (e barra inferior / arraste de AC/MC)',
        details: [
          'Animodar (Ptolomeu): compara o grau do Almuten da Sizígia Pré-Natal com o grau do ASC ou MC (quanto menor o Δ, mais próximo do critério clássico).',
          'Trutina de Hermes: relaciona o signo/grau da Lua natal com o Ascendente da concepção (época pré-natal).',
        ],
      },
    ],
  },
  {
    id: 'compare_med_more',
    label: 'Comparar, Medicina & Mais',
    icon: '🧭',
    items: [
      {
        title: 'Comparação de 2 a 4 Mapas (Noivos, Amigos & Sociedades — Lilly)',
        forBeginners:
          'Serve para sobrepor dois ou mais mapas na mesma roda e ver à direita a compatibilidade entre noivos, consonância entre amigos, sociedades ou o efeito de um trânsito sobre o mapa natal.',
        howToUse:
          'Clique em "Comparar" acima do mapa (ou na aba lateral "Comparar"), clique em "+ Sobrepor Mapa" para adicionar mapas salvos, abas abertas ou do Acervo Histórico, e escolha Noivos, Amizade, Sociedade ou Geral.',
        where: 'Botão "Comparar" e aba lateral "Comparar"',
        details: [
          'Avalia Luminares (Ptolomeu IV.5/IV.7), Regentes C1/C7 (Lilly), Vênus × Marte, Parte da Fortuna, Recepções Mútuas, Temperamentos e Sobreposição de Casas.',
          'Com 3 ou 4 mapas sobrepostos, exibe a Matriz Multi-Mapas para comparar qualquer par.',
        ],
      },
      {
        title: 'Astrologia Medicinal: Humores, Casas 1/6/12/7/10 e Melotesia',
        forBeginners:
          'Serve para estudar a constituição física do mapa (4 humores), quais regiões do corpo pedem mais cuidado (Homem Zodiacal) e os princípios tradicionais de dieta/rotina de Galeno e Culpeper.',
        howToUse:
          'Abra a aba superior "Medicina" e navegue entre "Constituição & Casas Clínicas" e "Homem Zodiacal (Melotesia & Órgãos)".',
        where: 'Aba superior "Medicina"',
        details: [
          'Avalia vitalidade (Casa 1/Lua), doenças agudas e duração pela modalidade (Casa 6), crônicos (Casa 12), médico (C7), remédio (C10) e Parte da Doença.',
          'Estudo histórico e simbólico — não substitui diagnóstico ou tratamento médico.',
        ],
      },
      {
        title: 'Astrologia Medicinal: Decúbito, Dias Críticos e Cirurgias (Ptolomeu #20)',
        forBeginners:
          'Serve para acompanhar a evolução simbólica de uma doença aguda (Decúbito: dias de virada/crise em 7, 14 e 21 dias) e ver qual região do corpo a tradição evita operar conforme o signo atual da Lua.',
        howToUse:
          'Em "Medicina", clique em "+ Novo Decúbito (Agora)" para o momento do adoecimento e abra a sub-aba "Decúbito & Dias Críticos" (45° a 360° da Lua) ou "Cirurgias Eletivas (Ptolomeu #20)".',
        where: 'Aba superior "Medicina" → Decúbito / Cirurgias Eletivas',
        details: [
          'Cada Dia Crítico pode ser aberto em nova aba ou sobreposto em Bi-Roda ao mapa original em 1 clique.',
        ],
      },
      {
        title: 'Revolução Solar (Tela Dedicada) e Mapa Mundano (Bonatti)',
        forBeginners:
          'Serve para gerar automaticamente o mapa do aniversário (já com idade, casa profectada e Cronocrator) ou o mapa do ano de qualquer país pelo método de Guido Bonatti.',
        howToUse:
          'Use as abas superiores "Rev. Solar" (escolha o ano e a cidade) e "Mundana" (escolha a capital/cidade e o ano para o ingresso exato em 0°00′00″ de Áries).',
        where: 'Abas superiores "Rev. Solar" e "Mundana"',
        details: [
          'No método de Bonatti: ASC Fixo vale pelos 12 meses; Mutável exige também Libra (6+6m); Cardinal exige os 4 ingressos sazonais.',
        ],
      },
      {
        title: 'Linha do Tempo Integrada, Eclipses e Buscador Elecional',
        forBeginners:
          'Serve para ver todos os seus ciclos de previsão juntos ano a ano (Linha do Tempo + Eclipses) ou deixar o programa varrer datas futuras para encontrar o melhor horário para iniciar algo (Eleições).',
        howToUse:
          'Abra "Linha do Tempo" para cruzar Profecções, Firdaria, Liberação Zodiacal e Eclipses; abra "Eleições", marque os filtros desejados (Lua crescente, fora da Via Combusta, benéficos nos ângulos) e clique em buscar.',
        where: 'Abas superiores "Linha do Tempo" e "Eleições"',
        details: [
          'Cada janela elecional encontrada abre diretamente no mapa principal em 1 clique.',
        ],
      },
      {
        title: 'Acervo Histórico, Atlas Offline (29.295 Cidades), Nuvem & Compartilhamento',
        forBeginners:
          'Serve para estudar mapas famosos (Lilly, Newton, Einstein, Mozart, Dom Pedro II, Senna, Independência do Brasil, etc.), localizar qualquer cidade sem internet e trocar mapas com outros astrólogos.',
        howToUse:
          'Clique em "Acervo" no cabeçalho para abrir ou comparar personalidades e eventos; use o botão de Perfil para salvar/sincronizar na nuvem (Supabase) e "Compartilhar" para enviar por @handle, código TWK1: ou arquivo JSON.',
        where: 'Botões "Acervo", Perfil e "Compartilhar" no cabeçalho',
        details: [
          '100% offline com Efemérides Suíças embutidas e todos os 5.571 municípios brasileiros + 23.724 cidades mundiais.',
        ],
      },
    ],
  },
];

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [activeSectionId, setActiveSectionId] = useState<string>('all');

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
            item.details.some((d) => d.toLowerCase().includes(q))
        );
        return { ...sec, items: matchingItems };
      })
      .filter((sec) => sec.items.length > 0);
  }, [query, activeSectionId]);

  const totalFeatures = useMemo(
    () => GUIDE_SECTIONS.reduce((sum, s) => sum + s.items.length, 0),
    []
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="twk-card rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[var(--twk-gold)]/35">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--twk-border)] flex items-center justify-between gap-3 shrink-0 bg-[var(--twk-surface)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--twk-gold-soft)] border border-[var(--twk-gold)]/40 flex items-center justify-center text-[var(--twk-gold)] shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-base text-[var(--twk-gold)] truncate">
                Guia Completo — Todas as Técnicas do TWK (Para que Serve & Como Usar)
              </h2>
              <p className="text-[11px] text-[var(--twk-text-muted)]">
                Manual completo para iniciantes e praticantes ({totalFeatures} técnicas individuais explicadas passo a passo)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] hover:bg-[var(--twk-surface-2)] cursor-pointer shrink-0"
            title="Fechar guia (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search + Category Filter Bar */}
        <div className="px-5 py-3 border-b border-[var(--twk-border-subtle)] bg-[var(--twk-surface-2)]/60 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--twk-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar qualquer técnica menor ou termo (ex.: Firdaria, Divisor, Decênios, Hayz, Cazimi, Translação, Antíscia, Animodar, Decúbito, Parans...)"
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
                  {sec.items.map((item) => (
                    <div
                      key={item.title}
                      className="twk-panel rounded-xl p-3.5 border border-[var(--twk-border-subtle)] space-y-2"
                    >
                      <div>
                        <div className="font-semibold text-xs text-[var(--twk-text)]">
                          {item.title}
                        </div>
                        <div className="text-[10.5px] text-[var(--twk-gold)]/90 font-medium mt-0.5">
                          Onde acessar: {item.where}
                        </div>
                      </div>

                      {/* Para que serve */}
                      <div className="rounded-lg bg-[var(--twk-gold-soft)]/60 border border-[var(--twk-gold)]/25 px-2.5 py-1.5 text-[11px] leading-relaxed">
                        <span className="font-semibold text-[var(--twk-gold)]">Para que serve: </span>
                        <span className="text-[var(--twk-text)]">{item.forBeginners}</span>
                      </div>

                      {/* Como usar */}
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
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 border-t border-[var(--twk-border)] bg-[var(--twk-surface)] flex items-center justify-between text-[11px] text-[var(--twk-text-muted)] shrink-0">
          <span>Dica: use a barra de busca acima para achar instantaneamente qualquer técnica ou termo clássico.</span>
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
