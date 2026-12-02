/**
 * Unidades: listagem, seleção e persistência da unidade escolhida.
 * Fonte: UNIDADES em js/config.js (futuramente mesclada com o Balcão360).
 */
import { UNIDADES } from "../config.js";
import { el, urlSegura, armazenamento, imagemResponsiva } from "../lib/util.js";

const CHAVE = "jb:unidade"; // guarda SÓ o id da unidade, nenhum dado pessoal
export const EVENTO_UNIDADE = "jb:unidade";

export const unidadesPublicadas = () => UNIDADES.filter((u) => u.publicar === true);
/** Só unidades confirmadas como ativas podem ser escolhidas para pedido. */
export const unidadesSelecionaveis = () => unidadesPublicadas().filter((u) => u.status === "ativa");
export const unidadePorId = (id) => UNIDADES.find((u) => u.id === id) || null;

export function unidadeSelecionada() {
  const opcoes = unidadesSelecionaveis();
  if (opcoes.length === 1) return opcoes[0];
  const id = armazenamento.ler(CHAVE);
  return opcoes.find((u) => u.id === id) || null;
}

export function selecionarUnidade(id) {
  const u = unidadesSelecionaveis().find((x) => x.id === id) || null;
  armazenamento.gravar(CHAVE, u ? u.id : null);
  document.dispatchEvent(new CustomEvent(EVENTO_UNIDADE, { detail: { unidade: u } }));
  return u;
}

export function enderecoTexto(u) {
  const e = u.endereco || {};
  const linha1 = [e.logradouro, e.complemento].filter(Boolean).join(" · ");
  const local = [e.bairro, [u.cidade, u.uf].filter(Boolean).join("/")].filter(Boolean).join(" · ");
  return { linha1, local, cep: e.cep || null };
}

const ROTULO_STATUS = { "em-breve": "Em breve" };
const ROTULO_MODALIDADE = { retirada: "Retirada", entrega: "Entrega", encomenda: "Encomendas" };

/**
 * Renderiza os cards de unidade. `acaoPedido(u)` devolve { href, rotulo }
 * (vem de pedidos.js) para não acoplar os módulos.
 */
export function renderUnidades(container, { acaoPedido } = {}) {
  const lista = unidadesPublicadas();
  if (!container || !lista.length) return; // mantém o HTML estático
  const itens = lista.map((u) => {
    const { linha1, local, cep } = enderecoTexto(u);
    const mapa = urlSegura(u.mapaUrl);
    const foto = imagemResponsiva(u.foto, { classe: "unidade-foto" });
    const acao = u.status === "ativa" && acaoPedido ? acaoPedido(u) : null;
    const tels = [u.atendimento?.telefone].flat().filter((t) => typeof t === "string" && t.trim());
    return el(
      "li",
      { class: "unidade", "data-com-foto": foto ? "" : null, "data-unidade": u.id },
      foto,
      el(
        "div",
        { class: "unidade-corpo" },
        ROTULO_STATUS[u.status] ? el("p", { class: "selo", text: ROTULO_STATUS[u.status] }) : null,
        el("h3", { text: u.nome }),
        linha1 ? el("p", { class: "unidade-endereco", text: linha1 }) : null,
        local ? el("p", { class: "unidade-local", text: local }) : null,
        cep ? el("p", { class: "unidade-local", text: `CEP ${cep}` }) : null,
        Array.isArray(u.horarios) && u.horarios.length
          ? el(
              "dl",
              { class: "horarios" },
              u.horarios.flatMap((h) => [el("dt", { text: h.dias }), el("dd", { text: h.horario })])
            )
          : null,
        Array.isArray(u.modalidades) && u.modalidades.length
          ? el("p", { class: "unidade-local", text: u.modalidades.map((m) => ROTULO_MODALIDADE[m] || m).join(" · ") })
          : null,
        el(
          "p",
          { class: "unidade-acoes" },
          mapa ? el("a", { href: mapa, target: "_blank", rel: "noopener", class: "link-seta" }, "Abrir no mapa", el("span", { class: "sr-only", text: ` (${u.nome}, abre em nova aba)` })) : null,
          tels.map((t) => el("a", { href: `tel:+55${t.replace(/\D/g, "")}`, class: "link-seta" }, `Ligar ${t}`)),
          acao ? el("a", { href: acao.href, target: "_blank", rel: "noopener", class: "botao botao-pequeno" }, acao.rotulo) : null
        )
      )
    );
  });
  container.replaceChildren(...itens);
}

/** Seletor de unidade: só aparece com 2+ unidades ativas. */
export function renderSeletor(container) {
  if (!container) return;
  const opcoes = unidadesSelecionaveis();
  if (opcoes.length < 2) {
    container.hidden = true;
    return;
  }
  const atual = unidadeSelecionada();
  const select = el(
    "select",
    { id: "seletor-unidade", name: "unidade" },
    el("option", { value: "", text: "Escolha a unidade" }),
    opcoes.map((u) => {
      const cidade = [u.cidade, u.uf].filter(Boolean).join("/");
      return el("option", { value: u.id, selected: atual?.id === u.id, text: cidade ? `${u.nome} — ${cidade}` : u.nome });
    })
  );
  select.addEventListener("change", () => selecionarUnidade(select.value));
  container.replaceChildren(el("label", { for: "seletor-unidade", text: "Unidade para o pedido" }), select);
  container.hidden = false;
}
