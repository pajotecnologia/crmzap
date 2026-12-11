export const LATEST_RELEASE_VERSION = "2.4.0";

const SEEN_STORAGE_PREFIX = "pjzap_seen_release_version_";

export function hasUnseenRelease(userId) {
  try {
    const key = `${SEEN_STORAGE_PREFIX}${userId || "anon"}`;
    return localStorage.getItem(key) !== LATEST_RELEASE_VERSION;
  } catch {
    return false;
  }
}

export function markReleaseSeen(userId) {
  try {
    const key = `${SEEN_STORAGE_PREFIX}${userId || "anon"}`;
    localStorage.setItem(key, LATEST_RELEASE_VERSION);
  } catch {
    /* ignore */
  }
}

/**
 * Histórico oficial exibido no botão (?) Novidades da Versão.
 * Tipos suportados: "added" (Acrescentado), "fixed" (Corrigido), "improved" (Melhorado).
 */
export const RELEASE_NOTES = [
  {
    version: "2.4.0",
    date: "11/12/2026",
    title: "Atendimento inteligente, filtros salvos e Google Agenda",
    summary:
      "Mais controle para ocultar contatos da equipe, filtros que não resetam ao navegar e proteção contra respostas vazias da IA.",
    items: [
      {
        type: "added",
        title: "Ocultar equipe / bot desativado no Atendimento",
        description:
          "Novo botão na barra superior do Atendimento para ocultar conversas da equipe interna (contatos com chatbot desativado), mantendo todos acessíveis pela barra de busca.",
      },
      {
        type: "added",
        title: "Filtros salvos automaticamente no Atendimento",
        description:
          "Suas seleções de Filas, Somente não lidos, Ocultar equipe, Outros usuários e Ordenação agora ficam salvas mesmo ao trocar de tela ou recarregar a página.",
      },
      {
        type: "added",
        title: "Central de Novidades e Versões (?)",
        description:
          "Novo botão (?) no menu lateral e no menu mobile para acompanhar facilmente tudo o que foi acrescentado ou corrigido em cada versão do PjZAP.",
      },
      {
        type: "fixed",
        title: "Chave de desativar bot/IA visível por contato",
        description:
          "A opção de desabilitar o chatbot/IA automática agora aparece diretamente ao editar um contato e também no painel lateral da conversa.",
      },
      {
        type: "fixed",
        title: "Bloqueio de bolhas vazias no WhatsApp",
        description:
          "Reforçado o filtro de mensagens da IA para impedir envio de balões em branco, caracteres invisíveis ou pontuação isolada durante atendimentos e transferências.",
      },
      {
        type: "fixed",
        title: "Agendas secundárias e compartilhadas no Google Calendar",
        description:
          "A sincronização agora lê todas as agendas vinculadas à conta Google conectada (e não apenas a agenda principal), trazendo compromissos existentes para o CRM.",
      },
      {
        type: "fixed",
        title: "Opções de histórico na conexão WhatsApp",
        description:
          "Exibidas no Passo 1 as opções de importar mensagens de grupos e fechar tickets antigos após a importação do histórico.",
      },
      {
        type: "fixed",
        title: "Acentuação UTF-8 na tela inicial",
        description:
          "Corrigidos os caracteres especiais exibidos antes do carregamento do sistema e configurado charset UTF-8 no servidor web.",
      },
    ],
  },
  {
    version: "2.3.0",
    date: "10/12/2026",
    title: "Identidade PjZAP e Assistente de Conexão",
    summary:
      "Atualização visual da marca no aplicativo instalável e correção ao salvar etapas da conexão WhatsApp.",
    items: [
      {
        type: "improved",
        title: "Ícones e nome do aplicativo PjZAP",
        description:
          "Atualizados os ícones de instalação no celular/desktop (PWA) com as iniciais PJ e o nome oficial PjZAP.",
      },
      {
        type: "fixed",
        title: "Avanço no Passo 2 da conexão WhatsApp",
        description:
          "Corrigido o salvamento de fila e agente no assistente de criação/edição de conexão WhatsApp para avançar normalmente ao Passo 3.",
      },
    ],
  },
  {
    version: "2.2.0",
    date: "09/12/2026",
    title: "Agente IA integrado ao Google Agenda e páginas legais",
    summary:
      "Consulta de horários disponíveis pela IA, sincronização automática do Google Calendar e páginas exigidas pelo Google OAuth.",
    items: [
      {
        type: "added",
        title: "Consulta de disponibilidade na agenda pela IA",
        description:
          "Agentes IA agora conseguem consultar compromissos e responder disponibilidade por dia ou período diretamente durante o atendimento.",
      },
      {
        type: "added",
        title: "Sincronização automática do Google Calendar para o CRM",
        description:
          "Eventos criados diretamente online no Google Agenda passam a sincronizar automaticamente com o Calendário do CRM.",
      },
      {
        type: "added",
        title: "Páginas públicas de Privacidade e Termos",
        description:
          "Criadas as rotas públicas /privacidade e /termos para validação de domínio e consentimento OAuth no Google Cloud.",
      },
    ],
  },
];
