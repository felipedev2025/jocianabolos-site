/**
 * Cardápio digital: busca, filtro por categoria, disponibilidade e preço
 * por unidade. Só exibe dados vindos de fonte confirmada (Balcão360 ou
 * lista local transitória). Sem catálogo -> estado institucional + WhatsApp.
 *
 * Não existe carrinho: cada produto leva ao canal de pedido (pedidos.js).
 */
import { CATALOGO } from "../config.js";
import { el, formatarPreco, normalizar, imagemResponsiva } from "../lib/util.js";
import { apiDisponivel, buscarCatalogo, adaptarCatalogo } from "../services/balcao360.js";
import { canalPedido } from "./pedidos.js";
import { abrirPedido } from "./formulario-pedido.js";
import { unidadeSelecionada, EVENTO_UNIDADE } from "./unidades.js";

const estado = {
  status: "carregando", // carregando | pronto | vazio | erro
  categorias: [],
  produtos: [],
  busca: "",
  categoria: null,
  soDisponiveis: false,
};

let raiz, statusEl, grade, barra, vitrine;

/** Carrega o catálogo da fonte configurada. Nunca lança. */
async function carregar() {
  if (CATALOGO.fonte === "balcao360" && apiDisponivel("catalogo")) {
    estado.status = "carregando";
    render();
    try {
      const u = unidadeSelecionada();
      const dados = await buscarCatalogo({ unidadeBalcaoId: u?.balcao360?.unidadeId || null });
      Object.assign(estado, dados, { status: dados.produtos.length ? "pronto" : "vazio" });
    } catch (e) {
      console.warn(e?.message || e);
      Object.assign(estado, { categorias: [], produtos: [], status: "erro" });
    }
  } else {
    let dados = { categorias: [], produtos: [] };
    try {
      dados = adaptarLocal(CATALOGO.local);
    } catch (e) {
      console.warn("Catálogo local inválido:", e?.message || e);
    }
    Object.assign(estado, dados, { status: dados.produtos.length ? "pronto" : "vazio" });
  }
  render();
}

/** A lista local passa pela mesma validação do ERP (imagens locais aceitas). */
function adaptarLocal(local) {
  const out = adaptarCatalogo({ categorias: local?.categorias || [], produtos: local?.produtos || [] });
  // adaptarCatalogo só aceita imagem https; para a lista local, permitir caminho relativo
  const porId = new Map((local?.produtos || []).map((p) => [String(p.id), p]));
  out.produtos.forEach((p) => {
    if (!p.imagem && porId.get(p.id)?.imagem) p.imagem = porId.get(p.id).imagem;
  });
  return out;
}

/* ---------------- regras de exibição ---------------- */

function precoPara(produto, unidade) {
  const porUnidade = produto.precosPorUnidade;
  if (unidade && porUnidade) {
    const v = porUnidade[unidade.balcao360?.unidadeId] ?? porUnidade[unidade.id];
    if (v != null) return formatarPreco(v);
  }
  if (porUnidade && produto.preco == null) return unidade ? null : "Preço varia por unidade";
  return formatarPreco(produto.preco);
}

/** true | false | null (desconhecido) + motivo da indisponibilidade */
function disponibilidade(produto, unidade) {
  if (produto.disponivel === false) return { ok: false, motivo: "Indisponível no momento" };
  if (unidade && Array.isArray(produto.unidades)) {
    const ids = [unidade.id, unidade.balcao360?.unidadeId].filter((x) => x != null).map(String);
    if (!produto.unidades.some((x) => ids.includes(x))) return { ok: false, motivo: "Indisponível nesta unidade" };
  }
  return { ok: produto.disponivel, motivo: null };
}

function filtrados() {
  const q = normalizar(estado.busca);
  const u = unidadeSelecionada();
  return estado.produtos.filter((p) => {
    if (estado.categoria && p.categoriaId !== estado.categoria) return false;
    if (estado.soDisponiveis && disponibilidade(p, u).ok === false) return false;
    if (q && !normalizar(`${p.nome} ${p.descricao || ""}`).includes(q)) return false;
    return true;
  });
}

/* ---------------- renderização ---------------- */

function cardProduto(p) {
  const u = unidadeSelecionada();
  const disp = disponibilidade(p, u);
  const preco = precoPara(p, u);
  const canal = canalPedido({ unidade: u, produto: p });
  const cat = estado.categorias.find((c) => c.id === p.categoriaId);
  const foto = imagemResponsiva(p.imagem ? { ...p.imagem, alt: p.imagem.alt || p.nome } : null, { classe: "produto-foto" });
  return el(
    "li",
    { class: `produto${disp.ok === false ? " indisponivel" : ""}`, "data-com-foto": foto ? "" : null },
    foto || el("div", { class: "produto-foto produto-sem-foto", "aria-hidden": "true" }),
    el(
      "div",
      { class: "produto-corpo" },
      cat ? el("p", { class: "produto-cat", text: cat.nome }) : null,
      el("h3", { text: p.nome }),
      p.descricao ? el("p", { class: "produto-desc", text: p.descricao }) : null,
      el(
        "div",
        { class: "produto-rodape" },
        preco ? el("p", { class: "produto-preco", text: preco }) : null,
        disp.ok === false ? el("p", { class: "selo selo-alerta", text: disp.motivo }) : null,
        el(
          "a",
          {
            class: "botao botao-pequeno",
            href: canal.href,
            target: "_blank",
            rel: "noopener",
            // WhatsApp: abre o formulário com o bolo já escolhido
            onclick: (e) => {
              if (canal.tipo === "whatsapp" && abrirPedido({ produto: p, categoria: cat?.nome || null })) e.preventDefault();
            },
          },
          disp.ok === false ? "Consultar" : "Pedir",
          el("span", { class: "sr-only", text: `${canal.tipo === "whatsapp" ? " pelo WhatsApp" : ""}: ${p.nome}` })
        )
      )
    )
  );
}

function renderBarra() {
  if (estado.status !== "pronto") {
    barra.hidden = true;
    return;
  }
  barra.hidden = false;
  // o filtro "só disponíveis" só faz sentido se algum produto estiver marcado como indisponível
  barra.querySelector(".alternar").hidden = !estado.produtos.some((p) => p.disponivel === false);
  const chips = barra.querySelector(".chips");
  const todas = [{ id: null, nome: "Todos" }, ...estado.categorias.filter((c) => estado.produtos.some((p) => p.categoriaId === c.id))];
  chips.replaceChildren(
    ...todas.map((c) =>
      el("button", {
        type: "button",
        class: "chip",
        "aria-pressed": String(estado.categoria === c.id),
        text: c.nome,
        onclick: () => {
          estado.categoria = c.id;
          render();
        },
      })
    )
  );
  chips.hidden = todas.length < 3; // só "Todos" + 1 categoria não precisa de filtro
}

function renderVitrine() {
  if (!vitrine) return;
  const cats = estado.categorias.filter((c) => estado.produtos.some((p) => p.categoriaId === c.id));
  const ocasioes = document.getElementById("ocasioes");
  if (estado.status !== "pronto" || !cats.length) {
    vitrine.hidden = true;
    if (ocasioes) ocasioes.hidden = false;
    return;
  }
  vitrine.hidden = false;
  if (ocasioes) ocasioes.hidden = true;
  vitrine.replaceChildren(
    ...cats.map((c) => {
      const daCategoria = estado.produtos.filter((p) => p.categoriaId === c.id);
      const n = daCategoria.length;
      const capa = daCategoria.find((p) => p.imagem)?.imagem;
      const foto = capa ? imagemResponsiva({ ...capa, alt: "" }, { classe: "categoria-foto" }) : null;
      return el(
        "li",
        {},
        el(
          "a",
          {
            href: "#cardapio",
            class: `categoria${foto ? " com-foto" : ""}`,
            onclick: () => {
              estado.categoria = c.id;
              render();
            },
          },
          foto,
          el("span", { class: "categoria-nome", text: c.nome }),
          el("span", { class: "categoria-qtd", text: `${n} ${n === 1 ? "opção" : "opções"}` })
        )
      );
    })
  );
}

function render() {
  if (!raiz) return;
  raiz.dataset.estado = estado.status;
  renderBarra();
  renderVitrine();
  const vazio = raiz.querySelector(".catalogo-vazio");

  if (estado.status === "carregando") {
    vazio.hidden = true;
    statusEl.textContent = "Carregando cardápio…";
    grade.setAttribute("aria-busy", "true");
    grade.replaceChildren(...Array.from({ length: 3 }, () => el("li", { class: "produto esqueleto", "aria-hidden": "true" })));
    return;
  }
  grade.removeAttribute("aria-busy");

  if (estado.status !== "pronto") {
    // vazio ou erro: mensagem institucional (sem expor detalhes técnicos)
    grade.replaceChildren();
    vazio.hidden = false;
    vazio.querySelector("[data-msg]").textContent =
      estado.status === "erro"
        ? "Não conseguimos carregar o cardápio agora. Nosso atendimento continua funcionando normalmente pelo WhatsApp."
        : "Sabores, tamanhos e valores são combinados diretamente com a nossa equipe. Chame no WhatsApp e conte o que você está comemorando.";
    statusEl.textContent = "";
    return;
  }

  vazio.hidden = true;
  const lista = filtrados();
  statusEl.textContent = `${lista.length} ${lista.length === 1 ? "produto encontrado" : "produtos encontrados"}`;
  grade.replaceChildren(
    ...(lista.length
      ? lista.map(cardProduto)
      : [el("li", { class: "catalogo-nada" }, "Nenhum produto encontrado com esses filtros.")])
  );
}

export function iniciarCatalogo() {
  raiz = document.getElementById("catalogo");
  if (!raiz) return;
  statusEl = raiz.querySelector(".catalogo-status");
  grade = raiz.querySelector(".catalogo-grade");
  barra = raiz.querySelector(".catalogo-barra");
  vitrine = document.getElementById("vitrine-categorias");

  const busca = barra.querySelector("input[type=search]");
  let t;
  busca.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(() => {
      estado.busca = busca.value;
      render();
    }, 150);
  });
  barra.querySelector("input[type=checkbox]").addEventListener("change", (e) => {
    estado.soDisponiveis = e.target.checked;
    render();
  });
  document.addEventListener(EVENTO_UNIDADE, () => {
    // com API por unidade, recarrega; senão só re-renderiza preços/disponibilidade
    if (CATALOGO.fonte === "balcao360" && apiDisponivel("catalogo")) carregar();
    else render();
  });
  return carregar();
}
