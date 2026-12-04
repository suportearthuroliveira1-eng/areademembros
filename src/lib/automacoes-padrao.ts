export type ChaveAutomacao =
  | "boas_vindas"
  | "parada_3"
  | "parada_7"
  | "parada_14"
  | "tarefa_aprovada"
  | "tarefa_ajuste"
  | "marco";

export const AUTOMACOES_PADRAO: {
  key: ChaveAutomacao;
  name: string;
  description: string;
  subject: string;
  body: string;
}[] = [
  {
    key: "boas_vindas",
    name: "Boas-vindas",
    description: "Sai quando a compra é aprovada ou quando você cria um acesso na mão. O botão já abre a área logada.",
    subject: "Seu acesso chegou, {{nome}}",
    body: "Oi, {{nome}}!\n\nSua compra foi confirmada e a sua área de membros do {{area}} já está liberada.\n\nÉ só tocar no botão aqui embaixo que você entra direto, sem senha.\n\nDas próximas vezes, basta digitar este e-mail ({{email}}) na tela de entrada.",
  },
  {
    key: "parada_3",
    name: "Parada há 3 dias",
    description: "Sai pra quem ficou 3 dias sem abrir a área.",
    subject: "{{nome}}, faltam {{falta}} pra terminar a aula {{aula}}",
    body: "Oi, {{nome}}!\n\nVocê parou na aula {{aula}}, faltam {{falta}}.\n\nSeparar uns minutinhos hoje já te coloca de volta no caminho. Você já fez {{progresso}} da jornada.",
  },
  {
    key: "parada_7",
    name: "Parada há 7 dias",
    description: "Sai pra quem ficou 7 dias sem abrir a área.",
    subject: "Sua aula {{aula}} está te esperando",
    body: "Oi, {{nome}}!\n\nFaz uma semana que você não aparece. Você parou na aula {{aula}}, faltam {{falta}}.\n\nNão precisa recomeçar nada: o botão abre exatamente no ponto onde você parou.",
  },
  {
    key: "parada_14",
    name: "Parada há 14 dias",
    description: "Sai pra quem ficou 14 dias sem abrir a área.",
    subject: "{{nome}}, bora retomar de onde você parou?",
    body: "Oi, {{nome}}!\n\nJá são duas semanas longe. Acontece, a vida aperta.\n\nVocê parou na aula {{aula}}, faltam {{falta}}, e já tem {{progresso}} do caminho feito. Uma aula hoje já muda o jogo.\n\nSe travou em alguma coisa, responde este e-mail que a gente te ajuda.",
  },
  {
    key: "tarefa_aprovada",
    name: "Tarefa aprovada",
    description: "Sai quando o time aprova uma tarefa.",
    subject: "Sua tarefa foi aprovada",
    body: "Oi, {{nome}}!\n\nA tarefa \"{{tarefa}}\" foi aprovada. {{comentario}}\n\nBora pra próxima?",
  },
  {
    key: "tarefa_ajuste",
    name: "Tarefa com pedido de ajuste",
    description: "Sai quando o time pede um ajuste numa tarefa.",
    subject: "Um ajuste rapidinho na sua tarefa",
    body: "Oi, {{nome}}!\n\nO time olhou a tarefa \"{{tarefa}}\" e pediu um ajuste:\n\n{{comentario}}\n\nÉ só abrir a tarefa, ajustar e enviar de novo.",
  },
  {
    key: "marco",
    name: "Marco atingido",
    description: "Sai quando a aluna conquista um selo.",
    subject: "Você conquistou: {{marco}}",
    body: "Oi, {{nome}}!\n\nVocê acabou de conquistar o selo \"{{marco}}\". {{descricao}}\n\nSeu selo já está no seu perfil, com um card pronto pra compartilhar no story.",
  },
];
