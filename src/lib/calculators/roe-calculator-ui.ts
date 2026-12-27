import {
  RESOURCE_TYPES, parseQuantity, mergeLosses, calculateLine,
  calculateCompensation, generateReport
} from "./roe-compensation";
import type { LossInput, Resource, Ruleset } from "./roe-compensation";

import { LOCALES, resolveLanguage } from "../i18n";
type Kind = LossInput["kind"];
const KINDS: Kind[] = [
  "hero", "captain", "guards", "specialists", "monsters", "siegeEngines",
  "mercenaries", "portals", "gold", "tar", "resources", "clanForts",
  "clanCapital", "otherClanBuildings"
];
const LABELS = {
  en: {
    hero:"Hero", captain:"Captain", guards:"Guards", specialists:"Specialists",
    monsters:"Monsters", siegeEngines:"Siege engines", mercenaries:"Mercenaries",
    portals:"Portals", gold:"Gold", tar:"Tar", resources:"Resources", clanForts:"Clan forts",
    clanCapital:"Clan capital", otherClanBuildings:"Other clan buildings",
    wood:"Wood", stone:"Stone", iron:"Iron", food:"Food", silver:"Silver"
  },
  es: {
    hero:"Héroe", captain:"Capitán", guards:"Guardias", specialists:"Especialistas",
    monsters:"Monstruos", siegeEngines:"Máquinas de asedio", mercenaries:"Mercenarios",
    portals:"Portales", gold:"Oro", tar:"Aceite", resources:"Recursos", clanForts:"Fuertes del clan",
    clanCapital:"Capital del clan", otherClanBuildings:"Otros edificios del clan",
    wood:"Madera", stone:"Piedra", iron:"Hierro", food:"Comida", silver:"Plata"
  },
  pt: {
    hero:"Herói", captain:"Capitão", guards:"Guardas", specialists:"Especialistas",
    monsters:"Monstros", siegeEngines:"Máquinas de cerco", mercenaries:"Mercenários",
    portals:"Portais", gold:"Ouro", tar:"Óleo", resources:"Recursos", clanForts:"Fortes do clã",
    clanCapital:"Capital do clã", otherClanBuildings:"Outros edifícios do clã",
    wood:"Madeira", stone:"Pedra", iron:"Ferro", food:"Comida", silver:"Prata"
  },
  fr: {
    hero:"Héros", captain:"Capitaine", guards:"Gardes", specialists:"Spécialistes",
    monsters:"Monstres", siegeEngines:"Engins de siège", mercenaries:"Mercenaires",
    portals:"Portails", gold:"Or", tar:"Huile", resources:"Ressources", clanForts:"Forts du clan",
    clanCapital:"Capitale du clan", otherClanBuildings:"Autres bâtiments du clan",
    wood:"Bois", stone:"Pierre", iron:"Fer", food:"Nourriture", silver:"Argent"
  }
} as const;
const TEXT = {
  en: {
    parties:"Players", optional:"(optional)", affected:"Affected player", responsible:"Responsible player",
    name:"Player name", losses:"Add a loss", editLoss:"Edit loss", kind:"Loss type", level:"Level",
    resource:"Resource", mode:"Compensation method", quantity:"Quantity lost",
    quantityHint:"Whole units, e.g. 250, 25K or 1.5M.", unit:"Unit compensation",
    subtotal:"Subtotal", add:"Add loss", save:"Save changes", cancel:"Cancel",
    invalidQuantity:"Enter a positive whole quantity using numbers or K, M, B.",
    invalidLevel:"Enter a positive whole level.", invalid:"Check the values. The amount may be too large.",
    list:"Recorded losses", empty:"No losses added yet.", edit:"Edit", remove:"Remove",
    silver:"silver", resources:"resources", resourceReturn:"Return in full",
    fortNote:"The published table does not specify how the 30M resources are allocated.",
    fortUnspecified:"Clan fort resources (allocation unspecified)",
    totals:"Compensation summary", silverComp:"Silver compensation", fee:"Court fee",
    includeFee:"Include court fee", feeHint:"Only when applicable under RoE 7.5.",
    total:"Total silver (compensation + fees)", returns:"Resources to return separately",
    report:"Report to share", reportHint:"The report is generated in English for the in-game chat.",
    reportEmpty:"Add at least one loss to generate a report.", characters:"characters", part:"Message", parts:"Messages",
    of:"of", copy:"Copy message", copied:"Copied to clipboard.",
    copyFailed:"Automatic copy failed. The text is selected; copy it manually.",
    reset:"Reset calculator", confirm:"Clear all losses, player names and the court fee option?",
    added:"Loss added.", saved:"Loss updated.", removed:"Loss removed.", cleared:"Calculator reset.",
    noReport:"No report is available. Check the entered data.", choose:"Select a resource",
    limitHelp:"Messages are split automatically within the chat limit.",
    noReturns:"No separate resource returns.", qty:"Qty.", at:"at", totalLabel:"Total",
    overflow:"The total is too large. Reduce the quantities."
  },
  es: {
    parties:"Jugadores", optional:"(opcional)", affected:"Jugador afectado", responsible:"Jugador responsable",
    name:"Nombre del jugador", losses:"Añadir pérdida", editLoss:"Editar pérdida", kind:"Tipo de pérdida", level:"Nivel",
    resource:"Recurso", mode:"Modalidad de compensación", quantity:"Cantidad perdida",
    quantityHint:"Unidades enteras, p. ej. 250, 25K o 1,5M.", unit:"Compensación unitaria",
    subtotal:"Subtotal", add:"Añadir pérdida", save:"Guardar cambios", cancel:"Cancelar",
    invalidQuantity:"Introduce una cantidad entera positiva con números o K, M, B.",
    invalidLevel:"Introduce un nivel entero positivo.", invalid:"Revisa los valores. El importe puede ser demasiado grande.",
    list:"Pérdidas registradas", empty:"Todavía no hay pérdidas añadidas.", edit:"Editar", remove:"Eliminar",
    silver:"plata", resources:"recursos", resourceReturn:"Devolución íntegra",
    fortNote:"La tabla publicada no especifica cómo se distribuyen los 30M de recursos.",
    fortUnspecified:"Recursos de fuertes (reparto sin especificar)",
    totals:"Resumen de compensación", silverComp:"Compensación en plata", fee:"Tasa judicial",
    includeFee:"Incluir tasa judicial", feeHint:"Solo cuando corresponda según la regla 7.5.",
    total:"Total plata (compensación + tasas)", returns:"Recursos a devolver por separado",
    report:"Informe para compartir", reportHint:"El informe se genera en inglés para el chat del juego.",
    reportEmpty:"Añade al menos una pérdida para generar el informe.", characters:"caracteres", part:"Mensaje", parts:"Mensajes",
    of:"de", copy:"Copiar mensaje", copied:"Copiado al portapapeles.",
    copyFailed:"No se pudo copiar automáticamente. El texto está seleccionado; cópialo manualmente.",
    reset:"Reiniciar calculadora", confirm:"¿Eliminar las pérdidas, los nombres y la opción de tasa judicial?",
    added:"Pérdida añadida.", saved:"Pérdida actualizada.", removed:"Pérdida eliminada.", cleared:"Calculadora reiniciada.",
    noReport:"No hay informe disponible. Revisa los datos.", choose:"Selecciona un recurso",
    limitHelp:"Los mensajes se dividen automáticamente según el límite del chat.",
    noReturns:"No hay recursos adicionales que devolver.", qty:"Cant.", at:"a", totalLabel:"Total",
    overflow:"El total es demasiado grande. Reduce las cantidades."
  },
  pt: {
    parties:"Jogadores", optional:"(opcional)", affected:"Jogador afetado", responsible:"Jogador responsável",
    name:"Nome do jogador", losses:"Adicionar perda", editLoss:"Editar perda", kind:"Tipo de perda", level:"Nível",
    resource:"Recurso", mode:"Modalidade de compensação", quantity:"Quantidade perdida",
    quantityHint:"Unidades inteiras, por exemplo, 250, 25K ou 1,5M.", unit:"Compensação unitária",
    subtotal:"Subtotal", add:"Adicionar perda", save:"Salvar alterações", cancel:"Cancelar",
    invalidQuantity:"Insira uma quantidade inteira positiva usando números ou K, M, B.",
    invalidLevel:"Insira um nível inteiro positivo.", invalid:"Verifique os valores. O valor pode ser grande demais.",
    list:"Perdas registradas", empty:"Nenhuma perda adicionada.", edit:"Editar", remove:"Remover",
    silver:"prata", resources:"recursos", resourceReturn:"Devolução integral",
    fortNote:"A tabela publicada não especifica como os 30M de recursos são distribuídos.",
    fortUnspecified:"Recursos de fortes (distribuição não especificada)",
    totals:"Resumo da compensação", silverComp:"Compensação em prata", fee:"Taxa judicial",
    includeFee:"Incluir taxa judicial", feeHint:"Somente quando aplicável de acordo com a regra 7.5.",
    total:"Total em prata (compensação + taxas)", returns:"Recursos a devolver separadamente",
    report:"Relatório para compartilhar", reportHint:"O relatório é gerado em inglês para o chat do jogo.",
    reportEmpty:"Adicione pelo menos uma perda para gerar um relatório.", characters:"caracteres", part:"Mensagem", parts:"Mensagens",
    of:"de", copy:"Copiar mensagem", copied:"Copiado para a área de transferência.",
    copyFailed:"Não foi possível copiar automaticamente. O texto foi selecionado; copie-o manualmente.",
    reset:"Reiniciar calculadora", confirm:"Limpar todas as perdas, os nomes dos jogadores e a opção de taxa judicial?",
    added:"Perda adicionada.", saved:"Perda atualizada.", removed:"Perda removida.", cleared:"Calculadora reiniciada.",
    noReport:"Nenhum relatório disponível. Verifique os dados.", choose:"Selecione um recurso",
    limitHelp:"As mensagens são divididas automaticamente de acordo com o limite do chat.",
    noReturns:"Não há recursos adicionais a devolver.", qty:"Qtd.", at:"a", totalLabel:"Total",
    overflow:"O total é grande demais. Reduza as quantidades."
  },
  fr: {
    parties:"Joueurs", optional:"(facultatif)", affected:"Joueur lésé", responsible:"Joueur responsable",
    name:"Nom du joueur", losses:"Ajouter une perte", editLoss:"Modifier une perte", kind:"Type de perte", level:"Niveau",
    resource:"Ressource", mode:"Mode de compensation", quantity:"Quantité perdue",
    quantityHint:"Unités entières, par ex. 250, 25K ou 1,5M.", unit:"Compensation unitaire",
    subtotal:"Sous-total", add:"Ajouter la perte", save:"Enregistrer les modifications", cancel:"Annuler",
    invalidQuantity:"Saisissez une quantité entière positive avec des chiffres ou K, M, B.",
    invalidLevel:"Saisissez un niveau entier positif.", invalid:"Vérifiez les valeurs. Le montant est peut-être trop élevé.",
    list:"Pertes enregistrées", empty:"Aucune perte ajoutée.", edit:"Modifier", remove:"Supprimer",
    silver:"argent", resources:"ressources", resourceReturn:"Restitution intégrale",
    fortNote:"Le tableau publié ne précise pas comment les 30M de ressources sont répartis.",
    fortUnspecified:"Ressources des forts (répartition non précisée)",
    totals:"Récapitulatif des compensations", silverComp:"Compensation en argent", fee:"Frais de justice",
    includeFee:"Inclure les frais de justice", feeHint:"Uniquement lorsque la règle 7.5 s’applique.",
    total:"Total en argent (compensation + frais)", returns:"Ressources à restituer séparément",
    report:"Rapport à partager", reportHint:"Le rapport est généré en anglais pour le chat du jeu.",
    reportEmpty:"Ajoutez au moins une perte pour générer un rapport.", characters:"caractères", part:"Message", parts:"Messages",
    of:"sur", copy:"Copier le message", copied:"Copié dans le presse-papiers.",
    copyFailed:"La copie automatique a échoué. Le texte est sélectionné ; copiez-le manuellement.",
    reset:"Réinitialiser le calculateur", confirm:"Effacer toutes les pertes, les noms des joueurs et l’option des frais de justice ?",
    added:"Perte ajoutée.", saved:"Perte modifiée.", removed:"Perte supprimée.", cleared:"Calculateur réinitialisé.",
    noReport:"Aucun rapport disponible. Vérifiez les données saisies.", choose:"Sélectionnez une ressource",
    limitHelp:"Les messages sont automatiquement fractionnés selon la limite du chat.",
    noReturns:"Aucune ressource supplémentaire à restituer.", qty:"Qté", at:"à", totalLabel:"Total",
    overflow:"Le total est trop élevé. Réduisez les quantités."
  }
} as const;

export function mountRoeCalculator(root: HTMLElement, rules: Ruleset): void {
  if (root.dataset.mounted === "true") return;
  root.dataset.mounted = "true";
  const lang = resolveLanguage(root.dataset.lang);
  const t = TEXT[lang], labels = LABELS[lang];
  const format = new Intl.NumberFormat(LOCALES[lang].intl,
    { maximumFractionDigits: 0, useGrouping: "always" });
  const n = (value: number) => format.format(value);
  let losses: LossInput[] = [];
  let editing: number | null = null;
  let copyGeneration = 0;
  // All strings interpolated into this template come from static dictionaries/rules.
  // Player-entered data are written only through value/textContent.
  root.innerHTML = `
    <section class="roe-card roe-players" aria-label="${t.parties}">
      <h2>${t.parties} <span class="roe-muted">${t.optional}</span></h2>
      <div class="roe-fields">
        <label>${t.affected}<input data-field="affected" maxlength="100" placeholder="${t.name}" autocomplete="off"></label>
        <label>${t.responsible}<input data-field="responsible" maxlength="100" placeholder="${t.name}" autocomplete="off"></label>
      </div>
    </section>
    <form class="roe-card" data-el="form" novalidate>
      <h2 data-el="form-title">${t.losses}</h2>
      <label>${t.kind}<select data-field="kind"></select></label>
      <div class="roe-fields">
        <label data-wrap="level-input" hidden>${t.level}<input data-field="level-input" type="number" inputmode="numeric" min="1" step="1" value="1"></label>
        <label data-wrap="level-select" hidden>${t.level}<select data-field="level-select"></select></label>
        <label data-wrap="resource" hidden>${t.resource}<select data-field="resource"></select></label>
        <label data-wrap="mode" hidden>${t.mode}<select data-field="mode"></select></label>
        <label>${t.quantity}<input data-field="quantity" type="text" inputmode="text" maxlength="128" value="1" autocomplete="off"><small>${t.quantityHint}</small></label>
      </div>
      <p class="roe-notice" data-el="fort-note" hidden>${t.fortNote}</p>
      <div class="roe-preview">
        <div><small>${t.unit}</small><strong data-el="unit">—</strong></div>
        <div><small>${t.subtotal}</small><strong data-el="subtotal">—</strong></div>
      </div>
      <p class="roe-error" data-el="form-error" role="alert" hidden></p>
      <div class="roe-actions">
        <button class="roe-primary" type="submit" data-el="submit">${t.add}</button>
        <button type="button" class="roe-secondary" data-el="cancel" hidden>${t.cancel}</button>
      </div>
    </form>
    <section class="roe-card" aria-label="${t.list}">
      <h2>${t.list} <span class="roe-count" data-el="count">0</span></h2>
      <p class="roe-muted" data-el="empty">${t.empty}</p>
      <ul class="roe-list" data-el="list"></ul>
    </section>
    <section class="roe-card roe-summary" aria-label="${t.totals}">
      <h2>${t.totals}</h2>
      <label class="roe-check"><input type="checkbox" data-field="fee"> <span>${t.includeFee} (${rules.settings.courtFee.percent}%)<small>${t.feeHint}</small></span></label>
      <dl class="roe-totals">
        <div><dt>${t.silverComp}</dt><dd data-el="silver">0</dd></div>
        <div data-el="fee-row" hidden><dt>${t.fee}</dt><dd data-el="fee">0</dd></div>
        <div class="roe-grand"><dt>${t.total}</dt><dd data-el="total">0</dd></div>
      </dl>
      <h3>${t.returns}</h3>
      <p class="roe-muted" data-el="no-returns">${t.noReturns}</p>
      <dl class="roe-totals" data-el="returns"></dl>
      <p class="roe-error" data-el="total-error" role="alert" hidden></p>
    </section>
    <section class="roe-card" aria-label="${t.report}">
      <h2>${t.report}</h2>
      <p class="roe-muted">${t.reportHint} ${t.limitHelp}</p>
      <p data-el="report-empty" class="roe-muted">${t.reportEmpty}</p>
      <p class="roe-muted" data-el="report-count" hidden></p>
      <div data-el="messages" class="roe-messages"></div>
      <button type="button" class="roe-secondary roe-reset" data-el="reset">${t.reset}</button>
    </section>
    <p class="roe-live" data-el="status" role="status" aria-live="polite"></p>
  `;

  const el = <T extends HTMLElement = HTMLElement>(key: string) =>
    root.querySelector<T>('[data-el="' + key + '"]')!;
  const field = <T extends HTMLInputElement | HTMLSelectElement = HTMLInputElement>(key: string) =>
    root.querySelector<T>('[data-field="' + key + '"]')!;
  const wrap = (key: string) => root.querySelector<HTMLElement>('[data-wrap="' + key + '"]')!;
  const kindInput = field<HTMLSelectElement>("kind");
  const levelInput = field("level-input"), levelSelect = field<HTMLSelectElement>("level-select");
  const resourceInput = field<HTMLSelectElement>("resource");
  const modeInput = field<HTMLSelectElement>("mode");
  const quantityInput = field("quantity"), feeInput = field("fee");
  feeInput.checked = rules.settings.courtFee.enabledByDefault;
  function setOptions(select: HTMLSelectElement, values: readonly string[], label: (id: string) => string) {
    select.replaceChildren(...values.map(id => new Option(label(id), id)));
  }
  setOptions(kindInput, KINDS, id => labels[id as Kind]);
  setOptions(resourceInput, ["", ...RESOURCE_TYPES], id => id ? labels[id as Resource] : t.choose);
  setOptions(modeInput, ["silver", "resources"], id => {
    const value = rules.rates.clanForts.publishedOptions[id as "silver" | "resources"].amountPerUnit;
    return n(value) + " " + (id === "silver" ? t.silver : t.resources);
  });

  function showError(key: string, message = "") {
    el(key).hidden = !message;
    el(key).textContent = message;
  }
  function status(message: string) { el("status").textContent = message; }
  function syncFields() {
    const kind = kindInput.value as Kind;
    const character = kind === "hero" || kind === "captain";
    const troop = kind === "guards" || kind === "specialists" || kind === "monsters";
    wrap("level-input").hidden = !character;
    wrap("level-select").hidden = !troop;
    wrap("resource").hidden = kind !== "resources";
    wrap("mode").hidden = kind !== "clanForts";
    if (troop) setOptions(levelSelect, Object.keys(rules.rates[kind].silverPerUnitByLevel), x => x);
    el("fort-note").hidden = kind !== "clanForts" || modeInput.value !== "resources";
  }
  function readLoss(): LossInput {
    const kind = kindInput.value as Kind;
    let quantity: number;
    try {
      quantity = parseQuantity(quantityInput.value, rules.settings.quantityMultipliers);
      if (quantity < 1) throw Error();
    } catch { throw Error(t.invalidQuantity); }
    if (kind === "hero" || kind === "captain") {
      const level = Number(levelInput.value);
      if (!Number.isSafeInteger(level) || level < 1) throw Error(t.invalidLevel);
      return { kind, level, quantity };
    }
    if (kind === "guards" || kind === "specialists" || kind === "monsters") {
      return { kind, level: Number(levelSelect.value), quantity };
    }
    if (kind === "resources") {
      if (!RESOURCE_TYPES.includes(resourceInput.value as Resource)) throw Error(t.choose);
      return { kind, resource: resourceInput.value as Resource, quantity };
    }
    if (kind === "clanForts") return { kind, mode: modeInput.value as "silver" | "resources", quantity };
    return { kind, quantity };
  }
  function unitLabel(destination: string, loss: LossInput) {
    if (destination === "fortResources") return t.resources;
    if (loss.kind === "resources") return labels[loss.resource];
    return t.silver;
  }
  function preview() {
    el("fort-note").hidden = kindInput.value !== "clanForts" || modeInput.value !== "resources";
    try {
      const loss = readLoss(), line = calculateLine(loss, rules);
      const unit = unitLabel(line.destination, loss);
      el("unit").textContent = n(line.unitAmount) + " " + unit;
      el("subtotal").textContent = n(line.amount) + " " + unit;
      showError("form-error");
      return true;
    } catch {
      el("unit").textContent = "—";
      el("subtotal").textContent = "—";
      return false;
    }
  }
  function clearEdit() {
    editing = null;
    el("form-title").textContent = t.losses;
    el("submit").textContent = t.add;
    el("cancel").hidden = true;
    el<HTMLFormElement>("form").reset();
    syncFields(); preview(); showError("form-error");
  }
  function loadEdit(index: number) {
    const item = losses[index];
    editing = index;
    kindInput.value = item.kind;
    syncFields();
    if ("level" in item) {
      levelInput.value = String(item.level);
      levelSelect.value = String(item.level);
    }
    if (item.kind === "resources") resourceInput.value = item.resource;
    if (item.kind === "clanForts") modeInput.value = item.mode;
    quantityInput.value = String(item.quantity);
    el("form-title").textContent = t.editLoss;
    el("submit").textContent = t.save;
    el("cancel").hidden = false;
    preview();
    quantityInput.focus();
  }
  function desc(loss: LossInput): string {
    let v: string = labels[loss.kind];
    if ("level" in loss) v += " L" + loss.level;
    if (loss.kind === "resources") v = labels[loss.resource] + " · " + t.resourceReturn;
    if (loss.kind === "clanForts") v += " · " + (loss.mode === "silver" ? t.silver : t.resources);
    return v;
  }
  function appendTotal(container: HTMLElement, label: string, value: string) {
    const row = document.createElement("div");
    const dt = document.createElement("dt"), dd = document.createElement("dd");
    dt.textContent = label; dd.textContent = value; row.append(dt, dd); container.append(row);
  }
  function renderList() {
    const list = el("list"); list.replaceChildren();
    el("count").textContent = String(losses.length);
    el("empty").hidden = losses.length > 0;
    losses.forEach((loss, index) => {
      const line = calculateLine(loss, rules);
      const item = document.createElement("li"), details = document.createElement("div");
      const title = document.createElement("strong"), subtitle = document.createElement("small");
      title.textContent = desc(loss);
      subtitle.textContent = t.qty + " " + n(loss.quantity) + " " + t.at + " " + n(line.unitAmount);
      details.append(title, subtitle);
      const amount = document.createElement("strong");
      amount.className = "roe-line-amount";
      amount.textContent = n(line.amount) + " " + unitLabel(line.destination, loss);
      const actions = document.createElement("div"); actions.className = "roe-row-actions";
      for (const [label, handler] of [
        [t.edit, () => loadEdit(index)],
        [t.remove, () => {
          losses = losses.filter((_, i) => i !== index);
          clearEdit(); render(); status(t.removed);
        }]
      ] as const) {
        const button = document.createElement("button");
        button.type = "button"; button.className = "roe-secondary";
        button.textContent = label; button.setAttribute("aria-label", label + " " + desc(loss));
        button.addEventListener("click", handler); actions.append(button);
      }
      item.append(details, amount, actions); list.append(item);
    });
  }
  async function copyMessage(area: HTMLTextAreaElement, feedback: HTMLElement, generation: number) {
    try {
      if (!navigator.clipboard?.writeText) throw Error();
      await navigator.clipboard.writeText(area.value);
      if (generation === copyGeneration) feedback.textContent = t.copied;
    } catch {
      if (generation !== copyGeneration) return;
      area.focus(); area.select(); area.setSelectionRange(0, area.value.length);
      feedback.textContent = t.copyFailed;
    }
  }
  function renderTotals() {
    const messages = el("messages"); messages.replaceChildren(); copyGeneration++;
    el("report-count").hidden = true;
    el("report-empty").hidden = losses.length > 0;
    el("report-empty").textContent = t.reportEmpty;
    showError("total-error");
    try {
      const result = calculateCompensation(losses, rules, feeInput.checked);
      el("silver").textContent = n(result.silverCompensation);
      el("fee").textContent = n(result.courtFee);
      el("fee-row").hidden = !result.courtFeeEnabled;
      el("total").textContent = n(result.silverWithCourtFee);
      const returns = el("returns"); returns.replaceChildren();
      for (const resource of RESOURCE_TYPES) {
        if (result.resourcesToReturn[resource] > 0) {
          appendTotal(returns, labels[resource], n(result.resourcesToReturn[resource]));
        }
      }
      if (result.fortResources.amount > 0) {
        appendTotal(returns, t.fortUnspecified, n(result.fortResources.amount));
      }
      el("no-returns").hidden = returns.children.length > 0;
      if (!losses.length) return;
      const report = generateReport(result, rules, {
        affectedPlayer: field("affected").value, responsiblePlayer: field("responsible").value
      });
      el("report-count").hidden = false;
      el("report-count").textContent = n(report.characterCount) + " " + t.characters +
        " · " + report.messages.length + " " + (report.messages.length === 1 ? t.part : t.parts).toLowerCase();
      report.messages.forEach((text, index) => {
        const block = document.createElement("div"); block.className = "roe-message";
        const head = document.createElement("div"); head.className = "roe-message-head";
        const title = document.createElement("strong");
        title.textContent = t.part + " " + (index + 1) + " " + t.of + " " + report.messages.length;
        const count = document.createElement("small");
        count.textContent = text.length + " / " + report.limit + " " + t.characters;
        head.append(title, count);
        const area = document.createElement("textarea");
        area.readOnly = true; area.value = text; area.rows = Math.min(12, Math.max(5, text.split("\n").length));
        area.setAttribute("aria-label", title.textContent);
        const button = document.createElement("button"); button.type = "button";
        button.className = "roe-primary"; button.textContent = t.copy;
        const feedback = document.createElement("p"); feedback.className = "roe-copy-feedback";
        feedback.setAttribute("role", "status");
        const generation = copyGeneration;
        button.addEventListener("click", () => { void copyMessage(area, feedback, generation); });
        block.append(head, area, button, feedback); messages.append(block);
      });
    } catch {
      showError("total-error", t.overflow);
      el("report-empty").hidden = false; el("report-empty").textContent = t.noReport;
      el("silver").textContent = "—"; el("fee").textContent = "—"; el("total").textContent = "—";
      el("returns").replaceChildren(); el("no-returns").hidden = true;
    }
  }
  function render() { renderList(); renderTotals(); }

  kindInput.addEventListener("change", () => { syncFields(); preview(); });
  el<HTMLFormElement>("form").addEventListener("input", event => {
    if (event.target !== kindInput) preview();
  });
  el<HTMLFormElement>("form").addEventListener("submit", event => {
    event.preventDefault();
    let loss: LossInput;
    try { loss = readLoss(); }
    catch (error) { showError("form-error", error instanceof Error ? error.message : t.invalid); return; }
    try {
      calculateLine(loss, rules);
      const next = [...losses];
      if (editing === null) next.push(loss); else next[editing] = loss;
      const merged = mergeLosses(next);
      calculateCompensation(merged, rules, feeInput.checked);
      const wasEditing = editing !== null;
      losses = merged; clearEdit(); render(); status(wasEditing ? t.saved : t.added);
      kindInput.focus();
    } catch { showError("form-error", t.invalid); }
  });
  el("cancel").addEventListener("click", clearEdit);
  feeInput.addEventListener("change", renderTotals);
  field("affected").addEventListener("input", renderTotals);
  field("responsible").addEventListener("input", renderTotals);
  el("reset").addEventListener("click", () => {
    if ((losses.length || field("affected").value || field("responsible").value ||
         feeInput.checked || editing !== null) && !window.confirm(t.confirm)) return;
    losses = []; field("affected").value = ""; field("responsible").value = "";
    feeInput.checked = rules.settings.courtFee.enabledByDefault;
    clearEdit(); render(); status(t.cleared); kindInput.focus();
  });
  syncFields(); preview(); render();
}
