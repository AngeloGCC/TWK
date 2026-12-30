import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';

interface HelpGuideModalProps {
  onClose: () => void;
}

interface GuideItem {
  title: string;
  forBeginners: string;
  where: string;
  summary: string;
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
        title: 'O que é Astrologia Ocidental Tradicional?',
        forBeginners:
          'Serve para entender o mapa do céu como os astrólogos clássicos (gregos, árabes, medievais e renascentistas) faziam: com foco prático em acontecimentos concretos, caráter, saúde/temperamento e previsões objetivas.',
        where: 'Base de todo o TWK (Three Wise Kings)',
        summary:
          'Diferente da astrologia moderna psicológica, a tradição usa os 7 astros visíveis a olho nu (Sol, Lua, Mercúrio, Vênus, Marte, Júpiter e Saturno), regras claras de força planetária e técnicas clássicas de previsão.',
        details: [
          'Os 7 astros clássicos regem os 12 signos (sem usar Urano, Netuno ou Plutão como regentes).',
          'Urano e Netuno aparecem no TWK apenas como "estrelas fixas moventes" quando tocam exatamente um planeta clássico.',
          'Tudo no mapa é avaliado por critérios verificáveis: Seita (dia/noite), Dignidade Essencial, Casa, Aspectos e Recepção.',
        ],
      },
      {
        title: 'Tipos de Mapa: Natal, Horária, Elecional, Rev. Solar e Mundano',
        forBeginners:
          'Serve para saber qual mapa abrir conforme a sua pergunta: vida da pessoa (Natal), dúvida específica (Horária), escolher uma boa data (Elecional), previsão do aniversário (Rev. Solar) ou o ano de um país (Mundano).',
        where: 'Botão "+ Novo Mapa" e abas do topo',
        summary:
          'Cada ramo da astrologia tradicional responde a um tipo diferente de pergunta usando o mesmo céu.',
        details: [
          'Mapa Natal: foto do céu na hora e cidade exatas do nascimento — mostra temperamento, vocação e tendências da vida.',
          'Astrologia Horária: mapa do instante em que surge uma pergunta concreta ("vou conseguir o emprego?", "onde está o objeto perdido?").',
          'Astrologia Elecional: escolher o melhor dia e hora para começar algo importante (casamento, empresa, viagem).',
          'Revolução Solar: mapa do instante exato em que o Sol volta ao grau do seu nascimento a cada ano — mostra os temas daquele ano de vida.',
          'Astrologia Mundana: estuda o ano de um país a partir do ingresso do Sol em 0° de Áries calculado para a capital.',
        ],
      },
      {
        title: 'Signos, Casas, Ângulos (AC / MC) e Seita (Diurno / Noturno)',
        forBeginners:
          'Serve para saber "como" um planeta age (Signo), "em qual área da vida" ele atua (Casa) e se o mapa é de dia ou de noite (Seita), o que muda quais planetas são mais favoráveis.',
        where: 'Roda do Mapa e painel lateral → "Resumo"',
        summary:
          'Signos mostram o estilo/qualidade; Casas mostram os assuntos concretos; Seita indica se o Sol está acima ou abaixo do horizonte.',
        details: [
          'AC (Ascendente, Casa 1): representa o corpo, a aparência, o temperamento e o início da vida. Muda 1° a cada ~4 minutos!',
          'MC (Meio do Céu, Casa 10): carreira, honra, reputação e ações públicas. DC (Casa 7): parcerias/casamento. IC (Casa 4): família/raízes.',
          'Mapa Diurno (Sol acima do horizonte, Casas 7–12): Sol, Júpiter e Saturno estão "na sua seita" (agem melhor).',
          'Mapa Noturno (Sol abaixo do horizonte, Casas 1–6): Lua, Vênus e Marte estão "na sua seita".',
        ],
      },
      {
        title: 'Dignidades, Aspectos e Recepção (em linguagem simples)',
        forBeginners:
          'Serve para responder três perguntas básicas sobre qualquer planeta: "Ele tem força para agir?" (Dignidade), "Ele conversa com outros planetas?" (Aspecto) e "Eles se ajudam?" (Recepção).',
        where: 'Painel lateral → "Dignidades" e "Aspectos"',
        summary:
          'Um planeta forte (em Domicílio ou Exaltação) cumpre melhor o que promete; um planeta fraco (Exílio ou Queda) encontra obstáculos ou age fora do seu ambiente.',
        details: [
          'Aspectos são ângulos exatos entre planetas: Conjunção (0°, união), Sextil (60°, oportunidade leve), Quadratura (90°, tensão/esforço), Trígono (120°, fluidez) e Oposição (180°, confronto/separação).',
          'Aplicativo significa que o aspecto está se formando (acontecimento futuro); Separativo significa que já passou.',
          'Recepção ocorre quando um planeta está no signo/dignidade de outro — como um hóspede sendo bem acolhido na casa de um amigo.',
        ],
      },
    ],
  },
  {
    id: 'interactive',
    label: 'Mapa & Tempo Real',
    icon: '⏱',
    items: [
      {
        title: 'Arrastar Astros e Ângulos na Roda (+ Ctrl para parar os signos)',
        forBeginners:
          'Serve para "brincar com o tempo" visualmente: ver quando um planeta muda de signo, quando forma um aspecto exato ou ajustar o Ascendente sem precisar digitar datas toda hora.',
        where: 'Roda do Mapa (arraste qualquer planeta, Nodo, AC ou MC)',
        summary:
          'Gire visualmente qualquer astro na roda para avançar (anti-horário) ou recuar (horário) o mapa em tempo real.',
        details: [
          'Segure Ctrl para manter o anel dos signos parado enquanto arrasta ou anima o mapa — assim os signos não giram e você acompanha o planeta grau a grau dentro do signo.',
          'Segure Shift enquanto arrasta para ajuste fino (10× mais preciso).',
          'Arrastar Sol/Lua usa cálculo exato nas Efemérides Suíças (1° do Sol ≈ 1 dia; 1° da Lua ≈ 1h50m). Arrastar AC ou MC ajusta ~4 min por grau (ideal para retificação visual).',
        ],
      },
      {
        title: 'Botão "Ao Vivo (1s)" — Céu em Tempo Real',
        forBeginners:
          'Serve para acompanhar o céu mudando segundo a segundo no momento presente — excelente para praticar astrologia horária ou ver a Lua e o Ascendente avançarem ao vivo.',
        where: 'Barra inferior de tempo → botão "● Ao Vivo"',
        summary:
          'Sincroniza o mapa com o relógio atual do dispositivo e recalcula automaticamente a cada 1 segundo.',
        details: [
          'Exibe ao vivo no rodapé os segundos de arco do Ascendente (~15″/seg) e da Lua (~0,55″/seg).',
          'Pausa automaticamente assim que você arrasta um astro ou clica em ajustes manuais.',
        ],
      },
      {
        title: 'Aceleração do Tempo (1×, 2×, 3×, 5×, 10×) e Reverso',
        forBeginners:
          'Serve para assistir ao céu "correndo na frente dos olhos" — útil para ver quando acontecem trânsitos, retrogradações, conjunções ou encontrar bons horários elecionais.',
        where: 'Barra inferior de tempo → botões ◀ / ▶ e 1× a 10×',
        summary:
          'Anima continuamente o mapa para frente ou para trás combinando a unidade escolhida (1 seg até 1 ano) com a velocidade (1× a 10×).',
        details: [
          'Dica: segure Ctrl durante animações em dias ou meses para travar os signos parados e ver os planetas orbitando suavemente.',
          'Use os botões −5m, −1m, +1m, +5m e "Salvar Hora" para retificação fina de nascimento.',
        ],
      },
      {
        title: 'Multi-Abas, Bi-Roda, Zoom e Mapa Quadrado',
        forBeginners:
          'Serve para comparar vários mapas ao mesmo tempo (ex.: seu mapa natal aberto numa aba e o de outra pessoa ou uma horária em outra) ou sobrepor os trânsitos de hoje sobre o mapa natal.',
        where: 'Barra de abas ("+ Aba"), "+ Trânsitos", topo da roda e ícone de grade',
        summary:
          'Abra quantas abas precisar, sobreponha mapas em Bi-Roda, amplie o mapa em tela cheia ("Expandir") ou use o formato Quadrado medieval.',
        details: [
          'Use − / 100% / + no canto superior direito da roda para dar zoom sem perda de qualidade (vetor SVG).',
          'O ícone de grade no cabeçalho alterna entre a Roda Circular e o Mapa Quadrado tradicional (Bonatti/Lilly).',
        ],
      },
    ],
  },
  {
    id: 'dignities',
    label: 'Dignidades & Temperamento',
    icon: '⚖',
    items: [
      {
        title: 'Pontuação Clássica de Dignidades Essenciais e Acidentais',
        forBeginners:
          'Serve para medir rapidamente quais planetas estão fortes (capazes de trazer resultados bons e consistentes) e quais estão debilitados no mapa.',
        where: 'Painel lateral → abas "Resumo" e "Dignidades"',
        summary:
          'Pontuação tradicional de Bonatti, William Lilly, John Frawley e Robert Zoller.',
        details: [
          'Domicílio +5, Exílio −5, Exaltação +4, Queda −4, Triplicidade +3, Termo +2 e Face +1.',
          'Mostra também força acidental: Júbilo planetário, Hayz/Halb, velocidade, orientalidade, Combustão, Sob os Raios, Cazimi e Lua Fora de Curso.',
        ],
      },
      {
        title: 'Planeta Mais Bem Dignificado (e Desempate)',
        forBeginners:
          'Serve para descobrir qual é o "planeta campeão" do mapa — aquele que mais se destaca por dignidade e conforto para guiar escolhas e temperamento.',
        where: 'Painel lateral → aba "Resumo"',
        summary:
          'Elege o planeta de maior dignidade essencial e aplica critérios tradicionais quando dois ou mais empatam.',
        details: [
          'Desempate: +1 se estiver em signo do mesmo elemento (confortável); −1 se estiver em temperamento oposto; −1 em casa maléfica (respeitando júbilo de Marte na Casa 6 e Saturno na Casa 12); −1 se estiver combusto.',
          'Se o empate permanecer após os critérios, todos os planetas que disputam o posto são exibidos juntos.',
        ],
      },
      {
        title: 'Cálculo Automático de Temperamentos (8 Fórmulas)',
        forBeginners:
          'Serve para descobrir a constituição natural da pessoa segundo os 4 humores antigos: Colérico (Fogo, ativo/rápido), Sanguíneo (Ar, comunicativo/sociável), Melancólico (Terra, analítico/profundo) e Fleumático (Água, calmo/receptivo).',
        where: 'Painel lateral → aba "Resumo" → card Temperamento',
        summary:
          'Mostra temperamento primário, secundário, porcentagens dos 4 humores e saldo líquido de Calor × Umidez, com opção de salvar sua fórmula favorita como padrão.',
        details: [
          'Fórmula TWK (±2 / ≤±1): 5 pilares (Ascendente, Regente, Fase Lunar, Estação do Sol e Planeta Mais Forte). Variáveis principais valem ±2; secundárias (excluindo sextis) formam média limitada a ±1 por pilar; Mercúrio assume o elemento do signo em que está.',
          'Fórmula TWK Equilibrada (±1 / ≤±1): mesmos 5 pilares, porém reduzindo as variáveis principais de ±2 para ±1 (ex.: ASC Virgem = −1 calor, −1 umidez).',
          'Outras fórmulas clássicas: William Lilly (1647), Ptolomeu / Dorian Greenbaum (fases solares), John Frawley, Guido Bonatti / Ibn Ezra, Robert Zoller e Personalizada.',
        ],
      },
    ],
  },
  {
    id: 'elements',
    label: 'Casas, Estrelas & Modernos',
    icon: '★',
    items: [
      {
        title: 'Sistemas de Casas (Placidus, Regiomontanus e Outros)',
        forBeginners:
          'Serve para dividir o céu nas 12 casas da vida conforme a escola usada: Placidus é o mais comum em mapas natais, Regiomontanus é o padrão clássico da Horária e Signos Inteiros é o método helenístico original.',
        where: 'Seletor compacto no cabeçalho (Placidus | Regiomontanus | Outros)',
        summary:
          'Alterna instantaneamente entre Placidus, Regiomontanus, Signos Inteiros, Alcabitius, Porfírio e Campanus.',
        details: [
          'A troca recalcula imediatamente cúspides, casas dos planetas, Partes Árabes e Almutens das casas.',
        ],
      },
      {
        title: 'Estrelas Fixas: Magnitude Visual, Orbe Proporcional e Estrela Predominante',
        forBeginners:
          'Serve para identificar estrelas poderosas do céu real (como Sirius, Regulus, Spica, Algol ou Aldebaran) coladas a planetas ou ângulos do mapa, trazendo marcas especiais de destino, fama ou alertas.',
        where: 'Aba superior "Estrelas" e painel lateral → aba "Estrelas"',
        summary:
          'Tabela editável (Nome, Id, Constelação, Posição, Magnitude aparente e Grau de Orbe) com importação/exportação em CSV e Excel (.xlsx).',
        details: [
          'Orbe proporcional automático: Sirius (mais brilhante, mv −1,46) recebe orbe 2,50° e a estrela menos brilhante (padrão Terebellum, ω Sagittarii, mv +4,70) recebe 0,75°, escalando proporcionalmente todas as intermediárias.',
          'Conjunção múltipla: quando um planeta toca 2 ou mais estrelas ao mesmo tempo, o TWK elege automaticamente a Estrela Predominante combinando exatidão da conjunção (50%), brilho visual (35%) e proximidade da eclíptica (15%).',
          'Também calcula Parans (estrelas nascendo ou culminando no mesmo instante que um planeta na latitude local).',
        ],
      },
      {
        title: 'Urano e Netuno como "Estrelas Fixas Moventes"',
        forBeginners:
          'Serve para manter a limpeza da astrologia tradicional (7 planetas) sem ignorar impactos súbitos quando Urano ou Netuno estão exatamente colados (0°) ou opostos (180°) a um planeta clássico.',
        where: 'Roda do Mapa e Configurações → Planetas Modernos',
        summary:
          'Por padrão, Urano e Netuno só aparecem no mapa quando formam conjunção ou oposição apertada a um planeta clássico.',
        details: [
          'Nas Configurações você pode ajustar a orbe, ocultá-los totalmente ou exibi-los sempre.',
        ],
      },
      {
        title: 'Partes Árabes (Lotes), Antíscia, Sizígia e Horas Planetárias',
        forBeginners:
          'Serve para aprofundar áreas específicas da vida: a Parte da Fortuna fala de corpo e prosperidade material; a Parte do Espírito de mente e vocação; e as Horas Planetárias mostram qual planeta rege cada hora do dia.',
        where: 'Painel lateral → abas "Resumo", "Aspectos" e "Partes"',
        summary:
          'Calcula automaticamente os lotes clássicos, Antíscia/Contra-Antíscia, Aversões, Sizígia Pré-Natal, Mansão Lunar e as 24 Horas Planetárias desiguais.',
        details: [
          'Você pode criar e salvar suas próprias fórmulas de Partes Árabes personalizadas na aba "Partes".',
        ],
      },
    ],
  },
  {
    id: 'returns',
    label: 'Rev. Solar & Mundano',
    icon: '☉',
    items: [
      {
        title: 'Revolução Solar Automática (Aniversário + Profeção + Cronocrator)',
        forBeginners:
          'Serve para fazer a previsão do seu próximo ano de vida (de um aniversário ao outro), já apontando automaticamente qual área da vida (Casa Profectada) e qual planeta (Cronocrator) comandam aquele ano.',
        where: 'Aba superior "Rev. Solar"',
        summary:
          'Calcula ao segundo o instante exato em que o Sol volta à posição natal, a idade completada, a casa profectada e o Senhor do Ano.',
        details: [
          'Permite trocar a cidade do aniversário, salvar o mapa da revolução na conta, abri-lo em nova aba ou sobrepô-lo em Bi-Roda ao mapa natal.',
        ],
      },
      {
        title: 'Mapa Mundano do Ano (Método de Guido Bonatti)',
        forBeginners:
          'Serve para estudar as tendências políticas, econômicas e climáticas de um país durante o ano inteiro usando o mapa do início do ano astrológico (0° de Áries) na capital.',
        where: 'Aba superior "Mundana"',
        summary:
          'Calcula o ingresso exato do Sol em 0°00′00″ de Áries na capital escolhida e aplica a regra de validade de Bonatti pela modalidade do Ascendente.',
        details: [
          'ASC Fixo: mapa vale pelos 12 meses; ASC Mutável: gera também o ingresso de Libra (6+6 meses); ASC Cardinal: gera os 4 ingressos sazonais (trimestrais).',
          'Identifica automaticamente o Senhor do Ano e a Lunação Pré-Ingresso.',
        ],
      },
    ],
  },
  {
    id: 'forecasting',
    label: 'Previsão & Retificação',
    icon: '⏳',
    items: [
      {
        title: 'Profeções, Firdaria, Liberação Zodiacal e Linha do Tempo',
        forBeginners:
          'Serve para enxergar os grandes "capítulos da vida" — quais planetas estão ativados em cada idade e quais anos trazem viradas importantes (picos de carreira, mudanças, crises ou oportunidades).',
        where: 'Painel lateral → aba "Previsões" e aba superior "Linha do Tempo"',
        summary:
          'Reúne os principais Senhores do Tempo (Time Lords) da tradição helenística e medieval em listas detalhadas e numa Linha do Tempo integrada.',
        details: [
          'Profeções Anuais e Mensais (ativa 1 casa por ano de idade).',
          'Firdaria nos métodos de Bonatti e Abu Ma\'shar (períodos planetários de 7 a 13 anos com subperíodos).',
          'Liberação Zodiacal (L1–L4) a partir da Fortuna ou Espírito, destacando Picos Angulares e Loosing of the Bond (viradas de ciclo).',
        ],
      },
      {
        title: 'Direções Primárias, Circunambulações, Almuten Figuris e Hyleg',
        forBeginners:
          'Serve para previsões de alta precisão temporal usadas pelos mestres antigos (marcando anos exatos de eventos marcantes) e para descobrir o planeta guardião geral da natividade (Almuten Figuris).',
        where: 'Painel lateral → aba "Previsões" e "Resumo"',
        summary:
          'Direções Primárias (Regiomontanus, Placidus, Campanus, Zodiacal; chaves Naibod, Ptolomeu, Cardan e Arco Solar), Circunambulações pelos Termos, Almuten Figuris (Ibn Ezra) e Hyleg/Alcochoden.',
        details: [
          'A aba "Previsões" organiza todas essas técnicas por idade e data exata.',
        ],
      },
      {
        title: 'Buscador Elecional e Retificação de Horário Natal',
        forBeginners:
          'Serve tanto para achar a melhor data/hora para um projeto futuro (Eleições) quanto para corrigir minutos imprecisos na certidão de nascimento (Retificação).',
        where: 'Aba superior "Eleições", painel "Previsões" e barra inferior',
        summary:
          'Varre períodos procurando janelas com Lua forte e bons ângulos, e oferece ferramentas clássicas de retificação (Animodar e Trutina Hermetis) + ajuste minuto a minuto.',
        details: [
          'Filtros elecionais: evitar Lua fora de curso, combustão e Via Combusta; priorizar Lua crescente, regente do ASC dignificado e benéficos nos ângulos.',
        ],
      },
    ],
  },
  {
    id: 'offline',
    label: 'Offline, Atlas & Perfis',
    icon: '🌍',
    items: [
      {
        title: '100% Offline, GPS Automático e Atlas de 29.295 Cidades',
        forBeginners:
          'Serve para usar o programa em qualquer lugar mesmo sem internet, digitando qualquer cidade do Brasil (todos os 5.571 municípios) ou do mundo sem precisar procurar latitude, longitude ou fuso na mão.',
        where: 'Automático ao abrir, botão "Meu Local" e formulário de Novo/Editar Mapa',
        summary:
          'Efemérides Suíças (WASM) e banco mundial de cidades embutidos localmente, com busca online complementar quando conectado.',
        details: [
          'Ao abrir o app, gera automaticamente o primeiro mapa com a hora e localização GPS do dispositivo.',
          'Fuso horário histórico/local detectado automaticamente pelas coordenadas.',
        ],
      },
      {
        title: 'Comparação de 2 a 4 Mapas (Noivos, Amigos e Sociedades — Lilly & Ptolomeu)',
        forBeginners:
          'Serve para sobrepor dois ou mais mapas na mesma roda e descobrir, à direita, a compatibilidade entre noivos, a consonância entre amigos, sociedades ou o impacto de um trânsito/evento histórico sobre o seu mapa.',
        where: 'Botão "Comparar" sobre o mapa e aba lateral "Comparar"',
        summary:
          'Sobrepõe até 4 mapas simultâneos (rodas A, B, C e D) e gera à direita a análise tradicional completa baseada em William Lilly, Ptolomeu (Tetrabiblos IV.5 e IV.7), Doroteu e Guido Bonatti.',
        details: [
          'Avalia simpatia dos Luminares (Sol × Lua), Ascendentes e Regentes das Casas 1 e 7, Vênus × Marte, Parte da Fortuna, recepções mútuas inter-mapas, compatibilidade humoral e sobreposição de casas.',
          'Permite escolher o contexto (Noivos, Amizade, Sociedade ou Geral) e ver a Matriz Multi-Mapas quando 3 ou 4 mapas estão sobrepostos.',
        ],
      },
      {
        title: 'Astrologia Medicinal Tradicional (Galeno, Lilly & Culpeper)',
        forBeginners:
          'Serve para estudar a constituição física/humoral do mapa, quais partes do corpo pedem mais cuidado (Homem Zodiacal), dias críticos de recuperação (Decúbito) e o aviso clássico de Ptolomeu para cirurgias eletivas.',
        where: 'Aba superior "Medicina"',
        summary:
          'Integra diagnóstico humoral galênico (Contraria contrariis), avaliação das Casas 1, 6, 12, 7 e 10, Parte da Doença, Melotesia (12 signos e 7 planetas), Aforismo 20 de Ptolomeu e Dias Críticos Lunares calculados nas Efemérides Suíças.',
        details: [
          'Calcula automaticamente as datas exatas dos marcos de 45°, 90°, 135°, 180°, 225°, 270°, 315° e 360° da Lua a partir de qualquer mapa de Decúbito.',
          'Recurso de estudo histórico e tradicional (não substitui atendimento médico).',
        ],
      },
      {
        title: 'Acervo Histórico (Personalidades Famosas & Grandes Eventos)',
        forBeginners:
          'Serve para aprender astrologia tradicional na prática estudando mapas reais e famosos (William Lilly, Galileu, Newton, Mozart, Einstein, Dom Pedro II, Ayrton Senna, Independência do Brasil, Apollo 11, etc.) — ou comparando-os com qualquer outro mapa.',
        where: 'Botão "Acervo" no cabeçalho ou dentro da aba "Comparar"',
        summary:
          'Banco offline de personalidades históricas e grandes eventos com classificação Rodden (AA/A/B) e suporte a calendário Juliano e Gregoriano.',
        details: [
          'Abra qualquer mapa histórico em nova aba, sobreponha-o para comparação em 1 clique ou salve-o na memória da sua conta.',
        ],
      },
      {
        title: 'Perfis Pessoais, Memória de Mapas, Nuvem e Compartilhamento',
        forBeginners:
          'Serve para guardar os mapas de clientes, amigos e familiares organizados na sua conta e enviar um mapa para outro astrólogo abrir em 1 clique.',
        where: 'Botão de Perfil no cabeçalho e botão "Compartilhar"',
        summary:
          'Funciona 100% offline no aparelho e também sincroniza na nuvem (Supabase) se você criar/entrar na sua conta online.',
        details: [
          'Compartilhe por @handle (nuvem), código portátil TWK1:... ou arquivo .twk-chart.json.',
          'Exporte qualquer mapa em SVG, PNG de alta resolução ou PDF (ícone de impressora).',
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
            item.summary.toLowerCase().includes(q) ||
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
      <div className="twk-card rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[var(--twk-gold)]/35">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--twk-border)] flex items-center justify-between gap-3 shrink-0 bg-[var(--twk-surface)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--twk-gold-soft)] border border-[var(--twk-gold)]/40 flex items-center justify-center text-[var(--twk-gold)] shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-base text-[var(--twk-gold)] truncate">
                Guia Completo — Para que Serve Cada Recurso do TWK
              </h2>
              <p className="text-[11px] text-[var(--twk-text-muted)]">
                Explicações passo a passo para iniciantes e referência completa ({totalFeatures} tópicos)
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
              placeholder="Buscar dúvida ou funcionalidade (ex.: iniciante, para que serve, Ctrl, temperamento, magnitude, Terebellum, Bonatti...)"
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
              Todas as categorias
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
              Nenhum tópico encontrado para “{query}”.
            </div>
          ) : (
            filteredSections.map((sec) => (
              <section key={sec.id} className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--twk-gold)] flex items-center gap-1.5 border-b border-[var(--twk-border-subtle)] pb-1">
                  <span>{sec.icon}</span>
                  <span>{sec.label}</span>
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

                      {/* Beginner-friendly "Para que serve" box */}
                      <div className="rounded-lg bg-[var(--twk-gold-soft)]/60 border border-[var(--twk-gold)]/25 px-2.5 py-1.5 text-[11px] leading-relaxed">
                        <span className="font-semibold text-[var(--twk-gold)]">Para que serve: </span>
                        <span className="text-[var(--twk-text)]">{item.forBeginners}</span>
                      </div>

                      <p className="text-[11px] text-[var(--twk-text)]/85 leading-relaxed">
                        {item.summary}
                      </p>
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
          <span>Dica: pressione Esc para fechar este guia a qualquer momento.</span>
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
