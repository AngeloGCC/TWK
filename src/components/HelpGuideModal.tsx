import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';

interface HelpGuideModalProps {
  onClose: () => void;
}

interface GuideItem {
  title: string;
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
    id: 'interactive',
    label: 'Mapa & Tempo Real',
    icon: '⏱',
    items: [
      {
        title: 'Arrastar Astros e Ângulos no Mapa (Tempo Visual)',
        where: 'Roda do Mapa (clique e arraste qualquer planeta, Nodo, AC ou MC)',
        summary:
          'Permite girar visualmente qualquer astro diretamente na roda para avançar ou recuar o tempo em tempo real.',
        details: [
          'Arraste no sentido anti-horário (ordem dos signos) para avançar o tempo, ou no sentido horário para recuar.',
          'Sol, Lua, AC e MC usam refinamento exato nas Efemérides Suíças: girar o Sol 1° avança exatamente o tempo necessário (~1 dia) para o Sol se mover 1,00°.',
          'Arrastar AC ou MC permite retificação visual precisa (~4 minutos por grau).',
          'Segure a tecla Shift enquanto arrasta para ajuste fino (10× mais preciso). Um clique rápido sem arrastar continua selecionando o astro normalmente.',
        ],
      },
      {
        title: 'Botão "Ao Vivo (1s)" — Atualização em Tempo Real',
        where: 'Barra inferior de tempo',
        summary:
          'Sincroniza o mapa com o relógio atual do dispositivo e recalcula automaticamente a cada 1 segundo.',
        details: [
          'Permite observar em tempo real o avanço do Ascendente (~15″/seg), das cúspides, da Parte da Fortuna e da Lua (~0,55″/seg).',
          'Enquanto ativo, exibe no rodapé os segundos de arco ao vivo do ASC e da Lua.',
          'Pausa automaticamente se você arrastar um astro no mapa ou usar botões manuais de ajuste.',
        ],
      },
      {
        title: 'Aceleração do Tempo (1×, 2×, 3×, 5×, 10×) e Reverso',
        where: 'Barra inferior de tempo',
        summary:
          'Anima continuamente o mapa diante dos olhos para frente (▶) ou para trás (◀) na velocidade e escala escolhidas.',
        details: [
          'Combine o passo (1 seg, 10 seg, 1 min, 4 min, 15 min, 1 hora, 1 dia, 7 dias, 1 mês, 1 ano) com o multiplicador (1×, 2×, 3×, 5× ou 10×).',
          'Clicar diretamente em 2×, 3×, 5× ou 10× inicia ou acelera imediatamente a animação em fluxo contínuo.',
          'Use "Retificar" (−5m, −1m, +1m, +5m) e "Salvar Hora" para gravar ajustes finos na sua conta.',
        ],
      },
      {
        title: 'Multi-Abas, Bi-Roda, Zoom e Mapa Quadrado',
        where: 'Barra de abas, topo da roda e barra superior',
        summary:
          'Trabalhe com vários mapas abertos simultaneamente, sobreponha trânsitos ou revoluções e alterne o estilo visual.',
        details: [
          'Use "+ Aba" na barra de abas para abrir outro mapa salvo, uma horária do momento ou um novo mapa lado a lado.',
          'Use "+ Trânsitos" para sobrepor o céu atual em Bi-Roda, ou os controles − / 100% / + e "Expandir" para ampliar o mapa.',
          'O ícone de grade no cabeçalho alterna entre a Roda Circular e o Mapa Quadrado tradicional (renascentista).',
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
        title: 'Cálculo Clássico de Dignidades Essenciais',
        where: 'Painel lateral → abas "Resumo" e "Dignidades"',
        summary:
          'Pontuação tradicional baseada em Bonatti, William Lilly, John Frawley e Robert Zoller.',
        details: [
          'Valores: Domicílio +5, Exílio −5, Exaltação +4, Queda −4, Triplicidade +3, Termo +2 e Face/Decanato +1.',
          'Em Configurações, escolha termos Egípcios, Ptolomaicos ou de Lilly (Christian Astrology), além de triplicidades Doroteanas ou Ptolomaicas.',
          'Inclui também dignidades acidentais: alegria planetária (Júbilo), seita (hayz/halb), velocidade, orientalidade, combustão, sob os raios e cazimi.',
        ],
      },
      {
        title: 'Planeta Mais Bem Dignificado e Critérios de Desempate',
        where: 'Painel lateral → aba "Resumo"',
        summary:
          'Identifica automaticamente o planeta de maior dignidade essencial e aplica critérios tradicionais em caso de empate.',
        details: [
          'Se dois ou mais planetas empatam na dignidade essencial: +1 se estiver em signo do mesmo elemento (confortável); −1 se estiver em signo de temperamento oposto (desconfortável).',
          '−1 se estiver em casa maléfica para o planeta (respeitando o júbilo de Marte na Casa 6 e de Saturno na Casa 12).',
          '−1 se estiver combusto (dentro de 8°30′ do Sol, exceto em cazimi).',
          'Se o empate persistir após os critérios, todos os planetas empatados na disputa são exibidos juntos.',
        ],
      },
      {
        title: 'Cálculo Automático de Temperamentos (7 Fórmulas)',
        where: 'Painel lateral → aba "Resumo" → card Temperamento',
        summary:
          'Calcula o temperamento primário, secundário, porcentagens dos 4 humores e saldo de Calor × Umidez.',
        details: [
          'Fórmula TWK (5 Pilares): Ascendente, Regente do ASC, Fase da Lua (1ª Sanguínea, 2ª Colérica, 3ª Melancólica, 4ª Fleumática), Estação do Sol e Planeta Mais Forte. Principais valem ±2; secundárias têm média/teto de até ±1 unidade por pilar; e Mercúrio assume o temperamento do signo em que está.',
          'Outras fórmulas clássicas disponíveis no seletor: William Lilly (1647), Ptolomeu / Dorian Greenbaum (com modificação pelas fases solares), John Frawley, Guido Bonatti / Ibn Ezra e Robert Zoller.',
          'Fórmula Personalizada: ajuste livremente pesos e pilares em "⚙ Personalizar" e salve como padrão da sua conta para futuros mapas.',
          'As porcentagens dos 4 humores refletem a composição conjunta de Calor/Frio × Umidez/Secura, sempre alinhadas ao temperamento primário e secundário.',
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
        title: 'Sistemas de Casas Tradicionais',
        where: 'Barra superior (Placidus, Regiomontanus, Signos Inteiros, Alcabitius, Porfírio, Campanus)',
        summary:
          'Troca instantânea entre Placidus, Regiomontanus e os demais sistemas clássicos, recalculando cúspides, regentes e Almutens.',
        details: [
          'Placidus e Regiomontanus ficam em destaque direto no cabeçalho para troca em 1 clique.',
          'A aba "Casas" lista cúspides, regente por domicílio e Almuten de cada casa.',
        ],
      },
      {
        title: 'Estrelas Fixas Manuais, Conjunções, Parans e CSV/XLSX',
        where: 'Aba superior "Estrelas Fixas" e borda da roda do mapa',
        summary:
          'Tabela editável de estrelas fixas que aparecem automaticamente no mapa quando formam conjunção dentro de sua orbe individual.',
        details: [
          'Colunas da tabela: Nome, Id (letra grega ou número, ex.: α / beta), Constelação, Posição (ex.: Ari 1°17′) e Grau de Orbe próprio (estrelas maiores como Regulus e Spica podem usar orbe maior, ex.: 2°).',
          'Detecta conjunções com planetas, cúspides das casas, Partes Árabes, Nodos e Sizígia Pré-Natal, além de Parans (nascimento/culminação simultâneos).',
          'Importação e exportação completas em CSV e Excel (.xlsx), com opção de precessão automática para a data do mapa.',
        ],
      },
      {
        title: 'Urano e Netuno como "Estrelas Fixas Moventes"',
        where: 'Roda do Mapa e Configurações → Planetas Modernos',
        summary:
          'Por padrão no TWK, Urano e Netuno não poluem o mapa tradicional e só aparecem quando fazem conjunção (0°) ou oposição (180°) a um planeta clássico.',
        details: [
          'Quando ativos, surgem na borda da roda com linha pontilhada até o planeta atingido e cartão de detalhes ao clicar.',
          'Nas Configurações você pode ajustar a orbe das estrelas moventes, ocultá-los totalmente ou exibi-los sempre.',
        ],
      },
      {
        title: 'Aspectos, Recepção, Antiscia, Partes Árabes e Horas Planetárias',
        where: 'Painel lateral → abas "Aspectos", "Partes", "Horária" e "Resumo"',
        summary:
          'Ferramentas clássicas completas para análise natal, horária e elecional.',
        details: [
          'Aspectos ptolomaicos (0°, 60°, 90°, 120°, 180°) com orbe por planeta (moiety), aplicativo/separativo, recepção mútua e aversões (inconjuntos).',
          'Antiscia e Contra-Antiscia, Sizígia Pré-Natal (Lua Nova/Cheia anterior), Mansão Lunar e as 24 Horas Planetárias desiguais do dia.',
          'Partes Árabes (Fortuna, Espírito, Casamento, Filhos, Substância, etc.) com suporte a fórmulas personalizadas salvas na conta.',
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
        title: 'Revolução Solar Automática',
        where: 'Aba superior "Rev. Solar"',
        summary:
          'Calcula automaticamente o instante exato (ao segundo) em que o Sol retorna ao grau natal para qualquer ano escolhido.',
        details: [
          'Identifica a idade completada no ano, a Casa Profectada (1 a 12), o signo profectado e o Cronocrator (Senhor do Ano = regente da casa profectada).',
          'Permite escolher outra cidade para o retorno solar, abrir a revolução em nova aba, salvar na conta ou sobrepor em Bi-Roda ao mapa natal.',
        ],
      },
      {
        title: 'Mapa Mundano do Ano (Método de Guido Bonatti)',
        where: 'Aba superior "Mundano (Bonatti)"',
        summary:
          'Calcula o ingresso exato do Sol em 0°00′00″ de Áries para a capital do país (ou qualquer cidade) para julgar as características do ano.',
        details: [
          'Aplica automaticamente a regra de validade de Bonatti pela modalidade do Ascendente do ingresso de Áries: Signo Fixo vale para os 12 meses; Mutável exige também o ingresso de Libra (6+6 meses); Cardinal exige os 4 ingressos sazonais (Áries, Câncer, Libra e Capricórnio).',
          'Calcula o Senhor do Ano, a Lunação Pré-Ingresso e permite abrir qualquer ingresso no mapa principal.',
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
        title: 'Profeções, Firdaria e Liberação Zodiacal (Zodiacal Releasing)',
        where: 'Painel lateral → aba "Previsão" e aba superior "Linha do Tempo"',
        summary:
          'Principais senhores do tempo (Time Lords) das tradições helenística e medieval.',
        details: [
          'Profeções Anuais e Mensais com destaque do Senhor do Ano e planetas ativados.',
          'Firdaria nos métodos de Guido Bonatti e Abu Ma\'shar, com períodos maiores e subperíodos.',
          'Liberação Zodiacal (L1 a L4) a partir da Fortuna ou Espírito, marcando automaticamente Loosing of the Bond (LB) e Picos Angulares.',
          'Decenais (Hellenistic Decennials) e Linha do Tempo unificada cruzando todos os ciclos por ano.',
        ],
      },
      {
        title: 'Direções Primárias, Circunambulações, Almuten Figuris e Hyleg',
        where: 'Painel lateral → abas "Direções" e "Previsão"',
        summary:
          'Técnicas avançadas de cronologia e determinação natal clássica.',
        details: [
          'Direções Primárias em Regiomontanus, Placidus, Campanus ou Zodiacal, com chaves de Naibod, Ptolomeu, Cardan e Arco Solar (diretas e conversas).',
          'Circunambulações pelos Termos (Divisor e Participantes) para o Ascendente e demais significadores.',
          'Almuten Figuris pelo método de Ibn Ezra (5 lugares hylegiacos + pontuação essencial e de dia/hora) e avaliação de Hyleg & Alcochoden.',
        ],
      },
      {
        title: 'Buscador Elecional e Retificação (Animodar & Trutina Hermetis)',
        where: 'Aba superior "Elecional" e painel lateral → aba "Retificar"',
        summary:
          'Encontre janelas propícias para eventos e ajuste horários natais imprecisos no nível do minuto.',
        details: [
          'Buscador Elecional varre intervalos de datas filtrando Lua fora de curso, Lua crescente, combustão, Via Combusta, regente do ASC dignificado e benéficos/maléficos nos ângulos.',
          'Aba "Retificar" oferece ajuste direto por minuto/segundo, Animodar (Ptolomeu) e Trutina Hermetis (época pré-natal), além do arraste visual de AC/MC na roda.',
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
        title: '100% Offline com Efemérides Suíças (WASM) e Atlas de 29.295 Cidades',
        where: 'Embutido na memória do aplicativo (PWA, Desktop e Mobile)',
        summary:
          'Todos os cálculos astronômicos funcionam sem internet usando as Efemérides Suíças locais.',
        details: [
          'O banco de cidades offline inclui todos os 5.571 municípios brasileiros (IBGE) e 23.724 cidades do mundo, com fuso horário automático (tz-lookup) e busca online opcional (OpenStreetMap) quando houver conexão.',
          'Ao abrir o aplicativo, o primeiro mapa usa automaticamente a data, hora e localização GPS do dispositivo (ou o botão "Meu Local").',
        ],
      },
      {
        title: 'Perfis Pessoais, Memória de Mapas, Nuvem e Compartilhamento',
        where: 'Botão de Perfil no cabeçalho e botão "Compartilhar"',
        summary:
          'Gerencie múltiplos perfis, salve mapas localmente ou na nuvem e troque mapas com outros usuários.',
        details: [
          'Cada conta mantém sua própria biblioteca de mapas, estrelas fixas, partes árabes personalizadas e fórmula padrão de temperamento.',
          'Compartilhe mapas com outros usuários por @handle (nuvem Supabase), código portátil TWK1:... ou arquivo .twk-chart.json.',
          'Exporte qualquer mapa em vetor SVG, imagem PNG de alta resolução ou impressão/PDF.',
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
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--twk-gold-soft)] border border-[var(--twk-gold)]/40 flex items-center justify-center text-[var(--twk-gold)]">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-semibold text-base text-[var(--twk-gold)]">
                Guia Completo de Funcionalidades — TWK (Three Wise Kings)
              </h2>
              <p className="text-[11px] text-[var(--twk-text-muted)]">
                Manual rápido de referência ({totalFeatures} recursos de Astrologia Ocidental Tradicional)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] hover:bg-[var(--twk-surface-2)] cursor-pointer"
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
              placeholder="Buscar funcionalidade, técnica ou termo (ex.: temperamento, arrastar, ao vivo, Bonatti, estrelas fixas, firdaria...)"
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
              Nenhuma funcionalidade encontrada para “{query}”.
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
                      className="twk-panel rounded-xl p-3.5 border border-[var(--twk-border-subtle)] space-y-1.5"
                    >
                      <div className="font-semibold text-xs text-[var(--twk-text)]">
                        {item.title}
                      </div>
                      <div className="text-[10.5px] text-[var(--twk-gold)]/90 font-medium">
                        Onde acessar: {item.where}
                      </div>
                      <p className="text-[11.5px] text-[var(--twk-text)]/90 leading-relaxed">
                        {item.summary}
                      </p>
                      <ul className="space-y-1 pt-1 text-[11px] text-[var(--twk-text-muted)] list-disc pl-4">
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
