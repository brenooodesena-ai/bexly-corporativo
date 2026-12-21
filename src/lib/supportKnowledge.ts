export interface SupportTopic {
    id: string;
    title: string;
    keywords: string[];
    answer: string;
    steps: string[];
    actionLabel?: string;
    actionRoute?: string;
    isCustom?: boolean;
}

export interface SupportResolution {
    matched: boolean;
    topic?: SupportTopic;
    answer: string;
    steps?: string[];
    actionLabel?: string;
    actionRoute?: string;
    suggestEmailEscalation: boolean;
}

export const OFFICIAL_SUPPORT_EMAIL = 'suporte@bexly.com.br';

const CUSTOM_TRAINING_STORAGE_KEY = 'bexly_support_ai_training_v1';

export const INTERNAL_ROUTES_OPTIONS = [
    { route: '/dashboard', label: 'Dashboard' },
    { route: '/marketing', label: 'Automação' },
    { route: '/leads', label: 'Leads' },
    { route: '/clients', label: 'Clientes' },
    { route: '/products', label: 'Produtos' },
    { route: '/ai-mentor', label: 'Mentor IA' },
    { route: '/pages', label: 'Minhas Páginas' },
    { route: '/funnels', label: 'Funis de Venda' },
    { route: '/settings', label: 'Configurações' },
];

export const DEFAULT_SUPPORT_TOPICS: SupportTopic[] = [
    {
        id: 'connect-instagram',
        title: 'Conectar conta do Instagram',
        keywords: [
            'conectar', 'instagram', 'insta', 'vincular', 'conta', 'perfil instagram',
            'login instagram', 'reconectar', 'desconectar', 'trocar instagram'
        ],
        answer: 'Para conectar ou gerenciar sua conta do Instagram na Bexly e ativar respostas automáticas nos comentários, Directs e Stories, siga este passo a passo:',
        steps: [
            'No menu lateral esquerdo, clique em "Automação".',
            'Clique no botão "Conectar Instagram" na tela inicial ou na aba "Conexão & Webhook Meta".',
            'Autorize as permissões da sua conta profissional (Comercial ou Criador de Conteúdo) na janela oficial da Meta.',
            'Após a confirmação, sua foto oficial e @usuário aparecerão automaticamente no painel.'
        ],
        actionLabel: 'Ir para Automação',
        actionRoute: '/marketing'
    },
    {
        id: 'create-automation',
        title: 'Criar uma nova automação de comentários, DM ou Story',
        keywords: [
            'automacao', 'automação', 'nova automacao', 'comentario', 'comentário',
            'direct', 'dm', 'story', 'stories', 'palavra chave', 'palavra-chave',
            'robo', 'robô', 'responder sozinho', 'regra', 'disparo'
        ],
        answer: 'Você pode criar automações para enviar Direct automático sempre que alguém comentar uma palavra-chave em um Post/Reel ou responder ao seu Story:',
        steps: [
            'Acesse a aba "Automação" no menu lateral esquerdo.',
            'Clique no botão "Nova Automação" no canto superior direito.',
            'Escolha se a regra monitora todos os posts/reels ou uma publicação específica (e visualize na prévia ao vivo de DM / Story).',
            'Defina as palavras-chave gatilho (ex: QUERO, LINK) ou selecione qualquer palavra.',
            'Escreva a mensagem do Direct, adicione o botão com seu link se desejar e clique em "Salvar e Ativar Regra".'
        ],
        actionLabel: 'Abrir Automações',
        actionRoute: '/marketing'
    },
    {
        id: 'dashboard-filter',
        title: 'Filtrar datas e métricas no Dashboard',
        keywords: [
            'dashboard', 'grafico', 'gráfico', 'calendario', 'calendário', 'filtro',
            'filtrar', 'data', 'datas', '7 dias', '30 dias', 'hoje', 'metrica', 'métrica',
            'taxa de conversao', 'receita', 'visitantes', 'lucro'
        ],
        answer: 'Nos 4 cards principais do Dashboard você pode analisar métricas por períodos rápidos ou por um intervalo exato no calendário:',
        steps: [
            'Abra a aba "Dashboard" no menu lateral esquerdo.',
            'No canto superior direito de qualquer card de dados, clique no botão do período (ex: "Últimos 30 dias").',
            'Escolha um atalho rápido (Hoje, Últimos 7 dias, Últimos 30 dias, Tempo todo) ou selecione um intervalo personalizado clicando no dia inicial e depois no dia final.',
            'Para intervalos entre meses diferentes, use as setas < e > do calendário para avançar de mês e clicar no dia final.'
        ],
        actionLabel: 'Ir para o Dashboard',
        actionRoute: '/dashboard'
    },
    {
        id: 'leads-crm',
        title: 'Gerenciar Leads capturados no CRM',
        keywords: [
            'lead', 'leads', 'crm', 'contato', 'contatos', 'funil de leads',
            'qualificado', 'captura', 'status do lead'
        ],
        answer: 'Todos os contatos que interagem com suas automações do Instagram são salvos e organizados na aba de Leads:',
        steps: [
            'Clique em "Leads" no menu lateral esquerdo.',
            'Use a busca e os filtros para localizar um contato pelo @usuário, nome ou etapa.',
            'Clique em qualquer lead para acompanhar o histórico de interações, notas e atualizar o status até a conversão.'
        ],
        actionLabel: 'Abrir Leads',
        actionRoute: '/leads'
    },
    {
        id: 'clients-management',
        title: 'Gerenciar Clientes',
        keywords: ['cliente', 'clientes', 'vip', 'comprador', 'gestao de clientes'],
        answer: 'Você consegue acompanhar seus clientes ativos, histórico de compras e fidelidade dentro do painel:',
        steps: [
            'Clique em "Clientes" no menu lateral esquerdo para abrir a listagem completa.',
            'Você também pode visualizar os destaques VIP na tabela "Inteligência de Clientes" na parte inferior do Dashboard.'
        ],
        actionLabel: 'Ir para Clientes',
        actionRoute: '/clients'
    },
    {
        id: 'products-pages-funnels',
        title: 'Produtos, Minhas Páginas e Funis de Venda',
        keywords: [
            'produto', 'produtos', 'pagina', 'paginas', 'página', 'páginas',
            'funil', 'funis', 'construtor', 'checkout', 'link de venda', 'oferta'
        ],
        answer: 'Para cadastrar ofertas e montar sua estrutura de páginas e funis na Bexly:',
        steps: [
            'Para gerenciar ofertas e valores, acesse "Produtos" no menu lateral.',
            'Para criar ou editar páginas e fluxos de conversão, abra "Construtor" no menu lateral e escolha "Minhas Páginas" ou "Funis de Venda".'
        ],
        actionLabel: 'Abrir Produtos',
        actionRoute: '/products'
    },
    {
        id: 'profile-settings',
        title: 'Alterar nome, foto de perfil e configurações',
        keywords: [
            'foto', 'avatar', 'nome', 'nome de perfil', 'alterar nome', 'trocar foto',
            'perfil', 'configuracao', 'configuração', 'configuracoes', 'configurações', 'sair', 'logout'
        ],
        answer: 'Você pode personalizar seu nome e foto de perfil diretamente pelo menu do topo direito ou na aba de Configurações:',
        steps: [
            'Clique na sua foto circular no canto superior direito da tela.',
            'Escolha "Alterar nome de perfil" para editar como seu nome aparece na plataforma, ou "Alterar foto de perfil" para selecionar um avatar 3D Bexly ou enviar uma foto sua.',
            'Se preferir ver todos os dados da conta, clique em "Configurações" no rodapé da barra lateral esquerda.'
        ],
        actionLabel: 'Ir para Configurações',
        actionRoute: '/settings'
    },
    {
        id: 'plans-limits',
        title: 'Planos Bexly (Gratuito, Basic, Pro e Black)',
        keywords: [
            'plano', 'planos', 'basic', 'pro', 'black', 'gratuito', 'gratis',
            'ilimitado', 'ilimitadas', 'limite', 'quantas contas', 'assinatura', 'upgrade'
        ],
        answer: 'Confira os recursos e limites de contas de cada plano dentro da Bexly:',
        steps: [
            'Gratuito (teste): 1 conta conectada com automações limitadas para testar a plataforma.',
            'Plano Basic: 1 conta conectada com automações limitadas.',
            'Plano Pro: 1 conta conectada com automações ilimitadas.',
            'Plano Black: 2 contas conectadas, ambas com automações ilimitadas.',
            'Você pode conferir seu plano atual logo abaixo da logo "bexly" no menu lateral e dentro da aba "Automação".'
        ],
        actionLabel: 'Ver em Automação',
        actionRoute: '/marketing'
    },
    {
        id: 'ai-mentor-usage',
        title: 'Usar o Mentor de Negócios IA',
        keywords: ['mentor', 'mentor ia', 'estrategia', 'estratégia', 'dica de venda', 'negocios'],
        answer: 'O Mentor IA analisa métricas e sugere estratégias comerciais e de marketing para sua operação:',
        steps: [
            'No menu lateral esquerdo, clique em "Mentor IA".',
            'Digite sua pergunta sobre funil, conversão, ofertas ou abordagem de leads e receba recomendações estratégicas.'
        ],
        actionLabel: 'Abrir Mentor IA',
        actionRoute: '/ai-mentor'
    }
];

const COMPLEX_OR_ISSUE_PATTERNS = [
    'erro', 'error', 'bug', 'falha', 'falhando', 'nao funciona', 'não funciona',
    'travando', 'travou', 'lento', 'caiu', 'fora do ar', 'problema',
    'cobranca', 'cobrança', 'fatura', 'reembolso', 'estorno', 'cancelar plano',
    'nota fiscal', 'pagamento', 'cartao', 'cartão', 'pix',
    'nao consigo', 'não consigo', 'nao consegui', 'não consegui',
    'token expirado', 'bloqueio', 'bloqueado', 'banido',
    'falar com atendente', 'atendente', 'humano', 'email', 'e-mail',
    'chamado', 'ticket', 'suporte tecnico', 'suporte técnico'
];

export function normalizeText(text: string): string {
    return text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\w\s/-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export function loadCustomTraining(): SupportTopic[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(CUSTOM_TRAINING_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.map((t: any) => ({ ...t, isCustom: true }));
    } catch {
        return [];
    }
}

export function saveCustomTraining(topics: SupportTopic[]): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(CUSTOM_TRAINING_STORAGE_KEY, JSON.stringify(topics));
}

function scoreTopic(normalizedQuery: string, topic: SupportTopic): number {
    let score = 0;
    const queryWords = normalizedQuery.split(' ').filter(w => w.length >= 3);

    for (const rawKw of topic.keywords) {
        const kw = normalizeText(rawKw);
        if (!kw) continue;
        if (normalizedQuery === kw) {
            score += 12;
        } else if (normalizedQuery.includes(kw)) {
            score += kw.includes(' ') ? 7 : 4;
        } else {
            for (const word of queryWords) {
                if (kw.includes(word) && word.length >= 4) {
                    score += 1.5;
                }
            }
        }
    }

    const normTitle = normalizeText(topic.title);
    for (const word of queryWords) {
        if (word.length >= 4 && normTitle.includes(word)) {
            score += 1.5;
        }
    }

    return score;
}

export function resolveSupportQuery(
    query: string,
    customTopics: SupportTopic[]
): SupportResolution {
    const normalized = normalizeText(query);

    const hasExplicitIssue = COMPLEX_OR_ISSUE_PATTERNS.some(pat =>
        normalized.includes(normalizeText(pat))
    );

    // Custom admin-trained topics are checked first so admin training takes priority
    let bestCustom: { topic: SupportTopic; score: number } | null = null;
    for (const topic of customTopics) {
        const s = scoreTopic(normalized, topic);
        if (s > 0 && (!bestCustom || s > bestCustom.score)) {
            bestCustom = { topic, score: s };
        }
    }

    if (bestCustom && bestCustom.score >= 3 && !hasExplicitIssue) {
        return {
            matched: true,
            topic: bestCustom.topic,
            answer: bestCustom.topic.answer,
            steps: bestCustom.topic.steps.length > 0 ? bestCustom.topic.steps : undefined,
            actionLabel: bestCustom.topic.actionLabel,
            actionRoute: bestCustom.topic.actionRoute,
            suggestEmailEscalation: false
        };
    }

    let bestDefault: { topic: SupportTopic; score: number } | null = null;
    for (const topic of DEFAULT_SUPPORT_TOPICS) {
        const s = scoreTopic(normalized, topic);
        if (s > 0 && (!bestDefault || s > bestDefault.score)) {
            bestDefault = { topic, score: s };
        }
    }

    // Greeting / simple intro check
    if (
        !hasExplicitIssue &&
        (!bestDefault || bestDefault.score < 3) &&
        /^(oi|ola|bom dia|boa tarde|boa noite|tudo bem|ajuda|help)$/.test(normalized)
    ) {
        return {
            matched: true,
            answer:
                'Olá! Estou aqui para te guiar passo a passo dentro da Bexly. Você pode perguntar como conectar seu Instagram, criar automações, filtrar o Dashboard, gerenciar Leads ou alterar dados da sua conta. Qual dúvida você quer resolver agora?',
            suggestEmailEscalation: false
        };
    }

    // Clear system guide matched AND user is not reporting a broken bug/complex issue
    if (bestDefault && bestDefault.score >= 3 && !hasExplicitIssue) {
        return {
            matched: true,
            topic: bestDefault.topic,
            answer: bestDefault.topic.answer,
            steps: bestDefault.topic.steps,
            actionLabel: bestDefault.topic.actionLabel,
            actionRoute: bestDefault.topic.actionRoute,
            suggestEmailEscalation: false
        };
    }

    // Complex issue, bug report, billing request, or topic not yet covered -> escalate cleanly with personalized email form
    const partialTip =
        bestCustom && bestCustom.score >= 3
            ? `\n\nEnquanto nossa equipe analisa, você também pode conferir este guia rápido de "${bestCustom.topic.title}":`
            : bestDefault && bestDefault.score >= 3
              ? `\n\nSe ajudar, deixei também o passo a passo padrão de "${bestDefault.topic.title}" logo abaixo, mas já preparei o envio direto caso o problema continue:`
              : '';

    return {
        matched: false,
        topic: bestCustom?.topic || bestDefault?.topic,
        answer: `Entendi sua situação. Como essa solicitação envolve um detalhe específico ou possível erro técnico no sistema, vou encaminhar você direto para a nossa equipe oficial.${partialTip}\n\nPersonalize sua mensagem abaixo com os detalhes do que está acontecendo e clique para enviar direto ao e-mail oficial da Bexly (${OFFICIAL_SUPPORT_EMAIL}):`,
        steps:
            bestCustom && bestCustom.score >= 3
                ? bestCustom.topic.steps
                : bestDefault && bestDefault.score >= 3
                  ? bestDefault.topic.steps
                  : undefined,
        actionLabel:
            bestCustom && bestCustom.score >= 3
                ? bestCustom.topic.actionLabel
                : bestDefault && bestDefault.score >= 3
                  ? bestDefault.topic.actionLabel
                  : undefined,
        actionRoute:
            bestCustom && bestCustom.score >= 3
                ? bestCustom.topic.actionRoute
                : bestDefault && bestDefault.score >= 3
                  ? bestDefault.topic.actionRoute
                  : undefined,
        suggestEmailEscalation: true
    };
}
