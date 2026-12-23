# Avero Car: escopo do produto

Versão 1, 23/12/2026. Avero Car é o nome do repositório, usado aqui como nome provisório.

> **Situação atual:** o projeto começou como aplicativo de uso pessoal, um PWA sem servidor. Este documento vale para um eventual lançamento ao público.

## 1. Resumo

O Avero Car reúne num só aplicativo o que o dono de um carro no Brasil hoje resolve em vários lugares: documentos, IPVA, multas, pedágio sem cancela, manutenção, combustível, seguro, valor de mercado, compra e venda.

Cinco conclusões da pesquisa moldam o escopo:

1. **Não existe API pública e gratuita para multas, IPVA e licenciamento.** O governo libera esses dados por contrato, e cada Detran e Sefaz tem seu próprio sistema.
2. **O caminho recomendado para lançar é um parceiro de débitos veiculares** (Zapay ou Celcoin). Eles já oferecem consulta e pagamento por API, sem integrar órgão por órgão.
3. **O acesso direto à Senatran é possível para empresa privada, mas é um projeto à parte.** Exige autorização por caso de uso, contrato com o Serpro e com uma gestora de consentimento, e maturidade em segurança. Fica para a Fase 3.
4. **"Entrar com gov.br" não está disponível para o setor privado.** O app também não deve pedir a senha gov.br do usuário, embora existam APIs de mercado que funcionam assim.
5. **O app oficial CNH do Brasil já mostra documentos, multas e passagens de pedágio de graça.** Consultar débitos, sozinho, não diferencia o produto. O diferencial está em custo total, manutenção, prazos e serviços executados pelo usuário.

**Primeira versão proposta:** garagem, documentos, débitos com pagamento, despesas, abastecimento, manutenção, valor FIPE e central de prazos.

## 2. Público e limites

| Perfil | Necessidade principal | Fase |
|---|---|---|
| Dono de um ou dois carros | Não perder prazo, saber quanto gasta | 1 |
| Família | Compartilhar carros e despesas | 2 |
| Motorista de aplicativo | Lucro por km, manutenção intensa | 2 |
| Comprador ou vendedor de usado | Histórico, preço justo, transferência segura | 2 |
| Dono de elétrico ou híbrido | Recarga, custo por kWh, bateria | 3 |
| Pequena frota (até cerca de 20 veículos) | Condutores, custos, multas por CNPJ | 3 |

**Fora do escopo:** app para grandes frotas, marketplace próprio de carros, seguradora própria, emissão de documentos oficiais, comandos remotos no veículo e recurso de multa com promessa de resultado. Motos entram sem módulos próprios. Caminhões ficam fora.

## 3. Funcionalidades

Prioridade: **F1** primeira versão, **F2** expansão, **F3** plataforma. As integrações citadas estão na seção 4.

### 3.1 Garagem e cadastro

| Funcionalidade | Fase | Como funciona |
|---|---|---|
| Cadastro por placa e Renavam | F1 | Aceita placa antiga e Mercosul, valida os dígitos |
| Importar CRLV-e em PDF | F1 | Lê o documento que o usuário baixou do app oficial e preenche o cadastro |
| Vários veículos | F1 | Uma ficha por carro, com foto, km e apelido |
| Compartilhar com família | F2 | Papéis de dono, condutor e leitor |
| Passaporte do veículo | F2 | Histórico exportável para a venda, com o que é comprovado e o que é declarado |

### 3.2 Documentos

| Funcionalidade | Fase | Como funciona |
|---|---|---|
| Cofre de documentos | F1 | CRLV-e, apólice, notas e garantias, com criptografia e acesso offline |
| Vencimento da CNH e do licenciamento | F1 | Data informada ou extraída, com lembretes |
| Leitura automática de notas | F2 | Extrai valor, itens, km e data. O usuário confirma antes de gravar |
| Pontos na CNH | F2 | Registro manual. A consulta automática depende da Fase 3 |

O cofre guarda cópias. O documento com validade oficial continua sendo o do app do governo, e a tela deve dizer isso.

### 3.3 Débitos, multas e impostos

| Funcionalidade | Fase | Como funciona |
|---|---|---|
| Consulta de IPVA, multas e licenciamento | F1 | API do parceiro, com data e origem de cada resultado |
| Pagamento por Pix ou cartão parcelado | F1 | Executado pelo parceiro, com custo total e juros antes da confirmação |
| Monitoramento e aviso de novo débito | F1 | Consulta periódica com frequência definida pelo plano |
| Calendário de IPVA e licenciamento por UF | F1 | Tabela própria, revisada a cada ano |
| Isenção por idade do veículo | F1 | Regra da EC 137/2025: imunidade para carros antigos. As fontes divergem entre "20 anos" e "mais de 20", confirmar o corte por UF |
| Assistente de multas | F2 | Explica a infração, mostra prazos de defesa e indicação de condutor, orienta sobre o desconto pelo SNE |
| Minuta de defesa | F2 | Texto para o usuário revisar e enviar, sem prometer resultado |
| Previsão do IPVA do próximo ano | F2 | Valor venal estimado x alíquota da UF, marcado como estimativa |

### 3.4 Pedágio, estacionamento e circulação

| Funcionalidade | Fase | Como funciona |
|---|---|---|
| Lembrete de passagem em pedágio sem cancela | F1 | Registro manual e link para o canal oficial |
| Detecção de passagem por pórtico | F2 | Mapa próprio de pórticos e localização, com permissão explícita |
| Consulta automática de passagens | F3 | Depende de acesso autorizado aos dados |
| Rodízio de São Paulo | F2 | Regra por final de placa, com aviso no dia |
| Extrato de tag e Zona Azul | F3 | Só por parceria. Antes disso, importação de extrato |

O pedágio sem cancela merece destaque. A suspensão das multas terminou em 16/11/2026, segundo fontes de imprensa e do setor. Quem não paga volta a se expor a multa de R$ 195,23 e cinco pontos.

### 3.5 Despesas e combustível

| Funcionalidade | Fase | Como funciona |
|---|---|---|
| Registro de abastecimento e consumo | F1 | Km/l por tanque cheio, com tratamento de registros parciais |
| Etanol ou gasolina | F1 | Usa o consumo real do carro. A regra dos 70% só vale sem histórico |
| Despesas por categoria | F1 | Inclui o que foi pago pelo app |
| Custo total e custo por km | F1 | Soma despesas, impostos, seguro e depreciação FIPE |
| Preço de combustível na região | F2 | Dados da ANP, com a data da coleta. É amostra, não cobre todos os postos |
| Leitura de QR code da nota do posto | F2 | Varia por UF. Começar pelos estados com mais usuários |
| Lucro do motorista de aplicativo | F2 | Receita informada menos custo real por km |

### 3.6 Manutenção e segurança

| Funcionalidade | Fase | Como funciona |
|---|---|---|
| Plano de manutenção por km e tempo | F1 | Modelos genéricos editáveis; depois, planos por modelo |
| Histórico de serviços e garantias | F1 | Peças, oficina, nota e prazo de garantia |
| Consulta de recall | F2 | Link oficial na F1; consulta por placa ou chassi na F2 |
| Diagnóstico por OBD-II | F3 | Adaptador Bluetooth LE. Lê falhas e explica a urgência, sem substituir o mecânico |
| Desgaste de pneus por foto | F3 | Experimental, só com validação de precisão |

### 3.7 Valor, compra e venda

| Funcionalidade | Fase | Como funciona |
|---|---|---|
| Valor FIPE e evolução | F1 | Atualização mensal com histórico próprio |
| Dossiê de usado | F2 | Débitos, restrições, leilão, sinistro e recall, por compra avulsa |
| Checklist de vistoria | F2 | Roteiro guiado com fotos |
| Guia de transferência | F2 | Passo a passo da ATPV-e por UF, vistoria e comunicação de venda |
| Vender ou manter | F3 | Projeção de custo comparada à depreciação |

### 3.8 Seguro e emergência

| Funcionalidade | Fase | Como funciona |
|---|---|---|
| Apólice e renovação | F1 | Dados, franquia, telefone e lembrete |
| Botão de emergência | F1 | Liga para seguradora, 190, 192, 193 ou 191 (PRF) |
| Roteiro pós-acidente | F2 | Fotos, dados do terceiro, local e orientação sobre o boletim |
| Cotação de seguro | F3 | Por corretora ou seguradora parceira |

### 3.9 Serviços personalizados

São os serviços próprios do Avero Car, onde está a diferenciação.

| Serviço | Fase | O que entrega |
|---|---|---|
| Central de prazos | F1 | Uma linha do tempo com tudo que vence, priorizada por risco e valor |
| Saúde do carro | F2 | Nota explicável, com débitos, manutenção, documentos e recall |
| Orçamento anual | F2 | Previsão mensal de gastos e valor a reservar |
| Assistente em linguagem natural | F2 | Responde com os dados do carro e cita a origem. Não paga nem envia nada sem confirmação |
| Revisor de orçamento de oficina | F2 | Compara a foto do orçamento com o plano e o histórico, e sugere perguntas |
| Despachante digital | F2 | Transferência, segunda via e regularização por profissionais parceiros |
| Concierge | F3 | Leva e traz para revisão, vistoria e lavagem, começando por uma cidade |
| Rede de oficinas | F3 | Agendamento, orçamento e avaliação de serviço comprovado |

## 4. Integrações

### 4.1 Prontas para uso ou com contratação simples

"Testada" significa que recebemos resposta real em 23/12/2026.

| Integração | Uso | Situação verificada | Acesso e custo |
|---|---|---|---|
| API FIPE (Parallelum v2) | Marca, modelo e preço | **Testada.** Referência dezembro/2026 | 500 chamadas/dia sem cadastro. Há token gratuito e plano pago |
| BrasilAPI, preço FIPE | Reserva da anterior | **Fora do ar no teste.** A lista de marcas respondeu, o preço deu erro 500 | Gratuita. Não usar como fonte única |
| BrasilAPI, feriados | Ajuste de vencimentos | **Testada** | Gratuita |
| ANP, preços por posto | Combustível | **Testada.** 45.304 linhas, coletas de 24/11 a 15/12/2026 | CSV público das últimas 4 semanas |
| Ministério dos Transportes, recall | Estatística | **Testada.** Só totais, não consulta por carro | Dados abertos |
| NHTSA vPIC | Decodificar chassi | **Testada.** Num chassi VW brasileiro trouxe fabricante e ano, sem modelo | Gratuita. Só apoio |
| Open Charge Map | Pontos de recarga | Exige chave. O serviço se declara não comercial | Confirmar licença antes de uso comercial |
| Open-Meteo | Aviso de chuva | Não confirmada: limite diário excedido no nosso IP | Confirmar plano comercial |
| OpenStreetMap | Mapas e oficinas | Não confirmada: servidor público não respondeu | Aberto com atribuição. Usar provedor contratado |
| Google Maps ou Mapbox | Mapas e rotas | Não testada | Pago por uso |
| Apple, Google e Firebase | Login e notificações | Não testada | Contas de desenvolvedor |

### 4.2 Parceiros de dados e pagamento

| Integração | Uso | O que foi verificado | Pendência |
|---|---|---|---|
| **Zapay B2B** | Débitos e pagamento | API com consulta individual e em lote, webhooks, Pix, boleto e cartão. Informa credenciamento na Senatran, no Serpro e nos 27 Detrans | Preço, repasse e cobertura real por UF |
| **Celcoin** | Débitos e pagamento | Consulta assíncrona por UF, placa e Renavam, com ambiente de testes | Preço e cobertura real por UF |
| **Infosimples** | Detrans, Sefaz, recall, pedágio | Preço-base de R$ 0,22 a R$ 0,10 por consulta conforme volume, mínimo de R$ 100/mês e adicional em algumas | É automação de portais. Exige parecer jurídico |
| Histórico veicular | Leilão, sinistro, restrição | Não pesquisado em detalhe | Comparar fornecedores e base legal |
| Seguro | Cotação e apólice | Open Insurance é restrito a participantes autorizados pela Susep | Operar por corretora ou seguradora |
| Tags e Zona Azul | Extrato e recarga | Nenhuma API pública encontrada | Negociação comercial |
| Smartcar | Carro conectado | **Não oferece suporte oficial no Brasil** (EUA, Canadá e Europa) | Descartar por ora |
| Montadoras | Telemetria | Stellantis abriu dados para frotas por meio de parceiro | Só Fase 3, caso a caso |

**Regra de segurança:** algumas consultas da Infosimples, como a de infrações da Senatran, recebem CPF e senha gov.br. O Avero Car não deve usar essas consultas nem coletar a senha.

### 4.3 Governo com contrato: Senatran e Serpro

A Portaria Senatran 139/2025 exige de empresas privadas:

- CNPJ ativo, e-CNPJ e responsável técnico com formação superior compatível;
- encarregado de dados, política de privacidade e canal permanente para o titular;
- nível satisfatório de segurança na avaliação da Senatran, ou certificação ISO 27001;
- pedido na plataforma Credencia, com finalidade e justificativa por caso de uso;
- contrato com o Serpro e com uma Gerenciadora de Consentimento e Ciência credenciada.

**Prazos previstos:** até 60 dias para o parecer preliminar, 30 para o conclusivo e 60 para contratar os operadores. Pendências suspendem a contagem. A autorização é precária e pode ser revogada, e repassar o acesso a terceiros exige autorização prévia.

**Preços vigentes** (Portaria 417/2026), por consulta de veículo, condutor ou infração:

| Volume | Básica | Com indicadores | Detalhada | Com imagem |
|---|---:|---:|---:|---:|
| Até 50.000 | R$ 0,91 | R$ 1,10 | R$ 1,62 | R$ 2,74 |
| 50.001 a 100.000 | R$ 0,80 | R$ 1,00 | R$ 1,44 | R$ 2,41 |
| 100.001 a 300.000 | R$ 0,73 | R$ 0,91 | R$ 1,25 | R$ 2,17 |

Não estão somados o custo da gestora de consentimento nem eventuais mínimos contratuais.

### 4.4 Sem API para nós

| Sistema | O que fazer no app |
|---|---|
| Login gov.br | Login próprio, Apple e Google |
| CNH do Brasil | Link e importação de PDF |
| SNE (desconto em multas) | Orientar a adesão no canal oficial |
| ATPV-e e venda digital | Guia e acompanhamento manual |
| Free flow, consulta oficial | Link na F1; pedir como caso de uso na F3 |

## 5. Custo de dados

Exemplo com 10.000 veículos e duas consultas por mês em cada um (20.000 consultas):

| Fonte | Cálculo | Total mensal | Por veículo |
|---|---|---:|---:|
| Serpro, detalhada | 20.000 x R$ 1,62 | R$ 32.400 | R$ 3,24 |
| Serpro, com indicadores | 20.000 x R$ 1,10 | R$ 22.000 | R$ 2,20 |
| Infosimples, sem adicionais | Faixas progressivas | R$ 2.910 | R$ 0,29 |
| Zapay ou Celcoin | Sob proposta | A cotar | A cotar |

A linha da Infosimples é um piso, porque algumas consultas têm adicional. A conclusão prática é que **monitoramento frequente não cabe num plano gratuito sem limite**. O app deve consultar menos fora das épocas de vencimento e reaproveitar resultados recentes.

## 6. Modelo de receita

| Fonte | Proposta |
|---|---|
| Grátis | Um veículo, registros ilimitados, FIPE e consulta de débitos sob demanda com limite |
| Assinatura | Mais veículos, monitoramento, leitura de notas, família e assistente |
| Pagamento de débitos | Repasse do parceiro sobre parcelamento |
| Compra avulsa | Dossiê de usado |
| Serviços | Comissão de despachante, oficina e seguro, sempre identificada |

Os preços devem ser definidos depois das cotações. Não vender dados pessoais nem de localização é regra do produto.

## 7. Arquitetura proposta

| Camada | Escolha | Motivo |
|---|---|---|
| App | React Native com Expo, TypeScript | iOS e Android com uma base; módulos nativos para OBD e localização |
| Uso offline | SQLite com sincronização | Abastecimento e documentos precisam funcionar sem sinal |
| Backend | Monólito modular em NestJS | Menos operação no início, com fronteiras para separar depois |
| Banco | PostgreSQL com PostGIS | Dados relacionais e busca de postos e pórticos |
| Filas | Redis com BullMQ | Consultas assíncronas, novas tentativas e agendamentos |
| Arquivos | Armazenamento compatível com S3, no Brasil | Cofre criptografado |
| Painel interno | Web em Next.js | Suporte, calendário por UF e falhas de integração |

**Camada de integrações.** Cada capacidade (débitos, FIPE, recall, histórico) tem uma interface própria e um adaptador por fornecedor. Isso permite trocar o parceiro sem alterar o app. Todo resultado guarda fonte, data, validade e situação.

Três comportamentos são obrigatórios:

- **Falha não é "sem débitos".** Se o órgão estiver fora do ar, o app mostra "não foi possível consultar" e a data do último resultado.
- **Pagamento não duplica.** Cada pedido tem chave de idempotência, conciliação diária e estados claros até a baixa no órgão.
- **Webhooks são verificados,** registrados e podem ser reprocessados.

**Entidades principais:** usuário, veículo, vínculo usuário-veículo, documento, débito, infração, pagamento, despesa, abastecimento, serviço, plano de manutenção, prazo, apólice, passagem de pedágio, consentimento, consulta externa e auditoria.

## 8. Privacidade, segurança e regulação

| Tema | Exigência no produto |
|---|---|
| LGPD | Base legal por finalidade, exportação e exclusão no app, relatório de impacto antes do lançamento |
| Vínculo com o veículo | Placa e Renavam não provam propriedade. Dados sensíveis exigem comprovação antes de aparecer |
| Carro de terceiro | O dossiê não mostra nome, CPF nem endereço do dono |
| Localização | Desligada por padrão, processada no aparelho sempre que possível |
| CNH e documentos | Criptografia por arquivo, acesso auditado, sem uso em treinamento de modelos |
| Pagamentos | Liquidação pelo parceiro. O Avero Car não guarda cartão nem saldo |
| Seguros | Venda somente por corretora ou seguradora habilitada |
| Lojas de aplicativos | Validar regras de compra interna para assinatura e cobrança externa para serviços e débitos |
| Marca | Não sugerir vínculo com governo, Detran ou Senatran |

Os prazos de multas, defesa e transferência devem ser revisados por advogado de trânsito e guardados como regra com data de vigência. Este documento não substitui parecer jurídico.

**Metas técnicas iniciais:** 99,5% de disponibilidade do backend próprio, tela inicial em até 2 segundos com dados locais, acessibilidade WCAG 2.2 AA e teste de invasão antes de liberar pagamentos.

## 9. Fases

As fases seguem dependências, não datas. O calendário depende do tamanho da equipe e das respostas dos parceiros.

### Fase 0: validação
- Cotar Zapay e Celcoin e testar com veículos reais das UFs de lançamento.
- Entrevistar usuários e testar um protótipo navegável.
- Obter parecer sobre LGPD, pagamento, FIPE e consultas automatizadas.

**Pronto quando:** houver parceiro escolhido, custo por veículo conhecido e UFs iniciais definidas.

### Fase 1: primeira versão
- Todos os itens F1 da seção 3, em iOS e Android, mais o painel interno.
- Sugestão: poucas UFs com cobertura comprovada para débitos. O restante do app funciona no país todo.

**Pronto quando:** um usuário conseguir cadastrar o carro, pagar um débito e ver a baixa conciliada, e o app passar no teste de invasão.

### Fase 2: expansão
- Família, assistentes, leitura de notas, dossiê, recall, combustível por região, detecção de pórticos e despachante.
- Pedido de acesso à Senatran iniciado em paralelo.

**Pronto quando:** a assinatura cobrir o custo variável de dados dos assinantes.

### Fase 3: plataforma
- Acesso direto à Senatran, pequenas frotas, OBD-II, elétricos, seguros, oficinas e concierge.

**Pronto quando:** cada frente provar demanda em piloto antes da expansão.

## 10. Riscos

| Risco | Impacto | Resposta |
|---|---|---|
| Parceiro cobre mal uma UF | Alto | Teste por UF na Fase 0, segundo fornecedor, liberação gradual |
| App oficial absorve mais funções | Alto | Investir em custo, manutenção e serviços |
| Custo de consulta maior que a receita | Alto | Limites por plano, cache e consulta por época |
| Pagamento feito e não baixado | Alto | Conciliação, comprovante e suporte prioritário |
| Regra estadual desatualizada | Médio | Vigência por regra, fonte e revisão anual |
| Fonte gratuita sai do ar | Médio | Cópia local e reserva. Já ocorreu com a BrasilAPI no teste |
| Pedido à Senatran negado | Médio | Produto viável só com parceiros |
| Concorrentes como Gringo, Zul+ e Drivvo | Médio | Unir débitos e custo real, hoje separados nesses apps |

## 11. Como medir

- **Ativação:** veículo cadastrado e primeiro prazo ou débito visto na primeira sessão.
- **Valor:** prazos cumpridos antes do vencimento.
- **Retenção:** usuários com registro ou ação em 30 e 90 dias.
- **Confiabilidade:** consultas concluídas por UF e tempo até a baixa do pagamento.
- **Economia:** custo de dados por veículo ativo e margem por assinante.

## 12. Decisões em aberto

| Decisão | Recomendação |
|---|---|
| Público inicial | Pessoa física com um ou dois carros |
| UFs de lançamento | Escolher após o teste de cobertura |
| Parceiro de débitos | Cotar Zapay e Celcoin em paralelo |
| Pagamento já na primeira versão | Sim, se a conciliação passar na Fase 0. Caso contrário, lançar só com consulta |
| Uso da Infosimples | Apenas consultas sem senha, após parecer |
| Nome e marca | Verificar registro no INPI |

## 13. Fontes

**Oficiais**
- [Portaria Senatran 139/2025, acesso a dados](https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2025/Portaria1392025.pdf)
- [Portaria Senatran 417/2026, preços](https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2026/Portaria4172026.pdf)
- [Dúvidas sobre integração ao gov.br](https://www.gov.br/governodigital/pt-br/identidade/identidade-digital-para-gestores-publicos/duvidas-frequentes-do-ecossistema-da-identidade-digital-gov-br)
- [ANP, série histórica de preços](https://www.gov.br/anp/pt-br/centrais-de-conteudo/dados-abertos/serie-historica-de-precos-de-combustiveis)
- [Dados abertos de recall](https://dados.transportes.gov.br/km/dataset/recall)
- [Open Insurance, Susep](https://www.gov.br/susep/pt-br/assuntos/open-insurance)
- [Isenção de IPVA, Rádio Senado](https://www12.senado.leg.br/radio/1/noticia/2025/12/09/isencao-do-ipva-para-carros-antigos-sera-promulgada-nesta-terca-feira)

**Fornecedores**
- [Zapay B2B](https://docs-b2b.usezapay.com.br/docs/bem-vindo)
- [Celcoin, débitos veiculares](https://developers.celcoin.com.br/docs/consultar-d%C3%A9bitos-veiculares)
- [Infosimples, preços](https://infosimples.com/consultas/precos/) e [consulta de infrações](https://infosimples.com/consultas/senatran-infracoes/)
- [API FIPE](https://deividfortuna.github.io/fipe/v2)
- [Smartcar, cobertura](https://smartcar.com/product/compatible-vehicles)
- [Open Charge Map](https://openchargemap.org/site/develop/api)

**Imprensa e setor** (não localizamos o texto oficial da Deliberação Contran 277/2026)
- [Fim da suspensão de multas do free flow](https://www.mixvale.com.br/2026/11/17/multa-de-r-19523-e-cinco-pontos-na-cnh-voltam-ao-free-flow-apos-34/)
- [Análise da Deliberação 277/2026, Machado Meyer](https://www.machadomeyer.com.br/pt/inteligencia-juridica/publicacoes-ij/infraestrutura-e-energia-ij/free-flow-contran-suspende-multas-de-pedagio-e-cria-regime-de-transicao-de-200-dias)
- [Free flow no app CNH do Brasil](https://canaltech.com.br/carros/pedagio-sem-cancela-app-cnh-do-brasil-facilita-controle-de-cobrancas-do-free-flow/)
- [Dados de veículos Stellantis para frotas](https://mecanicaonline.com.br/2026/10/stellantis-libera-dados-de-carros-sem-instalar-rastreadores-veja-como-funciona/)
