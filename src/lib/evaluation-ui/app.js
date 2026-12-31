import { startSession, answerQuestion, finishSession, getSessionView, getResult } from '../evaluation/index.ts';
import { studyConfig, referenceUrl, certificationReport } from './helpers.ts';
import { translations } from './i18n.ts';

export function mountEvaluation(root, { banks, config, base, profile = {} }) {
  const modes = profile.modes ?? ['study','simulation','certification'];
  const topics = profile.topics ?? ['roe','ukp'];
  const documents = profile.documents ?? ['roe','ukp'];
  const urlFor = profile.referenceUrl ?? referenceUrl;
  if (root.dataset.mounted) return;
  root.dataset.mounted = 'true';
  let lang = root.dataset.lang in translations ? root.dataset.lang : 'en';
  let mode = 'study', topic = 'all', count = 5, name = '', session = null, index = 0;
  let drafts = {};
  const uid = 'evaluation-' + (root.id || Math.random().toString(36).slice(2));
  const t = key => profile.labels?.[lang]?.[key] ?? translations[lang][key] ?? key;
  const bank = () => banks[lang];
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function button(label, fn, cls = '', disabled = false) {
    const b = el('button', label, cls);
    b.type = 'button'; b.disabled = disabled;
    b.addEventListener('click', fn);
    return b;
  }
  function field(label, control, hint) {
    const wrapper = el('label', undefined, 'ev-field');
    wrapper.append(el('span', label), control);
    if (hint) wrapper.append(el('small', hint));
    return wrapper;
  }
  function select(options, value, fn) {
    const s = el('select');
    for (const [v, label] of options) {
      const o = el('option', label); o.value = v; s.append(o);
    }
    s.value = String(value); s.addEventListener('change', () => fn(s.value));
    return s;
  }
  function focusHeading() {
    root.querySelector('[data-focus-heading]')?.focus();
  }
  function heading(label, level = 'h2') {
    const h = el(level, label); h.tabIndex = -1; h.dataset.focusHeading = ''; return h;
  }
  function reference(document, section) {
    const a = el('a', t(document) + (section ? ' § ' + (profile.labels ? t(section) : section) : ''));
    a.href = urlFor(base, lang, document, section);
    a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  }
  function references() {
    const div = el('div', undefined, 'ev-refs');
    div.append(el('small', t('refs')), ...documents.map(doc => reference(doc)));
    return div;
  }
  function reset() { session = null; drafts = {}; index = 0; render(); focusHeading(); }
  function navigate(i) { index = i; render(); focusHeading(); }
  function feedback(q, container, review = false) {
    if (!q.feedback) return;
    const f = q.feedback;
    const block = el('div', undefined, 'ev-feedback ' + (f.correct ? 'ev-good' : 'ev-bad'));
    block.append(el('strong', t(q.selectedOptionId === null ? 'unanswered' : f.correct ? 'correct' : 'incorrect')));
    if (review || !f.correct) block.append(el('p', t('yourAnswer') + ': ' +
      (q.options.find(o => o.id === q.selectedOptionId)?.text ?? t('noAnswer'))));
    block.append(el('p', t('correctAnswer') + ': ' + q.options.find(o => o.id === f.correctOptionId).text),
      el('p', f.explanation));
    const ref = el('p'); ref.append(t('reference') + ': ', reference(f.source.document, f.source.section)); block.append(ref);
    if (!review) block.append(el('small', t('locked')));
    container.append(block);
  }
  function renderSetup(panel) {
    panel.append(heading(t('intro')));
    const modes = el('fieldset', undefined, 'ev-modes');
    modes.append(el('legend', t('chooseMode')));
    for (const m of modes) {
      const label = el('label', undefined, 'ev-mode' + (mode === m ? ' ev-selected' : ''));
      const input = el('input'); input.type = 'radio'; input.name = uid + '-mode'; input.checked = m === mode;
      input.addEventListener('change', () => { mode = m; render(); root.querySelector('[data-mode="' + m + '"]')?.focus(); });
      input.dataset.mode = m;
      const body = el('span'); body.append(el('strong', t(m)), el('small', t(m + 'Desc')));
      label.append(input, body); modes.append(label);
    }
    panel.append(modes);
    const form = el('form');
    if (mode === 'study') {
      const fields = el('div', undefined, 'ev-fields');
      const available = bank().questions.filter(q => topic === 'all' || topic === q.topic).length;
      const options = [5, 10, 15].filter(n => n < available).map(n => [String(n), String(n)]);
      options.push([String(available), t('chooseCount') + ' (' + available + ')']);
      if (!options.some(o => Number(o[0]) === count)) count = Number(options[0][0]);
      fields.append(field(t('topic'), select([['all', t('all')], ...topics.map(topic => [topic, t(topic)])], topic, v => {
        topic = v; count = 5; render(); root.querySelector('[data-topic]')?.focus();
      })), field(t('count'), select(options, count, v => { count = Number(v); })));
      fields.querySelector('select').dataset.topic = '';
      form.append(fields);
    } else {
      form.append(el('p', t('format'), 'ev-info'));
    }
    if (mode === 'certification') {
      const input = el('input'); input.type = 'text'; input.required = true; input.maxLength = 120; input.value = name;
      input.setAttribute('autocomplete','off'); input.addEventListener('input', () => { name = input.value; });
      form.append(field(t('name'), input, t('nameHint')), el('p', t('reportNotice'), 'ev-info'));
    }
    const error = el('p', '', 'ev-error'); error.setAttribute('role','alert');
    const start = el('button', t('start'), 'ev-primary'); start.type = 'submit';
    form.append(start, error);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (mode === 'certification' && !name.trim()) { error.textContent = t('missingName'); return; }
      try {
        session = startSession(bank(), mode === 'study' ? studyConfig(config, bank(), topic, count) : config,
          mode, mode === 'certification' ? { participantName: name } : {});
        index = 0; drafts = {}; render(); focusHeading();
      } catch (e) { error.textContent = t('error'); console.error(e); }
    });
    panel.append(form, references());
  }
  function renderActive(panel, view) {
    const q = view.questions[index];
    const top = el('div', undefined, 'ev-question-top');
    top.append(el('strong', t(view.mode)), el('span', t('answered') + ': ' + view.answeredCount + '/' + view.totalQuestions));
    const progress = el('progress'); progress.max = view.totalQuestions; progress.value = view.answeredCount;
    progress.setAttribute('aria-label', t('answered'));
    panel.append(top, progress);
    const nav = el('nav', undefined, 'ev-question-nav'); nav.setAttribute('aria-label', t('progress'));
    view.questions.forEach((item, i) => {
      const b = button(String(i+1), () => navigate(i), item.selectedOptionId !== null ? 'ev-done' : '');
      b.setAttribute('aria-label', t('goTo') + ' ' + (i+1) + ' — ' +
        t(item.selectedOptionId !== null ? 'answered' : 'unanswered'));
      if (i === index) b.setAttribute('aria-current', 'step');
      nav.append(b);
    });
    panel.append(nav, heading(t('question') + ' ' + (index + 1) + '/' + view.totalQuestions),
      el('div', t(q.topic), 'ev-topic'), el('p', q.prompt, 'ev-prompt'));
    const options = el('fieldset', undefined, 'ev-options');
    const legend = el('legend', q.prompt, 'ev-sr'); options.append(legend);
    const selected = q.selectedOptionId ?? drafts[q.id] ?? null;
    q.options.forEach((o, i) => {
      const label = el('label', undefined, 'ev-option');
      const input = el('input'); input.type = 'radio'; input.name = uid + '-answer'; input.value = o.id;
      input.checked = selected === o.id; input.disabled = !!q.feedback;
      if (q.feedback && o.id === q.feedback.correctOptionId) label.classList.add('ev-good');
      else if (q.feedback && o.id === q.selectedOptionId) label.classList.add('ev-bad');
      input.addEventListener('change', () => {
        if (view.mode === 'study') { drafts[q.id] = o.id; return; }
        session = answerQuestion(session, q.id, o.id); render();
        [...root.querySelectorAll('.ev-options input')].find(n => n.value === o.id)?.focus();
      });
      label.append(input, el('span', String.fromCharCode(65+i) + '. ' + o.text)); options.append(label);
    });
    panel.append(options);
    if (view.mode === 'study' && !q.feedback) {
      const message = el('p','','ev-error'); message.setAttribute('role','alert');
      panel.append(button(t('check'), () => {
        const chosen = drafts[q.id];
        if (!chosen) { message.textContent = t('select'); return; }
        session = answerQuestion(session, q.id, chosen); delete drafts[q.id]; render();
        const feedback = root.querySelector('.ev-feedback'); feedback?.setAttribute('tabindex','-1'); feedback?.focus();
      }, 'ev-primary'), message);
    } else if (view.mode !== 'study') {
      panel.append(button(t('clear'), () => {
        session = answerQuestion(session, q.id, null); render(); root.querySelector('.ev-options input')?.focus();
      }, '', q.selectedOptionId === null));
    }
    feedback(q, panel);
    const actions = el('div', undefined, 'ev-actions');
    actions.append(button(t('previous'), () => navigate(index-1), '', index===0),
      button(t('next'), () => navigate(index+1), '', index===view.totalQuestions-1),
      button(t('finish'), () => {
        if (view.answeredCount < view.totalQuestions && !window.confirm(t('finishConfirm'))) return;
        session = finishSession(session); render(); focusHeading();
      }, 'ev-primary'));
    panel.append(actions);
    if (view.allowReferenceMaterial) panel.append(references());
    panel.append(button(t('abandon'), () => { if (window.confirm(t('abandonConfirm'))) reset(); }, 'ev-quiet'));
  }
  function renderResults(panel, view) {
    const result = getResult(session, bank());
    panel.append(heading(result.mode === 'study' ? t('studyResult') : t('results')));
    if (result.participantName) panel.append(el('p', result.participantName, 'ev-player'));
    const summary = el('div', undefined, 'ev-summary');
    const score = el('div', undefined, 'ev-score');
    score.append(el('small',t('score')), el('strong', result.correct + '/' + result.total),
      el('span', new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:1}).format(result.percentage/100)));
    if (profile.showPass !== false && result.passed !== null) score.append(el('strong', t(result.passed ? 'passed':'failed'),result.passed?'ev-pass':'ev-fail'));
    summary.append(score);
    const stats = el('dl', undefined, 'ev-stats');
    for (const k of ['correct','incorrect','unanswered']) stats.append(el('dt', t(k)),el('dd',String(result[k])));
    const secs = Math.floor(result.durationMs / 1000);
    stats.append(el('dt',t('duration')),el('dd',Math.floor(secs/60)+' '+t('minutes')+' '+secs%60+' '+t('seconds')));
    summary.append(stats); panel.append(summary, el('h3', t('topics')));
    for (const item of result.topics) {
      const row = el('div', undefined, 'ev-topic-score');
      row.append(el('span',t(item.topic)), el('strong',item.correct+'/'+item.total));
      const p=el('progress'); p.max=item.total; p.value=item.correct; p.setAttribute('aria-label',t(item.topic)); row.append(p); panel.append(row);
    }
    if (result.mode === 'certification') {
      panel.append(el('p',t('reportNotice'),'ev-info'));
      const area = el('textarea'); area.readOnly=true; area.rows=9; area.value=certificationReport(result);
      const status = el('p'); status.setAttribute('role','status');
      panel.append(field(t('report'),area),button(t('copy'),async()=>{
        try { await navigator.clipboard.writeText(area.value); status.textContent=t('copied'); }
        catch { area.focus(); area.select(); status.textContent=t('copyFailed'); }
      },'ev-primary'),status);
    }
    panel.append(el('h3',t('review')));
    view.questions.forEach((q,i)=>{
      const detail=el('details',undefined,'ev-review');
      detail.append(el('summary', (i+1)+'. '+t(q.selectedOptionId===null?'unanswered':q.feedback.correct?'correct':'incorrect')+' — '+q.prompt));
      feedback(q,detail,true); panel.append(detail);
    });
    panel.append(button(t('newAttempt'),reset,'ev-primary'));
  }
  function render() {
    root.replaceChildren();
    root.lang = lang === 'pt' ? 'pt-BR' : lang;
    const head = el('div',undefined,'ev-header');
    const langSelect = select([['en','English'],['es','Español'],['pt','Português'],['fr','Français']],lang,v=>{
      lang=v; render(); root.querySelector('[data-language]')?.focus();
    }); langSelect.dataset.language='';
    head.append(field(t('language'),langSelect)); root.append(head);
    const panel=el('div',undefined,'ev-panel'); root.append(panel);
    try {
      if (!session) renderSetup(panel);
      else {
        const view=getSessionView(session,bank());
        if (view.status === 'expired') { session=finishSession(session); render(); return; }
        if (view.status === 'completed') renderResults(panel,view); else renderActive(panel,view);
      }
    } catch (e) { panel.replaceChildren(el('p',t('error'),'ev-error'),button(t('newAttempt'),reset)); console.error(e); }
    root.append(el('p',t('note'),'ev-note'));
  }
  render();
}
