# Avero

Caderno do carro no celular: plano de manutenção, serviços, abastecimentos, despesas e informações importantes. É um PWA, funciona offline e guarda tudo no aparelho.

**Este repositório é público e não contém dados pessoais.** Os registros ficam no IndexedDB do navegador. Nunca envie um arquivo de backup (`avero-AAAA-MM-DD.json`) para cá.

## Instalar no celular

- **Android (Chrome):** abra o endereço, menu, **Adicionar à tela inicial**, **Instalar**.
- **iPhone (Safari):** abra o endereço, **Compartilhar**, **Adicionar à Tela de Início**. Instale antes de cadastrar o carro: o app instalado e o Safari guardam dados separados.

## Desenvolver

```sh
npm install
npm run dev
npm test
npm run build
```

Cada push publica no GitHub Pages por `.github/workflows/pages.yml`. Em **Settings, Pages**, a origem deve ser **GitHub Actions**.

## Estrutura

- `src/lib/calc.ts`: vencimentos, consumo e custos, com testes em `tests/`
- `src/lib/store.ts`: IndexedDB, anexos, backup e restauração
- `src/pages/`: telas
- `docs/ESCOPO.md`: escopo de um eventual lançamento comercial
