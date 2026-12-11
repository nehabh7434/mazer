// Accessibility and navigation behaviour layered on Mazer's sidebar component.
export function enhanceSidebar() {
  const sidebar = document.getElementById('sidebar')
  const burger = document.querySelector('.burger-btn')
  const closer = sidebar.querySelector('.sidebar-hide')
  const main = document.getElementById('main')
  const desktop = window.matchMedia('(min-width: 1200px)')
  const links = [...sidebar.querySelectorAll('.sidebar-link[href^="#"]')]
  let wasOpen = false

  const sync = () => {
    const open = !desktop.matches && sidebar.classList.contains('active')
    sidebar.inert = !desktop.matches && !open // off-canvas links must not be focusable
    main.inert = open
    burger.setAttribute('aria-expanded', String(open))
    if (open !== wasOpen) {
      wasOpen = open
      if (open) closer.focus()
      else if (!desktop.matches) burger.focus({ preventScroll: true })
    }
  }
  new MutationObserver(sync).observe(sidebar, { attributes: true, attributeFilter: ['class'] })
  desktop.addEventListener('change', sync)
  sync()

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && wasOpen) closer.click()
  })
  links.forEach((link) => link.addEventListener('click', () => {
    if (wasOpen) closer.click()
    setActive(link.getAttribute('href').slice(1))
  }))

  const setActive = (id) => links.forEach((link) => {
    const active = link.getAttribute('href') === `#${id}`
    link.parentElement.classList.toggle('active', active)
    if (active) link.setAttribute('aria-current', 'true')
    else link.removeAttribute('aria-current')
  })
  // The active item is the last section whose top has passed the upper third of the screen.
  let queued = false
  const spy = () => {
    queued = false
    const sections = links.map((link) => document.querySelector(link.getAttribute('href')))
      .filter((section) => section.offsetParent)
    const passed = sections.filter((section) => section.getBoundingClientRect().top <= window.innerHeight / 3)
    const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.body.scrollHeight - 2
    const current = atEnd ? sections.at(-1) : passed.at(-1) ?? sections[0]
    if (current) setActive(current.id)
  }
  window.addEventListener('scroll', () => {
    if (!queued) queued = requestAnimationFrame(spy)
  }, { passive: true })
}
