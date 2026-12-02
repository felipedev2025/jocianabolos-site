/**
 * Configuração central do site da Jociana Bolos.
 *
 * Este é o ÚNICO arquivo que precisa ser editado para:
 *   - trocar canais de contato (WhatsApp, Instagram);
 *   - adicionar/ativar unidades;
 *   - ativar a integração com o Balcão360.
 *
 * REGRAS
 *   - Todo JavaScript entregue ao navegador é público: NUNCA coloque tokens,
 *     senhas ou chaves privadas aqui.
 *   - Só preencha dados comerciais confirmados pela Jociana Bolos.
 *     `null` significa "ainda não confirmado" e faz o site esconder o campo.
 *
 * Detalhes: README.md e docs/INTEGRACAO_BALCAO360.md
 */
import { CATEGORIAS, PRODUTOS, FOTOS_GALERIA } from "./dados/catalogo-local.js";

/* ------------------------------------------------------------------ */
/* Marca e canais oficiais                                             */
/* ------------------------------------------------------------------ */
export const MARCA = {
  nome: "Jociana Bolos",
  instagramUrl: "https://www.instagram.com/jocianabolos/",
  instagramUsuario: "@jocianabolos",
  // WhatsApp oficial informado pelo responsável em 02/12/2026: +55 (14) 4103-2571.
  // Com o número preenchido, todos os pedidos abrem wa.me direto na conversa,
  // com a mensagem montada pelo formulário (js/components/formulario-pedido.js).
  whatsappNumero: "551441032571",
  whatsappExibicao: "(14) 4103-2571",
  // Texto do perfil do WhatsApp Business ("Atendimento das 9 às 18"); dias não informados.
  atendimentoWhatsapp: "Atendimento pelo WhatsApp das 9h às 18h",
  // Link usado sem JavaScript e como reserva. (Antigo: https://bit.ly/jocianabolos)
  whatsappUrl: "https://wa.me/551441032571",
  // TODO(dominio): domínio institucional definitivo (ex.: "https://www.jocianabolos.com.br").
  // Usado em JSON-LD. NÃO usar jocianabolos.balcao360.online (é o ERP).
  siteUrl: null,
  exibirSeloBalcao360: true,
};

/* ------------------------------------------------------------------ */
/* Balcão360                                                           */
/* ------------------------------------------------------------------ */
export const BALCAO360 = {
  // Interruptor geral. Enquanto false, o site não chama nem linka o ERP
  // (exceto o selo discreto do rodapé, que aponta para balcao360.online).
  habilitado: false,

  // Instância exclusiva da cliente (ainda será provisionada).
  instanciaUrl: "https://jocianabolos.balcao360.online",
  produtoUrl: "https://balcao360.online",

  // Páginas PÚBLICAS para clientes. Só preencher com rotas confirmadas
  // pelo responsável técnico do Balcão360 e testadas no navegador.
  // Caminhos relativos à instância (ex.: "/cardapio") ou URL absoluta https
  // no mesmo host da instância.
  rotasPublicas: {
    cardapio: null, // TODO(balcao360): rota pública do cardápio digital
    pedidos: null, // TODO(balcao360): rota pública para iniciar pedidos
  },

  // API pública (somente leitura, sem credenciais). Desativada até existir
  // contrato oficial. NÃO inventar endpoints.
  api: {
    habilitada: false,
    baseUrl: null, // TODO(balcao360): ex.: "https://jocianabolos.balcao360.online/<prefixo-da-api>"
    endpoints: {
      catalogo: null, // TODO(balcao360): caminho que devolve categorias + produtos
      unidades: null, // TODO(balcao360): caminho que devolve unidades/horários
    },
    timeoutMs: 8000,
    // Parâmetro de query usado para filtrar o catálogo por unidade, se o
    // contrato prever. Ex.: "unidade". null = não enviar.
    parametroUnidade: null,
  },
};

/* ------------------------------------------------------------------ */
/* Unidades                                                            */
/* ------------------------------------------------------------------ */
/**
 * Cada unidade:
 *   id          identificador estável (slug), usado no seletor e no localStorage
 *   publicar    false = não aparece no site (rascunho)
 *   status      "ativa" | "em-breve" | "a-confirmar"
 *               - só "ativa" entra no seletor de unidade e no JSON-LD
 *               - "em-breve" nunca exibe data (só publicar com aval da cliente)
 *   nome, cidade, uf
 *   endereco    { logradouro, complemento, bairro, cep }
 *   mapaUrl     link do Google Maps (https)
 *   foto        { src, avif?, webp?, largura, altura, alt } ou null
 *   horarios    [{ dias: "Seg a Sex", horario: "9h às 18h" }] ou null
 *   atendimento { whatsappUrl, whatsappNumero, telefone }  (null = usa canal geral)
 *   modalidades ["retirada", "entrega", "encomenda"] ou null
 *   balcao360   { unidadeId, pedidoUrl }  (ids internos: NÃO inventar)
 */
export const UNIDADES = [
  {
    id: "humaita",
    publicar: true,
    status: "a-confirmar", // TODO(cliente): confirmar se é loja em funcionamento
    nome: "Rua Humaitá",
    // fonte: perfil do WhatsApp Business da marca ("Rua Humaitá, 1467 - Centro - Jaú")
    cidade: "Jaú",
    uf: "SP",
    endereco: { logradouro: "Rua Humaitá, 1467", complemento: null, bairro: "Centro", cep: null },
    mapaUrl: "https://www.google.com/maps/search/?api=1&query=Jociana+Bolos+Rua+Humait%C3%A1+1467",
    foto: null, // TODO(cliente): img/unidades/humaita.webp
    horarios: null, // TODO(cliente)
    // telefones da foto de perfil do WhatsApp Business da marca (vista em 02/12/2026)
    // WhatsApp Business da loja (o perfil mostra este endereço): pedidos com esta unidade vão para cá
    atendimento: { whatsappUrl: null, whatsappNumero: "551441032571", telefone: ["(14) 3622-5589", "(14) 3622-9648"] },
    modalidades: null,
    balcao360: { unidadeId: null, pedidoUrl: null },
  },
  {
    id: "major-prado",
    publicar: true,
    status: "a-confirmar", // TODO(cliente): confirmar se é loja em funcionamento
    nome: "Rua Major Prado",
    cidade: null, // TODO(cliente): confirmar cidade
    uf: null,
    endereco: { logradouro: "Rua Major Prado, 304", complemento: null, bairro: null, cep: null },
    mapaUrl: "https://www.google.com/maps/search/?api=1&query=Jociana+Bolos+Rua+Major+Prado+304",
    foto: null, // TODO(cliente): img/unidades/major-prado.webp
    horarios: null,
    // TODO(cliente): WhatsApp desta loja (só dígitos, ex.: "5514999999999"). Enquanto null, vai para o geral.
    atendimento: { whatsappUrl: null, whatsappNumero: null, telefone: null },
    modalidades: null,
    balcao360: { unidadeId: null, pedidoUrl: null },
  },
  {
    // Nova operação em expansão. Mantida como rascunho: não publicar
    // endereço, data ou funcionamento sem confirmação da cliente.
    id: "bauru-boulevard",
    publicar: false, // TODO(cliente): mudar para true quando autorizado
    status: "em-breve",
    nome: "Boulevard Shopping",
    cidade: "Bauru",
    uf: "SP",
    endereco: { logradouro: null, complemento: "Boulevard Shopping", bairro: null, cep: null },
    mapaUrl: null,
    foto: null,
    horarios: null,
    atendimento: { whatsappUrl: null, whatsappNumero: null, telefone: null },
    modalidades: null,
    balcao360: { unidadeId: null, pedidoUrl: null },
  },
];

/* ------------------------------------------------------------------ */
/* Catálogo                                                            */
/* ------------------------------------------------------------------ */
/**
 * Fonte do catálogo:
 *   "balcao360" -> busca na API (exige BALCAO360.habilitado e api.habilitada)
 *   "local"     -> usa CATALOGO_LOCAL abaixo (transitório; só itens confirmados)
 * Se a API falhar, o site mostra o estado institucional com WhatsApp.
 *
 * Modelo de produto (formato interno do site; a API é convertida para ele
 * em js/services/balcao360.js):
 *   { id, nome, descricao, categoriaId,
 *     imagem: { src, avif?, webp?, largura, altura, alt } | null,
 *     preco: número em centavos | null,
 *     precosPorUnidade: { [unidadeId]: centavos } | null,
 *     disponivel: true | false | null,
 *     unidades: [unidadeId] | null   (null = todas)
 *     pedidoUrl: string | null }
 */
export const CATALOGO = {
  fonte: "local",
  // Lista transitória em js/dados/catalogo-local.js (artes oficiais da marca).
  // Quando o Balcão360 estiver ativo, ESVAZIE essa lista para não duplicar cadastro.
  local: {
    categorias: CATEGORIAS,
    produtos: PRODUTOS,
  },
};

/* ------------------------------------------------------------------ */
/* Galeria institucional                                               */
/* ------------------------------------------------------------------ */
/** Fotos reais e autorizadas. Formato igual a `imagem` do produto. */
export const GALERIA = FOTOS_GALERIA;
