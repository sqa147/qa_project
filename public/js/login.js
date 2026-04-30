document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fb = document.getElementById('feedback');
  fb.innerHTML = '';
  try {
    const { user, token } = await API.login({
      email: document.getElementById('email').value.trim(),
      password: document.getElementById('password').value,
    });
    Auth.set(token, user);
    const next = getQueryParam('next') || (user.role === 'admin' ? '/admin.html' : '/index.html');
    location.href = next;
  } catch (err) {
    fb.innerHTML = `<p class="error">${err.message}</p>`;
  }
});
