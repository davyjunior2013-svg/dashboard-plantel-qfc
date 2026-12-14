/* CINQ – Desfrutar: central de cada jogo do QFC.
   A partida nasce da sessão do Calendário (Amistoso/Jogo). Aqui ficam dados do jogo, resultado, gols e cartões,
   relacionados/escalação/minutagem, pré-jogo, vídeo e a ligação com o scout (Pós-jogo), o Live Tagging, o GPS da
   Fisiologia, a hidratação da Nutrição e as lesões do DM. Lê: comissão. Edita: Análise de desempenho e admin. */
const podePT = () => isAdmin() || S.perfil?.funcao === 'analise';
S.pt = { ok: false, rows: [], at: [], ev: [], sel: null, aba: 'resumo', vis: 'jogos', comp: '', ext: {}, adv: null };
const PT_DET = ['Jogada', 'Contra-ataque', 'Pênalti', 'Falta', 'Escanteio', 'Cabeça', 'Fora da área', 'Gol contra'];
const PT_COMP = ['Amistoso', 'Estadual', 'Copa do Brasil', 'Copa do Nordeste', 'Série D', 'Jogo-treino'];

/* ---------- dados ---------- */
async function ptCarregar(forcar) {
  if (S.pt.ok && !forcar) return;
  const [p, a, e] = await Promise.all([sb.from('partidas').select('*'), sb.from('partida_atletas').select('*'), sb.from('partida_eventos').select('*').order('tempo').order('minuto')]);
  for (const r of [p, a, e]) if (r.error) throw r.error;
  S.pt.rows = p.data; S.pt.at = a.data; S.pt.ev = e.data; S.pt.ok = true;
  if (S.lt && !S.pt.escOk) { const r = await sb.from('lt_escudos').select('*'); if (!r.error) { (r.data || []).forEach(x => { S.lt.escudos[x.nome] = x.img; }); S.pt.escOk = true; } }
}
const ptSess = () => S.sessoes.filter(s => JOGO_T.includes(s.tipo)).sort(ordSes);
// mando pelo título ("QFC x Vitória" = casa; "Serra Branca x QFC" = fora)
function ptMandoTit(s) { const t = String(s.titulo || ''); if (/x\s*QFC\b/i.test(t) && !/QFC\s*x/i.test(t)) return 'Fora'; if (/QFC\s*x/i.test(t)) return 'Casa'; return null; }
function ptP(s) {
  const r = S.pt.rows.find(x => x.sessao_id === s.id) || null;
  const at = r ? S.pt.at.filter(x => x.partida_id === r.id) : [], ev = r ? S.pt.ev.filter(x => x.partida_id === r.id).sort((a, b) => a.tempo - b.tempo || (a.minuto ?? 0) - (b.minuto ?? 0) || a.id - b.id) : [];
  const gEv = q => ev.filter(x => x.tipo === 'gol' && x.equipe === q).length;
  const gn = r?.gols_nos ?? (ev.some(x => x.tipo === 'gol') ? gEv('QFC') : null), ga = r?.gols_adv ?? (ev.some(x => x.tipo === 'gol') ? gEv('ADV') : null);
  const mando = r?.mando || ptMandoTit(s) || 'Casa', comp = r?.competicao || (s.tipo === 'Amistoso' ? 'Amistoso' : 'Jogo');
  const dur = r?.duracao_min || 90, h = hoje();
  const res = gn == null || ga == null ? null : gn > ga ? 'V' : gn < ga ? 'D' : 'E';
  const status = s.data > h ? 'proximo' : s.data === h && res == null ? 'hoje' : res ? 'realizado' : 'sem';
  return { s, r, at, ev, gn, ga, res, mando, comp, dur, status, adv: jogoNome(s), num: ptNumero(s) || r?.rodada || '' };
}
const ptNumero = s => { const m = String(s.titulo || '').match(/(Amistoso|Jogo|Rodada)\s*(\d+)/i); return m ? `${m[1]} ${m[2]}` : ''; };
const ptLista = () => ptSess().map(ptP).filter(p => !S.pt.comp || p.comp === S.pt.comp);
// minutos de um atleta na partida
function ptMin(x, dur) { if (x.titular) return Math.max(0, (x.saiu ?? dur) - 0); if (x.entrou != null) return Math.max(0, (x.saiu ?? dur) - x.entrou); return 0; }
const ptAtl = id => S.atletas.find(a => a.id === id);
const ptNomeAt = id => { const a = ptAtl(id); if (!a) return '—'; const ap = String(a.nome).match(/\(([^)]+)\)/); return ap ? ap[1] : a.nome; };
const ptHora = s => s.hora ? String(s.hora).slice(0, 5).replace(':', 'h') : 'horário a definir';
const ptEsc = (n, sz) => /^qfc$/i.test(String(n).trim()) && !S.lt?.escudos?.qfc ? `<img class="lt-esc" src="${LOGO}" alt="" style="width:${sz}px;height:${sz}px">` : typeof ltEscudo === 'function' ? ltEscudo(n, sz) : '';
const ptTimes = p => { const nos = ['QFC', p.gn], adv = [p.adv, p.ga]; return p.mando === 'Fora' ? [adv, nos, true] : [nos, adv, false]; };
const ptPlacarTxt = p => { const [A, B] = ptTimes(p); return `${A[0]} ${A[1] ?? ''} × ${B[1] ?? ''} ${B[0]}`.replace(/\s+/g, ' '); };
const ptResBadge = r => r ? `<span class="pt-res pt-r${r}">${r}</span>` : '';

/* ---------- temporada ---------- */
function ptTemporada(L) {
  const R = L.filter(p => p.res).sort((a, b) => a.s.data.localeCompare(b.s.data));
  const v = R.filter(p => p.res === 'V').length, e = R.filter(p => p.res === 'E').length, d = R.filter(p => p.res === 'D').length;
  const gp = R.reduce((a, p) => a + p.gn, 0), gc = R.reduce((a, p) => a + p.ga, 0);
  return { R, j: R.length, v, e, d, gp, gc, apr: R.length ? Math.round((v * 3 + e) / (R.length * 3) * 100) : null, ult: R.slice(-5), semSofrer: R.filter(p => p.ga === 0).length };
}
function ptAtletasTemp(L) {
  const T = {};
  for (const p of L) { if (!p.r) continue;
    for (const x of p.at) { const t = T[x.atleta_id] || (T[x.atleta_id] = { id: x.atleta_id, rel: 0, tit: 0, ent: 0, min: 0, pos: 0, g: 0, a: 0, am: 0, vm: 0 });
      t.rel++; if (x.titular) t.tit++; else if (x.entrou != null) t.ent++; t.min += ptMin(x, p.dur); }
    for (const e of p.ev) { const add = (id, k) => { if (!id) return; const t = T[id] || (T[id] = { id, rel: 0, tit: 0, ent: 0, min: 0, g: 0, a: 0, am: 0, vm: 0 }); t[k]++; };
      if (e.tipo === 'gol' && e.equipe === 'QFC' && e.detalhe !== 'Gol contra') { add(e.atleta_id, 'g'); add(e.assist_id, 'a'); }
      if (e.tipo === 'amarelo' && e.equipe === 'QFC') add(e.atleta_id, 'am'); if (e.tipo === 'vermelho' && e.equipe === 'QFC') add(e.atleta_id, 'vm'); } }
  const possivel = L.filter(p => p.r && p.at.length).reduce((a, p) => a + p.dur, 0);
  return { lista: Object.values(T).filter(t => ptAtl(t.id)).sort((a, b) => b.min - a.min || b.g - a.g), possivel, jogosEsc: L.filter(p => p.r && p.at.length).length };
}

/* ---------- página principal ---------- */
async function pPartidas() {
  if (S.pt.sel) return ptAbrir(S.pt.sel);
  $('#main').innerHTML = topo('Comissão', 'Desfrutar', 'Todos os jogos do QFC: informações, resultado, escalação, minutagem e scout.') + '<div class="panel empty">Carregando…</div>';
  try { await ptCarregar(); } catch (e) { $('#main .panel').innerHTML = esc(erroAmigavel(e)); return; }
  const todas = ptSess().map(ptP), comps = [...new Set(todas.map(p => p.comp))], L = ptLista(), T = ptTemporada(L), h = hoje();
  const prox = L.filter(p => p.status === 'proximo' || p.status === 'hoje'), feitos = L.filter(p => p.status === 'realizado' || p.status === 'sem').reverse();
  const k = (l, v, s, cls = '') => `<div class="card ${cls}"><div class="l">${l}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
  const seq = T.ult.length ? `<div class="pt-seq">${T.ult.map(p => `<span class="pt-res pt-r${p.res}" title="${esc(ptPlacarTxt(p))} · ${fmt(p.s.data)}">${p.res}</span>`).join('')}</div>` : '—';
  const abas = `<div class="ind-tabs pt-abas"><button data-v="jogos" class="${S.pt.vis === 'jogos' ? 'on' : ''}">Jogos</button><button data-v="atletas" class="${S.pt.vis === 'atletas' ? 'on' : ''}">Atletas na temporada</button></div>`;
  const filtro = comps.length > 1 ? `<div class="gol-seg pt-fc"><button data-c="" class="${!S.pt.comp ? 'on' : ''}">Todas</button>${comps.map(c => `<button data-c="${esc(c)}" class="${S.pt.comp === c ? 'on' : ''}">${esc(c)}</button>`).join('')}</div>` : '';
  const corpo = S.pt.vis === 'atletas' ? ptAtletasHTML(L) : `
    ${prox.length ? `<h3 class="pt-h">Próximos jogos</h3><div class="pt-prox">${prox.map(p => ptCardProx(p, h)).join('')}</div>` : ''}
    <h3 class="pt-h">Jogos realizados</h3>${feitos.length ? `<div class="panel"><div class="tablewrap"><table class="tb pt-tj"><thead><tr><th>Data</th><th>Jogo</th><th></th><th>Competição</th><th>Local</th><th>Dados do jogo</th></tr></thead><tbody>${feitos.map(ptLinha).join('')}</tbody></table></div></div>` : '<div class="panel empty">Nenhum jogo realizado ainda.</div>'}`;
  $('#main').innerHTML = topo('Comissão', 'Desfrutar', 'Todos os jogos do QFC: informações, resultado, escalação, minutagem e scout.', `<button class="btn" id="ptpdfT">Resumo da temporada (PDF)</button>${podeSessoes() ? '<button class="btn pri" id="ptnovo">+ Jogo</button>' : ''}`) + `
    ${filtro}
    <div class="cards pt-kpis">${k('Jogos', T.j, `${prox.length} próximo${prox.length === 1 ? '' : 's'}`)}${k('Campanha', `${T.v}V ${T.e}E ${T.d}D`, T.apr != null ? `aproveitamento ${T.apr}%` : 'sem resultados', 'hl')}
      ${k('Gols', `${T.gp} × ${T.gc}`, `saldo ${T.gp - T.gc > 0 ? '+' : ''}${T.gp - T.gc} · ${T.j ? (T.gp / T.j).toFixed(1).replace('.', ',') : '0'} por jogo`)}${k('Sem sofrer gol', T.semSofrer, 'jogos')}
      <div class="card"><div class="l">Últimos jogos</div><div class="v">${seq}</div><div class="s">do mais antigo ao mais recente</div></div></div>
    ${abas}${corpo}`;
  document.querySelectorAll('.pt-abas [data-v]').forEach(b => b.onclick = () => { S.pt.vis = b.dataset.v; pPartidas(); });
  document.querySelectorAll('.pt-fc [data-c]').forEach(b => b.onclick = () => { S.pt.comp = b.dataset.c; pPartidas(); });
  document.querySelectorAll('[data-pt]').forEach(el => el.onclick = () => { S.pt.sel = +el.dataset.pt; S.pt.aba = 'resumo'; ptAbrir(S.pt.sel); });
  if ($('#ptnovo')) $('#ptnovo').onclick = () => formSessao({ data: h, tipo: 'Amistoso', turno: 'Tarde' });
  $('#ptpdfT').onclick = () => ptPdfTemporada(L, T);
}
function ptCardProx(p, h) {
  const n = Math.round((parse(p.s.data) - parse(h)) / 864e5), [A, B] = ptTimes(p);
  return `<div class="pt-cp" data-pt="${p.s.id}"><div class="pt-cp-top"><span class="pt-comp">${esc(p.comp)}${p.num ? ' · ' + esc(p.num) : ''}</span><b>${n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : `Faltam ${n} dias`}</b></div>
    <div class="pt-cp-t"><div>${ptEsc(A[0], 40)}<span>${esc(A[0])}</span></div><i>×</i><div>${ptEsc(B[0], 40)}<span>${esc(B[0])}</span></div></div>
    <div class="pt-cp-i">${esc(DIA_LONGO[parse(p.s.data).getDay()])}, ${fmt(p.s.data)} · ${esc(ptHora(p.s))}${p.s.local ? ' · ' + esc(p.s.local) : ''} · ${esc(p.mando)}</div></div>`;
}
function ptLinha(p) {
  const [A, B] = ptTimes(p), sel = (ok, l) => `<span class="pt-ok${ok ? ' on' : ''}">${l}</span>`;
  const gps = !!S.pt.ext[p.s.id]?.gps;
  return `<tr class="dm-tr" data-pt="${p.s.id}"><td>${fmt(p.s.data)}<small class="m">${esc(DIA_LONGO[parse(p.s.data).getDay()].slice(0, 3))}</small></td>
    <td><div class="pt-lj">${ptEsc(A[0], 22)}<b>${esc(A[0])}</b><span class="pt-pl">${A[1] ?? '–'} × ${B[1] ?? '–'}</span><b>${esc(B[0])}</b>${ptEsc(B[0], 22)}</div></td><td>${ptResBadge(p.res)}</td>
    <td>${esc(p.comp)}${p.num ? `<small class="m">${esc(p.num)}</small>` : ''}</td><td>${esc(p.s.local || '—')}<small class="m">${esc(p.mando)}</small></td>
    <td>${sel(p.at.length, 'Escalação')}${sel(p.ev.length, 'Gols/cartões')}${sel(p.r?.pj_jogo_id, 'Scout')}${sel(p.r?.video_url, 'Vídeo')}${gps ? sel(1, 'GPS') : ''}</td></tr>`;
}
function ptAtletasHTML(L) {
  const A = ptAtletasTemp(L);
  if (!A.lista.length) return '<div class="panel empty">A minutagem aparece quando a escalação dos jogos for lançada (abra um jogo → Escalação e minutos).</div>';
  const mx = Math.max(1, ...A.lista.map(t => t.min));
  return `<div class="panel"><h2>Minutagem e participação <small class="m">${A.jogosEsc} jogo${A.jogosEsc === 1 ? '' : 's'} com escalação · ${A.possivel} minutos possíveis</small></h2><div class="tablewrap"><table class="tb pt-ta"><thead><tr><th>Atleta</th><th>Posição</th><th>Relac.</th><th>Titular</th><th>Entrou</th><th>Minutos</th><th>% min.</th><th>Gols</th><th>Assist.</th><th>🟨</th><th>🟥</th></tr></thead><tbody>
    ${A.lista.map(t => { const a = ptAtl(t.id); return `<tr><td><b>${esc(ptNomeAt(t.id))}</b></td><td>${esc(a?.posicao || '')}</td><td>${t.rel}</td><td>${t.tit}</td><td>${t.ent}</td><td><div class="pt-mb"><i style="width:${t.min / mx * 100}%"></i><b>${t.min}'</b></div></td><td>${A.possivel ? Math.round(t.min / A.possivel * 100) + '%' : '—'}</td><td>${t.g || ''}</td><td>${t.a || ''}</td><td>${t.am || ''}</td><td>${t.vm || ''}</td></tr>`; }).join('')}</tbody></table></div></div>`;
}

/* ---------- partida ---------- */
async function ptAbrir(sid) {
  const s0 = S.sessoes.find(x => x.id === sid); if (!s0) { S.pt.sel = null; return pPartidas(); }
  $('#main').innerHTML = '<div class="panel empty">Carregando…</div>';
  try { await ptCarregar(); } catch (e) { $('#main').innerHTML = `<div class="panel">${esc(erroAmigavel(e))}</div>`; return; }
  const p = ptP(s0), s = p.s, pode = podePT(), [A, B] = ptTimes(p);
  const gols = q => p.ev.filter(e => e.tipo === 'gol' && e.equipe === q).map(e => `${esc(e.equipe === 'QFC' ? (e.atleta_id ? ptNomeAt(e.atleta_id) : e.nome || 'QFC') : e.nome || p.adv)}${e.detalhe === 'Pênalti' ? ' (pên.)' : e.detalhe === 'Gol contra' ? ' (contra)' : ''} ${e.minuto != null ? e.minuto + "'" : ''}`).join(' · ');
  const [qA, qB] = p.mando === 'Fora' ? ['ADV', 'QFC'] : ['QFC', 'ADV'];
  const ht = p.r?.gols_nos_1t != null && p.r?.gols_adv_1t != null ? (p.mando === 'Fora' ? `${p.r.gols_adv_1t} × ${p.r.gols_nos_1t}` : `${p.r.gols_nos_1t} × ${p.r.gols_adv_1t}`) : '';
  const stTxt = { proximo: 'Próximo jogo', hoje: 'Hoje', realizado: 'Encerrado', sem: 'Resultado não lançado' }[p.status];
  const cab = `<div class="pt-head"><div class="pt-hi">${[...new Set([p.comp, p.num, p.r?.rodada].filter(Boolean))].map(esc).join(' · ')}<span class="pt-st pt-st-${p.status}">${stTxt}</span></div>
    <div class="pt-hp"><div class="pt-ht">${ptEsc(A[0], 64)}<b>${esc(A[0])}</b><small>${gols(qA)}</small></div>
      <div class="pt-hg">${A[1] ?? '–'}<i>×</i>${B[1] ?? '–'}${ht ? `<small>1º tempo ${ht}</small>` : ''}</div>
      <div class="pt-ht">${ptEsc(B[0], 64)}<b>${esc(B[0])}</b><small>${gols(qB)}</small></div></div>
    <div class="pt-hf">${esc(DIA_LONGO[parse(s.data).getDay()])}, ${dataBR(s.data)} · ${esc(ptHora(s))}${s.local ? ' · 📍 ' + esc(s.local) : ''} · ${esc(p.mando)}${p.r?.arbitro ? ' · árbitro: ' + esc(p.r.arbitro) : ''}${p.r?.sistema ? ' · sistema ' + esc(p.r.sistema) : ''}</div></div>`;
  const acoes = `<button class="btn" id="ptvolta">◀ Jogos</button><button class="btn" id="ptpdf">Relatório da partida (PDF)</button>${pode ? '<button class="btn" id="ptedit">Editar jogo</button>' : ''}${podeSessoes() ? '<button class="btn" id="ptses" title="Abre a sessão do Calendário: mudar tipo, data ou excluir o jogo">Sessão no calendário</button>' : ''}`;
  const abas = [['resumo', 'Resumo'], ['escalacao', 'Escalação e minutos'], ['scout', 'Scout'], ['fisico', 'Físico e saúde'], ['prejogo', 'Pré-jogo e vídeo']];
  $('#main').innerHTML = topo('Desfrutar', ptPlacarTxt(p), `${dataBR(s.data)} · ${p.comp}`, acoes) + cab +
    `<div class="pt-bot">${pode || p.r?.pj_jogo_id ? `<button class="btn pri" id="ptscout">📊 Scout${p.r?.pj_jogo_id ? '' : ' (criar)'}</button>` : ''}${pode || p.r?.lt_jogo_id ? `<button class="btn" id="ptlive">🔴 Ao vivo${p.r?.lt_jogo_id ? '' : ' (criar)'}</button>` : ''}
      ${pode ? '<button class="btn" id="ptesc">Escalação</button><button class="btn" id="ptev">+ Gol / cartão</button>' : ''}</div>
    <div class="ind-tabs pt-abas2">${abas.map(([k, l]) => `<button data-a="${k}" class="${S.pt.aba === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="ptcorpo"><div class="panel empty">Carregando…</div></div>`;
  $('#ptvolta').onclick = () => { S.pt.sel = null; pPartidas(); };
  $('#ptpdf').onclick = () => ptPdf(p);
  document.querySelectorAll('.pt-abas2 [data-a]').forEach(b => b.onclick = () => { S.pt.aba = b.dataset.a; document.querySelectorAll('.pt-abas2 [data-a]').forEach(x => x.classList.toggle('on', x === b)); ptCorpo(p); });
  if ($('#ptscout')) $('#ptscout').onclick = () => ptScout(p);
  if ($('#ptlive')) $('#ptlive').onclick = () => ptLive(p);
  if ($('#ptedit')) $('#ptedit').onclick = () => ptFormJogo(p);
  if ($('#ptses')) $('#ptses').onclick = () => formSessao(s);
  if ($('#ptesc')) $('#ptesc').onclick = () => ptFormEscalacao(p);
  if ($('#ptev')) $('#ptev').onclick = () => ptFormEvento(p, null);
  ptCorpo(p);
}
async function ptCorpo(p) {
  const box = $('#ptcorpo'); if (!box) return; const a = S.pt.aba;
  try {
    if (a === 'resumo') { box.innerHTML = ptResumoHTML(p, await ptExtras(p)); ptLigarEventos(p, box); }
    else if (a === 'escalacao') { box.innerHTML = ptEscalacaoHTML(p); ptLigarEventos(p, box); }
    else if (a === 'scout') { box.innerHTML = await ptScoutHTML(p); if ($('#ptscout2')) $('#ptscout2').onclick = () => ptScout(p); }
    else if (a === 'fisico') { const X = await ptExtras(p); box.innerHTML = ptFisicoHTML(p, X); if ($('#ptfl')) $('#ptfl').onclick = () => { if (typeof S.fl === 'object') { S.fl.sel = X.gps.sess.id; S.fl.aba = 'pos'; } ir('fisiologia'); }; }
    else { box.innerHTML = ptPreHTML(p); ptLigarPre(p); }
  } catch (e) { console.error(e); box.innerHTML = `<div class="panel">${esc(erroAmigavel(e))}</div>`; }
}

/* dados de outros módulos: GPS (Fisiologia), hidratação (Nutrição), lesões (DM), scout (Pós-jogo) */
async function ptExtras(p) {
  const k = p.s.id; if (S.pt.ext[k]?.ok) return S.pt.ext[k];
  const X = { ok: true, gps: null, nut: null, les: [], pj: null };
  try { const { data: fs } = await sb.from('fisl_sessoes').select('*').or(`sessao_id.eq.${k},and(data.eq.${p.s.data},tipo.eq.Jogo)`);
    const sess = (fs || []).find(x => x.sessao_id === k) || (fs || [])[0];
    if (sess) { const { data: g } = await sb.from('fisl_gps').select('*').eq('sessao_id', sess.id); X.gps = { sess, rs: (g || []).filter(r => r.periodo === 0) , partes: (g || []).filter(r => r.periodo > 0) }; } } catch (e) { /* sem acesso */ }
  try { const { data } = await sb.from('nut_jogos').select('*').or(`sessao_id.eq.${k},data.eq.${p.s.data}`); X.nut = (data || []).find(x => x.sessao_id === k) || (data || [])[0] || null; } catch (e) { }
  try { const { data } = await sb.from('fisio_lesoes').select('*').eq('data_inicio', p.s.data); X.les = (data || []).filter(l => !l.contexto || l.contexto === 'Jogo'); } catch (e) { }
  if (p.r?.pj_jogo_id && typeof pjCarregarLances === 'function') { try { if (!S.pj.jogos) await pjCarregarJogos(); await pjCarregarLances([p.r.pj_jogo_id]); X.pj = { j: S.pj.jogos.find(j => j.id === p.r.pj_jogo_id), L: S.pj.lances[p.r.pj_jogo_id] || [] }; } catch (e) { } }
  S.pt.ext[k] = X; return X;
}
const ptMed = (rs, k) => { const v = rs.map(r => +r[k]).filter(x => isFinite(x) && x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const ptN = (v, d = 0) => v == null ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

function ptLinhaTempo(p) {
  const dur = p.dur, it = [];
  p.ev.forEach(e => it.push({ m: e.minuto ?? (e.tempo === 2 ? dur / 2 : 0), q: e.equipe, ic: e.tipo === 'gol' ? '⚽' : e.tipo === 'amarelo' ? '🟨' : '🟥', t: `${e.minuto != null ? e.minuto + "' " : ''}${e.tipo === 'gol' ? 'Gol' : e.tipo === 'amarelo' ? 'Amarelo' : 'Vermelho'} · ${e.equipe === 'QFC' ? (e.atleta_id ? ptNomeAt(e.atleta_id) : e.nome || 'QFC') : e.nome || p.adv}${e.assist_id ? ' (assist. ' + ptNomeAt(e.assist_id) + ')' : ''}${e.detalhe ? ' · ' + e.detalhe : ''}`, id: e.id }));
  p.at.filter(x => !x.titular && x.entrou != null).forEach(x => { const sai = p.at.find(y => y.saiu === x.entrou && y.atleta_id !== x.atleta_id);
    it.push({ m: x.entrou, q: 'QFC', ic: '⇄', t: `${x.entrou}' Entrou ${ptNomeAt(x.atleta_id)}${sai ? ' · saiu ' + ptNomeAt(sai.atleta_id) : ''}` }); });
  if (!it.length) return '';
  it.sort((a, b) => a.m - b.m);
  const W = 1000, x = m => 20 + Math.min(1, m / dur) * (W - 40);
  const mk = it.map((e, i) => { const up = e.q === 'QFC', y = up ? 34 : 86; return `<g class="pt-tl-e"${e.id ? ` data-ev="${e.id}"` : ''}><title>${esc(e.t)}</title><line x1="${x(e.m)}" y1="60" x2="${x(e.m)}" y2="${up ? 46 : 74}" stroke="#9aa6b0" stroke-width="1"/><text x="${x(e.m)}" y="${y}" text-anchor="middle" font-size="18">${e.ic}</text></g>`; }).join('');
  const ticks = [0, 15, 30, 45, 60, 75, 90].filter(m => m <= dur).map(m => `<text x="${x(m)}" y="64" dy="14" text-anchor="middle" font-size="11" fill="#74808a">${m}'</text>`).join('');
  return `<div class="panel"><h2>Linha do tempo <small class="m">em cima: QFC · embaixo: ${esc(p.adv)}</small></h2><svg viewBox="0 0 ${W} 110" class="pt-tl"><line x1="20" y1="60" x2="${W - 20}" y2="60" stroke="#13295b" stroke-width="3" stroke-linecap="round"/><line x1="${x(dur / 2)}" y1="50" x2="${x(dur / 2)}" y2="70" stroke="#e0a526" stroke-width="3"/>${ticks}${mk}</svg>
    <ul class="pt-evl">${it.map(e => `<li${e.id ? ` data-ev="${e.id}"` : ''} class="${e.q === 'QFC' ? 'nos' : 'adv'}"><span>${e.ic}</span>${esc(e.t)}</li>`).join('')}</ul></div>`;
}
function ptResumoHTML(p, X) {
  const k = (l, v, s) => `<div><b>${v}</b><span>${l}</span>${s ? `<small>${s}</small>` : ''}</div>`;
  const tit = p.at.filter(x => x.titular).length;
  let scout = '';
  if (X.pj && typeof pjStats === 'function') { const st = pjStats(X.pj.L);
    scout = `<div class="panel"><h2>Scout <small class="m">Pós-jogo</small></h2><div class="pt-kg">${k('Finalizações', `${st.fN.length} × ${st.fA.length}`, `no alvo ${st.alvoN} × ${st.alvoA ?? '—'}`)}${k('Recuperações', st.rec.length, `${st.roub.length} roubadas`)}${k('Perdas de posse', st.perdas.length)}${k('Faltas cometidas', st.faltaN ?? '—')}</div></div>`; }
  let fis = '';
  if (X.gps?.rs.length) { const r = X.gps.rs, top = [...r].sort((a, b) => (+b.vmax || 0) - (+a.vmax || 0))[0];
    fis = `<div class="panel"><h2>Físico <small class="m">GPS · média dos atletas</small></h2><div class="pt-kg">${k('Distância', ptN(ptMed(r, 'dist')) + ' m')}${k('Alta intensidade', ptN(ptMed(r, 'ai')) + ' m', '19,8–25,2 km/h')}${k('Sprints', ptN(ptMed(r, 'n_sprints'), 1), 'por atleta')}${k('Vel. máxima', ptN(top?.vmax, 1) + ' km/h', top ? esc(top.atleta_id ? ptNomeAt(top.atleta_id) : top.nome_origem) : '')}</div></div>`; }
  const info = [['Competição', p.comp], ['Jogo', p.num !== p.r?.rodada ? p.num : ''], ['Rodada', p.r?.rodada], ['Mando', p.mando], ['Local', p.s.local], ['Horário', ptHora(p.s)], ['Árbitro', p.r?.arbitro], ['Sistema', p.r?.sistema], ['Duração', p.dur + ' min'], ['Relacionados', p.at.length ? `${p.at.length} (${tit} titulares)` : '']].filter(x => x[1]);
  return `<div class="pt-g2"><div>${ptLinhaTempo(p) || `<div class="panel empty">${p.status === 'proximo' ? 'O jogo ainda não aconteceu.' : 'Sem gols e cartões lançados.'}${podePT() && p.status !== 'proximo' ? ' Use “+ Gol / cartão”.' : ''}</div>`}${scout}${fis}
      ${p.r?.obs ? `<div class="panel"><h2>Comentário pós-jogo</h2><p class="pre">${esc(p.r.obs)}</p></div>` : ''}</div>
    <div><div class="panel"><h2>Ficha do jogo</h2><dl class="pt-dl">${info.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl></div>
      ${p.at.length ? `<div class="panel"><h2>Titulares</h2>${ptCampo(p)}</div>` : ''}</div></div>`;
}

/* campo com os titulares pela posição do cadastro */
const PT_LINHA = { 'Goleiro': 0, 'Lateral Direito': 1, 'Zagueiro': 1, 'Lateral Esquerdo': 1, 'Volante': 2, 'Meia': 3, 'Ponta Direito': 4, 'Ponta Esquerda': 4, 'Atacante': 4 };
const PT_ORD = { 'Lateral Esquerdo': 0, 'Ponta Esquerda': 0, 'Zagueiro': 1, 'Volante': 1, 'Meia': 1, 'Atacante': 1, 'Lateral Direito': 2, 'Ponta Direito': 2, 'Goleiro': 1 };
function ptCampo(p) {
  const T = p.at.filter(x => x.titular).map(x => ({ x, a: ptAtl(x.atleta_id) })).filter(o => o.a);
  const L = [0, 1, 2, 3, 4].map(n => T.filter(o => (PT_LINHA[o.a.posicao] ?? 3) === n).sort((a, b) => (PT_ORD[a.a.posicao] ?? 1) - (PT_ORD[b.a.posicao] ?? 1))).filter(l => l.length);
  const ys = L.map((_, i) => 92 - i * (84 / Math.max(1, L.length - 1)));
  const dots = L.map((l, i) => l.map((o, j) => { const cx = (j + 1) / (l.length + 1) * 68, cy = ys[i], n = o.x.numero ?? o.a.numero ?? '';
    const g = p.ev.filter(e => e.tipo === 'gol' && e.atleta_id === o.a.id && e.equipe === 'QFC').length, sai = o.x.saiu != null;
    return `<g><circle cx="${cx}" cy="${cy}" r="4.2" fill="#13295b" stroke="#e0a526" stroke-width=".6"/><text x="${cx}" y="${cy + 1.3}" text-anchor="middle" font-size="3.6" font-weight="800" fill="#fff">${esc(String(n))}</text>
      <text x="${cx}" y="${cy + 7.6}" text-anchor="middle" font-size="2.9" font-weight="700" fill="#15202b">${ptNomeAt(o.a.id).split(' ').slice(0, 2).map((w, k) => `<tspan x="${cx}" dy="${k ? 3.1 : 0}">${esc(w)}</tspan>`).join('')}</text>${g ? `<text x="${cx + 4.5}" y="${cy - 3}" font-size="3.6">${'⚽'.repeat(Math.min(g, 3))}</text>` : ''}${sai ? `<text x="${cx - 8}" y="${cy - 3}" font-size="3" fill="#c0392b" font-weight="700">↓${o.x.saiu}'</text>` : ''}</g>`; }).join('')).join('');
  return `<svg viewBox="0 0 68 105" class="pt-campo"><rect x="0" y="0" width="68" height="105" rx="2" fill="#e9f3ec"/><g fill="none" stroke="#b9cfc0" stroke-width=".5"><rect x="2" y="2" width="64" height="101"/><line x1="2" y1="52.5" x2="66" y2="52.5"/><circle cx="34" cy="52.5" r="9.15"/><rect x="13.84" y="2" width="40.32" height="16.5"/><rect x="13.84" y="86.5" width="40.32" height="16.5"/></g>${dots}</svg>
    <p class="m pt-nota">Posição pelo cadastro do atleta${p.r?.sistema ? ' · sistema ' + esc(p.r.sistema) : ''}. ↓ = minuto em que saiu.</p>`;
}
function ptEscalacaoHTML(p) {
  if (!p.at.length) return `<div class="panel empty">Escalação ainda não lançada.${podePT() ? ' Use o botão <b>Escalação</b> para marcar relacionados, titulares e substituições.' : ''}</div>`;
  const R = p.at.map(x => ({ x, a: ptAtl(x.atleta_id), min: ptMin(x, p.dur) })).filter(o => o.a);
  const ev = (id, t) => p.ev.filter(e => e.atleta_id === id && e.tipo === t && e.equipe === 'QFC' && e.detalhe !== 'Gol contra').length, as = id => p.ev.filter(e => e.assist_id === id).length;
  const lin = o => `<tr><td>${esc(String(o.x.numero ?? o.a.numero ?? ''))}</td><td><b>${esc(ptNomeAt(o.a.id))}</b><small class="m">${esc(o.a.posicao || '')}</small></td><td>${o.x.titular ? 'Titular' : o.x.entrou != null ? `Entrou ${o.x.entrou}'` : '<span class="m">Não entrou</span>'}</td><td>${o.x.saiu != null ? o.x.saiu + "'" : ''}</td>
    <td><div class="pt-mb"><i style="width:${o.min / p.dur * 100}%"></i><b>${o.min}'</b></div></td><td>${ev(o.a.id, 'gol') ? '⚽'.repeat(ev(o.a.id, 'gol')) : ''}</td><td>${as(o.a.id) || ''}</td><td>${ev(o.a.id, 'amarelo') ? '🟨' : ''}${ev(o.a.id, 'vermelho') ? '🟥' : ''}</td></tr>`;
  const ordP = a => (PT_LINHA[a.posicao] ?? 5) * 10 + (PT_ORD[a.posicao] ?? 1), tit = R.filter(o => o.x.titular).sort((a, b) => ordP(a.a) - ordP(b.a)), res = R.filter(o => !o.x.titular).sort((a, b) => (a.x.entrou ?? 999) - (b.x.entrou ?? 999));
  const tot = R.reduce((a, o) => a + o.min, 0);
  return `<div class="pt-g2"><div class="panel"><h2>Relacionados <small class="m">${R.length} atletas · ${tit.length} titulares · ${res.filter(o => o.x.entrou != null).length} entraram</small></h2><div class="tablewrap"><table class="tb pt-te"><thead><tr><th>Nº</th><th>Atleta</th><th>Participação</th><th>Saiu</th><th>Minutos</th><th>Gols</th><th>Assist.</th><th>Cartões</th></tr></thead><tbody>
    <tr class="pt-sep"><td colspan="8">Titulares</td></tr>${tit.map(lin).join('')}<tr class="pt-sep"><td colspan="8">Reservas</td></tr>${res.map(lin).join('')}</tbody></table></div>
    <p class="m pt-nota">Minutos sobre ${p.dur}' de jogo (acréscimos não contam). Total distribuído: ${tot}' ÷ 11 = ${(tot / 11).toFixed(0)}' por vaga.</p></div>
    <div class="panel"><h2>Titulares</h2>${ptCampo(p)}</div></div>`;
}
async function ptScoutHTML(p) {
  if (!p.r?.pj_jogo_id) return `<div class="panel empty">Ainda não há scout deste jogo.${podePT() ? '<br><br><button class="btn pri" id="ptscout2">📊 Criar o scout deste jogo</button><br><small class="m">Abre o Pós-jogo já com adversário, data, mando e escudos.</small>' : ''}</div>`;
  const X = await ptExtras(p); if (!X.pj?.j) return '<div class="panel empty">Não consegui abrir o scout.</div>';
  return `<div class="panel pt-sbar"><span class="m">${X.pj.L.length} lances marcados no Pós-jogo.</span><button class="btn pri" id="ptscout2">Abrir no Pós-jogo</button></div><div class="pj-rel">${pjRelatorioHTML(X.pj.j, X.pj.L)}</div>`;
}
function ptFisicoHTML(p, X) {
  let h = '';
  if (X.gps?.rs.length) { const r = [...X.gps.rs].sort((a, b) => (+b.dist || 0) - (+a.dist || 0)), nm = g => g.atleta_id ? ptNomeAt(g.atleta_id) : g.nome_origem;
    const cols = [['duracao_s', 'Min', v => Math.round(v / 60)], ['dist', 'Distância (m)', v => ptN(v)], ['mmin', 'm/min', v => ptN(v)], ['ai', 'Alta int. (m)', v => ptN(v)], ['sprint', 'Sprint (m)', v => ptN(v)], ['n_sprints', 'Nº sprints', v => ptN(v)], ['vmax', 'Vmáx', v => ptN(v, 1)], ['n_acel', 'Acel.', v => ptN(v)], ['n_desac', 'Desac.', v => ptN(v)], ['pl', 'Player Load', v => ptN(v)]];
    h += `<div class="panel"><div class="pt-sbar"><h2>GPS do jogo <small class="m">${r.length} atletas · ${dataBR(X.gps.sess.data)}</small></h2><button class="btn" id="ptfl">Abrir na Fisiologia</button></div><div class="tablewrap"><table class="tb pt-tf"><thead><tr><th>Atleta</th>${cols.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>
      ${r.map(g => `<tr><td><b>${esc(nm(g))}</b></td>${cols.map(([k, , f]) => `<td>${g[k] == null ? '—' : f(+g[k])}</td>`).join('')}</tr>`).join('')}
      <tr class="pt-med"><td>Média</td>${cols.map(([k, , f]) => { const m = ptMed(r, k); return `<td>${m == null ? '—' : f(m)}</td>`; }).join('')}</tr></tbody></table></div></div>`; }
  else h += `<div class="panel empty">GPS do jogo ainda não importado na Fisiologia${S.perfil?.funcao === 'visualizacao' ? ' (ou sem acesso a dados de saúde)' : ''}.</div>`;
  if (X.nut) { const A = Object.entries(X.nut.atletas || {}).map(([id, v]) => ({ id: +id, ...v })), pc = A.filter(v => v.pp && v.pd).map(v => ({ ...v, perda: (v.pp - v.pd) / v.pp * 100 }));
    const usg = A.map(v => +v.usg).filter(x => x > 0), mp = pc.length ? pc.reduce((a, v) => a + v.perda, 0) / pc.length : null;
    h += `<div class="panel"><h2>Hidratação <small class="m">Nutrição</small></h2><div class="pt-kg"><div><b>${A.length}</b><span>Atletas avaliados</span></div><div><b>${usg.length ? ptN(usg.reduce((a, b) => a + b, 0) / usg.length, 3) : '—'}</b><span>Densidade da urina (média)</span></div><div><b>${mp == null ? '—' : ptN(mp, 1) + '%'}</b><span>Perda de peso média</span></div><div><b>${pc.filter(v => v.perda > 2).length}</b><span>Perda acima de 2%</span></div></div></div>`; }
  h += `<div class="panel"><h2>Departamento médico <small class="m">lesões registradas no dia do jogo</small></h2>${X.les.length ? `<ul class="pt-les">${X.les.map(l => `<li><b>${esc(ptNomeAt(l.atleta_id))}</b> · ${esc([typeof tituloLesao === 'function' ? tituloLesao(l) : [l.tipo, l.regiao].filter(Boolean).join(' '), l.minuto ? l.minuto + "'" : '', l.grau ? 'grau ' + l.grau : ''].filter(Boolean).join(' · '))}</li>`).join('')}</ul>` : '<p class="m">Nenhuma lesão registrada.</p>'}</div>`;
  return h;
}
function ptPreHTML(p) {
  const r = p.r || {}, L = r.links || [], yt = ytId(r.video_url), pode = podePT();
  const grupo = (t, tit) => { const it = L.map((l, i) => ({ ...l, i })).filter(l => (l.tipo || 'outro') === t); return `<div class="pt-lk"><h3>${tit}</h3>${it.length ? it.map(l => `<div class="pt-li"><a href="${esc(l.url)}" target="_blank" rel="noopener">🔗 ${esc(l.rotulo || l.url)}</a>${pode ? `<button class="btn sm" data-rmlk="${l.i}">✕</button>` : ''}</div>`).join('') : '<p class="m">—</p>'}</div>`; };
  return `<div class="pt-g2"><div><div class="panel video">${yt ? `<div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="Vídeo do jogo" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>` : `<div class="vazio-video"><b>Vídeo do jogo</b><span>${pode ? 'Suba no YouTube como <b>Não listado</b> e cole o link.' : 'O vídeo ainda não foi adicionado.'}</span></div>`}
      ${pode ? `<div class="row" style="margin-top:8px"><button class="btn sm" id="ptvid">${yt ? 'Trocar vídeo' : 'Adicionar vídeo'}</button></div>` : ''}</div>
      <div class="panel"><div class="pt-sbar"><h2>Pré-jogo <small class="m">plano e observações</small></h2>${pode ? '<button class="btn sm" id="ptpre">Editar</button>' : ''}</div>${r.pre_jogo ? `<p class="pre">${esc(r.pre_jogo)}</p>` : '<p class="m">Nada registrado.</p>'}</div></div>
    <div><div class="panel"><div class="pt-sbar"><h2>Arquivos e links</h2>${pode ? '<button class="btn sm" id="ptlk">+ Link</button>' : ''}</div>${grupo('pre', 'Análise do adversário / pré-jogo')}${grupo('video', 'Vídeos e cortes')}${grupo('outro', 'Outros')}
      <p class="m pt-nota">PDF da análise: salve no Drive/OneDrive e cole o link.</p></div>
      <div class="panel" id="ptadvbox"><h2>Adversário</h2><p class="m">Procurando ${esc(p.adv)} nas súmulas…</p></div></div></div>`;
}
async function ptLigarPre(p) {
  const pode = podePT();
  if (pode) {
    $('#ptvid').onclick = async () => { const u = prompt('Link do vídeo do jogo no YouTube (de preferência "Não listado"):', p.r?.video_url || ''); if (u === null) return; if (u && !ytId(u)) return toast('Não reconheci esse link do YouTube.', true); await ptSalvar(p, { video_url: u || null }); };
    $('#ptpre').onclick = () => { modal(`<h2>Pré-jogo</h2><label class="f"><span>Plano de jogo e observações</span><textarea class="in" id="ptpret" rows="10">${esc(p.r?.pre_jogo || '')}</textarea></label><div class="mfoot"><span></span><div class="row"><button class="btn" id="ptx">Cancelar</button><button class="btn pri" id="pts">Salvar</button></div></div>`); $('#ptx').onclick = fechar; $('#pts').onclick = async () => { await ptSalvar(p, { pre_jogo: $('#ptpret').value.trim() || null }); fechar(); }; };
    $('#ptlk').onclick = () => { modal(`<h2>Novo link</h2><div class="g3"><label class="f"><span>Tipo</span><select class="in" id="lkt">${opts([['pre', 'Análise do adversário / pré-jogo'], ['video', 'Vídeo / corte'], ['outro', 'Outro']], 'pre')}</select></label><label class="f"><span>Nome</span><input class="in" id="lkr" placeholder="Ex.: Análise Vitória-PB"></label></div><label class="f"><span>Link</span><input class="in" id="lku" placeholder="https://…"></label><div class="mfoot"><span></span><div class="row"><button class="btn" id="ptx">Cancelar</button><button class="btn pri" id="pts">Salvar</button></div></div>`);
      $('#ptx').onclick = fechar; $('#pts').onclick = async () => { const url = $('#lku').value.trim(); if (!/^https?:\/\//i.test(url)) return toast('Cole um link começando com https://', true); await ptSalvar(p, { links: [...(p.r?.links || []), { tipo: $('#lkt').value, rotulo: $('#lkr').value.trim() || null, url }] }); fechar(); }; };
    document.querySelectorAll('[data-rmlk]').forEach(b => b.onclick = async () => { if (!confirm('Tirar este link?')) return; const L = [...(p.r?.links || [])]; L.splice(+b.dataset.rmlk, 1); await ptSalvar(p, { links: L }); });
  }
  // adversário nas súmulas (Análise do adversário)
  const box = $('#ptadvbox'); if (!box) return;
  const nz = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  try { if (!S.pt.advCl) { const { data } = await sb.from('adv_clubes').select('id,nome,nome_sumula,qfc'); S.pt.advCl = data || []; }
    const a = nz(p.adv).replace(/(pb|rn|pe|ce)$/, ''), c = a.length >= 4 ? S.pt.advCl.find(x => !x.qfc && (nz(x.nome).includes(a) || nz(x.nome_sumula).includes(a))) : null;
    box.innerHTML = `<h2>Adversário</h2>${c ? `<p><b>${esc(c.nome)}</b> tem súmulas lançadas: provável escalação, minutagem, cartões e gols.</p><button class="btn" id="ptadv">Ver escalações do adversário</button>` : `<p class="m">${esc(p.adv)} ainda não tem súmulas na Análise do adversário.</p>`}`;
    if (c) $('#ptadv').onclick = () => { if (S.adv) { S.adv.clube = c.id; S.adv.aba = 'escalacoes'; } ir('adversarios'); };
  } catch (e) { box.innerHTML = '<h2>Adversário</h2><p class="m">—</p>'; }
}
function ptLigarEventos(p, box) {
  if (!podePT()) return;
  box.querySelectorAll('[data-ev]').forEach(el => { el.style.cursor = 'pointer'; el.onclick = () => ptFormEvento(p, p.ev.find(e => e.id === +el.dataset.ev)); });
}

/* ---------- gravação ---------- */
async function ptGarantir(p) {
  if (p.r) return p.r;
  const { data, error } = await sb.from('partidas').insert({ sessao_id: p.s.id, competicao: p.comp, mando: p.mando }).select().single();
  if (error) throw error; S.pt.rows.push(data); p.r = data; return data;
}
async function ptSalvar(p, campos, reabrir = true) {
  try { const r = await ptGarantir(p);
    const { data, error } = await sb.from('partidas').update({ ...campos, atualizado_em: new Date().toISOString() }).eq('id', r.id).select().single(); if (error) throw error;
    Object.assign(r, data); toast('Salvo.'); if (reabrir) ptAbrir(p.s.id); return data;
  } catch (e) { toast(erroAmigavel(e), true); }
}
function ptFormJogo(p) {
  const s = p.s, r = p.r || {}, esc2 = {};
  modal(`<h2>Dados do jogo</h2>
    <div class="g3"><label class="f"><span>Data</span><input type="date" class="in" id="pfd" value="${esc(s.data)}"></label><label class="f"><span>Horário</span><input type="time" class="in" id="pfh" value="${esc(s.hora ? String(s.hora).slice(0, 5) : '')}"></label>
      <label class="f"><span>Adversário</span><input class="in" id="pfa" value="${esc(s.adversario || p.adv)}"></label>
      <label class="f"><span>Competição</span><input class="in" id="pfc" list="pfcl" value="${esc(p.comp)}"><datalist id="pfcl">${[...new Set([...PT_COMP, ...S.pt.rows.map(x => x.competicao).filter(Boolean)])].map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
      <label class="f"><span>Rodada / fase</span><input class="in" id="pfr" value="${esc(r.rodada || '')}"></label><label class="f"><span>Mando</span><select class="in" id="pfm">${opts(['Casa', 'Fora', 'Neutro'], p.mando)}</select></label>
      <label class="f"><span>Local / estádio</span><input class="in" id="pfl" value="${esc(s.local || '')}"></label><label class="f"><span>Árbitro</span><input class="in" id="pfar" value="${esc(r.arbitro || '')}"></label>
      <label class="f"><span>Sistema</span><input class="in" id="pfs" value="${esc(r.sistema || '')}" placeholder="4-3-3"></label>
      <label class="f"><span>Duração (min)</span><input type="number" class="in" id="pfdu" min="10" max="150" value="${p.dur}"></label></div>
    <h3 class="pt-h">Resultado</h3><div class="g3"><label class="f"><span>Gols QFC</span><input type="number" min="0" class="in" id="pfgn" value="${r.gols_nos ?? ''}" placeholder="${p.gn ?? ''}"></label><label class="f"><span>Gols ${esc(p.adv)}</span><input type="number" min="0" class="in" id="pfga" value="${r.gols_adv ?? ''}" placeholder="${p.ga ?? ''}"></label><span></span>
      <label class="f"><span>1º tempo – QFC</span><input type="number" min="0" class="in" id="pfgn1" value="${r.gols_nos_1t ?? ''}"></label><label class="f"><span>1º tempo – ${esc(p.adv)}</span><input type="number" min="0" class="in" id="pfga1" value="${r.gols_adv_1t ?? ''}"></label></div>
    <small class="m">Em branco = placar pelos gols lançados (“+ Gol / cartão”).</small>
    <div class="lt-escs"><div class="f"><span>Escudo do QFC</span><div class="row"><div class="lt-escf" id="pfenp">${ptEsc('QFC', 48)}</div><input type="file" accept="image/*" id="pfen"></div></div>
      <div class="f"><span>Escudo do adversário</span><div class="row"><div class="lt-escf" id="pfeap">${ptEsc(p.adv, 48)}</div><input type="file" accept="image/*" id="pfea"></div></div></div>
    <label class="f"><span>Comentário pós-jogo</span><textarea class="in" id="pfo" rows="3">${esc(r.obs || '')}</textarea></label>
    <div class="mfoot">${podeSessoes() ? '<button class="btn dan" id="ptdel">Excluir jogo</button>' : '<span></span>'}<div class="row"><button class="btn" id="ptx">Cancelar</button><button class="btn pri" id="pts">Salvar</button></div></div>`, true);
  $('#ptx').onclick = fechar;
  if ($('#ptdel')) $('#ptdel').onclick = async () => {
    if (!confirm(`Excluir o jogo ${ptPlacarTxt(p)} de ${dataBR(s.data)}?\n\nSai do Calendário e do Desfrutar, junto com escalação, gols e cartões lançados. O scout do Pós-jogo, o Live Tagging e o GPS da Fisiologia não são apagados. Não dá para desfazer.`)) return;
    const { error } = await sb.from('sessoes').delete().eq('id', s.id); if (error) return toast(erroAmigavel(error), true);
    S.sessoes = S.sessoes.filter(x => x.id !== s.id); if (p.r) { S.pt.rows = S.pt.rows.filter(x => x.id !== p.r.id); S.pt.at = S.pt.at.filter(x => x.partida_id !== p.r.id); S.pt.ev = S.pt.ev.filter(x => x.partida_id !== p.r.id); }
    fechar(); toast('Jogo excluído.'); S.pt.sel = null; pPartidas(); };
  [['#pfen', 'n'], ['#pfea', 'a']].forEach(([q, k]) => { $(q).onchange = async () => { const f = $(q).files[0]; if (!f) return; try { esc2[k] = await ltLerEscudo(f); $(q + 'p').innerHTML = `<img class="lt-esc" src="${esc2[k]}" style="width:48px;height:48px" alt="">`; } catch (e) { toast('Não consegui ler a imagem.', true); } }; });
  $('#pts').onclick = async () => {
    const n = q => $(q).value === '' ? null : +$(q).value, adv = $('#pfa').value.trim();
    const ses = { data: $('#pfd').value || s.data, hora: $('#pfh').value || null, local: $('#pfl').value.trim() || null, adversario: adv || null };
    const { data: sd, error: se } = await sb.from('sessoes').update(ses).eq('id', s.id).select().single(); if (se) return toast(erroAmigavel(se), true);
    S.sessoes = S.sessoes.map(x => x.id === sd.id ? sd : x);
    for (const [k, nome] of [['n', 'QFC'], ['a', adv || p.adv]]) if (esc2[k]) { const { error } = await sb.from('lt_escudos').upsert({ nome: ltChave(nome), img: esc2[k], atualizado_em: new Date().toISOString() }); if (error) return toast(erroAmigavel(error), true); S.lt.escudos[ltChave(nome)] = esc2[k]; }
    const campos = { competicao: $('#pfc').value.trim() || null, rodada: $('#pfr').value.trim() || null, mando: $('#pfm').value, arbitro: $('#pfar').value.trim() || null, sistema: $('#pfs').value.trim() || null,
      duracao_min: Math.min(150, Math.max(10, n('#pfdu') || 90)), gols_nos: n('#pfgn'), gols_adv: n('#pfga'), gols_nos_1t: n('#pfgn1'), gols_adv_1t: n('#pfga1'), obs: $('#pfo').value.trim() || null };
    fechar(); delete S.pt.ext[s.id]; await ptSalvar(ptP(sd), campos);
  };
}
function ptFormEscalacao(p) {
  const at = S.atletas.filter(a => a.ativo && a.status !== 'Inativo'), N = typeof pjNomesCurtos === 'function' ? pjNomesCurtos(at) : new Map(at.map(a => [a.id, a.nome]));
  const ordP = a => (PT_LINHA[a.posicao] ?? 5) * 10 + (PT_ORD[a.posicao] ?? 1);
  at.sort((a, b) => ordP(a) - ordP(b) || N.get(a.id).localeCompare(N.get(b.id), 'pt'));
  const cur = Object.fromEntries(p.at.map(x => [x.atleta_id, x]));
  modal(`<h2>Escalação e minutos <small class="m">${p.dur}' de jogo</small></h2>
    <p class="m">Marque os relacionados, quem foi titular e o minuto das substituições. Minutos são calculados sozinhos. Expulso: coloque o minuto em “Saiu”.</p>
    <div class="pt-ec"><b id="ptcnt"></b></div>
    <div class="tablewrap pt-escw"><table class="tb pt-esc"><thead><tr><th>Relac.</th><th>Atleta</th><th>Titular</th><th>Nº</th><th>Entrou</th><th>Saiu</th></tr></thead><tbody>
    ${at.map(a => { const x = cur[a.id]; return `<tr data-a="${a.id}" class="${x ? 'on' : ''}"><td><input type="checkbox" data-k="rel"${x ? ' checked' : ''}></td><td><b>${esc(N.get(a.id))}</b><small class="m">${esc(a.posicao || '')}</small></td>
      <td><input type="checkbox" data-k="tit"${x?.titular ? ' checked' : ''}></td><td><input class="in pt-n" data-k="num" value="${x?.numero ?? a.numero ?? ''}"></td><td><input class="in pt-n" data-k="ent" value="${x?.entrou ?? ''}" placeholder="min"></td><td><input class="in pt-n" data-k="sai" value="${x?.saiu ?? ''}" placeholder="min"></td></tr>`; }).join('')}</tbody></table></div>
    <div class="mfoot"><span></span><div class="row"><button class="btn" id="ptx">Cancelar</button><button class="btn pri" id="pts">Salvar escalação</button></div></div>`, true);
  const conta = () => { const rs = [...document.querySelectorAll('.pt-esc tr[data-a]')], rel = rs.filter(t => t.querySelector('[data-k=rel]').checked), tit = rel.filter(t => t.querySelector('[data-k=tit]').checked);
    rs.forEach(t => t.classList.toggle('on', t.querySelector('[data-k=rel]').checked)); $('#ptcnt').innerHTML = `${rel.length} relacionados · <span class="${tit.length === 11 ? '' : 'pt-warn'}">${tit.length} titulares</span>`; };
  document.querySelectorAll('.pt-esc input').forEach(i => i.oninput = i.onchange = () => { const t = i.closest('tr'); if ((i.dataset.k === 'tit' && i.checked) || (['ent', 'num', 'sai'].includes(i.dataset.k) && i.value)) t.querySelector('[data-k=rel]').checked = true; conta(); });
  conta(); $('#ptx').onclick = fechar;
  $('#pts').onclick = async () => {
    const n = v => { v = String(v).trim(); return v === '' ? null : Math.max(0, Math.min(150, parseInt(v, 10))) ; };
    const rows = [...document.querySelectorAll('.pt-esc tr[data-a]')].filter(t => t.querySelector('[data-k=rel]').checked).map(t => { const q = k => t.querySelector(`[data-k=${k}]`);
      const tit = q('tit').checked; return { atleta_id: +t.dataset.a, titular: tit, numero: n(q('num').value), entrou: tit ? null : n(q('ent').value), saiu: n(q('sai').value) }; });
    if (rows.some(r => isNaN(r.numero ?? 0) || isNaN(r.entrou ?? 0) || isNaN(r.saiu ?? 0))) return toast('Use só números nos minutos e na camisa.', true);
    const t = rows.filter(r => r.titular).length; if (t > 11 && !confirm(`São ${t} titulares. Salvar assim mesmo?`)) return;
    try { const r = await ptGarantir(p);
      const del = await sb.from('partida_atletas').delete().eq('partida_id', r.id); if (del.error) throw del.error;
      let ins = { data: [] }; if (rows.length) { ins = await sb.from('partida_atletas').insert(rows.map(x => ({ ...x, partida_id: r.id }))).select(); if (ins.error) throw ins.error; }
      S.pt.at = S.pt.at.filter(x => x.partida_id !== r.id).concat(ins.data); fechar(); toast('Escalação salva.'); S.pt.aba = 'escalacao'; ptAbrir(p.s.id);
    } catch (e) { toast(erroAmigavel(e), true); }
  };
}
function ptFormEvento(p, e) {
  const ed = !!e; e = e || { tipo: 'gol', equipe: 'QFC', tempo: 1 };
  const rel = p.at.length ? S.atletas.filter(a => p.at.some(x => x.atleta_id === a.id)) : S.atletas.filter(a => a.ativo && a.status !== 'Inativo');
  const N = typeof pjNomesCurtos === 'function' ? pjNomesCurtos(rel) : new Map(rel.map(a => [a.id, a.nome]));
  const chips = (sel, id) => `<div class="pj-chips" id="${id}">${rel.sort((a, b) => N.get(a.id).localeCompare(N.get(b.id), 'pt')).map(a => `<button type="button" class="chip${sel === a.id ? ' on' : ''}" data-a="${a.id}">${esc(N.get(a.id))}</button>`).join('')}</div>`;
  let st = { ...e };
  const corpo = () => `<div class="g3"><label class="f"><span>Tipo</span><div class="gol-seg">${[['gol', '⚽ Gol'], ['amarelo', '🟨 Amarelo'], ['vermelho', '🟥 Vermelho']].map(([k, l]) => `<button type="button" data-ti="${k}" class="${st.tipo === k ? 'on' : ''}">${l}</button>`).join('')}</div></label>
      <label class="f"><span>${st.tipo === 'gol' ? 'Gol de' : 'Equipe'}</span><div class="gol-seg">${[['QFC', 'QFC'], ['ADV', p.adv]].map(([k, l]) => `<button type="button" data-eq="${k}" class="${st.equipe === k ? 'on' : ''}">${esc(l)}</button>`).join('')}</div></label>
      <label class="f"><span>Tempo e minuto</span><div class="row"><select class="in" id="evt">${opts([['1', '1º tempo'], ['2', '2º tempo']], String(st.tempo))}</select><input class="in pt-n" id="evm" value="${st.minuto ?? ''}" placeholder="min"></div></label></div>
    ${st.equipe === 'QFC' ? `<label class="f"><span>Atleta</span>${chips(st.atleta_id, 'evat')}</label>${st.tipo === 'gol' ? `<label class="f"><span>Assistência</span>${chips(st.assist_id, 'evas')}</label>` : ''}`
      : `<label class="f"><span>Jogador do ${esc(p.adv)} (opcional)</span><input class="in" id="evn" value="${esc(st.nome || '')}"></label>`}
    ${st.tipo === 'gol' ? `<label class="f"><span>Como foi</span><select class="in" id="evd">${opts(PT_DET, st.detalhe || '', '—')}</select></label>` : ''}`;
  const draw = () => { $('#evbox').innerHTML = corpo(); ligar(); };
  const ler = () => { st.tempo = +$('#evt').value; st.minuto = $('#evm').value === '' ? null : parseInt($('#evm').value, 10); if ($('#evn')) st.nome = $('#evn').value.trim() || null; if ($('#evd')) st.detalhe = $('#evd').value || null; };
  const ligar = () => {
    document.querySelectorAll('[data-ti]').forEach(b => b.onclick = () => { ler(); st.tipo = b.dataset.ti; draw(); });
    document.querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { ler(); st.equipe = b.dataset.eq; draw(); });
    [['evat', 'atleta_id'], ['evas', 'assist_id']].forEach(([id, k]) => { const el = $('#' + id); if (el) el.onclick = ev => { const c = ev.target.closest('[data-a]'); if (!c) return; st[k] = st[k] === +c.dataset.a ? null : +c.dataset.a; el.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', +x.dataset.a === st[k])); }; });
  };
  modal(`<h2>${ed ? 'Editar' : 'Novo'} lance do jogo</h2><div id="evbox"></div>
    <div class="mfoot">${ed ? '<button class="btn dan" id="evdel">Excluir</button>' : '<span></span>'}<div class="row"><button class="btn" id="ptx">Cancelar</button><button class="btn pri" id="pts">Salvar</button></div></div>`, true);
  draw(); $('#ptx').onclick = fechar;
  if ($('#evdel')) $('#evdel').onclick = async () => { if (!confirm('Excluir este lance?')) return; const { error } = await sb.from('partida_eventos').delete().eq('id', e.id); if (error) return toast(erroAmigavel(error), true); S.pt.ev = S.pt.ev.filter(x => x.id !== e.id); fechar(); ptAbrir(p.s.id); };
  $('#pts').onclick = async () => { ler();
    if (st.minuto != null && (isNaN(st.minuto) || st.minuto < 0 || st.minuto > 150)) return toast('Minuto inválido.', true);
    const row = { tipo: st.tipo, equipe: st.equipe, tempo: st.tempo, minuto: st.minuto, atleta_id: st.equipe === 'QFC' ? st.atleta_id || null : null, assist_id: st.equipe === 'QFC' && st.tipo === 'gol' ? st.assist_id || null : null,
      nome: st.equipe === 'ADV' ? st.nome || null : null, detalhe: st.tipo === 'gol' ? st.detalhe || null : null };
    try { const r = await ptGarantir(p);
      const q = ed ? sb.from('partida_eventos').update(row).eq('id', e.id).select().single() : sb.from('partida_eventos').insert({ ...row, partida_id: r.id }).select().single();
      const { data, error } = await q; if (error) throw error;
      S.pt.ev = ed ? S.pt.ev.map(x => x.id === data.id ? data : x) : [...S.pt.ev, data]; fechar(); toast('Lance salvo.'); ptAbrir(p.s.id);
    } catch (er) { toast(erroAmigavel(er), true); } };
}

/* ---------- scout e ao vivo: cria o jogo no módulo já preenchido e liga à partida ---------- */
async function ptScout(p) {
  try {
    if (!p.r?.pj_jogo_id) { if (!podePT()) return;
      const row = { data: p.s.data, equipe: 'QFC', adversario: p.adv, competicao: p.comp, rodada: p.r?.rodada || p.num || null, mando: p.mando, ataque_1t: 'dir' };
      const { data, error } = await sb.from('pj_jogos').insert(row).select().single(); if (error) throw error;
      if (S.pj.jogos) S.pj.jogos.unshift(data); S.pj.lances[data.id] = []; await ptSalvar(p, { pj_jogo_id: data.id }, false); }
    S.pj.jogo = p.r.pj_jogo_id; S.pj.aba = podePJ() ? 'lancar' : 'relatorio'; S.pj.tempo = 1; S.pj.relogio = ''; delete S.pt.ext[p.s.id]; ir('posjogo');
  } catch (e) { toast(erroAmigavel(e), true); }
}
async function ptLive(p) {
  try {
    if (!p.r?.lt_jogo_id) { if (!podePT()) return;
      const row = { data: p.s.data, equipe: 'QFC', adversario: p.adv, competicao: p.comp, rodada: p.r?.rodada || p.num || null, mando: p.mando };
      const { data, error } = await sb.from('lt_jogos').insert(row).select().single(); if (error) throw error;
      if (S.lt.jogos) S.lt.jogos.unshift(data); await ptSalvar(p, { lt_jogo_id: data.id }, false); }
    if (!S.lt.jogos) { const { data } = await sb.from('lt_jogos').select('*').order('data', { ascending: false }); S.lt.jogos = data || []; }
    S.lt.jogo = p.r.lt_jogo_id; S.lt.aba = typeof ltColetar === 'function' && ltColetar() ? 'coleta' : 'resultados'; ir('live');
  } catch (e) { toast(erroAmigavel(e), true); }
}

/* ---------- PDF ---------- */
function ptImprimir(html, nome, retrato = true) {
  document.querySelectorAll('#print-area').forEach(x => x.remove());
  const w = document.createElement('div'); w.id = 'print-area'; w.className = 'ptp'; w.innerHTML = html;
  const stl = document.createElement('style'); stl.textContent = `@page{size:A4 ${retrato ? 'portrait' : 'landscape'};margin:10mm}`;
  document.head.appendChild(stl); document.body.appendChild(w); document.body.classList.add('imprimindo');
  const tt = document.title; document.title = nome;
  setTimeout(() => { window.print(); setTimeout(() => { w.remove(); stl.remove(); document.body.classList.remove('imprimindo'); document.title = tt; }, 500); }, 450);
}
const ptCabPdf = (tit, sub) => `<div class="ptp-cab"><img src="${LOGO}" alt=""><div><small>QFC | DESFRUTAR</small><h1>${esc(tit)}</h1></div><span>${esc(sub)}</span></div>`;
async function ptPdf(p) {
  const X = await ptExtras(p), [A, B] = ptTimes(p);
  const ev = p.ev.map(e => `<tr><td>${e.tempo}ºT ${e.minuto != null ? e.minuto + "'" : ''}</td><td>${e.tipo === 'gol' ? '⚽ Gol' : e.tipo === 'amarelo' ? '🟨 Amarelo' : '🟥 Vermelho'}</td><td>${esc(e.equipe === 'QFC' ? 'QFC' : p.adv)}</td><td>${esc(e.equipe === 'QFC' ? (e.atleta_id ? ptNomeAt(e.atleta_id) : '') : e.nome || '')}${e.assist_id ? ' (assist. ' + esc(ptNomeAt(e.assist_id)) + ')' : ''}</td><td>${esc(e.detalhe || '')}</td></tr>`).join('');
  const st = X.pj && typeof pjStats === 'function' ? pjStats(X.pj.L) : null;
  const html = `<section class="ptp-pg">${ptCabPdf('RELATÓRIO DA PARTIDA', `${dataBR(p.s.data)} · ${p.comp}`)}
    <div class="ptp-pl"><div>${ptEsc(A[0], 56)}<b>${esc(A[0])}</b></div><div class="ptp-g">${A[1] ?? '–'} × ${B[1] ?? '–'}</div><div>${ptEsc(B[0], 56)}<b>${esc(B[0])}</b></div></div>
    <p class="ptp-i">${esc(DIA_LONGO[parse(p.s.data).getDay()])}, ${dataBR(p.s.data)} · ${esc(ptHora(p.s))}${p.s.local ? ' · ' + esc(p.s.local) : ''} · ${esc(p.mando)}${p.r?.arbitro ? ' · árbitro ' + esc(p.r.arbitro) : ''}</p>
    ${ev ? `<h3>Gols e cartões</h3><table class="ptp-t"><thead><tr><th>Min</th><th>Lance</th><th>Equipe</th><th>Atleta</th><th>Detalhe</th></tr></thead><tbody>${ev}</tbody></table>` : ''}
    ${p.at.length ? `<h3>Escalação e minutos</h3>${ptEscPdf(p)}` : ''}
    ${st ? `<h3>Scout</h3><div class="pt-kg ptp-k"><div><b>${st.fN.length} × ${st.fA.length}</b><span>Finalizações</span></div><div><b>${st.alvoN}</b><span>No alvo (QFC)</span></div><div><b>${st.rec.length}</b><span>Recuperações</span></div><div><b>${st.perdas.length}</b><span>Perdas de posse</span></div></div>` : ''}
    ${X.gps?.rs.length ? `<h3>Físico (média do GPS)</h3><div class="pt-kg ptp-k"><div><b>${ptN(ptMed(X.gps.rs, 'dist'))} m</b><span>Distância</span></div><div><b>${ptN(ptMed(X.gps.rs, 'ai'))} m</b><span>Alta intensidade</span></div><div><b>${ptN(ptMed(X.gps.rs, 'n_sprints'), 1)}</b><span>Sprints</span></div><div><b>${ptN(Math.max(...X.gps.rs.map(r => +r.vmax || 0)), 1)} km/h</b><span>Vel. máxima</span></div></div>` : ''}
    ${p.r?.obs ? `<h3>Comentário</h3><p class="pre">${esc(p.r.obs)}</p>` : ''}</section>`;
  ptImprimir(html, `Partida_${p.s.data.replace(/-/g, '')}_${p.adv.replace(/\s+/g, '_')}`);
}
function ptEscPdf(p) {
  const ordP = a => (PT_LINHA[a.posicao] ?? 5) * 10 + (PT_ORD[a.posicao] ?? 1);
  const R = p.at.map(x => ({ x, a: ptAtl(x.atleta_id), min: ptMin(x, p.dur) })).filter(o => o.a).sort((a, b) => (b.x.titular - a.x.titular) || (a.x.titular ? ordP(a.a) - ordP(b.a) : (a.x.entrou ?? 999) - (b.x.entrou ?? 999)));
  const n = (id, t) => p.ev.filter(e => e.atleta_id === id && e.tipo === t && e.equipe === 'QFC' && e.detalhe !== 'Gol contra').length;
  return `<table class="ptp-t"><thead><tr><th>Nº</th><th>Atleta</th><th>Posição</th><th>Participação</th><th>Saiu</th><th>Min</th><th>Gols</th><th>Assist.</th><th>Cartões</th></tr></thead><tbody>${R.map(o => `<tr><td>${esc(String(o.x.numero ?? o.a.numero ?? ''))}</td><td><b>${esc(ptNomeAt(o.a.id))}</b></td><td>${esc(o.a.posicao || '')}</td><td>${o.x.titular ? 'Titular' : o.x.entrou != null ? `Entrou ${o.x.entrou}'` : 'Não entrou'}</td><td>${o.x.saiu != null ? o.x.saiu + "'" : ''}</td><td><b>${o.min}'</b></td><td>${n(o.a.id, 'gol') || ''}</td><td>${p.ev.filter(e => e.assist_id === o.a.id).length || ''}</td><td>${n(o.a.id, 'amarelo') ? '🟨' : ''}${n(o.a.id, 'vermelho') ? '🟥' : ''}</td></tr>`).join('')}</tbody></table>`;
}
function ptPdfTemporada(L, T) {
  const R = T.R, A = ptAtletasTemp(L);
  const html = `<section class="ptp-pg">${ptCabPdf('RESUMO DA TEMPORADA', S.pt.comp || 'Todas as competições')}
    <div class="pt-kg ptp-k"><div><b>${T.j}</b><span>Jogos</span></div><div><b>${T.v}V ${T.e}E ${T.d}D</b><span>Campanha</span></div><div><b>${T.apr ?? '—'}${T.apr != null ? '%' : ''}</b><span>Aproveitamento</span></div><div><b>${T.gp} × ${T.gc}</b><span>Gols pró × contra</span></div></div>
    <h3>Jogos</h3><table class="ptp-t"><thead><tr><th>Data</th><th>Jogo</th><th>Competição</th><th>Res.</th></tr></thead><tbody>${R.map(p => `<tr><td>${dataBR(p.s.data)}</td><td>${esc(ptPlacarTxt(p))}</td><td>${esc(p.comp)}</td><td>${p.res}</td></tr>`).join('') || '<tr><td colspan="4">Sem jogos realizados.</td></tr>'}</tbody></table>
    ${A.lista.length ? `<h3>Minutagem</h3><table class="ptp-t"><thead><tr><th>Atleta</th><th>Relac.</th><th>Titular</th><th>Minutos</th><th>%</th><th>Gols</th><th>Assist.</th></tr></thead><tbody>${A.lista.map(t => `<tr><td>${esc(ptNomeAt(t.id))}</td><td>${t.rel}</td><td>${t.tit}</td><td>${t.min}'</td><td>${A.possivel ? Math.round(t.min / A.possivel * 100) + '%' : ''}</td><td>${t.g || ''}</td><td>${t.a || ''}</td></tr>`).join('')}</tbody></table>` : ''}</section>`;
  ptImprimir(html, 'Temporada_QFC');
}

/* ---------- menu, navegação e encaixes ---------- */
function navPT() {
  const nav = $('#nav'); if (!nav || nav.querySelector('[data-p=partidas]')) return;
  if (typeof pagPermitida === 'function' && typeof modulosPerm === 'function' && modulosPerm() && !pagPermitida('partidas')) { [...nav.querySelectorAll('button')].find(b => b.textContent.trim().startsWith('Amistosos'))?.remove(); return; }
  const b = document.createElement('button'); b.dataset.p = 'partidas'; b.textContent = 'Desfrutar'; b.classList.toggle('on', S.page === 'partidas');
  const old = [...nav.querySelectorAll('button')].find(x => x.textContent.trim().startsWith('Amistosos'));
  if (old) old.replaceWith(b); else { const ref = [...nav.querySelectorAll('.sec')].find(s => /Análise de jogo|Análise do advers|Administra/i.test(s.textContent)); ref ? ref.parentNode.insertBefore(b, ref) : nav.appendChild(b); }
}
const _shellPT = shell;
shell = function () { _shellPT(); navPT(); };
const _irPT = ir;
ir = function (p) {
  if (p !== 'partidas') return _irPT(p);
  if (typeof pagPermitida === 'function' && typeof modulosPerm === 'function' && modulosPerm() && !pagPermitida('partidas')) return _irPT('inicio');
  S.page = p; document.querySelectorAll('#nav button[data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === p));
  pPartidas(); window.scrollTo(0, 0);
};
// jogo clicado no Calendário ou no Painel Geral abre direto a partida
const _verSessaoPT = verSessao;
verSessao = function (id, foco) { const s = S.sessoes.find(x => x.id === id);
  if (s && JOGO_T.includes(s.tipo)) { fechar(); S.pt.sel = id; S.pt.aba = 'resumo'; return ir('partidas'); }
  return _verSessaoPT(id, foco); };
if (document.getElementById('main') && S.perfil) { navPT(); if (S.page === 'partidas') ir('partidas'); }
