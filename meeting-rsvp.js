(() => {
  'use strict';
  const meetingId = 'rkk-meeting-11-coraline-the-dead';
  const nameKey = 'rkk_participant_name';
  const block = document.getElementById('rsvp');
  const modal = document.getElementById('identity-modal');
  const firstName = document.getElementById('first-name');
  const lastName = document.getElementById('last-name');
  const identityError = document.getElementById('identity-error');
  const status = document.getElementById('rsvp-status');
  const who = block.querySelector('[data-who]');
  const answers = [...block.querySelectorAll('[data-answer]')];
  const initialStatus = status.textContent;
  let pendingAnswer;
  let saving = false;
  let request = 0;

  const normalize = value => String(value).trim().replace(/\s+/g, ' ');
  const participantName = () => localStorage.getItem(nameKey) || '';

  async function participantId(name) {
    const data = new TextEncoder().encode(normalize(name).toLocaleLowerCase('ru-RU'));
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function showIdentity(answer) {
    pendingAnswer = answer;
    const [first = '', ...last] = participantName().split(' ');
    firstName.value = first;
    lastName.value = last.join(' ');
    identityError.textContent = '';
    modal.classList.add('show');
    firstName.focus();
  }

  function hideIdentity() {
    pendingAnswer = undefined;
    modal.classList.remove('show');
  }

  function showParticipant(name) {
    who.replaceChildren();
    if (!name) return;
    const label = document.createElement('b');
    label.textContent = name;
    const change = document.createElement('button');
    change.type = 'button';
    change.className = 'who-change';
    change.textContent = 'сменить участника';
    change.addEventListener('click', () => { if (!saving) showIdentity(); });
    who.append('Вы: ', label, ' · ', change);
  }

  async function loadRsvp() {
    const current = ++request;
    const name = participantName();
    showParticipant(name);
    try {
      const response = await fetch(SB_URL + '/rest/v1/rsvp?meeting_id=eq.' + meetingId + '&select=participant_id,answer', {headers: SB_HEADERS});
      if (!response.ok) throw new Error('RSVP read failed');
      const rows = await response.json();
      const id = name ? await participantId(name) : null;
      if (current !== request) return;
      const mine = rows.find(row => row.participant_id === id)?.answer;
      for (const button of answers) {
        const answer = button.dataset.answer;
        const active = answer === mine;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
        document.getElementById(answer + '-count').textContent = rows.filter(row => row.answer === answer).length;
      }
      status.textContent = mine ? (mine === 'yes' ? 'Ответ сохранён: буду.' : 'Ответ сохранён: не буду.') : initialStatus;
    } catch {
      if (current === request) status.textContent = 'Не получилось загрузить ответы. Попробуй обновить страницу.';
    }
  }

  async function saveRsvp(answer) {
    if (saving) return;
    const name = participantName();
    if (!name) {
      showIdentity(answer);
      return;
    }
    saving = true;
    ++request;
    answers.forEach(button => { button.disabled = true; });
    try {
      const id = await participantId(name);
      const response = await fetch(SB_URL + '/rest/v1/rsvp?on_conflict=participant_id,meeting_id', {
        method: 'POST',
        headers: {...SB_HEADERS, Prefer: 'resolution=merge-duplicates'},
        body: JSON.stringify({participant_id: id, meeting_id: meetingId, answer, updated_at: new Date().toISOString()})
      });
      if (!response.ok) throw new Error('RSVP write failed');
      let nameSaved = false;
      try {
        const nameResponse = await fetch(SB_URL + '/rest/v1/rpc/save_rsvp_participant_name', {
          method: 'POST',
          headers: SB_HEADERS,
          body: JSON.stringify({p_meeting_id: meetingId, p_participant_id: id, p_full_name: name, p_answer: answer})
        });
        nameSaved = nameResponse.ok;
      } catch {
        // The attendance answer was already stored.
      }
      await loadRsvp();
      if (!nameSaved) status.textContent = 'Ответ сохранён, но имя не удалось записать в список. Сообщи организатору.';
    } catch {
      status.textContent = 'Не удалось сохранить ответ.';
    } finally {
      saving = false;
      answers.forEach(button => { button.disabled = false; });
    }
  }

  answers.forEach(button => button.addEventListener('click', () => saveRsvp(button.dataset.answer)));
  modal.querySelector('.identity-close').addEventListener('click', hideIdentity);
  modal.addEventListener('click', event => { if (event.target === modal) hideIdentity(); });
  modal.addEventListener('keydown', event => { if (event.key === 'Escape') hideIdentity(); });
  modal.querySelector('.identity-save').addEventListener('click', () => {
    const first = normalize(firstName.value);
    const last = normalize(lastName.value);
    if (!first || !last) {
      identityError.textContent = 'Нужны и имя, и фамилия.';
      return;
    }
    const answer = pendingAnswer;
    localStorage.setItem(nameKey, first + ' ' + last);
    hideIdentity();
    if (answer) saveRsvp(answer);
    else loadRsvp();
  });

  loadRsvp();
})();
