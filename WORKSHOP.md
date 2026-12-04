# DevFest 2026 Raffle App — Workshop de Wails v3 🎯

## Branch: `workshop/checkpoint-3` (00:37 – 00:50)

Os Checkpoints 1 e 2 estão concluídos: nossa janela desktop está rodando e já conseguimos importar o arquivo `sample-participants.csv` usando o seletor nativo de arquivos do sistema operacional!

### Roteiro do Workshop

| Branch | Tempo | Tópico |
| :--- | :--- | :--- |
| `workshop/checkpoint-1` | `00:00 – 00:22` | ✅ Tour Inicial + Criação da Janela Nativa e Registro de um Serviço Go |
| `workshop/checkpoint-2` | `00:22 – 00:37` | ✅ Diálogos Nativos de Arquivo (`Dialog.OpenFile`) e Acesso ao Disco Local |
| **`workshop/checkpoint-3`** *(Você está aqui)* | `00:37 – 00:50` | Bindings de Serviço Go ↔ TypeScript (`DrawWinner` e `MarkAsAbsent`) |
| `workshop/checkpoint-4` | `00:50 – 01:00` | Menu Nativo da Aplicação, Atalhos de Teclado e Build de Produção |
| `main` | Referência | Solução Final Completa |

---

## Checkpoint 3: Bindings de Serviço Go ↔ TypeScript (00:37 – 00:50)

Dê uma olhada rápida na pasta **`frontend/bindings/devfest-raffle-app/`**:
- **`models.ts`** foi gerado automaticamente a partir da `type Participant struct` em `app.go`.
- **`app.ts`** foi gerado automaticamente a partir dos métodos exportados da `type App struct` em `app.go`.

Repare que **não existem endpoints HTTP, portas nem serialização JSON manual** — retornos `(T, error)` em Go viram funções `Promise<T>` em TypeScript automaticamente!

Vamos implementar a lógica principal do sorteio (`DrawWinner` e `MarkAsAbsent`) em Go e conectá-la aos botões do **Palco do Sorteio** no React.

---

### Passo 3.1 — Implementar `DrawWinner()` em Go (`app.go`)

1. Abra **`app.go`** e adicione `"crypto/rand"` e `"math/big"` ao bloco `import (...)` no topo do arquivo:
   ```go
   import (
   	"context"
   	"crypto/rand"
   	"errors"
   	"fmt"
   	"math/big"
   	"os"
   	"strings"
   	"sync"
   	"time"

   	"github.com/wailsapp/wails/v3/pkg/application"
   )
   ```

2. Encontre `DrawWinner()` (`TODO (Checkpoint 3.1)`) e substitua pelo sorteador imparcial com `crypto/rand`, que seleciona exclusivamente entre os inscritos elegíveis (`StatusParticipant`), excluindo ganhadores anteriores e ausentes:
   ```go
   func (a *App) DrawWinner() (*Participant, error) {
   	msg := a.messages()
   	a.mu.Lock()

   	var eligibleIndices []int
   	for i, p := range a.participants {
   		if p.Status == StatusParticipant {
   			eligibleIndices = append(eligibleIndices, i)
   		}
   	}
   	if len(eligibleIndices) == 0 {
   		a.mu.Unlock()
   		return nil, errors.New(msg.errNoEligibleParticipants)
   	}

   	randomPick, err := rand.Int(rand.Reader, big.NewInt(int64(len(eligibleIndices))))
   	if err != nil {
   		a.mu.Unlock()
   		return nil, fmt.Errorf(msg.errRandomDrawFmt, err)
   	}

   	winnerIdx := eligibleIndices[randomPick.Int64()]
   	a.participants[winnerIdx].Status = StatusWinner
   	a.participants[winnerIdx].UpdatedAt = time.Now().Format(time.RFC3339)
   	winner := a.participants[winnerIdx]

   	snapshot, err := a.saveAndSnapshotLocked()
   	a.mu.Unlock()
   	if err != nil {
   		return nil, fmt.Errorf(msg.errPersistWinnerFmt, err)
   	}

   	a.emitParticipantsUpdated(snapshot)
   	return &winner, nil
   }
   ```

---

### Passo 3.2 — Implementar `MarkAsAbsent()` em Go (`app.go`)

Logo abaixo de `DrawWinner()` em **`app.go`**, encontre `MarkAsAbsent(id string)` (`TODO (Checkpoint 3.2)`) e substitua por:

```go
func (a *App) MarkAsAbsent(id string) ([]Participant, error) {
	if strings.TrimSpace(id) == "" {
		return nil, errors.New(a.messages().errParticipantIDRequired)
	}
	return a.UpdateParticipantStatus(id, string(StatusAbsent))
}
```

---

### Passos 3.3 e 3.4 — Conectar `DrawWinner` e `MarkAsAbsent` no React (`frontend/src/App.tsx`)

1. Abra **`frontend/src/App.tsx`** e adicione `DrawWinner` e `MarkAsAbsent` na importação dos bindings no topo:
   ```ts
   import {
       ClearParticipants,
       DrawWinner,
       GetParticipants,
       GetStoragePath,
       ImportParticipants,
       MarkAsAbsent,
       ResetStatuses,
       UpdateParticipantStatus,
       UploadParticipantsFromFile,
   } from '../bindings/devfest-raffle-app/app';
   ```

2. Em `handleDrawWinner()`, encontre `TODO (Checkpoint 3.3)` (logo após `await runSlotReelAnimation(...)`) e substitua o bloco `TODO` por:
   ```ts
            const drawn = await DrawWinner();
            if (!drawn) {
                setRollingParticipant(null);
                setFeedback({
                    type: 'error',
                    key: 'noEligibleWinner',
                });
                return;
            }

            const winner: Participant = {
                id: drawn.id,
                name: drawn.name,
                status: (drawn.status as ParticipantStatus) || 'winner',
                updatedAt: drawn.updatedAt,
            };

            setRollingParticipant(null);
            setCurrentWinnerId(winner.id);
            setRoundHistoryIds((prev) => [winner.id, ...prev.filter((id) => id !== winner.id)]);
            setParticipants((prev) => prev.map((p) => (p.id === winner.id ? winner : p)));
   ```

3. Logo abaixo em `handleMarkCurrentWinnerAbsent()`, encontre `TODO (Checkpoint 3.4)` e substitua o bloco `TODO` dentro do `try` por:
   ```ts
            const absentName = currentWinner.name;
            const updated = await MarkAsAbsent(currentWinner.id);
            setParticipants(normalizeParticipants(updated));
            setFeedback({
                type: 'success',
                key: 'markedAbsent',
                name: absentName,
            });
   ```

---

## ✅ Teste o Seu Código!

1. Na janela do `task dev`, vá até o **Palco do Sorteio** e clique em **Sortear Participante / Draw Winner**!
   - Acompanhe a animação da roleta passar pelos participantes elegíveis e revelar a pessoa sorteada!
2. Clique em **Marcar como Ausente / Mark Winner as Absent**:
   - O status muda para `absent` (excluindo a pessoa de rodadas futuras) e você já pode clicar imediatamente para sortear uma nova pessoa substituta.
3. Você também pode rodar os testes unitários em Go em outro terminal — todos os 7 testes em `app_test.go` passarão:
   ```bash
   go test -v ./...
   ```

---

## ⏭️ Próximo Passo

Avance para o **Checkpoint 4** para adicionar atalhos de teclado no menu nativo do sistema operacional e empacotar a aplicação final:

```bash
git checkout workshop/checkpoint-4
```
