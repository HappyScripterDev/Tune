// Runs before the first paint so nothing jumps
{
  const saved = localStorage.getItem('motion')
  const root = document.documentElement
  root.classList.add('js')
  root.dataset.motion = saved ?? (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'on')
}
