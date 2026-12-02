/**
 * Galeria de fotografias reais (GALERIA em js/config.js).
 * Sem fotos configuradas, a seção permanece oculta — nada de imagens genéricas.
 */
import { GALERIA } from "../config.js";
import { el, imagemResponsiva } from "../lib/util.js";

export function iniciarGaleria() {
  const sec = document.getElementById("galeria");
  if (!sec) return;
  const itens = GALERIA.map((foto) => imagemResponsiva(foto)).filter(Boolean);
  if (!itens.length) {
    sec.hidden = true;
    return;
  }
  sec.querySelector(".galeria-grade").replaceChildren(...itens.map((p) => el("li", { "data-com-foto": "" }, p)));
  sec.hidden = false;
}
