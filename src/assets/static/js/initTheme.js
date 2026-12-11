// Apply the theme before first paint: saved choice first, then the system preference.
(function () {
  let stored = null
  try { stored = localStorage.getItem('theme') } catch (e) { /* storage blocked */ }
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.setAttribute('data-bs-theme', stored || (prefersDark ? 'dark' : 'light'))
})()
