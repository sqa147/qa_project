document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fb = document.getElementById('feedback');
  fb.innerHTML = '';
  try {
    const { user, token } = await API.register({
      name: document.getElementById('name').value.trim(),
      email: document.getElementById('email').value.trim(),
      password: document.getElementById('password').value,
    });
    Auth.set(token, user);
    location.href = getQueryParam('next') || '/index.html';
  } catch (err) {
    fb.innerHTML = `<p class="error">${err.message}</p>`;
  }
});
