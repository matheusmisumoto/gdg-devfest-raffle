# DevFest 2026 — Raffle App

Live stage raffle desktop application for Google Developer Groups (GDG) DevFest 2026, built with Go, React, TypeScript, and **Wails v3**.

## Configuration

Project metadata and dev mode settings live in `build/config.yml`, and build/packaging tasks are defined in `Taskfile.yml` and `build/`. More information about Wails v3 can be found at https://v3.wails.io.

## Live Development

To run in live development mode with hot reload for both Go and React:

```bash
wails3 dev
```

## Building & Packaging

To build the application binary:

```bash
wails3 build
```

To package a redistributable production bundle (e.g., `.app` on macOS):

```bash
wails3 package
```
