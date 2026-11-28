async function call(url, method, body) {
  try {
    const multipart = body instanceof FormData;
    const res = await fetch(url, { method, headers: multipart ? {} : { 'Content-Type': 'application/json' }, body: body ? (multipart ? body : JSON.stringify(body)) : undefined });
    return await res.json();
  } catch { return { success: false, message: 'Network problem. Check your connection and try again.' }; }
}
function show(el, json) {
  const box = el && (el.querySelector?.('.msg') || el.parentElement?.querySelector('.msg') || el.nextElementSibling);
  if (!box) return;
  box.textContent = json.message || '';
  box.className = 'msg ' + (json.success ? 'ok' : 'err');
}
function after(json, el) {
  show(el, json);
  if (!json.success) return;
  const go = json.data?.redirect || el.dataset.redirect;
  if (go) return (location.href = go);
  if (json.data?.reload || el.dataset.reload !== undefined || el.matches('[data-feedback-from],[data-post*="dev"]')) setTimeout(() => location.reload(), 600);
}

document.addEventListener('submit', async (e) => {
  const f = e.target; if (!f.dataset.api) return;
  e.preventDefault();
  const body = f.dataset.fileUpload !== undefined ? new FormData(f) : {};
  if (!(body instanceof FormData)) {
    new FormData(f).forEach((v, k) => (body[k] = v));
    f.querySelectorAll('input[type=checkbox]').forEach((c) => (body[c.name] = c.checked));
  }
  after(await call(f.dataset.api, f.dataset.method || 'POST', body), f);
});

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-post]');
  if (b) {
    b.disabled = true;
    const fb = b.dataset.feedbackFrom && document.querySelector(b.dataset.feedbackFrom)?.value;
    const json = await call(b.dataset.post, 'POST', fb ? { feedback: fb } : {});
    after(json, b); b.disabled = false;
  }
  // skills editor
  if (e.target.matches('[data-remove]')) e.target.closest('.skill').remove();
  if (e.target.id === 'addSkill') {
    document.getElementById('emptySkills')?.remove();
    document.getElementById('skills').insertAdjacentHTML('beforeend',
      '<div class="skill"><input placeholder="e.g. Graphs" aria-label="Skill name"><select aria-label="Level"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select><button type="button" class="ghost" data-remove>Remove</button></div>');
  }
  if (e.target.id === 'saveSkills') {
    const skills = [...document.querySelectorAll('.skill')].map((r) => ({ name: r.querySelector('input').value, level: r.querySelector('select').value }));
    const json = await call('/api/profile/skills', 'PUT', { skills });
    const box = document.getElementById('skillsMsg'); box.textContent = json.message; box.className = 'msg ' + (json.success ? 'ok' : 'err');
    if (json.success) setTimeout(() => location.reload(), 600);
  }
});

const loadingScreen = document.getElementById('loadingScreen');
if (loadingScreen && document.documentElement.classList.contains('show-loader')) {
  setTimeout(() => {
    loadingScreen.classList.add('is-hidden');
    document.documentElement.classList.remove('show-loader');
    setTimeout(() => loadingScreen.remove(), 220);
  }, 2000);
} else {
  loadingScreen?.remove();
}
