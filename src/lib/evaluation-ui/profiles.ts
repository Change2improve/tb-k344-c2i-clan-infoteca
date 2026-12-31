import type { Language } from './helpers.ts';
import { localizedPath } from '../i18n.ts';

const cryptLabels = {
  en:{ crypts:'Crypts Guide', types:'Crypt types and rewards', preparation:'Preparation and Carter', efficiency:'Exploration efficiency', clan:'Clan contribution and planning', intro:'Practise what you learned in the Crypts Guide.', simulation:'Self-assessment', simulationDesc:'Answer randomly selected questions and review the explanations at the end.', format:'8 questions, 2 from each topic. No time limit or pass threshold. You can consult the guide.', refs:'Reference guide (opens in a new tab)' },
  es:{ crypts:'Guía de criptas', types:'Tipos de criptas y recompensas', preparation:'Preparación y Carter', efficiency:'Eficiencia de exploración', clan:'Contribución al clan y planificación', intro:'Practica lo aprendido en la guía de criptas.', simulation:'Autoevaluación', simulationDesc:'Responde a preguntas aleatorias y revisa las explicaciones al finalizar.', format:'8 preguntas, 2 de cada tema. Sin límite de tiempo ni umbral de aprobado. Puedes consultar la guía.', refs:'Guía de consulta (se abre en otra pestaña)' },
  pt:{ crypts:'Guia de criptas', types:'Tipos de criptas e recompensas', preparation:'Preparação e Carter', efficiency:'Eficiência de exploração', clan:'Contribuição ao clã e planejamento', intro:'Pratique o que aprendeu no guia de criptas.', simulation:'Autoavaliação', simulationDesc:'Responda a perguntas aleatórias e revise as explicações ao final.', format:'8 perguntas, 2 de cada tema. Sem limite de tempo nem nota mínima. Você pode consultar o guia.', refs:'Guia de consulta (abre em outra aba)' },
  fr:{ crypts:'Guide des cryptes', types:'Types de cryptes et récompenses', preparation:'Préparation et Carter', efficiency:'Efficacité d’exploration', clan:'Contribution au clan et planification', intro:'Entraînez-vous à partir du guide des cryptes.', simulation:'Autoévaluation', simulationDesc:'Répondez à des questions aléatoires et consultez les explications à la fin.', format:'8 questions, 2 par thème. Sans limite de temps ni seuil de réussite. Vous pouvez consulter le guide.', refs:'Guide de référence (nouvel onglet)' },
} satisfies Record<Language, Record<string,string>>;
export const cryptTopics = ['types','preparation','efficiency','clan'] as const;
export function cryptReferenceUrl(base:string,lang:Language,document:string,section?:string):string {
  if(document!=='crypts') throw Error('Unknown reference.');
  if(section && !(cryptTopics as readonly string[]).includes(section)) throw Error('Unknown section.');
  return localizedPath(base,lang,'guides/crypts') + (section?'#crypt-'+section:'');
}
export const cryptProfile = {
  modes:['study','simulation'],
  topics:cryptTopics,
  documents:['crypts'],
  labels:cryptLabels,
  referenceUrl:cryptReferenceUrl,
  showPass:false
};
