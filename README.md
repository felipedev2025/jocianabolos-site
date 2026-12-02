# Jociana Bolos — site institucional

Site oficial da [Bolos Jociana](https://www.instagram.com/jocianabolos/) (desde 1991). É a camada pública
da marca: apresenta a confeitaria, mostra produtos e unidades e leva o cliente ao canal de pedido.
A operação (produtos, preços, estoque, pedidos, pagamentos) fica no **Balcão360**, que é a fonte
central dos dados. Veja [`docs/INTEGRACAO_BALCAO360.md`](docs/INTEGRACAO_BALCAO360.md).

A experiência visual é **"surreal, encantadora e perturbadora"**: um bolo 3D em WebGL flutua,
escorre cobertura e tem um olho que acompanha o visitante. Ao rolar, as camadas se separam e outros
olhos se abrem. O cursor também é um olho. As cores seguem o logotipo oficial: preto e dourado.

## Stack

- HTML5, CSS3 e JavaScript puro com ES Modules. **Não há build, framework nem bundler.**
- [Three.js](https://threejs.org) r170 vendorizado em `vendor/three.module.min.js` (sem CDN).
- Shaders injetados via `onBeforeCompile` (cobertura que "respira") e Canvas 2D para o cursor-olho e as gotas.
- Fontes: Fraunces (títulos) e Space Grotesk (texto), via Google Fonts.
- Compatível com GitHub Pages e com qualquer hospedagem estática.

## Estrutura

```
index.html                 página única (hero, sobre, produtos, cardápio, encomendas, unidades, contato)
privacidade.html           política de privacidade do site
style.css                  estilos (paleta da marca: preto #0d0a07, dourado #d4af6a / #f1d9a0 / #9c7434, creme #f6ecd9)
main.js                    experiência 3D + cursor (isolada: se falhar, o resto do site funciona)
js/
  config.js                ← ÚNICO arquivo de configuração (marca, WhatsApp, unidades, catálogo, Balcão360)
  dados/catalogo-local.js  catálogo transitório (26 produtos + 12 fotos de galeria — portfólio de apresentação)
  app.js                   inicializa a interface (menu, revelação, componentes)
  lib/util.js              DOM seguro, validação de URL, preço, localStorage, <picture>
  services/balcao360.js    cliente da API e links públicos do Balcão360 (desativado)
  components/
    catalogo.js            cardápio: busca, categorias, disponibilidade, preço por unidade, estados
    unidades.js            unidades, seletor e persistência da unidade escolhida
    pedidos.js             decide o destino de cada botão "pedir" (Balcão360 → WhatsApp)
    galeria.js             galeria de fotos reais
    seo.js                 JSON-LD Bakery por unidade confirmada
img/
  identidade/              logotipo, favicon, ícone Apple, imagem de compartilhamento
  produtos/ unidades/ institucional/   fotos reais (cada pasta tem um README com as especificações)
docs/
  INTEGRACAO_BALCAO360.md  arquitetura, contratos e checklist de ativação
  modelos/sitemap.xml      modelo (publicar quando houver domínio definitivo)
robots.txt  .nojekyll
```

## Rodar localmente

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000`. É preciso um servidor por causa dos ES Modules: abrir via `file://` não funciona.

## Publicar

**GitHub Pages:** Settings → Pages → Source: `Deploy from a branch` → `main` / `/ (root)`.
Todos os caminhos são relativos, então o site funciona em subdiretório (`usuario.github.io/jocianabolos-site/`).
O arquivo `.nojekyll` desativa o processamento Jekyll.

**Outra hospedagem estática:** basta enviar o conteúdo do repositório. Sugestão de cache:
`vendor/` e `img/` com cache longo; `index.html`, `js/` e `style.css` com cache curto (os nomes não têm hash).

**Domínio:** não há `CNAME` no repositório de propósito. Quando o domínio institucional for definido:
1. configure o DNS no provedor e o domínio em Settings → Pages (isso cria o `CNAME`);
2. preencha `MARCA.siteUrl` em `js/config.js`;
3. adicione `<link rel="canonical">` e `og:url` e troque `og:image` por URL absoluta em `index.html`;
4. publique `docs/modelos/sitemap.xml` na raiz e ative a linha `Sitemap:` em `robots.txt`.

> `jocianabolos.balcao360.online` é a instância do **ERP**, não o domínio do site.

## Configuração (`js/config.js`)

### WhatsApp e marca
- `MARCA.whatsappUrl` é o canal oficial (`https://bit.ly/jocianabolos`) e o fallback de todos os pedidos.
- `MARCA.whatsappNumero` (opcional, só dígitos com DDI) faz os botões abrirem `wa.me` com a mensagem
  "Olá! Vim pelo site…" já preenchida, incluindo produto e unidade.
- O HTML já sai com os links apontando para o WhatsApp oficial, então funciona mesmo sem JavaScript.
- **Formulário de pedido** (`js/components/formulario-pedido.js`): os botões "Pedir" e "Fazer pedido" abrem um
  formulário (bolo já escolhido, nome, quantidade, data, unidade, observações) que monta a mensagem e abre
  `wa.me/<número>` direto na conversa da Jociana, com o link da foto do bolo. Nada é armazenado.
  O pedido vai para o WhatsApp **da loja escolhida** (`UNIDADES[].atendimento.whatsappNumero`); com "Tanto faz"
  ou loja sem número próprio, vai para o geral (`MARCA.whatsappNumero`).

### Unidades
Cada item de `UNIDADES` tem `id`, `publicar`, `status`, `nome`, `cidade`, `uf`, `endereco`, `mapaUrl`, `foto`,
`horarios`, `atendimento`, `modalidades` e `balcao360 { unidadeId, pedidoUrl }`. Campos `null` não aparecem no site.

- `publicar: false`: rascunho, não aparece (é o caso de Bauru).
- `status: "a-confirmar"`: aparece só com endereço e mapa.
- `status: "ativa"`: entra no seletor de unidade, recebe botão de pedido próprio e ganha JSON-LD `Bakery`.

Para adicionar uma unidade, copie um bloco e preencha os campos. Não é preciso mexer em HTML nem CSS.
O seletor aparece automaticamente quando houver 2 ou mais unidades ativas, e a escolha fica salva
no navegador (apenas o `id`).

O HTML tem uma cópia estática das unidades atuais para quem navega sem JavaScript. Ao mudar
endereços, atualize também `#lista-unidades` em `index.html`.

### Catálogo
- `CATALOGO.fonte`: `"local"` (hoje) ou `"balcao360"`.
- `CATALOGO.local` aponta para `js/dados/catalogo-local.js`: 26 produtos em 6 categorias, com fotos e nomes
  tirados das artes oficiais publicadas pela marca no Instagram (enviadas pelo responsável do projeto).
  Sem preços e com `disponivel: null`, porque os posts são de 2018–2021. Esvazie a lista quando o Balcão360 assumir.
- Sem produtos, o cardápio mostra o estado institucional "Cardápio sob medida", com o botão do WhatsApp.
- Preços ficam em **centavos inteiros**; `null` não exibe preço.

### Fotografias
- Use só fotos reais e autorizadas. Não use banco de imagens, imagens geradas nem imagens baixadas do Instagram.
- Informe `src` (jpg/png), opcionalmente `webp`/`avif`, e `largura`, `altura` e `alt`. As dimensões evitam deslocamento de layout.
- Imagens são carregadas sob demanda (`loading="lazy"`). Se um arquivo faltar, aparece um placeholder
  (nos cards) ou o item some (na galeria).
- `GALERIA` vazia mantém a seção oculta.

### Balcão360
Tudo está em `BALCAO360` e desligado (`habilitado: false`, `api.habilitada: false`, rotas `null`).
O passo a passo para ativar está no [checklist](docs/INTEGRACAO_BALCAO360.md#8-checklist-para-ativação-em-produção).

## Segurança

- Todo JavaScript deste site é público. **Nunca** coloque tokens, senhas ou chaves no repositório.
- A integração só consome recursos públicos (`credentials: "omit"`), com timeout e validação de resposta.
- Links do ERP só são aceitos em `https` e no host da instância. Rotas como `/admin`, `/login`,
  `/painel`, `/dashboard` e `/auth` são recusadas.
- Dados externos são escritos com `textContent` (nunca `innerHTML`).
- O site não tem formulários, carrinho, checkout nem pagamentos.

## Acessibilidade e desempenho

- Há link "Pular para o conteúdo", navegação por teclado com foco visível, menu mobile com `aria-expanded`
  e Esc, e alvos de toque de 44 px ou mais.
- `prefers-reduced-motion` desliga as animações CSS, reduz os granulados e remove a inércia do cursor.
- O cursor-olho só aparece com mouse. Em toque, ou se o 3D falhar, o cursor do sistema permanece.
- Sem WebGL, aparece uma arte estática em SVG. Sem JavaScript, todo o conteúdo e os botões de pedido continuam funcionando.
- WebGL:
  - o 3D começa depois do primeiro paint e o pixel ratio é limitado (1,5 em toque, 2 no desktop) e se reduz sozinho se o aparelho não acompanhar;
  - em aparelhos fracos o limite é de 30 fps e há menos partículas;
  - geometrias e materiais são compartilhados, e gotas e granulados usam `InstancedMesh`;
  - a renderização pausa com a aba oculta e enquanto a zona comercial cobre a tela, e retoma após perda de contexto.

## Pendências comerciais

| Item | Onde |
|---|---|
| Status de funcionamento de Rua Humaitá, 1467 e Rua Major Prado, 304 | `UNIDADES[].status` |
| Cidade/UF da Rua Major Prado (Humaitá = Centro, Jaú/SP, conforme perfil do WhatsApp Business) | `UNIDADES[].cidade` |
| WhatsApp e telefones da Rua Major Prado (sem número próprio, os pedidos dela vão para o geral) | `UNIDADES[].atendimento` |
| Quais dos 26 sabores do catálogo continuam sendo produzidos; preços, se quiser exibir | `js/dados/catalogo-local.js` |
| Horários, telefone/WhatsApp por unidade, modalidades | `UNIDADES[]` |
| Unidade de Bauru (Boulevard Shopping): autorização e dados | `UNIDADES` → `bauru-boulevard` |
| Dias de atendimento (o perfil só diz "das 9 às 18") | `MARCA.atendimentoWhatsapp` |
| Domínio institucional definitivo | `MARCA.siteUrl`, `index.html`, `robots.txt` |
| Fotos das unidades (fachada/interior) e originais em alta das artes | `img/*` |
| Logotipo em vetor/alta resolução (o atual tem 409×354 px) | `img/identidade/` |
| Texto institucional (história e posicionamento) | `index.html` `#sobre` |
| Catálogo com preços confirmados ou via Balcão360 | `CATALOGO` / `BALCAO360` |
| Revisão da política de privacidade (razão social/CNPJ) | `privacidade.html` |

## Limitações conhecidas

- A integração com o Balcão360 está **preparada, não ativa**: falta a instância, as rotas públicas e o contrato de API.
- O JSON-LD de unidades só aparece quando há unidades `status: "ativa"`. Hoje há apenas o nó `Organization`.
- `og:image` usa caminho relativo até existir domínio, e alguns validadores de redes sociais exigem URL absoluta.
- A experiência 3D renderiza continuamente enquanto visível. Em aparelhos sem GPU (renderização por software)
  isso pesa na CPU; nesses casos o pixel ratio cai sozinho e o limite é de 30 fps.
- As fontes vêm do Google Fonts, uma dependência externa citada na política de privacidade.
