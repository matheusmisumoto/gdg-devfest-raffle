# DevFest 2026 Raffle App — Workshop de Wails v3 🎯

## Branch: `workshop/checkpoint-1` (00:00 – 00:22)

Boas-vindas ao **Workshop Introdutório de 60 Minutos de Wails v3**! Hoje vamos construir uma aplicação desktop nativa de **Sorteio do DevFest 2026** combinando **Go** no backend com **React + TypeScript** no frontend — tudo compilado em um único executável nativo leve.

### Roteiro do Workshop

| Branch | Tempo | Tópico |
| :--- | :--- | :--- |
| **`workshop/checkpoint-1`** *(Você está aqui)* | `00:00 – 00:22` | Tour Inicial + Criação da Janela Nativa e Registro de um Serviço Go |
| `workshop/checkpoint-2` | `00:22 – 00:37` | Diálogos Nativos de Arquivo (`Dialog.OpenFile`) e Acesso ao Disco Local |
| `workshop/checkpoint-3` | `00:37 – 00:50` | Bindings de Serviço Go ↔ TypeScript (`DrawWinner` e `MarkAsAbsent`) |
| `workshop/checkpoint-4` | `00:50 – 01:00` | Menu Nativo da Aplicação, Atalhos de Teclado e Build de Produção |
| `main` | Referência | Solução Final Completa |

---

## Parte 0: Tour Rápido pelo Wails v3 (00:00 – 00:10)

Antes de escrever código, dê uma olhada rápida em três arquivos que já estão prontos no projeto inicial:

1. **Empacotamento de Assets em Binário Único (`main.go`)**:
   ```go
   //go:embed all:frontend/dist
   var assets embed.FS
   ```
   O Wails usa o `embed.FS` padrão do Go para embutir o build do Vite/React diretamente dentro do binário Go — sem precisar de servidor web externo e sem embutir 150 MB do Chromium como no Electron!

2. **Controle da Janela Nativa via React (`frontend/src/hooks/useFullscreen.ts`)**:
   O pacote `@wailsio/runtime` dá ao frontend acesso direto aos controles nativos de janela, como `Window.Fullscreen()` e `Window.UnFullscreen()`.

3. **Abertura de Links no Navegador do Sistema (`frontend/src/components/Footer.tsx`)**:
   Em vez de navegar dentro da WebView do aplicativo, `Browser.OpenURL(url)` abre links externos no navegador padrão do sistema operacional do usuário.

---

## Checkpoint 1: Criar a Janela e Registrar um Serviço Go (00:10 – 00:22)

Neste momento, se você rodar a aplicação, nenhuma janela aparece ainda e nossa struct Go `App` não está exposta ao React. Vamos conectar ambos no arquivo **`main.go`**!

### Passo 1.1 — Registrar `raffleService` como um Serviço Wails

Abra o arquivo **`main.go`** e encontre `TODO (Checkpoint 1.1)` dentro de `application.New(...)`. Adicione `application.NewService(raffleService)` dentro da lista `Services`:

```go
		Services: []application.Service{
			application.NewService(raffleService),
		},
```

> **Por que isso importa:** No Wails v3, qualquer struct registrada com `application.NewService(...)` expõe automaticamente seus métodos Go exportados para o frontend React como funções assíncronas tipadas — sem rotas REST ou chamadas `fetch()`!

---

### Passo 1.2 — Criar a Janela Desktop Nativa Principal

Ainda no **`main.go`**, encontre `TODO (Checkpoint 1.2)` (por volta da linha 58) e substitua `var mainWindow *application.WebviewWindow` por `wailsApp.Window.NewWithOptions(...)`:

```go
	// Instancia explicitamente a janela nativa principal (arquitetura multi-janela do Wails v3)
	mainWindow := wailsApp.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:     messagesForLocale(initialLocale).windowTitle,
		Width:     1200,
		Height:    800,
		MinWidth:  900,
		MinHeight: 640,
		// Segue o fundo claro do DevFest (#F8F9FA) para evitar flash escuro ao abrir
		BackgroundColour:   application.NewRGB(248, 249, 250),
		URL:                "/",
		UseApplicationMenu: true,
	})
```

---

## ✅ Teste o Seu Código!

Inicie o servidor de desenvolvimento com hot reload:

```bash
task dev
# (ou: wails3 dev -config ./build/config.yml)
```

Você deverá ver:
1. A janela nativa **DevFest 2026 — Sorteio** abrir na resolução `1200×800`.
2. A navegação entre as abas **Palco do Sorteio** e **Configurações** funcionando.
3. O botão **Modo Palco** alternando a tela cheia nativa do sistema operacional, e o menu **Idioma / Language** alternando entre Português (Brasil) e English!

---

## ⏭️ Próximo Passo

Assim que sua janela abrir, avance para o **Checkpoint 2** (ou faça checkout diretamente caso queira partir da base limpa):

```bash
git checkout workshop/checkpoint-2
```
