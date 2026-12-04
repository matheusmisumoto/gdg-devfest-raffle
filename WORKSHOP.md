# DevFest 2026 Raffle App — Workshop de Wails v3 🎯

## Branch: `workshop/checkpoint-2` (00:22 – 00:37)

O Checkpoint 1 está concluído: a janela desktop nativa abre e nosso serviço Go `App` já está registrado!

### Roteiro do Workshop

| Branch | Tempo | Tópico |
| :--- | :--- | :--- |
| `workshop/checkpoint-1` | `00:00 – 00:22` | ✅ Tour Inicial + Criação da Janela Nativa e Registro de um Serviço Go |
| **`workshop/checkpoint-2`** *(Você está aqui)* | `00:22 – 00:37` | Diálogos Nativos de Arquivo (`Dialog.OpenFile`) e Acesso ao Disco Local |
| `workshop/checkpoint-3` | `00:37 – 00:50` | Bindings de Serviço Go ↔ TypeScript (`DrawWinner` e `MarkAsAbsent`) |
| `workshop/checkpoint-4` | `00:50 – 01:00` | Menu Nativo da Aplicação, Atalhos de Teclado e Build de Produção |
| `main` | Referência | Solução Final Completa |

---

## Checkpoint 2: Diálogos Nativos de Arquivo e Sistema de Arquivos Local (00:22 – 00:37)

Em um navegador web tradicional, o JavaScript fica isolado em uma sandbox de segurança — ele não consegue abrir diálogos nativos controlados pelo backend nem ler/gravar arquivos livremente na pasta de dados da aplicação do usuário.

No Wails, seu backend Go roda nativamente no sistema operacional! Vamos implementar o método **`UploadParticipantsFromFile`** em Go e conectá-lo à tela de **Configurações** no React.

---

### Passo 2.1 — Abrir o Seletor Nativo de Arquivo e Ler do Disco em Go (`app.go`)

1. Abra o arquivo **`app.go`** e adicione `"os"` ao bloco `import (...)` no topo do arquivo:
   ```go
   import (
   	"context"
   	"errors"
   	"fmt"
   	"os"
   	"strings"
   	"sync"
   	"time"

   	"github.com/wailsapp/wails/v3/pkg/application"
   )
   ```

2. Role até `UploadParticipantsFromFile(replace bool)` (`TODO (Checkpoint 2.1)`) e substitua a função por:
   ```go
   func (a *App) UploadParticipantsFromFile(replace bool) ([]Participant, error) {
   	msg := a.messages()
   	if a.wailsApp == nil {
   		return nil, errors.New(msg.errRuntimeNotInit)
   	}

   	dialog := a.wailsApp.Dialog.OpenFile().
   		SetTitle(msg.openFileTitle).
   		AddFilter(msg.openFileFilter, "*.csv;*.txt")
   	if a.mainWindow != nil {
   		dialog.AttachToWindow(a.mainWindow)
   	}

   	selectedFile, err := dialog.PromptForSingleSelection()
   	if err != nil {
   		return nil, fmt.Errorf(msg.errOpenFileDialogFmt, err)
   	}
   	// Se o usuário cancelar o diálogo, mantemos a lista atual inalterada
   	if selectedFile == "" {
   		return a.GetParticipants(), nil
   	}

   	rawBytes, err := os.ReadFile(selectedFile)
   	if err != nil {
   		return nil, fmt.Errorf(msg.errReadFileFmt, selectedFile, err)
   	}

   	return a.ImportParticipants(string(rawBytes), replace)
   }
   ```

> **Dica Extra (`helpers.go`):** Dê uma olhada na função `defaultStoragePath()` em `helpers.go`! O `ImportParticipants` usa o `os.UserConfigDir()` do Go para salvar automaticamente o `participants.json` no disco (`~/Library/Application Support/devfest-raffle-app/participants.json` no macOS, `%AppData%` no Windows e `~/.config` no Linux), garantindo que fechar o app nunca apague o andamento do sorteio.

---

### Passo 2.2 — Chamar `UploadParticipantsFromFile` pelo React (`frontend/src/App.tsx`)

1. Abra **`frontend/src/App.tsx`** e adicione `UploadParticipantsFromFile` na importação dos bindings gerados no topo do arquivo:
   ```ts
   import {
       ClearParticipants,
       GetParticipants,
       GetStoragePath,
       ImportParticipants,
       ResetStatuses,
       UpdateParticipantStatus,
       UploadParticipantsFromFile,
   } from '../bindings/devfest-raffle-app/app';
   ```

2. Encontre `handleNativeFileUpload()` (`TODO (Checkpoint 2.2)`) e substitua o `TODO` dentro do bloco `try` por:
   ```ts
           const beforeCount = participants.length;
           const updated = await UploadParticipantsFromFile(replaceOnImport);
           const normalized = normalizeParticipants(updated);
           setParticipants(normalized);

           if (normalized.length !== beforeCount || replaceOnImport) {
               setFeedback(
                   replaceOnImport
                       ? { type: 'success', key: 'nativeReplaced', count: normalized.length }
                       : { type: 'success', key: 'nativeLoaded', count: normalized.length }
               );
           }
   ```

---

## ✅ Teste o Seu Código!

1. Rode `task dev` (caso ainda não esteja em execução).
2. Clique na aba **Configurações** no canto superior direito.
3. Clique no botão de seleção nativa de arquivo `.CSV / .TXT` e escolha o arquivo **`sample-participants.csv`** na raiz do projeto.
4. Veja os **25 participantes do DevFest** carregarem na tabela e serem salvos automaticamente em `participants.json`! Experimente fechar e reabrir o aplicativo — todos continuarão lá!

---

## ⏭️ Próximo Passo

Avance para o **Checkpoint 3** para construir o sorteador criptográfico de nomes e o fluxo de marcação de ausentes:

```bash
git checkout workshop/checkpoint-3
```
