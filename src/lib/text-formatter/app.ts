import { countText, formatText } from './formatter.ts';
import { labels } from './i18n.ts';
import { resolveLanguage } from '../i18n.ts';

export function mountTextFormatter(root: HTMLElement) {
  if(root.dataset.mounted) return;
  root.dataset.mounted='true';
  const t=labels[resolveLanguage(root.dataset.lang)];
  const find=<T extends HTMLElement>(key:string)=>root.querySelector<T>('[data-tf="'+key+'"]')!;
  const source=find<HTMLTextAreaElement>('source'), limit=find<HTMLInputElement>('limit'),
    normalize=find<HTMLInputElement>('normalize'), number=find<HTMLInputElement>('number'),
    output=find('output'), error=find('error'), status=find('status'),
    normalized=find<HTMLTextAreaElement>('normalized'), details=find<HTMLDetailsElement>('details'),
    copyAll=find<HTMLButtonElement>('copy-all');
  const changes=find('changes'), warnings=find('warnings'), caution=find('caution');
  const formatNumber=(n:number)=>new Intl.NumberFormat(root.dataset.lang).format(n);
  function node<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string,cls?:string) {
    const e=document.createElement(tag); if(text!==undefined)e.textContent=text; if(cls)e.className=cls; return e;
  }
  function displayCharacter(c:string) {
    if(c==='')return '('+t.removed+')';
    const readable=c===' '?t.space:c==='\t'?t.tab:c==='\n'?t.newline:c==='\r'?t.carriage:c;
    const points=Array.from(c,ch=>'U+'+ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4,'0'));
    return readable+' ('+points.join(' ')+')';
  }
  function table(headers:string[],rows:string[][]) {
    const tbl=node('table'); const head=node('thead'),hr=node('tr');
    headers.forEach(h=>{const th=node('th',h);th.scope='col';hr.append(th);}); head.append(hr);
    const body=node('tbody');
    rows.slice(0,100).forEach(row=>{const tr=node('tr');row.forEach(c=>tr.append(node('td',c)));body.append(tr);});
    tbl.append(head,body); const wrap=node('div',undefined,'tf-table');wrap.append(tbl);
    if(rows.length>100)wrap.append(node('p',t.omitted+' ('+formatNumber(rows.length-100)+')'));
    return wrap;
  }
  async function copy(value:string, fallback:HTMLTextAreaElement, feedback:HTMLElement=status) {
    if(!value) {feedback.textContent=t.emptySource;return;}
    try { await navigator.clipboard.writeText(value);feedback.textContent=t.copied; }
    catch { if(fallback===normalized)details.open=true;fallback.focus();fallback.select();feedback.textContent=t.failed; }
  }
  function update() {
    status.textContent='';error.textContent='';error.hidden=true;caution.hidden=true;
    output.replaceChildren();changes.replaceChildren();warnings.replaceChildren();
    normalized.value='';copyAll.disabled=true;
    find('source-count').textContent=formatNumber(countText(source.value));
    find('formatted-count').textContent='—';find('message-count').textContent='—';
    find('changes-summary').textContent=t.normalized+' · '+t.changeDetails;
    find('warnings-summary').textContent=t.warningDetails;
    const cap=Number(limit.value);
    const invalid=!limit.value||!Number.isInteger(cap)||cap<20||cap>10000;
    limit.setAttribute('aria-invalid',String(invalid));
    if(invalid) {error.textContent=t.invalid;error.hidden=false;return;}
    try {
      const result=formatText(source.value,{limit:cap,normalize:normalize.checked,numberMessages:number.checked});
      find('formatted-count').textContent=formatNumber(result.normalizedCount);
      find('message-count').textContent=formatNumber(result.messages.length);
      normalized.value=result.text;copyAll.disabled=!result.text.trim();
      find('changes-summary').textContent=t.normalized+' · '+t.changeDetails+' ('+formatNumber(result.changes.reduce((n,x)=>n+x.count,0))+')';
      find('warnings-summary').textContent=t.warningDetails+' ('+formatNumber(result.warnings.reduce((n,x)=>n+x.count,0))+')';
      changes.append(node('p',result.changes.length?t.changes+': '+formatNumber(result.changes.reduce((n,x)=>n+x.count,0)):t.noChanges));
      if(result.changes.length)changes.append(table([t.originalChar,t.replacement,t.occurrences],result.changes.map(x=>[displayCharacter(x.from),displayCharacter(x.to),formatNumber(x.count)])));
      warnings.append(node('p',result.warnings.length?t.warningHint:t.noWarnings));
      if(result.warnings.length)warnings.append(table([t.originalChar,t.occurrences],result.warnings.map(x=>[displayCharacter(x.character),formatNumber(x.count)])));
      if(result.splitWithinWord){caution.textContent=t.warningLong;caution.hidden=false;}
      if(!result.messages.length)output.append(node('p',t.empty,'tf-muted'));
      result.messages.forEach((part,i)=>{
        const card=node('section',undefined,'tf-message');
        const head=node('div',undefined,'tf-message-header');
        const label=node('span',t.part+' '+(i+1)+'/'+result.messages.length);
        const counter=node('span',formatNumber(part.count)+' / '+formatNumber(cap)+' '+t.chars,'tf-count');
        head.append(label,counter);
        const meter=node('progress');meter.value=part.count;meter.max=cap;
        meter.setAttribute('aria-label',label.textContent+' — '+counter.textContent);
        const area=node('textarea');area.value=part.text;area.readOnly=true;
        area.rows=Math.min(12,Math.max(3,part.text.split('\n').length,Math.ceil(part.count/80)));
        area.setAttribute('aria-label',label.textContent);
        const button=node('button',t.copy,'tf-primary');button.type='button';
        button.setAttribute('aria-label',t.copy+' '+(i+1));
        const feedback=node('small');feedback.setAttribute('role','status');
        button.addEventListener('click',()=>void copy(area.value,area,feedback));
        const actions=node('div',undefined,'tf-message-actions');actions.append(feedback,button);
        card.append(head,meter,area,actions);output.append(card);
      });
    } catch(e) {
      error.textContent=e instanceof RangeError?t.tooSmall:t.error;error.hidden=false;
      output.replaceChildren();normalized.value='';copyAll.disabled=true;
    }
  }
  source.addEventListener('input',update);limit.addEventListener('input',update);
  normalize.addEventListener('change',update);number.addEventListener('change',update);
  find('clear').addEventListener('click',()=>{source.value='';update();source.focus();});
  copyAll.addEventListener('click',()=>void copy(normalized.value,normalized));
  update();
}
