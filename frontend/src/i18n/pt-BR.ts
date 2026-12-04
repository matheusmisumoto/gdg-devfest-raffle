import { Translations } from './types';

export const ptBR: Translations = {
    meta: {
        documentTitle: 'DevFest 2026 — Sorteio',
    },
    common: {
        dismiss: 'Fechar',
    },
    status: {
        all: 'Todos',
        participant: 'Participante',
        winner: 'Sorteado',
        absent: 'Ausente',
        participantBadge: 'participante',
        winnerBadge: 'sorteado',
        absentBadge: 'ausente',
    },
    header: {
        brandSubtitle: 'Google Developer Groups • Sorteio ao Vivo',
        navAriaLabel: 'Navegação principal',
        navStage: 'Palco do Sorteio',
        navSettings: 'Configurações',
        fullscreenTitle: 'Alternar Modo Palco em Tela Cheia (Wails Window Runtime)',
        stageMode: 'Modo Palco',
        exitStage: 'Sair do Palco',
    },
    stage: {
        sectionAriaLabel: 'Palco do Sorteio',
        windowBar: 'raffle_stage.go — Edição DevFest 2026',
        headline: 'Palco de Sorteio DevFest',
        pillRandomizing: '🎲 Sorteando...',
        pillWinner: '🎉 Pessoa Sorteada!',
        pillAbsent: '🚫 Ausente',
        pillAwaitingList: 'Aguardando Lista de Participantes',
        pillAllCompleted: 'Todas as Rodadas Concluídas',
        pillReady: 'Pronto para Sortear',
        absentWithPool: (name) =>
            `${name} não está presente e ficou de fora das próximas rodadas. Sorteie outra pessoa abaixo!`,
        absentPoolEmpty: (name) =>
            `${name} foi marcado(a) como ausente. Não restam participantes elegíveis na lista.`,
        emptyListDesc:
            'Nenhum participante carregado ainda. Abra as Configurações para enviar sua lista de presença e iniciar o sorteio!',
        allCompletedDesc:
            'Não restam participantes elegíveis na lista. Você pode redefinir os status nas Configurações para realizar outro sorteio.',
        eligiblePoolDesc: (count) =>
            count === 1
                ? '1 participante elegível disponível para o próximo sorteio.'
                : `${count} participantes elegíveis disponíveis para o próximo sorteio.`,
        ctaGoToSettingsUpload: 'Ir para Configurações e Enviar Participantes',
        ctaDrawing: 'Sorteando...',
        ctaDrawReplacement: 'Sortear Novamente',
        ctaDrawNext: 'Sortear Próxima Rodada',
        ctaDraw: 'Sortear Participante',
        ctaMarkAbsent: 'Marcar como Ausente',
        ctaMarkAbsentTitle:
            'Marcar a pessoa sorteada nesta rodada como ausente para não participar das próximas rodadas',
        ctaManageInSettings: 'Gerenciar / Redefinir nas Configurações',
        historyAriaLabel: 'Resultados das rodadas anteriores',
        historyLabel: (count) => `Histórico de Rodadas (${count})`,
        historyChipTitle: (statusLabel) => `Status: ${statusLabel}`,
    },
    settings: {
        sectionAriaLabel: 'Configurações e Participantes',
        windowBar: 'settings_participants.go — Gestão de Participantes',
        headline: 'Participantes e Configurações',
        languageTitle: 'Idioma da Aplicação',
        languageSubtitle:
            'Escolha o idioma exibido no palco, nas configurações e nos menus/diálogos nativos do sistema.',
        languageGroupAriaLabel: 'Idioma da aplicação',
        languageOptionEN: 'English (EN)',
        languageOptionPTBR: 'Português (PT-BR)',
        uploadTitle: 'Enviar Lista de Participantes (.csv ou .txt)',
        importModeAriaLabel: 'Modo de importação',
        appendMode: '+ Adicionar à Lista',
        replaceMode: '↻ Substituir Lista',
        nativePickerBadge: 'Wails Dialog.OpenFile',
        nativePickerHeading: 'Seletor de Arquivos do Sistema',
        nativePickerText:
            'Abre o seletor nativo de arquivos do macOS/Windows/Linux diretamente pelo Go e lê sua lista de presença do disco.',
        nativePickerImporting: 'Importando...',
        nativePickerBtn: 'Escolher .CSV / .TXT pelo Diálogo Nativo',
        dropzoneBadge: 'Arrastar e Soltar / Procurar',
        dropzoneHeading: 'Solte o Arquivo .CSV ou .TXT Aqui',
        dropzoneTextPrefix: 'Ou clique para procurar no computador. Novos nomes entram com status ',
        dropzoneTextSuffix: '.',
        supportedFormatsLabel: 'Formatos aceitos:',
        supportedFormatsPrefix: 'Um nome de participante por linha (',
        supportedFormatsOr: ' ou ',
        supportedFormatsSuffix: ').',
        currentlyLoadedPrefix: 'Carregados atualmente: ',
        currentlyLoadedUnit: (count) => (count === 1 ? 'participante' : 'participantes'),
        persistenceTitle: 'Persistência local automática em JSON via Go os.UserConfigDir()',
        persistenceLabel: '💾 Salvo automaticamente no disco:',
        directoryTitle: 'Diretório de Participantes',
        showingCount: (shown, total) => `Exibindo ${shown} de ${total}`,
        resetAllBtn: 'Redefinir Status',
        resetAllTitle:
            'Redefinir todos os sorteados e ausentes de volta para elegíveis (Wails Dialog.Question)',
        clearListBtn: 'Limpar Lista',
        clearListTitle: 'Remover todos os participantes da lista (Wails Dialog.Question)',
        searchPlaceholder: 'Buscar participantes pelo nome...',
        searchAriaLabel: 'Buscar participantes',
        clearSearchTitle: 'Limpar busca',
        filterGroupAriaLabel: 'Filtrar por status do participante',
        emptyDirectoryTitle: 'Nenhum Participante Carregado',
        emptyDirectoryPrefix: 'Envie uma lista de presença ',
        emptyDirectoryOr: ' ou ',
        emptyDirectoryMiddle: ' acima (como ',
        emptyDirectorySuffix: ') para visualizar todos aqui.',
        noMatchesTitle: 'Nenhum Participante Encontrado',
        noMatchesText: 'Nenhum participante corresponde à busca ou ao filtro de status atual.',
        resetFiltersBtn: 'Limpar Filtros',
        tableAriaLabel: 'Lista de participantes',
        colParticipantName: 'Nome do Participante',
        colStatus: 'Status',
        colChangeStatus: 'Alterar Status',
        changeStatusAriaLabel: (name) => `Alterar status de ${name}`,
    },
    footer: {
        shortcutsAriaLabel: 'Atalhos de teclado do menu nativo',
        shortcutDraw: 'Sortear',
        shortcutImport: 'Importar',
        shortcutSettings: 'Configurações',
        shortcutReset: 'Redefinir',
        externalLinkTitle: 'Abre no navegador padrão do sistema via Wails Browser.OpenURL',
        poweredByWails: 'Desenvolvido com Wails v3',
    },
    feedback: {
        nativeReplaced: (count) =>
            `Lista substituída por ${count} ${
                count === 1 ? 'participante' : 'participantes'
            } pelo seletor nativo.`,
        nativeLoaded: (count) =>
            `Lista de participantes carregada (${count} ${
                count === 1 ? 'participante' : 'participantes'
            } no total).`,
        importedFile: (fileName, count) =>
            `"${fileName}" importado com sucesso (${count} ${
                count === 1 ? 'participante' : 'participantes'
            } no total).`,
        noEligibleWinner: 'Nenhuma pessoa elegível retornada no sorteio',
        markedAbsent: (name) =>
            `"${name}" marcado(a) como ausente — fora das próximas rodadas. Pronto para sortear outra pessoa!`,
        statusesReset: 'Todos os status foram redefinidos como participantes elegíveis.',
        listCleared: 'Lista de participantes limpa.',
    },
};
