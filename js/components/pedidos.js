/**
 * Jornada de pedidos: decide para onde cada botão "pedir" leva.
 *
 * Prioridade (do mais específico ao fallback):
 *   1. link público do produto no Balcão360
 *   2. link público de pedidos da unidade no Balcão360
 *   3. link público geral de pedidos do Balcão360
 *   4. WhatsApp da unidade
 *   5. WhatsApp oficial (https://bit.ly/jocianabolos)  <- sempre funciona
 *
 * O site NÃO processa pagamento, não guarda carrinho e não calcula frete:
 * isso é responsabilidade do Balcão360 / atendimento.
 */
import { MARCA } from "../config.js";
import { urlSegura } from "../lib/util.js";
import { integracaoAtiva, urlPublica, linkPedidos, linkCardapio } from "../services/balcao360.js";
import { unidadeSelecionada, EVENTO_UNIDADE } from "./unidades.js";
import { abrirPedido } from "./formulario-pedido.js";

const WHATS_HOSTS = ["bit.ly", "wa.me", "api.whatsapp.com", "whatsapp.com"];

function linkWhatsapp(numero, url, mensagem) {
  const n = typeof numero === "string" ? numero.replace(/\D/g, "") : "";
  if (n.length >= 12 && n.length <= 13) {
    return `https://wa.me/${n}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ""}`;
  }
  return urlSegura(url, { hosts: WHATS_HOSTS });
}

function mensagem({ unidade, produto }) {
  const partes = ["Olá! Vim pelo site e gostaria de fazer um pedido"];
  if (produto?.nome) partes.push(`: ${produto.nome}`);
  if (unidade?.nome) partes.push(` (unidade ${unidade.nome})`);
  return partes.join("") + ".";
}

/** Retorna { href, rotulo, tipo } — nunca null (o WhatsApp oficial é o piso). */
export function canalPedido({ unidade = unidadeSelecionada(), produto = null } = {}) {
  if (integracaoAtiva()) {
    const href = urlPublica(produto?.pedidoUrl) || urlPublica(unidade?.balcao360?.pedidoUrl) || linkPedidos();
    if (href) return { href, rotulo: "Pedir online", tipo: "balcao360" };
  }
  const msg = mensagem({ unidade, produto });
  const daUnidade = unidade && linkWhatsapp(unidade.atendimento?.whatsappNumero, unidade.atendimento?.whatsappUrl, msg);
  const href = daUnidade || linkWhatsapp(MARCA.whatsappNumero, MARCA.whatsappUrl, msg) || "https://bit.ly/jocianabolos";
  return { href, rotulo: "Pedir pelo WhatsApp", tipo: "whatsapp" };
}

/**
 * Atualiza todos os links estáticos marcados com [data-pedido].
 * O HTML já nasce apontando para o WhatsApp oficial (funciona sem JS).
 * data-pedido="rotulo" também troca o texto do botão.
 */
export function aplicarCanais() {
  const canal = canalPedido();
  document.querySelectorAll("a[data-pedido]").forEach((a) => {
    a.href = canal.href;
    a.dataset.canal = canal.tipo;
    if (a.dataset.pedido === "rotulo") {
      const alvo = a.querySelector("[data-rotulo]") || a;
      alvo.textContent = canal.tipo === "balcao360" ? "Fazer pedido online" : "Fazer pedido pelo WhatsApp";
    }
  });
  // botões extras que só existem com Balcão360 ativo
  document.querySelectorAll("a[data-balcao360]").forEach((a) => {
    const href = a.dataset.balcao360 === "cardapio" ? linkCardapio() : linkPedidos();
    a.hidden = !href;
    if (href) a.href = href;
  });
}

export function iniciarPedidos() {
  aplicarCanais();
  // botões gerais "Fazer pedido": com WhatsApp, abrem o formulário de pedido
  document.addEventListener("click", (e) => {
    const a = e.target instanceof Element ? e.target.closest("a[data-pedido]") : null;
    if (!a || a.dataset.canal !== "whatsapp" || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (abrirPedido()) e.preventDefault();
  });
  document.addEventListener(EVENTO_UNIDADE, aplicarCanais);
}
