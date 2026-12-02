/**
 * Utilitários sem dependências: criação segura de DOM, validação de URL,
 * formatação e armazenamento local tolerante a falhas.
 * Dados externos SEMPRE entram via textContent/atributos — nunca innerHTML.
 */

/**
 * Cria um elemento. `filhos` pode conter nós ou strings (viram texto).
 * Atributos com valor null/undefined/false são ignorados.
 */
export function el(tag, attrs = {}, ...filhos) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const f of filhos.flat()) {
    if (f === null || f === undefined || f === false) continue;
    node.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return node;
}

const ROTAS_PROIBIDAS = /^\/(admin|login|logout|painel|dashboard|auth|conta|wp-admin|api\/admin|gestao|backoffice)(\/|$)/i;

/**
 * Valida uma URL para uso em href/src.
 *  - só https (ou relativa, se `permitirRelativa`)
 *  - `hosts`: lista de hosts permitidos (opcional)
 *  - `bloquearAdmin`: recusa caminhos administrativos/autenticação
 * Retorna a URL normalizada ou null.
 */
export function urlSegura(valor, { hosts = null, permitirRelativa = false, bloquearAdmin = false, base = location.href } = {}) {
  if (typeof valor !== "string" || !valor.trim()) return null;
  let u;
  try {
    u = new URL(valor.trim(), base);
  } catch {
    return null;
  }
  const relativa = !/^[a-z][a-z0-9+.-]*:/i.test(valor.trim());
  if (relativa) {
    if (!permitirRelativa || u.origin !== new URL(base).origin) return null;
  } else if (u.protocol !== "https:") {
    return null;
  }
  if (u.username || u.password) return null;
  if (hosts && !relativa && !hosts.includes(u.hostname)) return null;
  if (bloquearAdmin && ROTAS_PROIBIDAS.test(u.pathname)) return null;
  return u.href;
}

/** Caminho local de imagem (relativo ao site). */
export function caminhoImagem(valor) {
  if (typeof valor !== "string" || !valor) return null;
  if (/^https:\/\//i.test(valor)) return urlSegura(valor);
  // relativo, sem subir diretórios nem esquemas
  if (/^[a-z][a-z0-9+.-]*:/i.test(valor) || valor.includes("..")) return null;
  return valor.replace(/^\/+/, "");
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
/** Centavos (inteiro) -> "R$ 12,90". Valores inválidos -> null. */
export function formatarPreco(centavos) {
  if (typeof centavos !== "number" || !Number.isFinite(centavos) || centavos < 0) return null;
  return brl.format(centavos / 100);
}

/** Normaliza texto para busca: minúsculas, sem acentos. */
export function normalizar(txt) {
  return String(txt ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** localStorage que nunca lança (modo privado, bloqueio de cookies...). */
export const armazenamento = {
  ler(chave) {
    try {
      return localStorage.getItem(chave);
    } catch {
      return null;
    }
  },
  gravar(chave, valor) {
    try {
      if (valor === null) localStorage.removeItem(chave);
      else localStorage.setItem(chave, valor);
    } catch {
      /* sem persistência: segue a sessão normalmente */
    }
  },
};

/** <picture> com AVIF/WebP opcionais, dimensões explícitas e lazy loading. */
export function imagemResponsiva(img, { classe = "", eager = false } = {}) {
  if (!img) return null;
  const src = caminhoImagem(img.src);
  if (!src) return null;
  const largura = Number(img.largura) || null;
  const altura = Number(img.altura) || null;
  const pic = el("picture", { class: classe });
  const avif = caminhoImagem(img.avif);
  const webp = caminhoImagem(img.webp);
  if (avif) pic.append(el("source", { type: "image/avif", srcset: avif }));
  if (webp) pic.append(el("source", { type: "image/webp", srcset: webp }));
  const tag = el("img", {
    src,
    alt: typeof img.alt === "string" ? img.alt : "",
    width: largura,
    height: altura,
    loading: eager ? "eager" : "lazy",
    decoding: "async",
  });
  // imagem ausente: na galeria some o item; nos cards vira um placeholder do mesmo tamanho
  tag.addEventListener("error", () => {
    const itemGaleria = pic.closest(".galeria-grade > li");
    if (itemGaleria) return itemGaleria.remove();
    pic.closest("[data-com-foto]")?.removeAttribute("data-com-foto");
    pic.replaceWith(el("div", { class: `${classe} foto-ausente`, "aria-hidden": "true" }));
  });
  pic.append(tag);
  return pic;
}
