# DevFest 2026 Raffle App — Workshop de Wails v3 🎯

## Branch: `workshop/checkpoint-4` (00:50 – 01:00)

Os Checkpoints 1, 2 e 3 estão concluídos: você já tem um aplicativo desktop nativo de Sorteio funcionando com persistência local em JSON, diálogos nativos do sistema operacional, sorteio aleatório de ganhadores e substituição de ausentes!

### Roteiro do Workshop

| Branch | Tempo | Tópico |
| :--- | :--- | :--- |
| `workshop/checkpoint-1` | `00:00 – 00:22` | ✅ Tour Inicial + Criação da Janela Nativa e Registro de um Serviço Go |
| `workshop/checkpoint-2` | `00:22 – 00:37` | ✅ Diálogos Nativos de Arquivo (`Dialog.OpenFile`) e Acesso ao Disco Local |
| `workshop/checkpoint-3` | `00:37 – 00:50` | ✅ Bindings de Serviço Go ↔ TypeScript (`DrawWinner` e `MarkAsAbsent`) |
| **`workshop/checkpoint-4`** *(Você está aqui)* | `00:50 – 01:00` | Menu Nativo da Aplicação, Atalhos de Teclado e Build de Produção |
| `main` | Referência | Solução Final Completa |

---

## Checkpoint 4: Menu Nativo e Barramento de Eventos Bidirecional (00:50 – 00:57)

Até aqui, o React iniciou a comunicação com o Go (`Frontend → Go` por meio dos métodos de serviço exportados).

Mas e quando o **Go precisa disparar uma ação no React** — por exemplo, quando a pessoa pressiona **`⌘D` / `Ctrl+D`** na barra de menus nativa do sistema operacional? É aí que entra o **Barramento de Eventos (Event Bus)** do Wails:
- **O Go emite:** `wailsApp.Event.Emit("menu:draw-winner")`
- **O React escuta:** `Events.On("menu:draw-winner", () => { ... })`

*(Repare na função `init()` do `main.go`: os eventos customizados são registrados com `application.RegisterEvent[...]` para que o TypeScript também ganhe tipagem forte nos eventos!)*

---

### Passo 4.1 — Adicionar Itens de Menu Nativo e Atalhos em Go (`main.go`)

Abra **`main.go`**, localize `TODO (Checkpoint 4.1)` dentro de `buildAppMenu(...)` e substitua o `TODO` e `_ = raffleMenu` pelos itens do menu nativo e seus atalhos de teclado:

```go
	raffleMenu := appMenu.AddSubmenu(msg.menuRaffle)
	raffleMenu.Add(msg.menuDrawWinner).
		SetAccelerator("CmdOrCtrl+D").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:draw-winner")
		})
	raffleMenu.Add(msg.menuImportFile).
		SetAccelerator("CmdOrCtrl+O").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:import-file")
		})
	raffleMenu.AddSeparator()
	raffleMenu.Add(msg.menuStage).
		SetAccelerator("CmdOrCtrl+1").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:navigate", "stage")
		})
	raffleMenu.Add(msg.menuSettings).
		SetAccelerator("CmdOrCtrl+,").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:navigate", "settings")
		})
	raffleMenu.AddSeparator()
	raffleMenu.Add(msg.menuResetStatuses).
		SetAccelerator("CmdOrCtrl+R").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:reset-statuses")
		})
	raffleMenu.Add(msg.menuToggleFullscreen).
		SetAccelerator("CmdOrCtrl+F").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:toggle-fullscreen")
		})
```

> **Dica de Ouro no macOS (`main.go` linha 138):** Repare em `appMenu.AddRole(application.EditMenu)` logo abaixo — no macOS, menus customizados precisam incluir `EditMenu` para que os atalhos `⌘C`, `⌘V` e `⌘A` continuem funcionando normalmente dentro de campos `<input>` na WebView!

---

### Passo 4.2 — Assinar os Eventos do Menu no React (`frontend/src/App.tsx`)

Abra **`frontend/src/App.tsx`**, encontre `TODO (Checkpoint 4.2)` dentro de `useEffect(...)` e adicione os listeners `Events.On(...)` logo após `Events.On('raffle:updated', ...)`:

```ts
            unsubscribers.push(
                Events.On('raffle:updated', (ev) => {
                    setParticipants(normalizeParticipants(ev.data));
                }),
                Events.On('menu:draw-winner', () => {
                    setActiveView('stage');
                    menuActionsRef.current.drawWinner();
                }),
                Events.On('menu:import-file', () => {
                    setActiveView('settings');
                    menuActionsRef.current.importFile();
                }),
                Events.On('menu:navigate', (ev) => {
                    if (ev.data === 'stage' || ev.data === 'settings') {
                        setActiveView(ev.data);
                    }
                }),
                Events.On('menu:reset-statuses', () => {
                    menuActionsRef.current.resetStatuses();
                }),
                Events.On('menu:toggle-fullscreen', () => {
                    menuActionsRef.current.toggleFullscreen();
                })
            );
```

---

## 🎉 Final: Empacote Sua Aplicação Desktop Nativa e Faça o Sorteio! (00:57 – 01:00)

1. Teste seus atalhos de teclado no `task dev`:
   - Pressione **`⌘/Ctrl + O`** para importar `sample-participants.csv`.
   - Pressione **`⌘/Ctrl + F`** para entrar no Modo Palco (Tela Cheia).
   - Pressione **`⌘/Ctrl + D`** para sortear uma pessoa ganhadora no palco!

2. Encerre o `task dev` e empacote o bundle de produção da sua aplicação desktop:
   ```bash
   task package
   # (ou `task build` para um binário rápido na pasta ./bin/)
   ```

3. Confira a pasta **`bin/`**: agora você tem um aplicativo desktop nativo independente (`.app` no macOS, `.exe` no Windows, binário no Linux) com ícone customizado do DevFest, menus bilíngues EN/PT-BR e zero dependências externas de runtime!

> Quer comparar com a solução final completa? Faça checkout na branch `main`:
> ```bash
> git checkout main
> ```
