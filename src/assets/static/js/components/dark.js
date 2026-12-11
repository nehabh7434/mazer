// Theme switch. Only an explicit choice is saved; otherwise the system preference is followed.
(function () {
  const THEME_KEY = 'theme'
  const toggler = document.getElementById('toggle-dark')
  const read = () => {
    try { return localStorage.getItem(THEME_KEY) } catch (e) { return null }
  }

  /** @param {"dark"|"light"} theme */
  function setTheme(theme, persist = false) {
    document.body.classList.toggle('dark', theme === 'dark')
    document.body.classList.toggle('light', theme === 'light')
    document.documentElement.setAttribute('data-bs-theme', theme)
    if (toggler) toggler.checked = theme === 'dark'
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme) } catch (e) { /* storage blocked */ }
    }
  }

  setTheme(document.documentElement.getAttribute('data-bs-theme') || 'light')
  toggler?.addEventListener('change', (e) => setTheme(e.target.checked ? 'dark' : 'light', true))
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!read()) setTheme(e.matches ? 'dark' : 'light')
  })
  window.addEventListener('storage', (e) => {
    if (e.key === THEME_KEY && e.newValue) setTheme(e.newValue)
  })
})()
