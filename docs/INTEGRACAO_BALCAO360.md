# Integração site Jociana Bolos ↔ Balcão360

> Estado em 02/12/2026: **integração preparada, não ativa.** A instância
> `https://jocianabolos.balcao360.online` ainda não foi provisionada e não existe
> contrato de API público confirmado. Nenhum endpoint citado aqui como "proposto"
> existe até que o responsável técnico do Balcão360 o confirme.

## 1. Arquitetura

```
 Visitante (Instagram, Google, link direto)
        │
        ▼
 SITE INSTITUCIONAL (estático, GitHub Pages)          BALCÃO360 (ERP — fonte da verdade)
 ┌──────────────────────────────────────┐           ┌────────────────────────────────┐
 │ index.html / style.css               │           │ produtos, categorias, preços   │
 │ main.js  ── experiência 3D (isolada) │           │ disponibilidade, estoque       │
 │ js/app.js ─ interface                │  leitura  │ unidades e horários            │
 │   components/catalogo.js ───────────────────────▶ API pública (somente leitura)   │
 │   components/unidades.js             │  (CORS)   │                                │
 │   components/pedidos.js ─────────────────────────▶ páginas públicas de pedido     │
 │   services/balcao360.js              │  (link)   │ pedidos, PDV, pagamentos,      │
 │ js/config.js  ── configuração única  │           │ clientes, financeiro, relatórios│
 └──────────────────────────────────────┘           └────────────────────────────────┘
        │ fallback permanente
        ▼
 WhatsApp oficial  https://bit.ly/jocianabolos
```

### Responsabilidades

| Site institucional | Balcão360 |
|---|---|
| Apresentar a marca e a experiência visual | Cadastro de produtos, categorias, fotos e preços |
| Exibir catálogo **lido** do ERP | Disponibilidade e estoque por unidade |
| Exibir unidades e permitir escolher uma | Cadastro de unidades, horários, modalidades |
| Encaminhar o cliente ao canal de pedido | Receber e processar pedidos, pagamentos, PDV |
| Funcionar mesmo com o ERP fora do ar | Clientes, financeiro, relatórios |

O site **não** tem carrinho, checkout, banco de dados, painel administrativo
nem cadastro de produtos próprio.

## 2. Situação de cada recurso

| Recurso | Situação |
|---|---|
| Configuração central (`js/config.js` → `BALCAO360`) | **Implementado** |
| Interruptor geral `habilitado` e da API `api.habilitada` | **Implementado** (ambos `false`) |
| Links públicos de cardápio/pedidos com validação de host e bloqueio de rotas administrativas | **Implementado**, rotas = `null` → botões ocultos |
| Cliente HTTP com timeout, `credentials: "omit"`, validação de `content-type` | **Implementado** |
| Adaptador de catálogo com validação campo a campo | **Preparado** — segue o contrato *proposto* abaixo |
| Busca, categorias, filtro de disponíveis, preço por unidade, estados de carregando/erro/vazio | **Implementado** (testado com dados simulados apenas no ambiente de teste) |
| Seleção de unidade com persistência (`localStorage`, só o id) | **Implementado** — aparece com 2+ unidades `status: "ativa"` |
| Leitura de unidades do ERP (`buscarUnidades`) | **Preparado**, não usado pela interface |
| Rotas públicas reais, ids de unidade, contrato de API, CORS | **Depende do Balcão360** |
| Status das unidades, cidade, horários, telefone, fotos, catálogo | **Depende de confirmação comercial** |

## 3. Fluxos

### 3.1 Consulta de produtos
1. `catalogo.js` verifica `CATALOGO.fonte === "balcao360"` **e** `apiDisponivel("catalogo")`.
2. Se sim: mostra esqueleto, chama `buscarCatalogo()` → `GET {api.baseUrl}/{endpoints.catalogo}` (com `?{parametroUnidade}=<unidadeId>` se configurado).
3. A resposta passa por `adaptarCatalogo()`: itens sem `id`/`nome` são descartados, URLs não-https ou de outro host são anuladas, preços precisam ser inteiros em centavos.
4. Falha (timeout, rede, HTTP ≠ 2xx, JSON fora do formato) → estado **erro**: mensagem amigável + botão do WhatsApp. Detalhe técnico só no console.
5. Se a API não estiver habilitada → usa `CATALOGO.local` (hoje vazio) → estado **vazio** institucional ("Cardápio sob medida" + WhatsApp).

### 3.2 Seleção de unidade
1. Só unidades com `publicar: true` aparecem; só as com `status: "ativa"` entram no seletor e no JSON-LD.
2. Com 1 unidade ativa ela é escolhida automaticamente; com 2+, aparece o `<select>` em **Encomendas**.
3. A escolha grava `jb:unidade = <id>` no `localStorage` (nenhum dado pessoal) e dispara o evento `jb:unidade`.
4. O catálogo recarrega (se a API filtra por unidade) ou recalcula preço/disponibilidade; os botões de pedido são atualizados.

### 3.3 Pedidos (`components/pedidos.js`)
Prioridade do destino de cada botão:
1. `produto.pedidoUrl` (link público do ERP para o produto)
2. `unidade.balcao360.pedidoUrl`
3. `BALCAO360.rotasPublicas.pedidos`
4. WhatsApp da unidade (`whatsappNumero` → `wa.me` com mensagem; ou `whatsappUrl`)
5. WhatsApp oficial `MARCA.whatsappUrl` (`https://bit.ly/jocianabolos`)

Itens 1–3 só valem com `BALCAO360.habilitado = true` e URL no mesmo host da instância,
fora de caminhos como `/admin`, `/login`, `/painel`, `/dashboard`, `/auth`.

### 3.4 Fallback
- O HTML já nasce com todos os botões apontando para o WhatsApp oficial; funciona sem JavaScript.
- ERP indisponível nunca bloqueia a página: o catálogo cai no estado de erro e os pedidos seguem pelo WhatsApp.
- WebGL ausente ou com falha: arte estática em SVG; a interface comercial é um módulo separado.

## 4. Requisitos de CORS

A API pública precisa responder às origens do site (definir quando o domínio for confirmado):

```
Access-Control-Allow-Origin: https://<dominio-institucional>   (e, se usado, https://felipedev2025.github.io)
Access-Control-Allow-Methods: GET, OPTIONS
Access-Control-Allow-Headers: Accept
Vary: Origin
```

- O site envia `credentials: "omit"`: **não** usar `Access-Control-Allow-Credentials`.
- Não usar proxies públicos para contornar CORS.
- Recomendado: `Cache-Control: public, max-age=60` (ou similar) no catálogo.

## 5. Autenticação e segurança

- Todo JavaScript do site é público. **Nenhum token, chave ou senha** pode estar em `js/config.js` ou em qualquer arquivo do repositório.
- A API consumida pelo site deve ser **pública e somente leitura**, expondo apenas dados de vitrine.
- Se o Balcão360 só oferecer API autenticada, é necessário um **endpoint intermediário no backend do Balcão360** que use a credencial do lado do servidor e publique apenas o subconjunto público abaixo. O site não deve receber essa credencial.
- Dados externos são renderizados só via `textContent`/atributos (sem `innerHTML`); URLs são validadas (`https`, host permitido, sem credenciais embutidas).

### Dados que podem ser públicos
Nome, descrição, categoria, foto, preço de venda, disponibilidade (sim/não), unidades
em que o produto é vendido, nome/endereço/horários/canal de atendimento das unidades,
links públicos de pedido.

### Dados que **não** podem ser expostos
Custos, estoque em quantidade (se a cliente não quiser), fornecedores, dados de clientes,
pedidos, financeiro, usuários, configurações administrativas.

## 6. Contratos de API necessários

> **Contrato PROPOSTO pelo site** — formato que `adaptarCatalogo()` espera hoje.
> Se o Balcão360 usar outro formato, ajustar somente `js/services/balcao360.js`.

### 6.1 Catálogo — `GET {baseUrl}/{endpoints.catalogo}[?{parametroUnidade}=<id>]`

```json
{
  "categorias": [
    { "id": "string", "nome": "string", "ordem": 0 }
  ],
  "produtos": [
    {
      "id": "string",
      "nome": "string",
      "descricao": "string | null",
      "categoriaId": "string | null",
      "imagem": { "src": "https://…", "webp": "https://… | null", "avif": "https://… | null",
                  "largura": 1200, "altura": 900, "alt": "string" },
      "preco": 12990,
      "precosPorUnidade": { "<unidadeId>": 12990 },
      "disponivel": true,
      "unidades": ["<unidadeId>"],
      "pedidoUrl": "https://jocianabolos.balcao360.online/… | null"
    }
  ]
}
```

- `preco` e `precosPorUnidade`: **inteiros em centavos**. `null` = não exibir preço.
- `disponivel`: `true`, `false` ou `null` (desconhecido).
- `unidades`: `null` = vendido em todas.

### 6.2 Unidades — `GET {baseUrl}/{endpoints.unidades}` (opcional)

```json
{ "unidades": [ { "id": "string", "nome": "string", "endereco": "…", "horarios": [ … ], "pedidoUrl": "…" } ] }
```

A interface ainda não consome este endpoint: hoje as unidades vêm de `UNIDADES` em
`js/config.js`, ligadas ao ERP pelo campo `balcao360.unidadeId`.

## 7. Sincronização

- **Sem cópia local:** quando a API estiver ativa, o site lê o catálogo a cada visita (com cache HTTP definido pelo ERP). Não há job de sincronização nem segundo cadastro.
- `CATALOGO.local` existe apenas como ponte até a API; ao ativar a API, **esvaziar** a lista.
- Unidades: manter em `js/config.js` apenas o que não vier do ERP (ex.: foto, texto institucional). Quando `buscarUnidades()` for adotado, mesclar por `balcao360.unidadeId`.

## 8. Checklist para ativação em produção

**Fornecido pelo responsável técnico do Balcão360**
- [ ] Instância `jocianabolos.balcao360.online` provisionada e com HTTPS válido.
- [ ] URL pública do cardápio digital (rota exata, sem login).
- [ ] URL pública para iniciar pedidos (geral e, se houver, por unidade e por produto).
- [ ] Confirmação de que essas páginas não exigem autenticação e não expõem área administrativa.
- [ ] Identificador de cada unidade no Balcão360 (`unidadeId`).
- [ ] Documentação/contrato oficial da API pública de catálogo (URL base, caminho, parâmetros, formato).
- [ ] CORS liberado para o domínio do site (seção 4).
- [ ] Política de cache e limite de requisições da API.

**Fornecido pela Jociana Bolos**
- [ ] Domínio institucional definitivo.
- [ ] Status de cada endereço (loja ativa? atendimento? produção?) e cidade/UF.
- [ ] Horários, telefone/WhatsApp por unidade, modalidades (retirada, entrega, encomenda).
- [ ] Autorização para publicar a unidade de Bauru (Boulevard Shopping) e seus dados.
- [ ] Fotos reais e autorizadas (produtos, unidades, institucional).
- [ ] Texto institucional (história, posicionamento).

**Configuração no site (`js/config.js`)**
1. `BALCAO360.rotasPublicas.cardapio` / `.pedidos` ← rotas confirmadas.
2. `UNIDADES[n].balcao360.unidadeId` / `.pedidoUrl` e `status: "ativa"` nas confirmadas.
3. `BALCAO360.api.baseUrl`, `.endpoints.catalogo`, `.parametroUnidade` ← contrato oficial.
4. Ajustar `adaptarCatalogo()` se o formato diferir do proposto.
5. `BALCAO360.api.habilitada = true`, `CATALOGO.fonte = "balcao360"`, esvaziar `CATALOGO.local`.
6. `BALCAO360.habilitado = true`.
7. Testar localmente (`python3 -m http.server 8000`): links abrem as páginas certas; catálogo carrega; derrubar a rede do ERP e verificar o fallback para WhatsApp; console sem erros.
8. Publicar.
