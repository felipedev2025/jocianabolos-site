/**
 * Camada de integração com o Balcão360.
 *
 * Responsabilidades:
 *   - montar URLs públicas (cardápio/pedidos) a partir da configuração,
 *     recusando rotas administrativas e hosts diferentes da instância;
 *   - consultar a API pública (quando existir contrato) com timeout;
 *   - converter a resposta para o modelo interno do site, validando cada campo.
 *
 * Estado atual: a API está DESATIVADA em js/config.js e nenhum endpoint
 * real foi confirmado. Nada aqui inventa rotas: tudo vem da configuração.
 * Ver docs/INTEGRACAO_BALCAO360.md.
 */
import { BALCAO360 } from "../config.js";
import { urlSegura } from "../lib/util.js";

export class ErroIntegracao extends Error {
  constructor(motivo, detalhe) {
    super(`Balcão360: ${motivo}`);
    this.motivo = motivo; // "desativada" | "timeout" | "rede" | "http" | "formato"
    this.detalhe = detalhe;
  }
}

function hostInstancia() {
  try {
    return new URL(BALCAO360.instanciaUrl).hostname;
  } catch {
    return null;
  }
}

/** Integração (links públicos) ligada? */
export function integracaoAtiva() {
  return BALCAO360.habilitado === true && !!hostInstancia();
}

/** API ligada e com o endpoint pedido configurado? */
export function apiDisponivel(endpoint) {
  const api = BALCAO360.api || {};
  return integracaoAtiva() && api.habilitada === true && !!api.baseUrl && !!api.endpoints?.[endpoint];
}

/**
 * Resolve uma rota pública da instância. Aceita caminho relativo ou URL
 * absoluta no MESMO host da instância. Rotas administrativas são recusadas.
 */
export function urlPublica(rotaOuUrl) {
  if (!integracaoAtiva() || !rotaOuUrl) return null;
  const host = hostInstancia();
  return urlSegura(rotaOuUrl, { base: BALCAO360.instanciaUrl, hosts: [host], bloquearAdmin: true, permitirRelativa: true });
}

export const linkCardapio = () => urlPublica(BALCAO360.rotasPublicas?.cardapio);
export const linkPedidos = () => urlPublica(BALCAO360.rotasPublicas?.pedidos);

/** GET JSON com timeout. Sem cookies, sem credenciais. */
async function getJson(endpoint, params = {}) {
  if (!apiDisponivel(endpoint)) throw new ErroIntegracao("desativada");
  const { baseUrl, endpoints, timeoutMs = 8000 } = BALCAO360.api;
  const base = urlSegura(baseUrl, { hosts: [hostInstancia()] });
  if (!base) throw new ErroIntegracao("formato", "baseUrl inválida ou fora da instância");
  const url = new URL(endpoints[endpoint].replace(/^\/+/, ""), base.endsWith("/") ? base : base + "/");
  if (url.hostname !== hostInstancia()) throw new ErroIntegracao("formato", "endpoint fora da instância");
  for (const [k, v] of Object.entries(params)) if (k && v != null) url.searchParams.set(k, v);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let resp;
  try {
    resp = await fetch(url, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      headers: { Accept: "application/json" },
      signal: ctrl.signal,
    });
  } catch (e) {
    throw new ErroIntegracao(e?.name === "AbortError" ? "timeout" : "rede", e);
  } finally {
    clearTimeout(timer);
  }
  if (!resp.ok) throw new ErroIntegracao("http", resp.status);
  const tipo = resp.headers.get("content-type") || "";
  if (!tipo.includes("json")) throw new ErroIntegracao("formato", tipo);
  try {
    return await resp.json();
  } catch (e) {
    throw new ErroIntegracao("formato", e);
  }
}

/* ---------------- validação / adaptação ---------------- */

const str = (v, max = 400) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const id = (v) => (typeof v === "string" || typeof v === "number" ? String(v).slice(0, 80) : null);
const centavos = (v) => (Number.isInteger(v) && v >= 0 && v < 10_000_000 ? v : null);
const bool = (v) => (typeof v === "boolean" ? v : null);

function imagem(v) {
  if (!v || typeof v !== "object") return null;
  const src = urlSegura(v.src) ? v.src : null; // imagens remotas: só https
  if (!src) return null;
  return {
    src,
    avif: urlSegura(v.avif) ? v.avif : null,
    webp: urlSegura(v.webp) ? v.webp : null,
    largura: Number.isInteger(v.largura) ? v.largura : null,
    altura: Number.isInteger(v.altura) ? v.altura : null,
    alt: str(v.alt, 200) || "",
  };
}

/**
 * Converte o payload do catálogo no modelo interno.
 *
 * TODO(balcao360): o formato abaixo é o CONTRATO PROPOSTO pelo site
 * (docs/INTEGRACAO_BALCAO360.md, seção "Contratos"). Ajustar os nomes de
 * campo assim que o contrato oficial existir. Itens inválidos são descartados.
 */
export function adaptarCatalogo(payload) {
  if (!payload || typeof payload !== "object") throw new ErroIntegracao("formato", "payload vazio");
  const cats = Array.isArray(payload.categorias) ? payload.categorias : null;
  const prods = Array.isArray(payload.produtos) ? payload.produtos : null;
  if (!cats || !prods) throw new ErroIntegracao("formato", "esperado {categorias[], produtos[]}");

  const categorias = cats
    .map((c) => ({ id: id(c?.id), nome: str(c?.nome, 80), ordem: Number.isFinite(c?.ordem) ? c.ordem : 0 }))
    .filter((c) => c.id && c.nome)
    .sort((a, b) => a.ordem - b.ordem);

  const produtos = prods
    .map((p) => {
      const porUnidade = {};
      if (p?.precosPorUnidade && typeof p.precosPorUnidade === "object") {
        for (const [u, v] of Object.entries(p.precosPorUnidade)) if (centavos(v) !== null) porUnidade[String(u)] = v;
      }
      return {
        id: id(p?.id),
        nome: str(p?.nome, 120),
        descricao: str(p?.descricao, 600),
        categoriaId: id(p?.categoriaId),
        imagem: imagem(p?.imagem),
        preco: centavos(p?.preco),
        precosPorUnidade: Object.keys(porUnidade).length ? porUnidade : null,
        disponivel: bool(p?.disponivel),
        unidades: Array.isArray(p?.unidades) ? p.unidades.map(id).filter(Boolean) : null,
        pedidoUrl: urlPublica(p?.pedidoUrl),
      };
    })
    .filter((p) => p.id && p.nome);

  return { categorias, produtos };
}

/** Busca o catálogo (opcionalmente filtrado por unidade do Balcão360). */
export async function buscarCatalogo({ unidadeBalcaoId = null } = {}) {
  const param = BALCAO360.api?.parametroUnidade;
  const payload = await getJson("catalogo", param && unidadeBalcaoId ? { [param]: unidadeBalcaoId } : {});
  return adaptarCatalogo(payload);
}

/**
 * Unidades vindas do ERP: preparado, ainda não consumido pela interface.
 * TODO(balcao360): definir contrato e mesclar com UNIDADES (config) por balcao360.unidadeId.
 */
export async function buscarUnidades() {
  const payload = await getJson("unidades");
  if (!Array.isArray(payload?.unidades)) throw new ErroIntegracao("formato", "esperado {unidades[]}");
  return payload.unidades;
}
