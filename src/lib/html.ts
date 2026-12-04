import sanitizeHtml from "sanitize-html";

/**
 * Limpa o HTML que vem do editor do admin antes de gravar.
 * Só sobra o básico de texto; links sempre abrem em nova aba com rel seguro.
 */
export function limparHtml(html: string): string {
  const limpo = sanitizeHtml(html ?? "", {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "h2", "h3", "ul", "ol", "li", "blockquote", "a"],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesAppliedToAttributes: ["href"],
    allowProtocolRelative: false,
    transformTags: {
      div: "p",
      h1: "h2",
      h4: "h3",
      a: (_tag, attribs) => ({
        tagName: "a",
        attribs: { href: attribs.href ?? "", target: "_blank", rel: "noopener noreferrer" },
      }),
    },
    exclusiveFilter: (frame) => frame.tag === "a" && !frame.attribs.href,
  });
  // editor vazio costuma mandar <p><br></p>
  return limpo.replace(/^(\s*<p>(\s|<br\s*\/?>)*<\/p>\s*)+$/i, "").trim();
}
