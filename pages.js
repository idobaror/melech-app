// ===== דפים (חלק 1): רכיבים משותפים, בית, אירועים, פרטי אירוע, יומן, הגדרות =====
// כל קטע מוצג לפי ההרשאות: can('x') לפעולה, canView('x') לצפייה (כולל "צפייה בכל דבר")

// אירוע בסטטוס "פתוח" — מוצג באפור, כדי להבדיל מסגורים
const isOpenStatus = st => String(st || '').includes('פתוח');

function eventItem(e, sub, extraBadge, href) {
  return `<a class="item${isOpenStatus(e.status) ? ' is-open' : ''}" href="${href || eventHref(e)}">
    ${dateBox(e.date)}
    <div class="grow">
      <div class="title">${esc(e.name)}${e.tickets ? ' <span class="tag-tix">🎟️ כרטיסים</span>' : ''}${e.proposalFor ? ` <span class="tag-for">${esc(e.proposalFor)}</span>` : ''}${e.quoteBy ? ` <span class="tag-by" title="הפיק/ה את ההצעה">📄 ${esc(e.quoteBy)}</span>` : ''}</div>
      <div class="sub">${(() => {
        const meta = [e.startTime ? '⏰ ' + esc(e.startTime) : '', e.quoteAt ? `<span class="muted">(📄 הצעה אחרונה ${esc(e.quoteAt)})</span>` : ''].filter(Boolean).join(' ');
        const rest = sub != null ? sub : esc(e.eventType || '');
        return [meta, rest].filter(Boolean).join(' · ');
      })()}</div>
    </div>
    ${extraBadge || ''}
    <span class="chev">‹</span>
  </a>`;
}

// max/moreHref: מסך קומפקטי — מציג את הראשונים וקישור ל"עוד"
function listCard(title, items, emptyText, headExtra, id, max, moreHref) {
  const shown = max ? items.slice(0, max) : items;
  const more = items.length - shown.length;
  return `<section class="card"${id ? ` id="${id}"` : ''}>
    <div class="card-head"><h2>${title}</h2>${headExtra || ''}</div>
    ${items.length ? `<div class="list">${shown.join('')}</div>${more > 0 ? `<a class="more-link" href="${moreHref || '#/events'}">עוד ${more} ›</a>` : ''}` : `<p class="empty">${emptyText}</p>`}
  </section>`;
}

function optionsHtml(list, current, placeholder = '— בחר —') {
  const opts = (list || []).slice();
  if (current && opts.indexOf(current) < 0) opts.unshift(current);
  return `<option value="">${placeholder}</option>` +
    opts.map(o => `<option value="${esc(o)}" ${o === current ? 'selected' : ''}>${esc(o)}</option>`).join('');
}

const eventOptions = () => cached('opts', () => api('event_options'));

// ---------- שיבוץ: הודעות וואטסאפ ----------
// כל הפרטים התפעוליים של האירוע (בלי מחיר וגבייה) + מה שהלקוח מילא
function eventDetailLines(e, cf) {
  const v = id => { const f = cf && cf.fields ? cf.fields.find(x => x.id === id) : null; return f ? f.value : ''; };
  const address = v('address');
  const lines = [
    `📅 ${fmtDate(e.date)}${e.startTime ? ' · עלייה ' + e.startTime : ''}`,
    e.location ? `📍 ${e.location}` : null,
    address && address !== e.location ? `🏠 כתובת מדויקת: ${address}` : null,
    e.eventType ? `🎭 מוצר: ${e.eventType}` : null,
    v('celebrating') ? `🎉 מה חוגגים: ${v('celebrating')}` : null,
    v('startTime') && v('startTime') !== e.startTime ? `🕘 תחילת האירוע (כניסת קהל): ${v('startTime')}` : null,
    e.amplification ? `🔊 הגברה: ${e.amplification}` : null,
    e.guestCount ? `👥 כמות קהל: ${e.guestCount}` : null,
    v('venueHas') ? `🏛️ יש במקום: ${v('venueHas')}` : null,
    e.additionalShows || v('shows') ? `🎶 מופעים נוספים: ${e.additionalShows || v('shows')}` : null,
    e.notes ? `📝 ${e.notes}` : null
  ];
  const contacts = [
    e.phone ? `• לקוח: ${e.phone}` : null,
    v('producerPhone') ? `• מנהל/מפיק האירוע: ${v('producerPhone')}` : null,
    v('techPhone') ? `• איש טכני באולם: ${v('techPhone')}` : null,
    v('ampPhone') ? `• ספק הגברה: ${v('ampPhone')}` : null,
    v('dj') ? `• דיג'יי: ${v('dj')}` : null
  ].filter(Boolean);
  if (contacts.length) lines.push('', '*אנשי קשר:*', ...contacts);
  return lines.filter(x => x !== null);
}

function crewMessage(e, c, cf) {
  const first = (c.name || '').split(' ')[0];
  return [
    `היי ${first} 👋`,
    `שובצת לאירוע *${e.displayName || e.name}*`,
    c.role ? `🎤 תפקיד: ${c.role}` : null,
    c.note ? `💬 ${c.note}` : null,
    `${CONFIRM_ARRIVAL ? 'לאישור הגעה ולכל הפרטים' : 'לכל הפרטים'}: ${APP_URL}${eventHref(e)}`,
    '',
    ...eventDetailLines(e, cf)
  ].filter(x => x !== null).join('\n');
}

// הודעה אחת לקבוצת הוואטסאפ של הצוות
function crewGroupMessage(e, crew, cf) {
  return [
    `🎤 *${e.displayName || e.name}*`,
    `${CONFIRM_ARRIVAL ? 'לאישור הגעה ולפרטים' : 'לכל הפרטים'}: ${APP_URL}${eventHref(e)}`,
    '',
    ...eventDetailLines(e, cf),
    '',
    '*הצוות:*',
    ...crew.map(c => `• ${c.name}${c.role ? ' — ' + c.role : ''}`)
  ].filter(x => x !== null).join('\n');
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const t = document.createElement('textarea');
    t.value = text; document.body.appendChild(t); t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (er) {}
    t.remove();
    return ok;
  }
}

// אישור הגעה של צוות — כבוי: מי שמורשה לשבץ משבץ, בלי המתנה לאישור
const CONFIRM_ARRIVAL = false;

function confirmBadge(c) {
  if (!CONFIRM_ARRIVAL) return '';
  if (c.confirm === 'מאשר') return '<span class="badge ok">✓ מאשר</span>';
  if (c.confirm === 'לא זמין') return '<span class="badge bad">✗ לא זמין</span>';
  return '<span class="badge warn">ממתין לאישור</span>';
}

// ---------- הערות לאירוע ----------
function notesHtml(list, showEvent) {
  if (!list.length) return '<p class="empty">אין הערות עדיין</p>';
  const manage = can('notes_manage');
  return list.map(n => {
    const mine = n.userId === S.user.id;
    const actions = showEvent ? '' : (mine || can('admin')) ? `<div class="fb-actions">
        ${mine ? `<button class="link-btn" data-note-edit="${esc(n.id)}">✏️ ערוך</button>` : ''}
        <button class="link-btn danger-link" data-note-del="${esc(n.id)}">🗑️ מחק</button></div>` : '';
    return `
    <div class="fb ${n.status === 'פתוח' ? 'open' : ''}" data-note="${esc(n.id)}">
      <div class="fb-head"><b>${esc(n.name)}</b> <span class="muted small">${esc(n.created)}</span>
        ${n.status === 'פתוח' ? (manage ? `<button class="btn sm secondary" data-resolve="${esc(n.id)}">✓ טופל</button>` : '<span class="badge warn">פתוח</span>') : '<span class="badge ok">טופל</span>'}
      </div>
      ${showEvent && n.eventName ? `<div class="small muted">${esc(n.eventName)} · ${esc(fmtDate(n.eventDate))}</div>` : ''}
      <div class="fb-text">${esc(n.text)}</div>
      ${actions}
    </div>`;
  }).join('');
}

function bindResolve(el, onDone) {
  $$('[data-resolve]', el).forEach(b => b.addEventListener('click', async ev => {
    ev.preventDefault(); ev.stopPropagation();
    b.disabled = true;
    busy(true, 'מעדכן…');
    try { await api('notes_resolve', { id: b.dataset.resolve }); toast('סומן כטופל ✅', 'ok'); await onDone(); }
    catch (err) { toast(err.message, 'bad'); b.disabled = false; }
    finally { busy(false); }
  }));
}

function notesSection(list) {
  if (!can('notes_write') && !list.length) return '';
  return `<section class="card">
    <h2>💬 הערות לאירוע</h2>
    <p class="small muted" style="margin-top:0">${canView('notes_manage') ? 'כל ההערות מהצוות' : 'ההערות שלך — מגיעות למנהל'}</p>
    <div id="fb-list">${notesHtml(list)}</div>
    ${can('notes_write') ? `<textarea id="fb-text" rows="2" placeholder="משהו חסר, תקלה, הערה לפעם הבאה…"></textarea>
    <button class="btn secondary block" id="fb-add" style="margin-top:10px">שלח הערה</button>` : ''}
  </section>`;
}

function bindNotes(el, e) {
  const redraw = list => { $('#fb-list', el).innerHTML = notesHtml(list); rebind(); };
  const reload = async () => redraw((await api('event_get', { row: e.row, key: e.key })).notes);
  const rebind = () => {
    bindResolve(el, reload);
    $$('[data-note-edit]', el).forEach(b => b.addEventListener('click', () => {
      const box = b.closest('.fb');
      const textEl = $('.fb-text', box);
      const old = textEl.textContent;
      textEl.innerHTML = `<textarea rows="3">${esc(old)}</textarea>
        <div class="btn-row" style="margin-top:6px"><button class="btn sm ghost" data-cancel>ביטול</button><button class="btn sm" data-save>שמור</button></div>`;
      $('.fb-actions', box).hidden = true;
      $('[data-cancel]', textEl).addEventListener('click', () => { textEl.textContent = old; $('.fb-actions', box).hidden = false; });
      $('[data-save]', textEl).addEventListener('click', async () => {
        busy(true, 'שומר…');
        try { redraw(await api('notes_edit', { id: b.dataset.noteEdit, text: $('textarea', textEl).value })); toast('ההערה עודכנה ✅', 'ok'); }
        catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
      });
    }));
    $$('[data-note-del]', el).forEach(b => b.addEventListener('click', async () => {
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'בטוח? לחץ שוב'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = '🗑️ מחק'; } }, 4000); return; }
      busy(true, 'מוחק…');
      try { redraw(await api('notes_delete', { id: b.dataset.noteDel })); toast('ההערה נמחקה', 'ok'); }
      catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
    }));
  };
  rebind();
  const add = $('#fb-add', el);
  if (add) add.addEventListener('click', async () => {
    const text = $('#fb-text', el).value.trim();
    if (!text) return;
    busy(true, 'שולח…');
    try {
      redraw(await api('notes_add', { row: e.row, key: e.key, text }));
      $('#fb-text', el).value = '';
      toast('ההערה נשלחה ✅', 'ok');
    } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
  });
}

// ---------- בקשות — רכיבים משותפים ----------
function reqStatusBadge(q) {
  const cls = { 'ממתין': 'warn', 'אושר': 'ok', 'נענה': 'ok', 'לא אושר': 'bad', 'בוטל': '' }[q.status] || '';
  return `<span class="badge ${cls}">${esc(q.status)}</span>`;
}

function waitingFor(ts) {
  const h = Math.floor((Date.now() - ts) / 3600000);
  if (h < 1) return 'עכשיו';
  if (h < 24) return `לפני ${h} שע׳`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'אתמול' : `לפני ${d} ימים`;
}

function reqItem(q) {
  const who = q.toMe ? `מאת ${q.fromName}` : `אל ${q.toName}`;
  return `<a class="item req-item ${q.urgent && q.status === 'ממתין' ? 'urgent' : ''}" href="#/request/${encodeURIComponent(q.id)}">
    <div class="req-ico">${q.type === 'approval' ? '✅' : '❓'}</div>
    <div class="grow">
      <div class="title">${q.urgent && q.status === 'ממתין' ? '🔴 ' : ''}${esc(q.subject)}</div>
      <div class="sub">${esc(who)} · ${esc(waitingFor(q.createdTs))}${q.eventName ? ' · 🎤 ' + esc(q.eventName) : ''}${q.due && q.status === 'ממתין' ? ' · עד ' + esc(fmtDate(q.due)) : ''}</div>
    </div>
    ${reqStatusBadge(q)}
    <span class="chev">‹</span>
  </a>`;
}

// בקשות שכבר נענו — ממוזערות בתוך "✔️ נענו (N)", נפתחות בלחיצה
function reqListFolded(list) {
  const pending = list.filter(q => q.status === 'ממתין');
  const done = list.filter(q => q.status !== 'ממתין');
  return (pending.length ? `<div class="list">${pending.map(reqItem).join('')}</div>` : '') +
    (done.length ? `<details class="req-done"><summary>✔️ נענו (${done.length})</summary><div class="list">${done.map(reqItem).join('')}</div></details>` : '');
}

function requestsSection(d, e) {
  const list = d.requests || [];
  if (!list.length && !can('requests')) return '';
  return `<section class="card">
    <div class="card-head"><h2>📨 שאלות ובקשות אישור</h2>
      ${can('requests') ? `<a class="btn sm secondary" href="#/request-new?row=${e.row}&k=${encodeURIComponent(e.key)}">+ חדשה</a>` : ''}</div>
    ${list.length ? reqListFolded(list) : '<p class="empty">אין בקשות על האירוע הזה</p>'}
  </section>`;
}

// ---------- אישור הגעה של איש הצוות ----------
function myConfirmSection(d) {
  if (!d.myRole && d.myConfirm === '') return '';
  if (!d.crew.some(c => c.userId === S.user.id)) return '';
  if (!CONFIRM_ARRIVAL) return d.myRole || d.myNote ? `<section class="card"><h2>🎤 שובצת לאירוע הזה</h2>
    ${d.myRole ? `<p class="small" style="margin-top:0">התפקיד שלך: <span class="badge brand">${esc(d.myRole)}</span></p>` : ''}
    ${d.myNote ? `<div class="note-box">📝 ${esc(d.myNote)}</div>` : ''}</section>` : '';
  const st = d.myConfirm;
  const title = st === 'מאשר' ? '✓ אישרת הגעה' : st === 'לא זמין' ? '✗ הודעת שאתה לא זמין' : '👋 שובצת לאירוע הזה — מגיע?';
  return `<section class="card confirm-card ${st === 'ממתין' ? 'pending' : ''}" id="my-confirm">
    <h2>${title}</h2>
    ${d.myRole ? `<p class="small" style="margin-top:0">התפקיד שלך: <span class="badge brand">${esc(d.myRole)}</span></p>` : ''}
    ${d.myNote ? `<div class="note-box" style="margin-bottom:10px">📝 ${esc(d.myNote)}</div>` : ''}
    <div class="btn-row" style="margin-top:6px">
      <button class="btn ${st === 'מאשר' ? '' : 'secondary'}" data-confirm="yes">✓ מאשר הגעה</button>
      <button class="btn ${st === 'לא זמין' ? 'danger' : 'ghost'}" data-confirm="no">✗ לא זמין</button>
    </div>
    <div id="no-reason" hidden>
      <label>סיבה (תגיע למי ששיבץ)</label><input id="no-reason-text" placeholder="למשל: חתונה משפחתית">
      <button class="btn danger block" id="no-send" style="margin-top:8px">שלח "לא זמין"</button>
    </div>
  </section>`;
}

function bindMyConfirm(el, e) {
  const box = $('#my-confirm', el);
  if (!box || !CONFIRM_ARRIVAL) return;
  const send = async (status, reason) => {
    busy(true, 'שולח…');
    try {
      await api('assign_confirm', { row: e.row, key: e.key, status, reason });
      toast(status === 'yes' ? 'אישרת הגעה ✅' : 'עדכנו שאתה לא זמין', 'ok');
      route();
    } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
  };
  $('[data-confirm="yes"]', box).addEventListener('click', () => send('yes'));
  $('[data-confirm="no"]', box).addEventListener('click', () => { $('#no-reason', box).hidden = false; $('#no-reason-text', box).focus(); });
  $('#no-send', box).addEventListener('click', () => send('no', $('#no-reason-text', box).value.trim()));
}

// ---------- יומן שינויים ----------
function historySection(d) {
  if (!d.history) return '';
  return `<section class="card">
    <details>
      <summary><b>🕘 יומן שינויים</b> <span class="muted small">(${d.history.length})</span></summary>
      ${d.history.length ? d.history.map(h => `
        <div class="hist"><div class="small muted">${esc(h.ts)} · ${esc(h.by)}</div>
        <div><b>${esc(h.action)}</b>${h.details ? ' — ' + esc(h.details) : ''}</div></div>`).join('') : '<p class="empty">אין שינויים עדיין</p>'}
    </details>
  </section>`;
}

// =====================================================
// בית
// =====================================================
PAGES.home = {
  perm: null, title: 'בית',
  async render(el, r, alive) {
    const d = await api('home');
    if (!alive()) return;
    const c = d.counts;
    let h = `<p class="muted" style="margin:0 0 8px">שלום ${esc(S.user.name)} 👋</p>`;

    // בקשות שמחכות לי — הכי למעלה
    if (d.requestsToMe.length) {
      h += `<section class="card attention"><div class="card-head"><h2>📨 ממתין לתשובתך (${d.requestsToMe.length})</h2></div>
        <div class="list">${d.requestsToMe.map(reqItem).join('')}</div></section>`;
    }

    const kpis = [];
    if ('upcoming' in c) kpis.push(`<a class="kpi" href="#/events?f=upcoming"><b>${c.upcoming}</b><span>אירועים קרובים</span></a>`,
      `<a class="kpi ${c.noCrew ? 'alert' : ''}" href="#/events?f=nocrew"><b>${c.noCrew}</b><span>בלי צוות</span></a>`);
    if (CONFIRM_ARRIVAL && c.declined) kpis.push(`<a class="kpi alert" href="#declined-card" data-scroll="declined-card"><b>${c.declined}</b><span>לא זמינים — להחליף</span></a>`);
    if ('waitingForQuote' in c) kpis.push(`<a class="kpi ${c.waitingForQuote ? 'alert' : ''}" href="${canView('events_all') ? '#/events?f=waiting' : '#/quote'}"><b>${c.waitingForQuote}</b><span>ממתינים להצעה</span></a>`);
    if ('unpaid' in c) kpis.push(`<a class="kpi ${c.unpaid ? 'alert' : ''}" href="${canView('events_all') ? '#/events?f=unpaid' : '#/home'}"><b>${c.unpaid}</b><span>לגבייה</span></a>`);
    if ('openNotes' in c) kpis.push(`<a class="kpi ${c.openNotes ? 'alert' : ''}" href="#notes-card" data-scroll="notes-card"><b>${c.openNotes}</b><span>הערות פתוחות</span></a>`);
    if (kpis.length) h += `<div class="kpis">${kpis.join('')}</div>`;

    const actions = [];
    if (can('event_create') && writeOn('MAIN')) actions.push('<a class="btn" href="#/new">+ פנייה חדשה</a>');
    if (can('requests')) actions.push('<a class="btn secondary" href="#/request-new">📨 שאלה / בקשת אישור</a>');
    if (actions.length) h += `<div class="chips-row" style="margin:0 0 10px">${actions.join('').replace(/class="btn secondary"/g, 'class="chip-btn"').replace(/class="btn"/g, 'class="chip-btn brand"')}</div>`;

    // אירועים שלי — עם בקשת אישור הגעה
    const mine = d.myEvents.map(e => eventItem(e, esc([e.startTime, e.location].filter(Boolean).join(' · ')),
      (!CONFIRM_ARRIVAL ? '' : e.confirm === 'ממתין' ? '<span class="badge warn">לאשר הגעה</span>' : e.confirm === 'לא זמין' ? '<span class="badge bad">לא זמין</span>' : '') +
      (e.myRole ? ` <span class="badge brand">${esc(e.myRole)}</span>` : '')));
    if (mine.length || !kpis.length) {
      h += listCard(`🎤 האירועים שלי${CONFIRM_ARRIVAL && c.toConfirm ? ` <span class="badge warn">${c.toConfirm} לאשר</span>` : ''}`, mine, 'אין לך אירועים קרובים');
    }

    if (CONFIRM_ARRIVAL && d.declined && d.declined.length) {
      h += listCard('⚠️ הודיעו שהם לא זמינים', d.declined.map(e =>
        eventItem(e, `<b>${esc(e.who)}</b>${e.role ? ' (' + esc(e.role) + ')' : ''}${e.reason ? ' — ' + esc(e.reason) : ''}`, '<span class="badge bad">להחליף</span>')), '', '', 'declined-card');
    }

    if (d.openNotes && d.openNotes.length) {
      h += `<section class="card" id="notes-card"><h2>💬 הערות מהשטח</h2>${notesHtml(d.openNotes, true)}</section>`;
    }

    if (d.requestsMine && d.requestsMine.length) {
      h += `<section class="card"><div class="card-head"><h2>📤 בקשות ששלחתי</h2><a class="small" href="#/requests?box=out">הכול</a></div>${reqListFolded(d.requestsMine)}</section>`;
    }

    if (d.waitingForQuote) {
      const inqSub = e => esc([inquiryText(e.inquiryAt), e.location].filter(Boolean).join(' · '));
      const hEdit = canSetHandler() && (d.handlerOptions || []).length > 0;
      h += listCard('⏳ ממתינים להצעת מחיר', d.waitingForQuote.map(e => can('quotes')
        ? eventItem(e, inqSub(e), handlerChip(e, hEdit) + ' <span class="badge brand">📄 להצעה</span>', `#/quote?row=${e.row}&k=${encodeURIComponent(e.key)}`)
        : eventItem(e, inqSub(e), handlerChip(e, hEdit))), 'אין פניות שממתינות להצעה 🎉', c.waitingMine ? `<span class="badge brand">👤 ${c.waitingMine} שלך</span>` : '', 'waiting-card', 4, canView('events_all') ? '#/events?f=waiting' : '#/quote');
    }
    if (d.upcoming) {
      h += listCard('📅 אירועים קרובים', d.upcoming.map(e =>
        eventItem(e, null, e.hasCrew ? '' : '<span class="badge warn">ללא צוות</span>')),
        'אין אירועים קרובים', '', '', 5, '#/events?f=upcoming');
    }
    if (d.unpaid && d.unpaid.length) {
      h += listCard('💰 לגבייה — קרו ולא שולמו', d.unpaid.map(e => eventItem(e, esc(e.total != null ? `נחתם ${money(e.total)} · שולם ${money(e.total - e.balance)}` : (e.officeStatus || 'לא הוזן סכום')), `<span class="badge bad">${e.balance != null ? 'יתרה ' + money(e.balance) : 'לגבות'}</span>`)), '', '', '', 4, '#/events?f=unpaid');
    }
    if (d.newRequests && d.newRequests.length) {
      h += listCard('🆕 פניות מהשבוע האחרון', d.newRequests.map(e => eventItem(e, null, statusBadge(e.status))), '', '', '', 4, '#/events');
    }
    if (d.sbFree && d.sbFree.length) {
      h += listCard('🟡 S.B. — התאריך פנוי', d.sbFree.map(e => eventItem(e, esc(e.eventType || ''), '<span class="badge ok">פנוי</span>')), '', `<span class="badge">${d.sbFree.length}</span>`, 'sb-free-card', 5, '#/events?f=sb');
    }
    if (d.sbPast && d.sbPast.length) {
      const canDrop = can('sales');
      h += `<section class="card" id="sb-past-card"><div class="card-head"><h2>⌛ S.B. שהתאריך שלהם עבר</h2><span class="badge">${d.sbPast.length}</span></div>
        <div class="list">${d.sbPast.map(e => `<div class="item" data-sbp="${e.row}">
          ${dateBox(e.date)}
          <a class="grow" href="${eventHref(e)}" style="color:inherit;text-decoration:none"><div class="title">${esc(e.name)}</div><div class="small muted">${esc(e.eventType || '')}</div></a>
          ${canDrop ? `<button class="btn sm secondary" type="button" data-sb-drop="${e.row}">❌ סמן "נפל"</button>` : ''}
        </div>`).join('')}</div>
        ${canDrop && d.sbPast.length > 1 ? `<button class="btn ghost block" type="button" id="sb-drop-all" style="margin-top:8px">❌ סמן את כולם "נפל" (${d.sbPast.length})</button>` : ''}
      </section>`;
    }
    if (d.followUps && d.followUps.length) {
      h += `<section class="card"><h2>📝 פולואפ מכירות</h2>${d.followUps.slice(0, 4).map(e => `
        <a class="item" href="${eventHref(e)}" style="align-items:flex-start">
          ${dateBox(e.date)}
          <div class="grow"><div class="title">${esc(e.name)} ${statusBadge(e.status)}</div>
          <div class="small muted clamp2">${esc(e.followUp.split(/\n/).filter(Boolean).slice(-1)[0] || '')}</div></div>
        </a>`).join('')}</section>`;
    }
    if (!kpis.length) h += `<a class="btn ghost block" href="#/calendar">📅 ליומן שלי</a>`;
    if (canView('summary')) h += `<a class="btn ghost block" href="#/summary" style="margin-top:10px">📊 סיכום שבועי</a>`;

    el.innerHTML = h;
    bindResolve(el, route);
    if (d.sbPast && d.sbPast.length) {
      const drop = async (list, btn) => {
        if (btn) btn.disabled = true;
        let ok = 0;
        for (const e of list) {
          try { await api('event_update', { row: e.row, key: e.key, fields: { status: 'נפל' } }); ok++; }
          catch (err) { toast('⚠️ ' + e.name + ': ' + err.message, 'bad'); }
        }
        if (ok) toast(ok === 1 ? 'סומן "נפל" ✅' : `${ok} אירועים סומנו "נפל" ✅`, 'ok');
        S.cache.events = null;
        route(true);
      };
      $$('[data-sb-drop]', el).forEach(b => b.addEventListener('click', () => drop(d.sbPast.filter(x => String(x.row) === b.dataset.sbDrop), b)));
      const all = $('#sb-drop-all', el);
      if (all) all.addEventListener('click', () => drop(d.sbPast.slice(), all));
    }
    if (d.waitingForQuote) bindHandlerChips(el, row => d.waitingForQuote.find(x => String(x.row) === row), d.handlerOptions);
    // קישורי גלילה בתוך הדף (לא משנים את הכתובת)
    $$('[data-scroll]', el).forEach(a => a.addEventListener('click', ev => {
      ev.preventDefault();
      const t = document.getElementById(a.dataset.scroll);
      if (t) t.scrollIntoView({ behavior: 'smooth' });
    }));
  }
};

// =====================================================
// רשימת אירועים
// =====================================================
// מתג רשימה / חודש — העמוד זוכר מה נבחר בפעם האחרונה
function eventsViewPref(v) {
  try { if (v) localStorage.setItem('mk_events_view', v); return localStorage.getItem('mk_events_view') || 'list'; } catch (e) { return v || 'list'; }
}
function eventsViewSwitch(active) {
  return `<div class="view-switch">
    <a href="#/events?v=list" class="${active === 'list' ? 'on' : ''}">📋 רשימה</a>
    <a href="#/calendar" class="${active === 'calendar' ? 'on' : ''}">📅 חודש</a>
  </div>`;
}

PAGES.events = {
  perm: null, title: 'אירועים',
  async render(el, r, alive) {
    if (!r.q.toString() && eventsViewPref() === 'calendar') { location.replace('#/calendar'); return; }
    eventsViewPref('list');
    const all = canView('events_all');
    const events = all ? await api('events_list', { standby: 1 }) : await api('my_events', { includePast: true });
    if (!alive()) return;
    if (all) S.cache.events = { v: events.filter(e => !e.standby), t: Date.now() };   // שאר המסכים — בלי S.B.

    const filters = [['upcoming', 'קרובים']];
    if (all) filters.push(['nocrew', 'בלי צוות'], ['host', '👑 מלך מארח'], ['singer', '🎤 מופעי זמר']);
    if (canView('sales')) filters.push(['waiting', 'ממתינים להצעה']);
    if (canView('billing')) filters.push(['unpaid', 'לגבייה']);
    filters.push(['past', 'עבר']);
    if (all) filters.push(['happened', 'קרו'], ['dropped', 'נפלו'], ['sb', 'S.B.']);
    if (all) filters.push(['all', 'הכול']);
    let f = r.q.get('f') || 'upcoming';
    if (!filters.some(x => x[0] === f)) f = 'upcoming';
    let q = '';
    // ריכוז לפי איש צוות (במקום הלשונית בגיליון)
    const people = {};
    if (all) events.forEach(e => (e.crewList || []).forEach(c => { people[c.id] = c.name; }));
    let person = r.q.get('p') || '';
    if (person && !people[person]) person = '';
    // ריכוז לפי מי שהפיק את ההצעה
    const authors = [...new Set(events.map(e => e.quoteBy).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'he'));
    let by = r.q.get('by') || '';
    if (by && !authors.includes(by)) by = '';
    const setUrl = () => history.replaceState(null, '', `#/events?f=${f}${person ? '&p=' + encodeURIComponent(person) : ''}${by ? '&by=' + encodeURIComponent(by) : ''}${hf ? '&h=' + encodeURIComponent(hf) : ''}`);

    el.innerHTML = `
      ${eventsViewSwitch('list')}
      ${can('event_create') && writeOn('MAIN') ? '<a class="btn block" href="#/new" style="margin-bottom:12px">+ פנייה חדשה</a>' : ''}
      <input id="ev-search" type="search" placeholder="🔍 חיפוש לפי שם, מיקום, סוג או 4 ספרות טלפון" style="margin-bottom:10px">
      ${Object.keys(people).length ? `<select id="ev-person" style="margin-bottom:10px"><option value="">👥 כל הצוות</option>${Object.keys(people).sort((a, b) => people[a].localeCompare(people[b], 'he')).map(id => `<option value="${esc(id)}" ${id === person ? 'selected' : ''}>${esc(people[id])}</option>`).join('')}</select>` : ''}
      ${authors.length ? `<select id="ev-by" style="margin-bottom:10px"><option value="">📄 הצעות של: כולם</option>${authors.map(n => `<option value="${esc(n)}" ${n === by ? 'selected' : ''}>📄 הצעות של: ${esc(n)}</option>`).join('')}</select>` : ''}
      <div class="chips chips-wrap">${filters.map(([k, t]) => `<button class="chip" data-f="${k}">${t}</button>`).join('')}</div>
      ${canView('sales') ? `<select id="ev-handler" style="margin-bottom:10px;display:none"><option value="">👤 כל המטפלים</option><option value="me">👤 שלי</option><option value="none">👤 לא משויכות</option></select>` : ''}
      <section class="card"><div id="ev-list" class="list"></div></section>`;
    let hf = r.q.get('h') || '';
    let hOpts = [];
    const hEdit = all && canSetHandler();
    if (hEdit) eventOptions().then(o => {
      hOpts = o.handlerOptions || [];
      const hs = $('#ev-handler', el);
      if (hs) { hs.insertAdjacentHTML('beforeend', hOpts.filter(u => u.id !== S.user.id).map(u => `<option value="${esc(u.id)}">👤 ${esc(u.name)}</option>`).join('')); hs.value = hf; }
    }).catch(() => {});

    const today = todayIso();
    const canStatus = all && can('sales') && writeOn('MAIN');   // "סטטוס" הוא שדה של מכירות
    const itemHtml = e => all
      ? (person
        ? (c => eventItem(e, esc([c.role, e.location].filter(Boolean).join(' · ')), confirmBadge(c)))((e.crewList || []).find(c => c.id === person))
        : eventItem(e, esc([f === 'waiting' || !e.status ? inquiryText(e.inquiryAt) : '', e.eventType, e.location].filter(Boolean).join(' · ')), (!e.status || e.handler ? handlerChip(e, hEdit) + ' ' : '') + (canStatus ? statusBadge(e.status).replace('<span class="badge', `<span role="button" tabindex="0" title="שינוי סטטוס" data-st-row="${e.row}" class="st-edit badge`) : statusBadge(e.status)) + (e.crew ? ` <span class="badge">👥 ${e.crew}</span>` : '')))
      : eventItem(e, esc([e.myRole, e.location].filter(Boolean).join(' · ')), confirmBadge(e));
    // קרו / נפלו: מקובץ לפי שנה ← חודש (מהחדש לישן). פתוח/סגור נשמר בין ציורים
    const openGroups = new Set();
    const grouped = list => {
      const years = {};
      list.forEach(e => { const y = e.date ? e.date.slice(0, 4) : 'ללא תאריך', m = e.date ? e.date.slice(0, 7) : ''; ((years[y] = years[y] || {})[m] = years[y][m] || []).push(e); });
      const open = id => (q || openGroups.has(id)) ? ' open' : '';
      return Object.keys(years).sort((a, b) => b.localeCompare(a)).map(y => {
        const months = years[y];
        const n = Object.values(months).reduce((s, l) => s + l.length, 0);
        const inner = Object.keys(months).sort((a, b) => b.localeCompare(a)).map(m => {
          const label = m ? MONTHS[+m.slice(5) - 1] : 'ללא תאריך';
          return `<details class="ev-grp ev-month" data-g="${m || y + '-'}"${open(m || y + '-')}><summary>${esc(label)} <span class="badge">${months[m].length}</span></summary><div class="list">${months[m].map(itemHtml).join('')}</div></details>`;
        }).join('');
        return `<details class="ev-grp ev-year" data-g="${y}"${open(y)}><summary>${esc(y)} <span class="badge">${n}</span></summary>${inner}</details>`;
      }).join('');
    };
    const draw = () => {
      $$('.chip', el).forEach(c => c.classList.toggle('on', c.dataset.f === f));
      const hSel = $('#ev-handler', el);
      if (hSel) hSel.style.display = f === 'waiting' ? '' : 'none';
      const list = events.filter(e => {
        if (q && !(`${e.name} ${e.location} ${e.eventType} ${e.status} ${e.quoteBy || ''}`.toLowerCase().includes(q)) && !(/^\d{3,4}$/.test(q) && e.phone4 && e.phone4.endsWith(q))) return false;
        if (person && !(e.crewList || []).some(c => c.id === person)) return false;
        if (by && e.quoteBy !== by) return false;
        if (f === 'waiting' && hf && (hf === 'none' ? e.handlerId : hf === 'me' ? e.handlerId !== S.user.id : e.handlerId !== hf)) return false;
        if (f === 'sb') return !!e.standby;
        if (e.standby) return false;   // S.B. — רק בסינון שלו
        const active = all ? e.status && e.status !== 'נפל' : true;   // "האירועים שלי" כבר בלי נופלים
        switch (f) {
          case 'happened': return /קרה|הושלם/.test(e.status || '') || (e.date && e.date < today && ['סגור', 'בסגירה'].includes(e.status));
          case 'dropped': return /^נפל/.test(e.status || '');
          case 'upcoming': return active && e.date && e.date >= today;
          case 'nocrew': return active && e.date && e.date >= today && !e.crew;
          case 'host': return active && e.date && e.date >= today && /מארח/.test(e.eventType || '');        // מלך מארח 1/2/3 — הכול יחד
          case 'singer': return active && e.date && e.date >= today && /מופע זמר/.test(e.eventType || '');
          case 'waiting': return !e.status;
          case 'unpaid': return e.unpaid === true;   // השרת מחשב: קרה, עבר, "חשבונות" לא "הושלם", ולא שולם לפי הרישום
          case 'past': return e.date && e.date < today;
          default: return true;
        }
      });
      list.sort((a, b) => f === 'past' ? (b.date || '').localeCompare(a.date || '')
        : f === 'waiting' ? (b.inquiryAt || '').localeCompare(a.inquiryAt || '') || b.row - a.row   // הפנייה החדשה למעלה
        : (a.date || '9999').localeCompare(b.date || '9999'));
      const isGrouped = f === 'happened' || f === 'dropped' || f === 'past';
      $('#ev-list', el).innerHTML = (by ? `<p class="small muted" style="margin:0 0 6px">📄 ${esc(by)} — ${list.length} אירועים</p>` : '')
        + (isGrouped && list.length ? `<p class="small muted" style="margin:0 0 6px">${list.length} אירועים · לחץ על שנה ואז על חודש</p>` : '')
        + (list.length
        ? (isGrouped ? grouped(list) : list.slice(0, 200).map(itemHtml).join(''))
        : `<p class="empty">${all ? 'לא נמצאו אירועים' : 'אין אירועים שאתה משובץ אליהם'}</p>`);
    };
    if (!all) $('#ev-search', el).placeholder = '🔍 חיפוש באירועים שלי';
    // שינוי סטטוס ישר מהרשימה: לחיצה על הסטטוס → שאלת וידוא → בחירת סטטוס חדש
    $('#ev-list', el).addEventListener('click', ev => {
      const hb = ev.target.closest('.h-edit');
      if (hb) {
        ev.preventDefault(); ev.stopPropagation();
        const e = events.find(x => String(x.row) === hb.dataset.hRow);
        if (e) handlerDialog(e, hOpts, () => draw());
        return;
      }
      const b = ev.target.closest('.st-edit');
      if (!b) return;
      ev.preventDefault(); ev.stopPropagation();
      const e = events.find(x => String(x.row) === b.dataset.stRow);
      if (e) changeStatusDialog(e, () => draw());
    }, true);
    $('#ev-list', el).addEventListener('toggle', ev => {
      const d = ev.target.closest && ev.target.closest('details.ev-grp');
      if (d && !q) d.open ? openGroups.add(d.dataset.g) : openGroups.delete(d.dataset.g);
    }, true);
    $('#ev-list', el).addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.closest('.st-edit, .h-edit')) { ev.preventDefault(); ev.target.click(); } });
    const hSel = $('#ev-handler', el);
    if (hSel) hSel.addEventListener('change', () => { hf = hSel.value; setUrl(); draw(); });
    const sel = $('#ev-person', el);
    if (sel) sel.addEventListener('change', () => { person = sel.value; setUrl(); draw(); });
    const bySel = $('#ev-by', el);
    // בחירת מפיק → כל האירועים שלו (גם עבר), אלא אם בחרו סינון אחר
    if (bySel) bySel.addEventListener('change', () => { by = bySel.value; if (by && f === 'upcoming' && filters.some(x => x[0] === 'all')) f = 'all'; setUrl(); draw(); });
    $$('.chip', el).forEach(c => c.addEventListener('click', () => { f = c.dataset.f; setUrl(); draw(); }));
    $('#ev-search', el).addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); draw(); });
    draw();
  }
};

// חלון שינוי סטטוס: שלב 1 — וידוא ("בטוח?"), שלב 2 — בחירת הסטטוס החדש ושמירה
async function changeStatusDialog(e, done) {
  const dlg = document.createElement('dialog');
  dlg.className = 'st-dlg';
  document.body.appendChild(dlg);
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('cancel', ev => { ev.preventDefault(); close(); });
  dlg.addEventListener('click', ev => { if (ev.target === dlg) close(); });   // לחיצה מחוץ לחלון
  const title = `<b>${esc(e.name)}</b>${e.date ? ` <span class="muted small">· ${esc(fmtDate(e.date))}</span>` : ''}`;

  dlg.innerHTML = `<div class="st-body">
    <p style="margin:0 0 6px">${title}</p>
    <p style="margin:0 0 14px">לשנות את הסטטוס? כרגע: ${statusBadge(e.status)}</p>
    <div class="btn-row"><button class="btn" data-a="yes">כן, לשנות</button><button class="btn ghost" data-a="no">ביטול</button></div></div>`;
  dlg.showModal();
  $('[data-a=no]', dlg).onclick = close;
  $('[data-a=yes]', dlg).onclick = async () => {
    dlg.innerHTML = '<div class="st-body"><div class="spinner dark"></div></div>';
    let opts;
    try { opts = await eventOptions(); } catch (err) { toast(err.message, 'bad'); return close(); }
    const list = (opts.statusOptions || []).filter(s => s && s !== e.status);
    dlg.innerHTML = `<div class="st-body">
      <p style="margin:0 0 10px">${title}<br><span class="small muted">בחר סטטוס חדש:</span></p>
      <div class="st-opts">${list.map(s => `<button class="btn ghost" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <p class="small muted" style="margin:10px 0 0">בבחירת "סגור" — תאריך הסגירה יירשם כהיום.</p>
      <button class="btn ghost block" data-a="no" style="margin-top:10px">ביטול</button></div>`;
    $('[data-a=no]', dlg).onclick = close;
    $$('[data-s]', dlg).forEach(b => b.onclick = async () => {
      $$('button', dlg).forEach(x => { x.disabled = true; });
      b.textContent = '⏳ שומר…';
      try {
        const r = await api('event_update', { row: e.row, key: e.key, fields: { status: b.dataset.s } });
        e.status = (r && r.event && r.event.status) || b.dataset.s;
        if (r && r.event && r.event.key) e.key = r.event.key;
        toast(`הסטטוס עודכן ל"${e.status}" ✅`, 'ok');
        close();
        if (done) done(e);
      } catch (err) { toast(err.message, 'bad'); close(); }
    });
  };
}

// =====================================================
// 👤 מי מטפל בפנייה (עידו / יובל...) — לחיצה על התגית → בחירה
// =====================================================
const canSetHandler = () => can('sales') || can('quotes');
function handlerChipInner(e) { return e.handler ? '👤 ' + esc(e.handler) : '👤 לשייך'; }
function handlerChip(e, editable) {
  if (editable) return `<span role="button" tabindex="0" class="badge h-edit${e.handler ? ' brand' : ''}" data-h-row="${e.row}" title="מי מטפל/ת בפנייה">${handlerChipInner(e)}</span>`;
  return e.handler ? `<span class="badge brand">${handlerChipInner(e)}</span>` : '';
}
function handlerDialog(e, options, done) {
  const dlg = document.createElement('dialog');
  dlg.className = 'st-dlg';
  document.body.appendChild(dlg);
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('cancel', ev => { ev.preventDefault(); close(); });
  dlg.addEventListener('click', ev => { if (ev.target === dlg) close(); });
  dlg.innerHTML = `<div class="st-body">
    <p style="margin:0 0 10px"><b>${esc(e.name)}</b>${e.date ? ` <span class="muted small">· ${esc(fmtDate(e.date))}</span>` : ''}<br><span class="small muted">מי מטפל/ת בפנייה?</span></p>
    <div class="st-opts">${(options || []).map(u => `<button class="btn ${u.id === e.handlerId ? '' : 'ghost'}" data-u="${esc(u.id)}">${u.id === e.handlerId ? '✓ ' : ''}${esc(u.name)}</button>`).join('')}
      ${e.handlerId ? '<button class="btn ghost" data-u="">✖ בלי שיוך</button>' : ''}</div>
    <button class="btn ghost block" data-a="no" style="margin-top:10px">ביטול</button></div>`;
  dlg.showModal();
  $('[data-a=no]', dlg).onclick = close;
  $$('[data-u]', dlg).forEach(b => b.onclick = async () => {
    if (b.dataset.u === (e.handlerId || '')) return close();
    $$('button', dlg).forEach(x => { x.disabled = true; });
    b.textContent = '⏳ שומר…';
    try {
      const r = await api('handler_set', { row: e.row, key: e.key, userId: b.dataset.u });
      e.handler = r.handler ? r.handler.name : ''; e.handlerId = r.handler ? r.handler.id : '';
      toast(e.handler ? `שויך ל${e.handler} ✅` : 'השיוך הוסר', 'ok');
      close();
      if (done) done(e);
    } catch (err) { toast(err.message, 'bad'); close(); }
  });
}
// מחבר את תגיות ה"מטפל" בתוך container. find(row) → האירוע; options → רשימת המטפלים
function bindHandlerChips(container, find, options) {
  $$('.h-edit', container).forEach(b => {
    const open = ev => {
      ev.preventDefault(); ev.stopPropagation();
      const e = find(b.dataset.hRow);
      if (e) handlerDialog(e, typeof options === 'function' ? options() : options, x => { b.innerHTML = handlerChipInner(x); b.classList.toggle('brand', !!x.handler); });
    };
    b.addEventListener('click', open);
    b.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') open(ev); });
  });
}

// =====================================================
// פנייה חדשה
// =====================================================
PAGES.new = {
  perm: 'event_create', title: 'פנייה חדשה', navAs: 'events',
  async render(el, r, alive) {
    const opts = await eventOptions();
    if (!alive()) return;
    el.innerHTML = `
      <section class="card">
        <form id="new-ev">
          <label style="margin-top:0">שם האירוע / הלקוח *</label><input name="name" required placeholder="למשל: חתונה כהן">
          <div class="grid2">
            <div><label>טלפון</label><input name="phone" type="tel" inputmode="tel"></div>
            <div><label>תאריך</label><input name="date" type="date"></div>
            <div><label>שעת עלייה</label><input name="startTime" placeholder="21:00"></div>
            <div><label>מוצר</label><select name="eventType">${optionsHtml(opts.eventTypeOptions, '')}</select></div>
            <div><label>הגברה</label><select name="amplification">${optionsHtml(opts.amplificationOptions, '')}</select></div>
            <div><label>מיקום</label><input name="location"></div>
          </div>
          <label>הערה כללית</label><input name="notes">
          ${can('sales') ? '<label>הערת פולואפ ראשונה</label><textarea name="followUp" rows="2" placeholder="מאיפה הגיע, מה ביקש…"></textarea>' : ''}
          <button class="btn block" style="margin-top:16px" type="submit">שמור פנייה</button>
        </form>
      </section>`;
    $('#new-ev', el).addEventListener('submit', async ev => {
      ev.preventDefault();
      const data = Object.fromEntries(new FormData(ev.target).entries());
      busy(true, 'שומר פנייה…');
      try {
        const res = await api('event_create', data);
        S.cache.events = null;
        toast('הפנייה נשמרה ✅', 'ok');
        location.hash = eventHref(res);
      } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
    });
  }
};

// =====================================================
// פרטי אירוע
// =====================================================
PAGES.event = {
  perm: null, title: 'פרטי אירוע', navAs: 'events',
  async render(el, r, alive) {
    const row = r.arg, key = r.q.get('k') || '';
    const d = await api('event_get', { row, key });
    if (!alive()) return;
    const opts = d.canEdit.length || d.users ? await eventOptions() : {};
    if (!alive()) return;
    renderEvent(el, d, opts);
    addEventNav(el, d.event, alive);
  }
};

// ‹ › מעבר לאירוע הקודם/הבא לפי תאריך (בלי S.B. ובלי שנפלו — אלא אם האירוע הנוכחי כזה)
async function addEventNav(el, cur, alive) {
  let list;
  try { list = canView('events_all') ? await api('events_list', { standby: 1 }) : await api('my_events', { includePast: true }); } catch (err) { return; }
  if (!alive() || !Array.isArray(list)) return;
  const same = e => String(e.row) === String(cur.row);
  list = list.filter(e => e.date && (same(e) || (!e.standby && !/^נפל/.test(e.status || ''))))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.row - b.row));
  const i = list.findIndex(same);
  if (i < 0 || $('.ev-nav', el)) return;
  const prev = list[i - 1], next = list[i + 1];
  if (!prev && !next) return;
  const lnk = (e, dir) => e ? `<a class="ev-nav-btn" href="${eventHref(e)}" title="${esc(e.displayName || e.name)}">${dir === 'prev' ? '→ ' : ''}<span><b>${esc(e.displayName || e.name)}</b><small>${esc(fmtDate(e.date))}</small></span>${dir === 'next' ? ' ←' : ''}</a>` : '<span></span>';
  el.insertAdjacentHTML('afterbegin', `<nav class="ev-nav" aria-label="מעבר בין אירועים">${lnk(prev, 'prev')}<span class="small muted">${i + 1}/${list.length}</span>${lnk(next, 'next')}</nav>`);
}

function eventActionsRow(e) {
  return `<div class="btn-row">
    ${e.phone ? `<a class="btn wa sm" href="${waLink(e.phone)}" target="_blank">וואטסאפ</a><a class="btn ghost sm" href="tel:${esc(e.phone)}">📞 חייג</a>` : ''}
    ${can('quotes') ? `<a class="btn secondary sm" href="#/quote?row=${e.row}&k=${encodeURIComponent(e.key)}">📄 הצעת מחיר</a>` : ''}
    ${can('protocol') ? `<a class="btn ghost sm" href="#/protocol?row=${e.row}&k=${encodeURIComponent(e.key)}">🔧 הקמה</a>` : ''}
  </div>`;
}

// טופס תיאום ללקוח: הקישור (למי ששולח) + מה שהלקוח כבר מילא (לכל מי שרואה את האירוע)
function clientFormLink(token) { return new URL('client.html?t=' + encodeURIComponent(token), location.href).href; }

function staffFieldHtml(f) {
  const n = 'cf_' + f.id;   // קידומת: לאירוע וללקוח יש שדות באותו שם (startTime)
  const lbl = `<label class="cf-label">${esc(f.label)}${f.id === 'title' ? ' 🔒' : ''}</label>`;
  if (f.id === 'title') return `<div class="cf-field">${lbl}<div class="cf-value">${esc(f.value)}</div><div class="small muted">לפי השם הזה תיקי ההפקה מוצאים את הפרטים — משנים אותו בגיליון</div></div>`;
  if (f.type === 'checks') {
    const on = f.value.split(',').map(s => s.trim());
    return `<div class="cf-field">${lbl}<div class="cf-checks">${f.options.map(o => `<label class="perm-item"><input type="checkbox" name="${n}" value="${esc(o)}" ${on.indexOf(o) >= 0 ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div></div>`;
  }
  if (f.type === 'textarea') return `<div class="cf-field">${lbl}<textarea name="${n}" rows="2" maxlength="500">${esc(f.value)}</textarea></div>`;
  return `<div class="cf-field">${lbl}<input name="${n}" maxlength="500" value="${esc(f.value)}"${f.type === 'tel' ? ' type="tel" inputmode="tel" dir="ltr"' : ''}></div>`;
}

function sameDaySection(d, e) {
  if (!d.sameDay || !d.sameDay.length) return '';
  return `<section class="card"><h2>🗓️ עוד באותו יום (${d.sameDay.length})</h2>
    ${d.sameDay.map((o, i) => `<div class="item">
      <div class="grow"><a class="title" href="${eventHref(o)}">${esc(o.name)}</a>
      <div class="sub">${esc([o.startTime, o.location].filter(Boolean).join(' · '))}</div>
      ${o.location && e.location ? `<button class="btn sm ghost" data-travel="${i}" style="margin-top:6px">🚗 זמן נסיעה</button>` : ''}</div>
      ${statusBadge(o.status)}</div>`).join('')}
  </section>`;
}

function bindTravel(el, d, e) {
  $$('[data-travel]', el).forEach(b => b.addEventListener('click', async () => {
    const o = d.sameDay[+b.dataset.travel];
    b.disabled = true; b.textContent = '⏳ מחשב…';
    try {
      const t = await api('travel_time', { origin: e.location, destination: o.location });
      b.textContent = t.error ? '❌ ' + t.error : `🚗 ${t.duration} (${t.distance})`;
    } catch (err) { b.textContent = '❌ שגיאה'; }
  }));
}

function quotesSection(d) {
  if (!d.quotes) return '';
  const e = d.event;
  const open = q => `#/quote?row=${e.row}&k=${encodeURIComponent(e.key)}&doc=${encodeURIComponent(q.docId)}`;
  return `<section class="card"><h2>📄 הצעות מחיר</h2>${d.quotes.length ? d.quotes.map(q => `
    <div class="crew-row"><div class="grow">${q.draft ? `<b>${esc(q.created)}</b>` : `<a href="${esc(q.pdfUrl)}" target="_blank">${esc(q.created)}</a>`}
      <div class="small muted">${esc(q.by)}${q.attached ? ' · צורפו: ' + esc(q.attached) : ''}${q.docUrl ? ` · <a href="${esc(q.docUrl)}" target="_blank">מסמך</a>` : ''}</div></div>
      ${q.draft ? `<span class="badge warn">טיוטה</span>${can('quotes') ? ` <a class="btn sm secondary" href="${open(q)}">📄 ייצא</a>` : ''}` : ''}
      ${q.sentWhatsapp ? '<span class="badge ok">וואטסאפ</span>' : ''}${q.sentEmail ? ' <span class="badge ok">מייל</span>' : ''}
    </div>`).join('') : '<p class="empty">עוד לא הופקה הצעה</p>'}</section>`;
}

// ----- גבייה (ידני): סכום שנחתם כולל מע"מ + תשלומים -----
const money = n => n == null ? '—' : '₪' + Number(n).toLocaleString('he-IL');

function billingSection(d) {
  const b = d.billing;
  if (!b) return '';
  const edit = can('billing');
  const today = new Date().toISOString().slice(0, 10);
  const pct = b.total ? Math.min(100, Math.round(100 * b.paid / b.total)) : 0;
  // סטטוס גבייה (עמודה K) — מרשימה. "הושלם" מוציא את האירוע מ"לגבייה". ערך ישן שלא ברשימה נשמר כאפשרות
  const officeStatusOptions = cur => {
    const list = ['', 'ממתין לתשלום', 'שולם חלקית', 'הושלם'];
    if (cur && list.indexOf(cur) < 0) list.push(cur);
    return list.map(v => `<option value="${esc(v)}" ${v === (cur || '') ? 'selected' : ''}>${v ? esc(v) : '—'}</option>`).join('');
  };
  const state = b.total == null ? '<span class="badge warn">לא הוזן סכום</span>'
    : b.balance <= 0 ? '<span class="badge ok">שולם במלואו</span>'
    : `<span class="badge bad">יתרה ${money(b.balance)}</span>`;
  return `<section class="card" id="bill-card"><div class="card-head"><h2>💰 גבייה</h2>${state}</div>
    <dl class="kv kv-compact">
      ${'officeStatus' in d.event ? `<dt>סטטוס גבייה</dt><dd>${d.canEdit.indexOf('officeStatus') >= 0
        ? `<span class="inline-edit"><select id="bill-office">${officeStatusOptions(d.event.officeStatus)}</select><button class="btn sm" type="button" id="bill-office-save">שמור</button></span>`
        : esc(d.event.officeStatus || '—')}</dd>` : ''}
      ${d.event.price ? `<dt>סכום בהצעה</dt><dd>${esc(d.event.price)}</dd>` : ''}
      ${d.event.invoiceDetails ? `<dt>פרטים לחשבונית</dt><dd>${esc(d.event.invoiceDetails)}</dd>` : ''}
      <dt>סכום שנחתם</dt><dd><b>${money(b.total)}</b>${b.total != null ? ` <span class="small muted">כולל מע"מ · ${money(b.beforeVat)} לפני</span>` : ''}</dd>
      <dt>שולם</dt><dd>${money(b.paid)}</dd>
      ${b.total != null ? `<dt>יתרה</dt><dd><b>${money(b.balance)}</b></dd>` : ''}
    </dl>
    ${b.total ? `<div class="cf-progress" style="margin:8px 0"><span style="width:${pct}%"></span></div>` : ''}
    ${b.totalNote ? `<p class="small muted" style="margin:0">${esc(b.totalNote)}</p>` : ''}
    ${b.payments.length ? `<h3 class="small muted" style="margin:12px 0 4px">תשלומים</h3>${b.payments.map(p => `
      <div class="crew-row"><div class="grow"><b>${money(p.amount)}</b> <span class="small muted">${esc(fmtDate(p.date) || p.date)}${p.method ? ' · ' + esc(p.method) : ''}</span>
        <div class="small muted">${esc(p.note ? p.note + ' · ' : '')}נרשם ע"י ${esc(p.by)}</div></div>
        ${edit ? `<button class="btn sm danger" data-bill-cancel="${esc(p.id)}" aria-label="בטל תשלום">✕</button>` : ''}</div>`).join('')}` : ''}
    ${edit ? `
    <div class="btn-row">
      <button class="btn secondary sm" data-bill-open="pay">+ תשלום שהתקבל</button>
      <button class="btn ghost sm" data-bill-open="total">${b.total == null ? 'הזן סכום שנחתם' : 'עדכן סכום שנחתם'}</button>
      ${b.total != null ? `<button class="btn ghost sm" type="button" data-bill-open="msg">📲 הודעת תשלום ללקוח</button>` : ''}
    </div>
    ${b.total != null ? `<form id="bill-msg" hidden>
      <label>ההודעה (אפשר לערוך לפני השליחה)</label>
      <textarea name="text" rows="9">${esc(paymentMessage(d))}</textarea>
      <div class="btn-row">
        ${d.event.phone ? `<button class="btn wa" type="button" id="bill-msg-wa">📲 שלח בוואטסאפ</button>` : '<span class="small muted">אין טלפון לקוח באירוע</span>'}
        <button class="btn ghost" type="button" id="bill-msg-copy">📋 העתק</button>
        <button class="btn ghost" type="button" data-bill-close>ביטול</button>
      </div>
    </form>` : ''}
    <form id="bill-pay" hidden>
      <div class="grid2">
        <div><label>סכום</label><input name="amount" inputmode="decimal" dir="ltr" placeholder="${b.balance > 0 ? b.balance : ''}" required></div>
        <div><label>תאריך</label><input name="date" type="date" value="${today}"></div>
      </div>
      <label>אמצעי</label><select name="method">${optionsHtml(['העברה בנקאית', 'ביט', 'צ׳ק', 'מזומן', 'אשראי', 'אחר'], '', '— לא חובה —')}</select>
      <label>הערה</label><input name="note" maxlength="300" placeholder="למשל: מקדמה">
      <div class="btn-row"><button class="btn" type="submit">רשום תשלום</button><button class="btn ghost" type="button" data-bill-close>ביטול</button></div>
    </form>
    <form id="bill-total" hidden>
      <label>סכום שנחתם — כולל מע"מ</label><input name="amount" inputmode="decimal" dir="ltr" value="${b.total ?? ''}" required>
      <label>הערה</label><input name="note" maxlength="300" placeholder="למשל: כולל תוספת נסיעה">
      <div class="btn-row"><button class="btn" type="submit">שמור</button><button class="btn ghost" type="button" data-bill-close>ביטול</button></div>
    </form>` : ''}
  </section>`;
}

// הודעה מנומסת ללקוח: סה"כ, מה ששולם (עם פירוט) ויתרה
function paymentMessage(d) {
  const e = d.event, b = d.billing;
  const when = e.date ? ' ב-' + e.date.split('-').reverse().join('/') : '';
  const paid = b.payments.map(p => `• ${money(p.amount)}${p.date ? ' — ' + p.date.split('-').reverse().join('/') : ''}${p.method ? ' (' + p.method + ')' : ''}`);
  if (b.balance <= 0) {
    return [`היי, מה נשמע?`, `רק רציתי לעדכן שהתקבל מלוא התשלום עבור ${e.displayName || e.name}${when} — ${money(b.total)} (כולל מע"מ).`, '',
      `תודה רבה! 🎤`].join('\n');
  }
  return [
    `היי, מה נשמע?`,
    `מצורף ריכוז תשלום עבור ${e.displayName || e.name}${when}:`,
    '',
    `סה"כ לתשלום (כולל מע"מ): ${money(b.total)}`,
    `שולם עד כה: ${money(b.paid)}`,
    ...(paid.length ? paid : []),
    `*יתרה לתשלום: ${money(b.balance)}*`,
    '',
    ...BANK_DETAILS,
    '',
    `אשמח להסדרת היתרה בהקדם. לכל שאלה אני כאן 🙏`
  ].join('\n');
}

// פרטי חשבון להעברה — מופיעים בהודעת התשלום
const BANK_DETAILS = [
  '*פרטים להעברה בנקאית:*',
  'בנק לאומי (10), סניף 837',
  'מספר חשבון 56450016',
  'ע"ש שיקר הפקות בע"מ, ח.פ. 516995131',
  'נא לציין את שם המזמין וסיבת ההעברה'
];

function bindBilling(el, d) {
  const card = $('#bill-card', el);
  if (!card || !can('billing')) return;
  const e = d.event;
  const redraw = b => { d.billing = b; card.outerHTML = billingSection(d); bindBilling(el, d); };
  const forms = { pay: $('#bill-pay', card), total: $('#bill-total', card) };
  if ($('#bill-msg', card)) forms.msg = $('#bill-msg', card);
  $$('[data-bill-open]', card).forEach(btn => btn.addEventListener('click', () => {
    Object.keys(forms).forEach(k => { forms[k].hidden = k !== btn.dataset.billOpen; });
    const f = forms[btn.dataset.billOpen].querySelector('input, textarea'); if (f) f.focus();
  }));
  $$('[data-bill-close]', card).forEach(btn => btn.addEventListener('click', () => { Object.keys(forms).forEach(k => { forms[k].hidden = true; }); }));
  if (forms.msg) {
    const text = () => forms.msg.elements.text.value;
    const wa = $('#bill-msg-wa', card);
    if (wa) wa.addEventListener('click', () => { location.href = waLink(e.phone, text()); });
    $('#bill-msg-copy', card).addEventListener('click', async () => toast(await copyText(text()) ? 'ההודעה הועתקה 📋' : 'לא הצלחתי להעתיק', 'ok'));
  }
  const submit = (form, action, okMsg) => form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const payload = Object.fromEntries(new FormData(form).entries());
    busy(true, 'שומר…');
    try {
      const r = await api(action, Object.assign({ row: e.row, key: e.key }, payload));
      S.cache.home = null;
      // תשלום באירוע פתוח → השרת העביר אותו ל"בסגירה": טוענים מחדש כדי שהסטטוס יתעדכן במסך
      if (r && r.statusChanged) { toast(`${okMsg} · האירוע עבר ל"${r.statusChanged}"`, 'ok'); S.cache.events = null; route(); }
      else { redraw(r); toast(okMsg, 'ok'); }
    }
    catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
  });
  submit(forms.pay, 'billing_add_payment', 'התשלום נרשם ✅');
  const os = $('#bill-office-save', card);
  if (os) os.addEventListener('click', async () => {
    const v = $('#bill-office', card).value.trim();
    if (v === (e.officeStatus || '')) return toast('אין שינוי');
    busy(true, 'שומר…');
    try { await api('event_update', { row: e.row, key: e.key, fields: { officeStatus: v } }); e.officeStatus = v; toast('סטטוס הגבייה נשמר ✅', 'ok'); }
    catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
  });
  submit(forms.total, 'billing_set_total', 'הסכום נשמר ✅');
  $$('[data-bill-cancel]', card).forEach(btn => btn.addEventListener('click', async () => {
    const p = d.billing.payments.find(x => x.id === btn.dataset.billCancel);
    if (!confirm(`לבטל את התשלום של ${money(p.amount)}?`)) return;
    busy(true, 'מבטל…');
    try { redraw(await api('billing_cancel', { row: e.row, key: e.key, id: p.id })); toast('התשלום בוטל', 'ok'); }
    catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
  }));
}

function crewReadonlyList(d) {
  return d.crew.map(c => `<div class="crew-row"><div class="grow"><b>${esc(c.name)}</b>
    <div class="sub small muted">${esc(c.role || '')}${c.confirm === 'לא זמין' && c.confirmNote ? ' · ' + esc(c.confirmNote) : ''}</div></div>
    ${confirmBadge(c)}</div>`).join('') || '<p class="empty">עוד לא שובץ צוות</p>';
}

// =====================================================
// מסך אירוע — מאוחד וקומפקטי
//   כרטיס אחד לכל הפרטים (מהגיליון + מהלקוח, לא משנה מאיפה הגיע המידע), עריכה אחת לכולם,
//   "העתק פרטים" עם כל המידע (בלי גבייה), שיבוץ צוות, גבייה (רק למורשים), ושאר הקטעים מקופלים.
// =====================================================
const cfVal = (cf, id) => { const f = cf && cf.fields ? cf.fields.find(x => x.id === id) : null; return f ? f.value : ''; };
const isPhone = v => /^[\d\s+()-]{9,}$/.test(String(v || '').trim());
const telHtml = v => isPhone(v) ? `<a dir="ltr" href="tel:${esc(String(v).replace(/[^\d+]/g, ''))}">${esc(v)}</a>` : esc(v);

// כל השדות של האירוע במקום אחד — לתצוגה (והעתקה משתמשת באותו מקור: eventDetailLines)
function eventFieldRows(e, cf) {
  const v = id => cfVal(cf, id);
  const address = v('address');
  return [
    ['תאריך', esc(fmtDate(e.date) || e.dateText || '')],
    ['שעת עלייה', esc(e.startTime || '')],
    ['כמות קהל', e.guestCount ? `<b>${esc(e.guestCount)}</b>` : '<span class="muted">לא צוין</span>'],
    ['כניסת קהל', v('startTime') && v('startTime') !== e.startTime ? esc(v('startTime')) : ''],
    ['מיקום', esc(e.location || '')],
    ['כתובת מדויקת', address && address !== e.location ? esc(address) : ''],
    ['מוצר', esc(e.eventType || '')],
    ['מכירת כרטיסים', e.tickets ? `<span class="tag-tix">🎟️ כן</span>${e.tickets.price ? ` · עלות כרטיס משוערת: <b>${esc(ticketPriceText(e.tickets.price))}</b>` : ''}` : ''],
    ['הצעה עבור', e.proposalFor ? `<span class="tag-for">${esc(e.proposalFor)}</span>` : ''],
    ['הצעה הופקה ע"י', e.quoteBy ? `<span class="tag-by">📄 ${esc(e.quoteBy)}</span>` : ''],
    ['הגברה', esc(e.amplification || '')],
    ['מה חוגגים', esc(v('celebrating'))],
    ['יש במקום', esc(v('venueHas'))],
    ['מופעים נוספים', esc(e.additionalShows || v('shows'))],
    ['הערה', esc(e.notes || '')],
    ['תיאום טכני', esc(e.techCoord || '')],
    ['תאריך סגירה', e.closingDate ? esc(fmtDate(e.closingDate)) : ''],
    ['לקוח', e.phone ? telHtml(e.phone) : ''],
    ['מנהל/מפיק', telHtml(v('producerPhone'))],
    ['איש טכני', telHtml(v('techPhone'))],
    ['ספק הגברה', telHtml(v('ampPhone'))],
    ["דיג'יי", telHtml(v('dj'))]
  ].filter(r => r[1]);
}

function eventCopyText(e, cf) {
  return [`🎤 *${e.displayName || e.name}*`, `לכל הפרטים: ${APP_URL}${eventHref(e)}`, '', ...eventDetailLines(e, cf)].join('\n');
}

function detailsCard(d, opts) {
  const e = d.event, cf = d.clientForm;
  if (d.tickets) e.tickets = d.tickets;
  const lastQ = (d.quotes || []).find(q => q.by);   // הרשימה מהחדשה לישנה
  if (lastQ) e.quoteBy = lastQ.by;
  const missing = cf && cf.fields ? cf.fields.filter(f => !f.value && f.id !== 'title') : [];
  const link = cf && cf.token ? clientFormLink(cf.token) : '';
  const clientMsg = `היי! כדי שנגיע מוכנים ל${e.displayName || e.name}${e.date ? ' ב-' + e.date.split('-').reverse().join('/') : ''}, נשמח שתשלימו כמה פרטים כאן:\n${link}\nתודה, צוות מלך הקסטות 👑`;
  const canStaffFill = cf && cf.token && writeOn('CLIENT_FORM') && (can('event_edit') || can('sales'));
  const canEditAny = d.canEdit.length || canStaffFill;
  return `<section class="card ev-card" id="ev-card">
    <div class="card-head"><h2>${esc(e.displayName || e.name)}</h2>${d.canEdit.indexOf('status') >= 0 && writeOn('MAIN')
      ? statusBadge(e.status).replace('<span class="badge', '<span role="button" tabindex="0" title="שינוי סטטוס" id="ev-status" class="st-edit badge')
      : statusBadge(e.status)}${'handler' in d ? ' ' + handlerChip(Object.assign({}, e, { handler: d.handler ? d.handler.name : '', handlerId: d.handler ? d.handler.id : '' }), !!(d.handlerOptions && d.handlerOptions.length)) : ''}</div>
    <dl class="kv kv-compact">${eventFieldRows(e, cf).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    ${cf && cf.error ? `<p class="small warn-text" style="margin:6px 0 0">${esc(cf.error)}</p>` : ''}
    ${missing.length ? `<p class="small muted" style="margin:8px 0 0">🕓 חסר מהלקוח: ${missing.map(f => esc(f.label)).join(' · ')}</p>` : cf && cf.fields ? '<p class="small" style="margin:8px 0 0">✅ הלקוח השלים את כל הפרטים</p>' : ''}
    <div class="chips-row">
      ${e.phone ? `<a class="chip-btn wa" href="${waLink(e.phone)}" target="_blank">וואטסאפ</a><a class="chip-btn" href="tel:${esc(e.phone)}">📞 חייג</a>` : ''}
      <button class="chip-btn" type="button" id="ev-copy">📋 העתק פרטים</button>
      ${d.shareTo ? `<button class="chip-btn" type="button" id="ev-share-open">📤 שלח לצוות</button>` : ''}
      ${link && e.phone && missing.length ? `<a class="chip-btn" target="_blank" href="${waLink(e.phone, clientMsg)}">📲 שלח טופס ללקוח</a>` : ''}
      ${link ? `<button class="chip-btn" type="button" id="ev-copy-link">🔗 העתק קישור לטופס</button>` : ''}
      ${can('quotes') ? `<a class="chip-btn" href="#/quote?row=${e.row}&k=${encodeURIComponent(e.key)}">📄 הצעה</a>` : ''}
      ${can('protocol') ? `<a class="chip-btn" href="#/protocol?row=${e.row}&k=${encodeURIComponent(e.key)}">🔧 הקמה</a>` : ''}
      ${canEditAny ? `<button class="chip-btn brand" type="button" id="ev-edit-open">✏️ עריכה</button>` : ''}
    </div>
    ${d.shareTo ? `<div id="ev-share" hidden style="margin-top:10px">
      <label style="margin-top:0">📤 קישור לדף האירוע — למי?</label>
      ${d.shareTo.length ? `<div class="chips-row">${d.shareTo.map(u => `<button class="chip-btn wa" type="button" data-share="${esc(u.id)}">💬 ${esc(u.name)}</button>`).join('')}</div>` : '<p class="small muted">אין אנשי משרד עם טלפון ברשימת המשתמשים</p>'}
      <label>הערה (לא חובה)</label><input id="ev-share-note" placeholder="למשל: תכיני הצעה, הלקוח מחכה">
      <button class="chip-btn" type="button" id="ev-share-copy" style="margin-top:6px">🔗 העתק קישור</button>
    </div>` : ''}
    ${canEditAny ? editForm(d, opts, canStaffFill) : ''}
    ${!writeOn('MAIN') && d.canEdit.length === 0 && (can('event_edit') || can('sales')) ? `<p class="small muted" style="margin:8px 0 0">${PARALLEL_NOTE}</p>` : ''}
  </section>`;
}

function editForm(d, opts, canStaffFill) {
  const e = d.event;
  const ed = f => d.canEdit.indexOf(f) >= 0;
  const input = (name, val, type = 'text') => `<input name="${name}" type="${type}" value="${esc(val || '')}" ${ed(name) ? '' : 'disabled'}>`;
  const select = (name, list, val, ph) => `<select name="${name}" ${ed(name) ? '' : 'disabled'}>${optionsHtml(list, val, ph)}</select>`;
  const f = (label, html) => `<div><label>${label}</label>${html}</div>`;
  const cf = d.clientForm;
  return `<form id="ev-form" hidden>
    ${d.canEdit.length ? `
    <label>שם אירוע</label>${input('name', e.name)}
    <div class="grid2">
      ${f('סטטוס', select('status', opts.statusOptions, e.status, '— ממתין להצעה —'))}
      ${f('טלפון לקוח', input('phone', e.phone, 'tel'))}
      ${f('תאריך', input('date', e.date, 'date'))}
      ${f('שעת עלייה', input('startTime', e.startTime))}
      ${f('מוצר', select('eventType', opts.eventTypeOptions, e.eventType))}
      ${f('הגברה', select('amplification', opts.amplificationOptions, e.amplification))}
    </div>
    <label>הערה כללית</label>${input('notes', e.notes)}
    <div class="grid2">
      ${ed('guestCount') ? f('כמות אורחים', input('guestCount', e.guestCount)) : ''}
      ${ed('closingDate') ? f('תאריך סגירה', input('closingDate', e.closingDate, 'date')) : ''}
      ${ed('price') ? f('סכום (בהצעה)', input('price', e.price)) : ''}
    </div>
    ${ed('additionalShows') ? `<label>מופעים נוספים</label>${input('additionalShows', e.additionalShows)}` : ''}
    ${ed('proposalFor') ? `<label>הצעה עבור</label>${input('proposalFor', e.proposalFor)}` : ''}
    ${ed('celebrating') && !canStaffFill ? `<label>מה חוגגים</label>${input('celebrating', e.celebrating)}` : ''}
    ${ed('techCoord') ? `<label>תיאום טכני</label><textarea name="techCoord" rows="2">${esc(e.techCoord || '')}</textarea>` : ''}
    ${ed('invoiceDetails') ? `<label>פרטים לחשבונית</label>${input('invoiceDetails', e.invoiceDetails)}` : ''}
    <p class="small muted" style="margin:6px 0 0">📍 המיקום נלקח מסוף שם האירוע — כדי לשנות אותו, עורכים את השם.</p>` : `<p class="small muted">${PARALLEL_NOTE}</p>`}
    ${canStaffFill ? `<h3 class="small muted" style="margin:14px 0 0">פרטים מהלקוח (אפשר להשלים ולתקן בשמו)</h3>
      ${cf.fields.filter(x => x.id !== 'title').map(staffFieldHtml).join('')}` : ''}
    <div class="btn-row"><button class="btn" type="submit">שמור</button><button class="btn ghost" type="button" id="ev-edit-cancel">ביטול</button></div>
  </form>`;
}

function bindDetails(el, d) {
  const e = d.event, cf = d.clientForm;
  $('#ev-copy', el).addEventListener('click', async () => toast(await copyText(eventCopyText(e, cf)) ? 'הפרטים הועתקו 📋' : 'לא הצלחתי להעתיק', 'ok'));
  if ($('#ev-share-open', el)) {
    const url = location.origin + location.pathname + '#/event/' + e.row + '?k=' + encodeURIComponent(e.key);
    const shareMsg = () => {
      const note = $('#ev-share-note', el).value.trim();
      return `👑 ${e.displayName || e.name}${e.date ? ' · ' + fmtDate(e.date) : ''}${e.status ? ' · ' + e.status : ''}\n`
        + (note ? note + '\n' : '') + `לפתיחה באפליקציה: ${url}\n— ${S.user.name}`;
    };
    $('#ev-share-open', el).addEventListener('click', () => { const b = $('#ev-share', el); b.hidden = !b.hidden; });
    $$('[data-share]', el).forEach(b => b.addEventListener('click', () => {
      const u = d.shareTo.find(x => x.id === b.dataset.share);
      if (u) window.open(waLink(u.phone, shareMsg()), '_blank');
    }));
    $('#ev-share-copy', el).addEventListener('click', async () => toast(await copyText(shareMsg()) ? 'הקישור הועתק 📋' : 'לא הצלחתי להעתיק', 'ok'));
  }
  if ($('#ev-copy-link', el)) $('#ev-copy-link', el).addEventListener('click', async () =>
    toast(await copyText(clientFormLink(cf.token)) ? 'הקישור לטופס הלקוח הועתק 🔗' : 'לא הצלחתי להעתיק', 'ok'));
  // שינוי סטטוס בלחיצה על התגית (וידוא → בחירה), כמו ברשימת האירועים
  const st = $('#ev-status', el);
  if (st) {
    const openSt = () => changeStatusDialog({ row: e.row, key: e.key, name: e.displayName || e.name, date: e.date, status: e.status },
      x => { S.cache.events = null; const href = eventHref(x); if (location.hash !== href) location.hash = href; else route(); });
    st.addEventListener('click', openSt);
    st.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openSt(); } });
  }
  const form = $('#ev-form', el), open = $('#ev-edit-open', el);
  if (!form || !open) return;
  open.addEventListener('click', () => { form.hidden = false; open.hidden = true; const x = form.querySelector('input:not([disabled]), select:not([disabled]), textarea'); if (x) x.focus(); });
  $('#ev-edit-cancel', el).addEventListener('click', () => { form.hidden = true; open.hidden = false; });
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const fields = {};
    d.canEdit.forEach(k => {
      if (!form.elements[k]) return;
      const v = String(form.elements[k].value).trim();
      if (v !== (e[k] == null ? '' : String(e[k]))) fields[k] = v;
    });
    let values = null;
    if (cf && cf.fields && form.querySelector('.cf-field')) {
      values = {};
      let changed = false;
      cf.fields.forEach(f => {
        if (f.id === 'title') return;
        const n = 'cf_' + f.id;
        const v = f.type === 'checks' ? [...form.querySelectorAll(`[name="${n}"]:checked`)].map(x => x.value) : (form.elements[n] ? form.elements[n].value.trim() : f.value);
        if ((Array.isArray(v) ? v.join(', ') : v) !== f.value) changed = true;
        values[f.id] = v;
      });
      if (!changed) values = null;
    }
    if (!Object.keys(fields).length && !values) return toast('אין שינויים');
    busy(true, 'שומר…');
    try {
      let row = e.row, key = e.key;
      if (Object.keys(fields).length) { const nd = await api('event_update', { row, key, fields }); row = nd.event.row; key = nd.event.key; }
      if (values) await api('client_staff_save', { row, key, values });
      toast('נשמר ✅', 'ok');
      S.cache.events = null;
      const href = eventHref({ row, key });
      if (location.hash !== href) location.hash = href; else route();
    } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
  });
}

// ----- צוות -----
function crewCard(d, opts) {
  const assign = !!d.users;
  return `<section class="card" id="crew-card">
    <div class="card-head"><h2>👥 צוות</h2>${d.crew.length ? `<span class="badge">${d.crew.length}</span>` : ''}</div>
    <div id="crew-list"></div>
    ${assign ? `
    <div class="crew-add">
      <select id="crew-user"><option value="">+ שבץ איש צוות…</option></select>
      <input id="crew-role" list="role-sugg" placeholder="תפקיד"><datalist id="role-sugg">${(opts.roleSuggestions || []).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    </div>
    <p id="crew-warn" class="small warn-text" hidden></p>
    <input id="crew-note" placeholder="הערה לאיש הצוות (לא חובה)" style="margin-top:6px">
    <div id="crew-new" hidden>
      <div class="grid2"><div><label>שם</label><input id="cn-name" placeholder="שם מלא"></div><div><label>טלפון</label><input id="cn-phone" type="tel" dir="ltr"></div></div>
      <div class="btn-row" style="margin-top:8px"><button class="btn sm" type="button" id="cn-save">צור והוסף</button><button class="btn sm ghost" type="button" id="cn-cancel">ביטול</button></div>
    </div>
    <p id="crew-newpin" class="small" hidden></p>
    <div class="btn-row" style="margin-top:8px">
      <button class="btn" id="crew-save">שמור שיבוץ</button>
      <button class="btn ghost sm" type="button" id="crew-new-open">➕ איש צוות חדש</button>
    </div>
    <div id="crew-share" hidden>
      <div class="chips-row"><button class="chip-btn" id="crew-copy">📋 הודעה לקבוצה</button>${navigator.share ? '<button class="chip-btn" id="crew-native">↗️ שתף</button>' : ''}</div>
    </div>` : ''}
  </section>`;
}

function bindCrew(el, d) {
  const e = d.event;
  const assign = !!d.users;
  let crew = d.crew.map(c => Object.assign({}, c));
  const userOf = id => (d.users || []).find(u => u.id === id) || {};
  const availability = u => u.blocked ? `לא זמין: ${u.blocked}` : u.busy ? `משובץ ב: ${u.busy}` : '';
  const fillUsers = () => {
    if (!assign) return;
    $('#crew-user', el).innerHTML = '<option value="">+ שבץ איש צוות…</option>' + d.users.filter(u => !crew.some(c => c.userId === u.id))
      .map(u => `<option value="${esc(u.id)}">${esc(u.name)}${availability(u) ? ' ⚠️ ' + esc(availability(u)) : ''}</option>`).join('');
  };
  const draw = justSaved => {
    $('#crew-list', el).innerHTML = crew.length ? crew.map((c, i) => {
      const phone = userOf(c.userId).phone;
      return `<div class="crew-row"><div class="grow"><b>${esc(c.name)}</b>
        <span class="small muted">${esc(c.role || '')}${c.note ? ' · ' + esc(c.note) : ''}${CONFIRM_ARRIVAL && c.confirm === 'לא זמין' && c.confirmNote ? ' · <b>' + esc(c.confirmNote) + '</b>' : ''}</span></div>
        ${c.confirm ? confirmBadge(c) : '<span class="badge">לא נשמר</span>'}
        ${assign && justSaved && phone ? `<a class="btn sm wa" target="_blank" href="${waLink(phone, crewMessage(e, c, d.clientForm))}">📲</a>` : ''}
        ${assign ? `<button class="btn sm danger" data-rm="${i}" aria-label="הסר">✕</button>` : ''}</div>`;
    }).join('') : '<p class="empty">עוד לא שובץ צוות</p>';
    $$('[data-rm]', el).forEach(b => b.addEventListener('click', () => { crew.splice(+b.dataset.rm, 1); draw(false); }));
    if ($('#crew-share', el)) $('#crew-share', el).hidden = !(justSaved && crew.length);
    fillUsers();
  };
  draw(true);
  if (!assign) return;
  // בחירה מהרשימה מוסיפה מיד (לא צריך "הוסף" נפרד)
  const addPicked = () => {
    const id = $('#crew-user', el).value;
    if (!id) return false;
    const u = userOf(id);
    crew.push({ userId: id, name: u.name, role: $('#crew-role', el).value.trim(), note: $('#crew-note', el).value.trim() });
    $('#crew-role', el).value = ''; $('#crew-note', el).value = ''; $('#crew-warn', el).hidden = true;
    draw(false);
    return true;
  };
  $('#crew-user', el).addEventListener('change', ev => {
    const warn = availability(userOf(ev.target.value));
    $('#crew-warn', el).hidden = !warn;
    $('#crew-warn', el).textContent = warn ? '⚠️ ' + warn : '';
    if (!warn) addPicked();   // עם אזהרה — מוסיפים רק בשמירה, אחרי שראו אותה
  });
  $('#crew-save', el).addEventListener('click', async () => {
    addPicked();
    busy(true, 'שומר שיבוץ…');
    try {
      crew = await api('assign_set', { row: e.row, key: e.key, crew });
      draw(true);
      toast(crew.length ? `השיבוץ נשמר (${crew.length}) — אפשר לשלוח בוואטסאפ 📲` : 'השיבוץ נשמר — אין צוות באירוע', 'ok');
    } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
  });
  // איש צוות חדש
  const nb = $('#crew-new', el);
  $('#crew-new-open', el).addEventListener('click', () => { nb.hidden = false; $('#cn-name', el).focus(); });
  $('#cn-cancel', el).addEventListener('click', () => { nb.hidden = true; });
  $('#cn-save', el).addEventListener('click', async () => {
    const name = $('#cn-name', el).value.trim();
    if (!name) return toast('חסר שם', 'bad');
    busy(true, 'יוצר…');
    try {
      const r = await api('crew_quick_add', { name, phone: $('#cn-phone', el).value.trim() });
      d.users.push(r.user);
      crew.push({ userId: r.user.id, name: r.user.name, role: $('#crew-role', el).value.trim(), note: $('#crew-note', el).value.trim() });
      $('#cn-name', el).value = ''; $('#cn-phone', el).value = ''; nb.hidden = true;
      $('#crew-newpin', el).hidden = false;
      $('#crew-newpin', el).innerHTML = `✅ ${esc(r.user.name)} נוסף לרשימת הצוות. קוד הכניסה שלו: <b dir="ltr">${esc(r.pin)}</b> (מוצג פעם אחת — שלח לו). עכשיו "שמור שיבוץ".`;
      draw(false);
    } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
  });
  $('#crew-copy', el).addEventListener('click', async () => toast(await copyText(crewGroupMessage(e, crew, d.clientForm)) ? 'ההודעה הועתקה — הדבק בקבוצה 📋' : 'לא הצלחתי להעתיק', 'ok'));
  if ($('#crew-native', el)) $('#crew-native', el).addEventListener('click', () => navigator.share({ text: crewGroupMessage(e, crew, d.clientForm) }).catch(() => {}));
}

// ----- קבצים מצורפים (כרטיסי טיסה, חוזה, מפרט…) -----
const fileIcon = m => /pdf/.test(m) ? '📄' : /^image\//.test(m) ? '🖼️' : /sheet|excel/.test(m) ? '📊' : /word|document/.test(m) ? '📝' : '📎';

function filesFold(d) {
  const files = d.files || [];
  if (!files.length && !d.canUploadFiles) return '';
  const e = d.event;
  return fold('📎 קבצים', `<div id="files-list">${files.length ? files.map(f => `
      <div class="crew-row"><div class="grow">${fileIcon(f.mime)} <a href="${esc(f.url)}" target="_blank"><b>${esc(f.name)}</b></a>
        <div class="small muted">${esc(f.category)} · ${esc(f.by)} · ${esc(f.created)}${f.crewVisible ? '' : ' · 🔒 רק למשרד'}</div></div>
        <a class="btn sm wa" href="${waLink('', `${f.category} — ${e.displayName || e.name}:\n${f.url}`)}" target="_blank" aria-label="שלח בוואטסאפ">📲</a>
        ${f.canDelete ? `<button class="btn sm danger" data-file-del="${esc(f.id)}" aria-label="מחק">✕</button>` : ''}</div>`).join('') : '<p class="empty">אין קבצים עדיין</p>'}</div>
    ${d.canUploadFiles ? `<form id="file-form">
      <input type="file" id="file-input" multiple accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx">
      <div class="grid2" style="margin-top:6px">
        <div><label>סוג</label><select id="file-cat">${(d.fileCategories || ['אחר']).map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
        <div style="align-self:end"><label class="check" style="margin:0"><input type="checkbox" id="file-crew" checked> גלוי לצוות</label></div>
      </div>
      <button class="btn secondary block" type="submit" style="margin-top:8px">⬆️ העלה</button>
    </form>` : ''}`, files.length > 0, files.length ? `<span class="badge">${files.length}</span>` : '');
}

// תמונה גדולה → מוקטנת לפני ההעלאה (מהיר בסלולר, ועדיין קריא)
function shrinkImage(file) {
  return new Promise(resolve => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 1.5 * 1024 * 1024) return resolve(null);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 2000 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => resolve(null);
    img.src = URL.createObjectURL(file);
  });
}
const fileToB64 = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(file); });

function bindFiles(el, d) {
  const e = d.event;
  const redraw = files => {
    d.files = files;
    const old = $('#files-list', el).closest('details');
    old.outerHTML = filesFold(d);
    bindFiles(el, d);
  };
  $$('[data-file-del]', el).forEach(b => b.addEventListener('click', async () => {
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'בטוח?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = '✕'; } }, 4000); return; }
    busy(true, 'מוחק…');
    try { redraw(await api('file_delete', { row: e.row, key: e.key, id: b.dataset.fileDel })); toast('הקובץ נמחק', 'ok'); }
    catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
  }));
  const form = $('#file-form', el);
  if (!form) return;
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const list = [...$('#file-input', el).files];
    if (!list.length) return toast('בחר קובץ', 'bad');
    const category = $('#file-cat', el).value, crewVisible = $('#file-crew', el).checked;
    let files = d.files;
    try {
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        busy(true, `מעלה ${i + 1}/${list.length}: ${f.name}`);
        const small = await shrinkImage(f);
        if (!small && f.size > 10 * 1024 * 1024) throw new Error(`${f.name} גדול מדי (עד 10MB)`);
        files = await api('file_upload', { row: e.row, key: e.key, name: small ? f.name.replace(/\.\w+$/, '') + '.jpg' : f.name,
          mime: small ? 'image/jpeg' : (f.type || 'application/octet-stream'), data: small || await fileToB64(f), category, crewVisible });
        busy(false);
      }
      toast(list.length > 1 ? `${list.length} קבצים הועלו ✅` : 'הקובץ הועלה ✅', 'ok');
    } catch (err) { busy(false); toast(err.message, 'bad'); }
    redraw(files);
  });
}

// ----- חוזי זמרים (דרך הטופס הקיים; AutoCrat מפיק) -----
function contractsFold(d) {
  if (!d.singerContracts) return '';
  const list = d.singerContracts;
  return fold('🎤 חוזי זמרים', `<div id="sc-list">${list.length ? list.map(c => `
      <div class="crew-row"><div class="grow">${c.url ? `<a href="${esc(c.url)}" target="_blank"><b>${esc(c.singer)}</b></a>` : `<b>${esc(c.singer)}</b>`}
        <div class="small muted">${esc(c.fee ? c.fee + ' ₪' : '')}${c.date ? ' · ' + esc(c.date) : ''}${c.ts ? ' · הופק ' + esc(c.ts.split(' ')[0]) : ''}${c.url ? '' : ' · ⏳ בהפקה'}</div>
        <div class="small">${c.signed ? `<span class="badge ok">✍️ נחתם ${esc(c.signed)}</span> <span class="muted">סומן ע"י ${esc(c.signedBy)}</span>` : '<span class="badge warn">⏳ ממתין לחתימה</span>'}</div></div>
        <button class="btn sm ${c.signed ? 'ghost' : 'secondary'}" type="button" data-sc-sign="${esc(c.id)}" data-on="${c.signed ? '' : '1'}">${c.signed ? 'בטל' : '✍️ נחתם'}</button>
        ${c.url ? `<a class="btn sm wa" href="${waLink('', `חוזה להופעה — ${d.event.displayName || d.event.name}:\n${c.url}`)}" target="_blank" aria-label="שלח בוואטסאפ">📲</a>` : ''}</div>`).join('') : '<p class="empty">אין חוזים לאירוע הזה עדיין</p>'}</div>
    <div id="sc-box"><button class="btn secondary block" type="button" id="sc-open">+ הפקת חוזה זמר</button></div>`,
    list.length > 0, list.length ? `<span class="badge">${list.length}</span>` : '');
}

function bindContracts(el, d) {
  const e = d.event, open = $('#sc-open', el);
  if (!open) return;
  const redraw = list => {
    d.singerContracts = list;
    $('#sc-list', el).closest('details').outerHTML = contractsFold(d);
    bindContracts(el, d);
    $('#sc-list', el).closest('details').open = true;
  };
  $$('[data-sc-sign]', el).forEach(b => b.addEventListener('click', async () => {
    const c = d.singerContracts.find(x => x.id === b.dataset.scSign), on = !!b.dataset.on;
    if (!confirm(on ? `לסמן שהחוזה של ${c.singer} נחתם? ${c.singer} יצורף לשיבוצי האירוע.` : `לבטל את סימון החתימה של ${c.singer}? (השיבוץ נשאר)`)) return;
    busy(true, 'שומר…');
    try {
      const r = await api('singer_contract_sign', { row: e.row, key: e.key, id: c.id, signed: on });
      const a = r.assigned;
      if (a && a.pin) alert(`✍️ נחתם. ${a.name} נוסף כאיש צוות חדש ושובץ לאירוע.\nקוד הכניסה שלו לאפליקציה: ${a.pin}\n(מוצג פעם אחת — שלח לו)`);
      else toast(!on ? 'סימון החתימה בוטל' : a && a.error ? 'נחתם ✅ אבל לא שובץ: ' + a.error : a && a.already ? 'נחתם ✅ (כבר משובץ)' : 'נחתם ✅ ושובץ לאירוע', a && a.error ? 'bad' : 'ok');
      route(true);
    } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
  }));
  open.addEventListener('click', async () => {
    busy(true, 'טוען זמרים…');
    let o;
    try { o = await api('singer_contract_options', { row: e.row, key: e.key }); } catch (err) { return toast(err.message, 'bad'); } finally { busy(false); }
    const df = o.defaults;
    $('#sc-box', el).innerHTML = `<form id="sc-form">
      <label>זמר/ת</label><select name="pick">${optionsHtml(o.singers.map(s => s.name), '', '— בחר מהרשימה —')}<option value="__other">אחר…</option></select>
      <input name="singer" placeholder="שם הזמר/ת" hidden maxlength="100">
      <div class="grid2">
        <div><label>ת"ז <span class="muted small">(לא חובה)</span></label><input name="idNum" inputmode="numeric" dir="ltr"></div>
        <div><label>שכר מוסכם (₪)</label><input name="fee" inputmode="decimal" dir="ltr" required></div>
        <div><label>תאריך ההופעה</label><input name="date" type="date" value="${esc(df.date)}" required></div>
        <div><label>שעת ההופעה</label><input name="time" type="time" value="${esc(df.time)}"></div>
      </div>
      <label>מיקום האירוע</label><input name="location" maxlength="200" value="${esc(df.location)}">
      <p class="small muted">שם האירוע בחוזה: <b>${esc(df.eventName)}</b></p>
      <div class="btn-row"><button class="btn" type="submit">📝 הפק חוזה</button><button class="btn ghost" type="button" id="sc-cancel">ביטול</button></div>
    </form>`;
    const f = $('#sc-form', el);
    f.pick.addEventListener('change', () => {
      const other = f.pick.value === '__other';
      f.singer.hidden = !other; f.singer.required = other;
      const s = o.singers.find(x => x.name === f.pick.value);
      f.singer.value = s ? s.name : '';
      if (s) { f.idNum.value = s.idNum || ''; f.fee.value = s.fee || ''; }
      if (other) f.singer.focus();
    });
    $('#sc-cancel', el).addEventListener('click', () => redraw(d.singerContracts));
    f.addEventListener('submit', async ev => {
      ev.preventDefault();
      if (!f.singer.value.trim()) return toast('בחר זמר/ת', 'bad');
      if (!confirm(`להפיק חוזה ל${f.singer.value.trim()} — ${f.fee.value} ₪?`)) return;
      busy(true, 'שולח להפקה…');
      try {
        const r = await api('singer_contract_create', { row: e.row, key: e.key, singer: f.singer.value, idNum: f.idNum.value, fee: f.fee.value, date: f.date.value, time: f.time.value, location: f.location.value });
        redraw(r.contracts);
        toast(r.sent ? 'נשלח להפקה ✅ החוזה יופיע כאן תוך דקה-שתיים' : 'סביבת בדיקה — לא נשלח בפועל', 'ok');
        if (r.sent) setTimeout(async () => { try { if ($('#sc-list', el)) redraw(await api('singer_contracts_list', { row: e.row, key: e.key })); } catch (err) {} }, 60000);
      } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
    });
  });
}

// ----- קטעים מקופלים -----
function fold(title, body, open, extra) {
  return `<details class="card fold"${open ? ' open' : ''}><summary><h2>${title}</h2>${extra || ''}</summary>${body}</details>`;
}

function followUpFold(e) {
  if (!('followUp' in e)) return '';
  return fold(`📝 פולואפ מכירות`, `
    <div id="fu-box">${e.followUp ? `<div class="note-box">${esc(e.followUp)}</div>` : '<p class="empty">אין הערות עדיין</p>'}</div>
    ${can('sales') && writeOn('MAIN') ? `<textarea id="fu-text" rows="2" placeholder="הערה חדשה"></textarea>
    <button class="btn secondary block" id="fu-add" style="margin-top:8px">הוסף לפולואפ</button>` : ''}`, false, e.followUp ? '<span class="badge">יש</span>' : '');
}

function bindFollowUp(el, e) {
  if (!$('#fu-add', el)) return;
  $('#fu-add', el).addEventListener('click', async () => {
    const comment = $('#fu-text', el).value.trim();
    if (!comment) return;
    busy(true, 'מוסיף…');
    try {
      const res = await api('event_comment', { row: e.row, key: e.key, comment });
      e.followUp = res.followUp;
      $('#fu-box', el).innerHTML = `<div class="note-box">${esc(res.followUp)}</div>`;
      $('#fu-text', el).value = '';
      toast('נוסף לפולואפ ✅', 'ok');
    } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
  });
}

function quotesFold(d) {
  if (!d.quotes) return '';
  const e = d.event;
  const open = q => `#/quote?row=${e.row}&k=${encodeURIComponent(e.key)}&doc=${encodeURIComponent(q.docId)}`;
  const drafts = d.quotes.filter(q => q.draft).length;
  return fold('📄 הצעות מחיר', d.quotes.length ? d.quotes.map(q => `
    <div class="crew-row"><div class="grow">${q.draft ? `<b>${esc(q.created)}</b>` : `<a href="${esc(q.pdfUrl)}" target="_blank">${esc(q.created)}</a>`}
      <span class="small muted">${esc(q.by)}${q.docUrl ? ` · <a href="${esc(q.docUrl)}" target="_blank">מסמך</a>` : ''}</span></div>
      ${q.draft ? `<span class="badge warn">טיוטה</span>${can('quotes') ? ` <a class="btn sm secondary" href="${open(q)}">📄 ייצא</a>` : ''}` : ''}
      ${q.signed ? `<a class="badge ok" href="${esc(q.signed.url)}" target="_blank" title="${esc(q.signed.name + ' · ' + q.signed.at)}">✍️ נחתמה</a>` : ''}
      ${!q.signed && q.sentWhatsapp ? '<span class="badge ok">וואטסאפ</span>' : ''}${!q.signed && q.sentEmail ? ' <span class="badge ok">מייל</span>' : ''}
    </div>${q.signed ? `<div class="small muted" style="margin:-4px 0 6px">נחתם ע"י ${esc(q.signed.name)} · ${esc(q.signed.at)}</div>` : ''}`).join('') : '<p class="empty">עוד לא הופקה הצעה</p>', drafts > 0, `<span class="badge${drafts ? ' warn' : ''}">${drafts ? drafts + ' טיוטה' : d.quotes.length}</span>`);
}

// אירוע אחר באותו יום — כמו בכלי הישן: סטטוס, שעה, מיקום, וואטסאפ/העתקת הטלפון של הלקוח, זמן נסיעה
function sameDayRow(o, i, e) {
  return `<div class="crew-row" style="align-items:flex-start">
    <div class="grow"><a href="${eventHref(o)}"><b>${esc(o.name)}</b></a>
      <div class="small muted">${esc([o.startTime ? '⏰ ' + o.startTime : '', o.location ? '📍 ' + o.location : ''].filter(Boolean).join(' · '))}</div>
      <div class="chips-row" style="margin-top:6px">
        ${o.phone ? `<a class="chip-btn wa" href="${waLink(o.phone)}" target="_blank">💬 וואטסאפ</a><button class="chip-btn" type="button" data-copy-phone="${esc(o.phone)}">📋 העתק מספר</button>` : ''}
        ${o.location && e.location ? `<button class="chip-btn" type="button" data-travel="${i}">🚗 זמן נסיעה</button>` : ''}
      </div></div>
    ${can('sales') && writeOn('MAIN') ? statusBadge(o.status).replace('<span class="badge', `<span role="button" tabindex="0" title="שינוי סטטוס" data-sd-row="${o.row}" class="st-edit badge`) : statusBadge(o.status)}</div>`;
}

function bindSameDay(el, d, e) {
  bindTravel(el, d, e);
  // שינוי סטטוס של אירוע אחר באותו יום — ישר מהבלון, בלי להיכנס אליו
  $$('[data-sd-row]', el).forEach(b => {
    const open = ev => {
      ev.preventDefault(); ev.stopPropagation();
      const o = (d.sameDay || []).find(x => String(x.row) === b.dataset.sdRow);
      if (o) changeStatusDialog(o, x => {
        const nb = document.createElement('span');
        nb.innerHTML = statusBadge(x.status);
        b.className = 'st-edit ' + nb.firstChild.className;
        b.textContent = nb.firstChild.textContent;
      });
    };
    b.addEventListener('click', open);
    b.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') open(ev); });
  });
  $$('[data-copy-phone]', el).forEach(b => b.addEventListener('click', async () =>
    toast(await copyText(b.dataset.copyPhone) ? 'המספר הועתק 📋' : 'לא הצלחתי להעתיק', 'ok')));
}

function eventWarnings(d, e) {
  const w = [shabbatWarning(e.date, e.startTime), eilatFridayWarning(e.date, /אילת/.test((e.location || '') + ' ' + (e.name || '')), d.prevDay)].filter(Boolean);
  return w.map(t => `<section class="card" style="border-color:var(--warn)"><b>⚠️ ${esc(t)}</b></section>`).join('');
}
function sameDayFold(d, e) {
  if (!d.sameDay) return '';
  if (!d.sameDay.length) return e.date ? `<section class="card"><b>✅ התאריך פנוי</b> <span class="small muted">— אין אירועים נוספים באותו יום</span></section>` : '';
  return fold('🗓️ עוד באותו יום', d.sameDay.map((o, i) => sameDayRow(o, i, e)).join(''), false, `<span class="badge warn">${d.sameDay.length}</span>`);
}

// 👤 כרטיס לקוח — פניות ואירועים קודמים מאותו מספר טלפון (בכל קידומת), עם ההצעות שקיבל
function clientCardFold(d) {
  const cc = d.clientCard;
  if (!cc) return '';
  if (!cc.events.length) return `<section class="card"><b>👤 לקוח חדש</b> <span class="small muted">— אין פניות קודמות מהמספר הזה</span></section>`;
  const rows = cc.events.map(o => `<div class="crew-row" style="align-items:flex-start">
    <div class="grow"><a href="${eventHref(o)}"><b>${esc(o.name)}</b></a>
      <div class="small muted">${esc([o.date ? fmtDate(o.date) : 'בלי תאריך', o.eventType, o.location, o.price ? ticketPriceText(o.price) : ''].filter(Boolean).join(' · '))}</div>
      ${o.quotes && o.quotes.length ? `<div class="chips-row" style="margin-top:6px">${o.quotes.map(q => `<a class="chip-btn" href="${esc(q.pdfUrl)}" target="_blank" title="${esc(q.by || '')}">📄 הצעה ${esc(String(q.created).split(' ')[0])}${q.signed ? ' ✍️' : ''}</a>`).join('')}</div>` : ''}
    </div>${statusBadge(o.status)}</div>`).join('');
  return fold('👤 כרטיס לקוח', `<p class="small muted" style="margin-top:0">פניות קודמות מהמספר <bdi dir="ltr">${esc(cc.phone)}</bdi></p>${rows}${cc.more ? `<p class="small muted">ועוד ${cc.more} ישנות יותר</p>` : ''}`,
    false, `<span class="badge warn">${cc.events.length}${cc.more ? '+' : ''} קודמות</span>`);
}

function requestsFold(d, e) {
  const list = d.requests || [];
  if (!list.length && !can('requests')) return '';
  const pending = list.filter(q => q.status === 'ממתין').length;
  return fold('📨 שאלות ובקשות', `${can('requests') ? `<a class="btn sm secondary" href="#/request-new?row=${e.row}&k=${encodeURIComponent(e.key)}">+ חדשה</a>` : ''}
    ${list.length ? reqListFolded(list) : '<p class="empty">אין בקשות על האירוע הזה</p>'}`, pending > 0, list.length ? `<span class="badge${pending ? ' warn' : ''}">${list.length}</span>` : '');
}

function notesFold(list) {
  if (!can('notes_write') && !list.length) return '';
  const open = list.filter(n => n.status === 'פתוח').length;
  return fold('💬 הערות לאירוע', `<p class="small muted" style="margin-top:0">${canView('notes_manage') ? 'כל ההערות מהצוות' : 'ההערות שלך — מגיעות למנהל'}</p>
    <div id="fb-list">${notesHtml(list)}</div>
    ${can('notes_write') ? `<textarea id="fb-text" rows="2" placeholder="משהו חסר, תקלה, הערה לפעם הבאה…"></textarea>
    <button class="btn secondary block" id="fb-add" style="margin-top:8px">שלח הערה</button>` : ''}`, open > 0, list.length ? `<span class="badge${open ? ' warn' : ''}">${list.length}</span>` : '');
}

function historyFold(d) {
  if (!d.history) return '';
  return fold('🕘 יומן שינויים', d.history.length ? d.history.map(h => `
    <div class="hist"><div class="small muted">${esc(h.ts)} · ${esc(h.by)}</div>
    <div><b>${esc(h.action)}</b>${h.details ? ' — ' + esc(h.details) : ''}</div></div>`).join('') : '<p class="empty">אין שינויים עדיין</p>', false, `<span class="badge">${d.history.length}</span>`);
}

function renderEvent(el, d, opts) {
  const e = d.event;
  setTitle(e.displayName || e.name);
  el.innerHTML = `
    ${myConfirmSection(d)}
    ${detailsCard(d, opts)}
    ${clientCardFold(d)}
    ${crewCard(d, opts)}
    ${billingSection(d)}
    ${filesFold(d)}
    ${followUpFold(e)}
    ${quotesFold(d)}
    ${contractsFold(d)}
    ${requestsFold(d, e)}
    ${eventWarnings(d, e)}${sameDayFold(d, e)}
    ${notesFold(d.notes)}
    ${historyFold(d)}`;
  bindMyConfirm(el, e);
  bindDetails(el, d);
  if (d.handlerOptions) {
    Object.assign(d.event, { handler: d.handler ? d.handler.name : '', handlerId: d.handler ? d.handler.id : '' });   // הדיאלוג מעדכן את האובייקט הזה
    bindHandlerChips($('#ev-card', el), () => d.event, d.handlerOptions);
  }
  bindCrew(el, d);
  bindBilling(el, d);
  if ($('#files-list', el)) bindFiles(el, d);
  bindContracts(el, d);
  bindFollowUp(el, e);
  bindSameDay(el, d, e);
  bindNotes(el, e);
}

// =====================================================
// יומן חודשי + ימים חסומים
// =====================================================
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

PAGES.calendar = {
  perm: null, title: 'אירועים', navAs: 'events', tab: true,
  async render(el, r, alive) {
    eventsViewPref('calendar');
    const month = /^\d{4}-\d{2}$/.test(r.q.get('m') || '') ? r.q.get('m') : todayIso().slice(0, 7);
    const d = await api('calendar', { month });
    if (!alive()) return;
    const [y, m] = d.month.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const days = new Date(y, m, 0).getDate();
    const shift = n => { const t = new Date(y, m - 1 + n, 1); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`; };
    const byDay = {};
    d.events.forEach(e => { (byDay[e.date] = byDay[e.date] || []).push(e); });
    const blocked = new Set(d.myBlocked || []);
    const iso = day => `${d.month}-${String(day).padStart(2, '0')}`;
    const today = todayIso();
    let selected = r.q.get('d') || (today.startsWith(d.month) ? today : (d.events[0] ? d.events[0].date : iso(1)));
    let blockMode = r.q.get('block') === '1';

    const cellsHtml = () => {
      let cells = '';
      for (let i = 0; i < first.getDay(); i++) cells += '<div class="cal-cell empty"></div>';
      for (let day = 1; day <= days; day++) {
        const ds = iso(day);
        const list = byDay[ds] || [];
        const waiting = list.some(e => !e.status);
        const others = d.blockedByDay && d.blockedByDay[ds] ? d.blockedByDay[ds].length : 0;
        const flight = d.flightDays && d.flightDays[ds];
        cells += `<button class="cal-cell ${ds === today ? 'today' : ''} ${list.length ? 'has' : ''} ${blocked.has(ds) ? 'blocked' : ''} ${flight ? 'flight' : ''} ${ds < today ? 'past' : ''}" data-day="${ds}">
          <span class="num">${day}</span>
          ${list.length ? `<span class="cal-count ${waiting ? 'waiting' : list.every(e => isOpenStatus(e.status)) ? 'open' : ''}">${list.length}</span>` : ''}
          ${others ? `<span class="cal-off" title="לא זמינים">🚫${others}</span>` : ''}
          ${flight ? '<span class="cal-flight" title="תיתכן טיסה!">✈️ טיסה?</span>' : ''}
        </button>`;
      }
      return cells;
    };

    el.innerHTML = `
      ${eventsViewSwitch('calendar')}
      <section class="card cal ${blockMode ? 'block-mode' : ''}">
        <div class="cal-head">
          <a class="icon-btn dark" href="#/calendar?m=${shift(-1)}${blockMode ? '&block=1' : ''}" aria-label="חודש קודם">→</a>
          <h2>${MONTHS[m - 1]} ${y}</h2>
          <a class="icon-btn dark" href="#/calendar?m=${shift(1)}${blockMode ? '&block=1' : ''}" aria-label="חודש הבא">←</a>
        </div>
        <div class="cal-grid" id="cal-grid">${DAYS.map(x => `<div class="cal-dow">${x}</div>`).join('')}${cellsHtml()}</div>
        <p class="small muted" style="margin:10px 0 0">${d.events.length} אירועים החודש${d.all ? '' : ' (שלך)'}${blocked.size ? ` · ${blocked.size} ימים שסימנת כלא זמין` : ''}</p>
        <button class="btn ${blockMode ? '' : 'ghost'} block" id="block-toggle" style="margin-top:10px">${blockMode ? '✓ סיימתי לסמן' : '🚫 סמן ימים שאני לא זמין'}</button>
        ${blockMode ? '<p class="small" style="margin:8px 0 0;color:var(--bad)">לחץ על יום כדי לסמן / לבטל. מי שמשבץ יראה את זה.</p>' : ''}
        ${d.canAddManual && !blockMode ? '<button class="btn ghost block" id="cal-add-open" style="margin-top:8px">✍️ הוספת אירוע ידני ליומן</button>' : ''}
      </section>
      ${d.canAddManual ? `<section class="card" id="cal-add" hidden><h2>✍️ אירוע ידני ביומן</h2>
        <form id="cal-add-form">
          <label style="margin-top:0">כותרת</label><input name="title" required maxlength="200" placeholder="למשל: חזרה באולפן">
          <div class="grid2"><div><label>תאריך</label><input name="date" type="date" required></div>
            <div><label>שעת התחלה (לא חובה)</label><input name="time" type="time"></div>
            <div><label>שעת סיום (לא חובה)</label><input name="endTime" type="time"></div></div>
          <label>הערה</label><textarea name="note" rows="2"></textarea>
          <p class="small muted">נכנס ישירות ליומן גוגל (לא לגיליון). בלי שעה — אירוע של יום שלם.</p>
          <div class="btn-row"><button class="btn" type="submit">הוסף ליומן</button><button class="btn ghost" type="button" id="cal-add-close">ביטול</button></div>
        </form></section>` : ''}
      <div id="cal-day"></div>`;

    const drawDay = () => {
      $$('.cal-cell[data-day]', el).forEach(c => c.classList.toggle('sel', !blockMode && c.dataset.day === selected));
      const list = byDay[selected] || [];
      const off = d.blockedByDay && d.blockedByDay[selected];
      const flight = d.flightDays && d.flightDays[selected];
      $('#cal-day', el).innerHTML = blockMode ? '' : listCard(`🗓️ ${fmtDate(selected)}`, list.map(e =>
        eventItem(e, esc([e.startTime, e.location].filter(Boolean).join(' · ')),
          e.myRole ? `<span class="badge brand">${esc(e.myRole)}</span>` : statusBadge(e.status))),
        'אין אירועים ביום הזה') +
        (flight ? `<section class="card cal-flight-card"><h3>✈️ תיתכן טיסה!</h3><p class="small" style="margin:0">יום לפני / אחרי אירוע באילת או בחו"ל: ${flight.map(esc).join(' · ')}</p></section>` : '') +
        (off ? `<section class="card"><h3>🚫 לא זמינים ביום הזה</h3><p class="small" style="margin:0">${off.map(esc).join(' · ')}</p></section>` : '') +
        (blocked.has(selected) ? '<p class="small" style="color:var(--bad)">סימנת שאתה לא זמין ביום הזה</p>' : '');
    };
    const bindCells = () => $$('.cal-cell[data-day]', el).forEach(c => c.addEventListener('click', async () => {
      const ds = c.dataset.day;
      if (blockMode) {
        if (ds < today) return toast('אי אפשר לסמן תאריך שעבר', 'bad');
        c.disabled = true;
        try {
          const res = await api('blocked_toggle', { date: ds });
          res.blocked ? blocked.add(ds) : blocked.delete(ds);
          c.classList.toggle('blocked', res.blocked);
        } catch (err) { toast(err.message, 'bad'); } finally { c.disabled = false; }
        return;
      }
      selected = ds;
      history.replaceState(null, '', `#/calendar?m=${d.month}&d=${selected}`);
      drawDay();
    }));
    if ($('#cal-add-open', el)) {
      const card = $('#cal-add', el), f = $('#cal-add-form', el);
      $('#cal-add-open', el).addEventListener('click', () => { card.hidden = false; f.date.value = selected || ''; f.title.focus(); card.scrollIntoView({ behavior: 'smooth' }); });
      $('#cal-add-close', el).addEventListener('click', () => { card.hidden = true; });
      f.addEventListener('submit', async ev => {
        ev.preventDefault();
        const btn = f.querySelector('[type=submit]'); btn.disabled = true;
        try {
          await api('calendar_add_manual', { title: f.title.value, date: f.date.value, time: f.time.value, endTime: f.endTime.value, note: f.note.value });
          toast('נוסף ליומן ✅', 'ok'); f.reset(); card.hidden = true;
        } catch (err) { toast(err.message, 'bad'); } finally { btn.disabled = false; }
      });
    }
    $('#block-toggle', el).addEventListener('click', () => {
      location.hash = `#/calendar?m=${d.month}${blockMode ? '' : '&block=1'}`;
    });
    bindCells();
    drawDay();
  }
};

// =====================================================
// הגדרות
// =====================================================
PAGES.settings = {
  perm: null, title: 'הגדרות',
  async render(el, r, alive) {
    const catalog = S.user.catalog || [];
    const permLabel = id => (catalog.find(p => p.id === id) || {}).label || id;
    let h = `
      <section class="card">
        <h2>👤 ${esc(S.user.name)}</h2>
        <div class="perm-tags">${S.user.perms.map(p => `<span class="badge brand">${esc(permLabel(p))}</span>`).join('') || '<span class="muted small">צפייה באירועים שלך</span>'}</div>
        <p class="small muted">📱 להתקנה בטלפון: בתפריט הדפדפן ← "הוסף למסך הבית"</p>
        <a class="btn ghost block" href="#/calendar?block=1">🚫 סימון ימים שאני לא זמין</a>
        <details style="margin-top:12px"><summary class="small" style="cursor:pointer">🔑 החלפת קוד</summary>
          <form id="pin-form" class="grid2">
            <div><label>קוד נוכחי</label><input name="current" inputmode="numeric" maxlength="4" pattern="\\d{4}" required></div>
            <div><label>קוד חדש</label><input name="pin" inputmode="numeric" maxlength="4" pattern="\\d{4}" required></div>
            <button class="btn secondary" type="submit" style="grid-column:1/-1;margin-top:10px">החלף קוד</button>
          </form>
        </details>
        <button class="btn ghost block" id="logout" style="margin-top:14px">התנתק</button>
      </section>`;

    const bindSelf = () => {
      $('#logout', el).addEventListener('click', logout);
      $('#pin-form', el).addEventListener('submit', async ev => {
        ev.preventDefault();
        busy(true, 'מחליף קוד…');
        try {
          const res = await api('change_pin', { current: ev.target.current.value, pin: ev.target.pin.value });
          S.session = res.session; store('mk_session', S.session);
          ev.target.reset();
          toast('הקוד הוחלף ✅', 'ok');
        } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
      });
    };
    // תבנית הודעת וואטסאפ להצעת מחיר — למי שמפיק הצעות
    let waTpl = null;
    if (can('quotes')) {
      try { waTpl = (await api('quote_options')).waTemplate || ''; } catch (err) { waTpl = ''; }
      if (!alive()) return;
      h += `
      <section class="card">
        <h2>💬 הודעת וואטסאפ להצעת מחיר</h2>
        <p class="small muted" style="margin-top:0">התבנית קבועה לכל מי ששולח הצעות. לחיצה על משתנה מוסיפה אותו במקום הסמן:</p>
        <div class="chips-row" id="tpl-vars">${QUOTE_WA_VARS.map(([k, d]) => `<button type="button" class="chip-btn" data-v="{${k}}" title="${esc(d)}">{${esc(k)}}</button>`).join('')}</div>
        <textarea id="tpl-text" rows="7">${esc(waTpl || QUOTE_WA_DEFAULT)}</textarea>
        <p class="small muted" style="margin:8px 0 4px">תצוגה לדוגמה:</p>
        <div class="tpl-preview" id="tpl-preview"></div>
        <div class="btn-row" style="margin-top:8px"><button class="btn" type="button" id="tpl-save">💾 שמור כקבוע</button><button class="btn ghost" type="button" id="tpl-reset">↩️ ברירת מחדל</button></div>
      </section>`;
    }
    const bindTpl = () => {
      const ta = $('#tpl-text', el);
      if (!ta) return;
      const sample = { name: 'דנה כהן, יום הולדת 40, תל אביב', date: '2027-03-17', location: 'תל אביב' };
      const preview = () => { $('#tpl-preview', el).textContent = fillTemplate(ta.value, quoteMsgVars(sample, 'https://king.shikerproductions.com/q/?t=…')); };
      preview();
      ta.addEventListener('input', preview);
      $$('#tpl-vars [data-v]', el).forEach(b => b.addEventListener('click', () => {
        const s = ta.selectionStart ?? ta.value.length, v = b.dataset.v;
        ta.value = ta.value.slice(0, s) + v + ta.value.slice(ta.selectionEnd ?? s);
        ta.focus(); ta.selectionStart = ta.selectionEnd = s + v.length; preview();
      }));
      const save = async text => {
        busy(true, 'שומר…');
        try { await api('template_set', { id: 'quote_wa', text }); toast('התבנית נשמרה ✅', 'ok'); }
        catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
      };
      $('#tpl-save', el).addEventListener('click', () => save(ta.value.trim() === QUOTE_WA_DEFAULT ? '' : ta.value));
      $('#tpl-reset', el).addEventListener('click', () => { ta.value = QUOTE_WA_DEFAULT; preview(); save(''); });
    };
    if (!can('admin')) { el.innerHTML = h; bindSelf(); bindTpl(); return; }

    let [users, products, checklists] = await Promise.all([api('users_list'), api('products_list'), api('checklists_list')]);
    if (!alive()) return;
    const presets = S.user.presets || {};
    const groups = [...new Set(catalog.map(p => p.group))];

    el.innerHTML = h + `
      <section class="card">
        <div class="card-head"><h2>👥 משתתפים והרשאות</h2><button class="btn sm" id="u-new">+ משתתף</button></div>
        <div id="u-list"></div>
      </section>
      <section class="card" id="u-form-card" hidden>
        <h2 id="u-form-title">משתתף חדש</h2>
        <form id="u-form">
          <input type="hidden" name="id">
          <div class="grid2">
            <div><label>שם (כפי שיופיע במסך הכניסה)</label><input name="name" required></div>
            <div><label>טלפון (לוואטסאפ)</label><input name="phone" type="tel"></div>
          </div>
          <label>קוד כניסה — 4 ספרות</label>
          <input name="pin" inputmode="numeric" maxlength="4" pattern="\\d{4}" autocomplete="off">
          <label class="check"><input type="checkbox" name="active" checked> פעיל</label>

          <h3 style="margin-top:16px">הרשאות</h3>
          <div class="chips" style="margin:6px 0 0">${Object.keys(presets).map(n => `<button type="button" class="chip" data-preset="${esc(n)}">${esc(n)}</button>`).join('')}</div>
          <p class="small muted" style="margin:2px 0 0">תבנית ממלאת את הסימונים — אפשר לשנות אחר כך</p>
          ${groups.map(g => `<div class="perm-group"><h3>${esc(g)}</h3>
            ${catalog.filter(p => p.group === g).map(p => `<label class="perm-item"><input type="checkbox" name="perm" value="${esc(p.id)}"><span>${esc(p.label)}${p.hint ? `<small>${esc(p.hint)}</small>` : ''}</span></label>`).join('')}
          </div>`).join('')}
          <p class="small muted">כל משתתף רואה תמיד את האירועים שהוא משובץ אליהם, ויכול לענות על בקשות שנשלחו אליו.</p>
          <div class="btn-row"><button class="btn ghost" type="button" id="u-cancel">ביטול</button><button class="btn" type="submit">שמור</button></div>
        </form>
      </section>

      <section class="card">
        <div class="card-head"><h2>📦 מוצרים ותבניות הצעה</h2><button class="btn sm" id="p-new">+ מוצר</button></div>
        <p class="small muted" style="margin-top:0">לכל מוצר — קישור ל-Google Doc שישמש כתבנית להצעת המחיר</p>
        <div id="p-list"></div>
        <form id="p-form" hidden>
          <label>שם המוצר</label><input name="name" required>
          <label>קישור לתבנית (Google Doc)</label><input name="template" placeholder="https://docs.google.com/document/d/…">
          <label class="check"><input type="checkbox" name="active" checked> פעיל</label>
          <input type="hidden" name="originalName">
          <div class="btn-row"><button class="btn ghost" type="button" id="p-cancel">ביטול</button><button class="btn" type="submit">שמור</button></div>
        </form>
      </section>

      <section class="card">
        <h2>✅ צ'קליסט הקמה</h2>
        <p class="small muted" style="margin-top:0">הרשימה הכללית משמשת לכל מוצר שאין לו רשימה משלו</p>
        <label>איזו רשימה לערוך?</label>
        <select id="cl-pick"></select>
        <div id="cl-editor"></div>
      </section>`;
    bindSelf(); bindTpl();

    // ----- משתתפים -----
    const form = $('#u-form', el);
    const setPerms = list => $$('[name=perm]', form).forEach(c => { c.checked = list.indexOf(c.value) >= 0; });
    const drawUsers = () => {
      $('#u-list', el).innerHTML = users.map((u, i) => `
        <div class="crew-row" style="align-items:flex-start">
          <div class="grow"><b>${esc(u.name)}</b> ${u.active ? '' : '<span class="badge bad">מושבת</span>'}
            <div class="small muted">${u.phone ? esc(u.phone) : 'אין טלפון'}</div>
            <div class="perm-tags">${u.perms.includes('admin') ? '<span class="badge brand">👑 ניהול — הכול</span>' : (u.perms.map(p => `<span class="badge">${esc(permLabel(p))}</span>`).join('') || '<span class="small muted">רק אירועים שהוא משובץ אליהם</span>')}</div>
          </div>
          <button class="btn sm ghost" data-edit="${i}">ערוך</button>
        </div>`).join('') || '<p class="empty">אין משתתפים</p>';
      $$('[data-edit]', el).forEach(b => b.addEventListener('click', () => openForm(users[+b.dataset.edit])));
    };
    const openForm = u => {
      $('#u-form-card', el).hidden = false;
      $('#u-form-title', el).textContent = u ? `עריכת ${u.name}` : 'משתתף חדש';
      form.id.value = u ? u.id : '';
      form.name.value = u ? u.name : '';
      form.phone.value = u ? u.phone : '';
      form.pin.value = '';
      form.pin.required = !u;
      form.pin.placeholder = u ? 'השאר ריק כדי לא לשנות' : '4 ספרות';
      form.active.checked = u ? u.active : true;
      setPerms(u ? u.perms : presets['איש צוות'] || []);
      $('#u-form-card', el).scrollIntoView({ behavior: 'smooth' });
    };
    $$('[data-preset]', el).forEach(b => b.addEventListener('click', () => setPerms(presets[b.dataset.preset])));
    $('#u-new', el).addEventListener('click', () => openForm(null));
    $('#u-cancel', el).addEventListener('click', () => { $('#u-form-card', el).hidden = true; });
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      busy(true, 'שומר…');
      try {
        users = await api('user_save', {
          id: form.id.value || undefined, name: form.name.value, phone: form.phone.value, pin: form.pin.value,
          active: form.active.checked, perms: $$('[name=perm]:checked', form).map(c => c.value)
        });
        S.cache = {};
        $('#u-form-card', el).hidden = true;
        drawUsers();
        toast('נשמר ✅', 'ok');
      } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
    });
    drawUsers();

    // ----- מוצרים -----
    const pform = $('#p-form', el);
    const drawProducts = () => {
      $('#p-list', el).innerHTML = products.map((p, i) => `
        <div class="crew-row">
          <div class="grow"><b>${esc(p.name)}</b> ${p.active ? '' : '<span class="badge bad">לא פעיל</span>'}
          <div class="small">${p.template ? `<a href="${esc(p.template)}" target="_blank">📄 תבנית</a>` : '<span class="muted">תבנית ברירת מחדל</span>'}</div></div>
          <button class="btn sm ghost" data-pedit="${i}">ערוך</button>
        </div>`).join('') || '<p class="empty">אין מוצרים</p>';
      $$('[data-pedit]', el).forEach(b => b.addEventListener('click', () => openP(products[+b.dataset.pedit])));
    };
    const openP = p => {
      pform.hidden = false;
      pform.name.value = p ? p.name : ''; pform.template.value = p ? p.template : '';
      pform.active.checked = p ? p.active : true; pform.originalName.value = p ? p.name : '';
      pform.scrollIntoView({ behavior: 'smooth' });
    };
    $('#p-new', el).addEventListener('click', () => openP(null));
    $('#p-cancel', el).addEventListener('click', () => { pform.hidden = true; });
    pform.addEventListener('submit', async ev => {
      ev.preventDefault();
      busy(true, 'שומר…');
      try {
        products = await api('product_save', { name: pform.name.value, template: pform.template.value, active: pform.active.checked, originalName: pform.originalName.value });
        S.cache.opts = null;
        pform.hidden = true;
        drawProducts();
        toast('נשמר ✅', 'ok');
      } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
    });
    drawProducts();

    // ----- צ'קליסט הקמה -----
    const pick = $('#cl-pick', el);
    const drawPick = () => {
      const cur = pick.value;
      pick.innerHTML = `<option value="">📋 רשימה כללית</option>` + checklists.products.map(p =>
        `<option value="${esc(p.name)}">${esc(p.name)} — ${p.custom ? 'רשימה משלו' : 'משתמש בכללית'}</option>`).join('');
      pick.value = cur;
    };
    const drawEditor = () => {
      const product = pick.value;
      const prod = checklists.products.find(p => p.name === product);
      let items = (product ? (prod && prod.custom ? prod.items : checklists.general) : checklists.general).map(x => Object.assign({}, x));
      const box = $('#cl-editor', el);
      const render = () => {
        box.innerHTML = `
          ${product && !(prod && prod.custom) ? '<p class="small muted">כרגע משתמש ברשימה הכללית. שינוי ושמירה ייצרו לו רשימה משלו.</p>' : ''}
          <div class="cl-list">${items.map((it, i) => `
            <div class="cl-row">
              <select data-i="${i}" data-f="type"><option value="check" ${it.type === 'check' ? 'selected' : ''}>✅ בדיקה</option><option value="photo" ${it.type === 'photo' ? 'selected' : ''}>📷 תמונה</option></select>
              <input data-i="${i}" data-f="label" value="${esc(it.label)}" placeholder="שם הפריט">
              <input data-i="${i}" data-f="note" value="${esc(it.note || '')}" placeholder="הערה (לא חובה)" class="cl-note">
              <div class="cl-btns">
                <button type="button" class="btn sm ghost" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="למעלה">↑</button>
                <button type="button" class="btn sm ghost" data-down="${i}" ${i === items.length - 1 ? 'disabled' : ''} aria-label="למטה">↓</button>
                <button type="button" class="btn sm danger" data-del="${i}" aria-label="מחק">✕</button>
              </div>
            </div>`).join('')}</div>
          <button type="button" class="btn ghost block" id="cl-add" style="margin-top:8px">+ פריט</button>
          <div class="btn-row">
            ${product && prod && prod.custom ? '<button type="button" class="btn ghost" id="cl-reset">חזור לרשימה הכללית</button>' : ''}
            <button type="button" class="btn" id="cl-save">שמור רשימה</button>
          </div>`;
        $$('[data-f]', box).forEach(inp => inp.addEventListener('input', () => { items[+inp.dataset.i][inp.dataset.f] = inp.value; }));
        $$('[data-up]', box).forEach(b => b.addEventListener('click', () => { const i = +b.dataset.up; [items[i - 1], items[i]] = [items[i], items[i - 1]]; render(); }));
        $$('[data-down]', box).forEach(b => b.addEventListener('click', () => { const i = +b.dataset.down; [items[i + 1], items[i]] = [items[i], items[i + 1]]; render(); }));
        $$('[data-del]', box).forEach(b => b.addEventListener('click', () => { items.splice(+b.dataset.del, 1); render(); }));
        $('#cl-add', box).addEventListener('click', () => { items.push({ type: 'check', label: '', note: '' }); render(); $$('[data-f="label"]', box).pop().focus(); });
        const save = async list => {
          busy(true, 'שומר…');
          try {
            checklists = await api('checklist_save', { product, items: list });
            drawPick(); drawEditor();
            toast('הרשימה נשמרה ✅', 'ok');
          } catch (err) { toast(err.message, 'bad'); } finally { busy(false); }
        };
        $('#cl-save', box).addEventListener('click', () => save(items.filter(x => x.label.trim())));
        if ($('#cl-reset', box)) $('#cl-reset', box).addEventListener('click', () => save([]));
      };
      render();
    };
    drawPick();
    pick.addEventListener('change', drawEditor);
    drawEditor();
  }
};
