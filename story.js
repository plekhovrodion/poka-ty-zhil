'use strict'
const inputs = ['dd', 'mm', 'yyyy', 'hours', 'minutes'].map($)
const chapters = Array.from($('story').children),
  names = chapters.map((s) => s.dataset.name)
const num = new Intl.NumberFormat('ru-RU').format
const shortAge = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format
const age = (n) => (n < 0.01 ? n.toLocaleString('ru-RU', { maximumFractionDigits: 4 }) : shortAge(n))
const word = (n, a, b, c) =>
  n % 100 >= 11 && n % 100 <= 14 ? c : n % 10 === 1 ? a : n % 10 >= 2 && n % 10 <= 4 ? b : c
const dateFormat = new Intl.DateTimeFormat('ru-RU', { year: 'numeric', month: 'long', day: 'numeric' })
const niceDate = (d) => dateFormat.format(d).replace(' г.', ' года')
const day = 86400000
let started = 0,
  born,
  withTime = false,
  stride = 0,
  days,
  active = -1,
  timer,
  scrollFrame = 0
function goTo(i) {
  if (!started || i < 0 || i >= chapters.length) return
  window.scrollTo({ top: i * stride, behavior: reduced || abs(active - i) > 1 ? 'instant' : 'smooth' })
}
const nav = names.map((name, i) => {
  const b = document.createElement('button')
  b.setAttribute('aria-label', name)
  b.title = name
  b.onclick = () => goTo(i)
  $('trail').append(b)
  return b
})
$('prev').onclick = () => goTo(active - 1)
$('next').onclick = () => goTo(active + 1)
addEventListener('keydown', (e) => {
  if (!started || $('postcard').open || e.altKey || e.ctrlKey || e.metaKey) return
  let dir = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key]
  if (dir) {
    e.preventDefault()
    goTo(active + dir)
  }
})
history.scrollRestoration = 'manual'
$('more').onclick = () => {
  withTime = !withTime
  $('clock').hidden = !withTime
  $('more').textContent = withTime ? 'Убрать время' : '+ Время рождения'
  $('more').setAttribute('aria-expanded', withTime)
  if (withTime && inputs[2].value) inputs[3].focus()
  if (!withTime) inputs[3].value = inputs[4].value = ''
  $('error').textContent = ''
}
inputs.forEach((el, i) => {
  el.oninput = () => {
    let s = el.value.replace(/\D/g, '')
    $('error').textContent = ''
    if (i === 0 && s.length >= 8) {
      if (s.length >= 12 && !withTime) $('more').click()
      inputs.forEach((x, j) => (x.value = s.slice([0, 2, 4, 8, 10][j], [2, 4, 8, 10, 12][j])))
      return
    }
    let len = i === 2 ? 4 : 2
    el.value = s.slice(0, len)
    if (s.length === len && i < (withTime ? 4 : 2)) inputs[i + 1].focus()
  }
  el.onkeydown = (e) => {
    if (e.key === 'Backspace' && !el.value && i) inputs[i - 1].focus()
  }
  el.onfocus = () => el.select()
  el.onblur = () => {
    if (i !== 2 && el.value) el.value = el.value.padStart(2, '0')
  }
})
document.querySelector('.inputs').onclick = (e) => {
  if (e.target.tagName !== 'INPUT')
    (inputs.slice(0, withTime ? 5 : 3).find((x) => !x.value) || inputs[0]).focus()
}
$('audio').onclick = async () => {
  let song = $('ambience')
  song.volume = 0.44
  if (song.paused) {
    try {
      await song.play()
    } catch {
      return
    }
  } else song.pause()
  $('audioLabel').textContent = song.paused ? 'Без звука' : 'Музыка'
  $('audio').setAttribute('aria-pressed', !song.paused)
}
function home() {
  clearInterval(timer)
  stopFilm()
  started = 0
  scene = 'home'
  scrollPhase = roll = velocity = 0
  active = -1
  $('story').hidden = $('controls').hidden = true
  $('launch').hidden = false
  document.body.classList.remove('flight')
  window.scrollTo(0, 0)
  zoom.getAnimations().forEach((a) => a.cancel())
  zoom.style.transform = $('dust').style.transform = ''
  wake()
}
$('again').onclick = $('restart').onclick = home
function birthdayOn(key, period, where, elapsed) {
  const n = elapsed / period
  const next = new Date(+born + day * period * (floor(n) + 1))
  $(key).textContent = age(n)
  const integer = Number(n.toFixed(n < 0.01 ? 4 : 2))
  $(key + 'Unit').textContent =
    (Number.isInteger(integer) ? word(integer, 'год', 'года', 'лет') : 'года') + ' на ' + where
  $(key + 'Text').textContent = 'Следующий день рождения — примерно ' + niceDate(next) + '.'
}
document.querySelector('form').onsubmit = (e) => {
  e.preventDefault()
  let [d, m, y, hr, mi] = inputs.map((el) => Number(el.value)),
    date = new Date(y, m - 1, d, hr, mi),
    now = Date.now()
  if (
    y < 1900 ||
    !d ||
    !m ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d ||
    date > now ||
    hr > 23 ||
    mi > 59 ||
    (withTime && (!inputs[3].value || !inputs[4].value))
  ) {
    $('error').textContent = 'Проверь дату с 1900 года по сегодня и время.'
    return
  }
  stopFilm()
  document.activeElement.blur()
  born = date
  started = now
  const elapsed = (now - born) / day,
    years = elapsed / 365.256
  days = floor(elapsed)
  weekCount = floor(days / 7)
  $('birthday').textContent =
    niceDate(born) +
    (withTime ? ' · ' + born.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '')
  const weekday = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'][
    born.getDay()
  ]
  $('origin').textContent = 'На календаре — ' + weekday + '. В этот день начался твой полёт вокруг Солнца.'
  $('days').textContent = num(days)
  $('dayUnit').textContent = word(days, 'день', 'дня', 'дней') + ' с рождения'
  const cycles = floor(elapsed / 29.53059)
  $('cycles').textContent = num(cycles)
  $('cycleUnit').textContent = word(
    cycles,
    'полный лунный цикл',
    'полных лунных цикла',
    'полных лунных циклов',
  )
  $('laps').textContent = age(years)
  $('lapUnit').textContent =
    (Number.isInteger(+years.toFixed(2))
      ? word(Math.round(years), 'оборот', 'оборота', 'оборотов')
      : 'оборота') + ' вокруг Солнца'
  $('distance').textContent =
    'Вместе с Землёй ты пролетел около ' + num(Math.round(elapsed * 86400 * 29.78)) + ' км.'
  birthdayOn('mercury', 87.969, 'Меркурии', elapsed)
  birthdayOn('mars', 686.98, 'Марсе', elapsed)
  birthdayOn('jupiter', 4332.59, 'Юпитере', elapsed)
  birthdayOn('saturn', 10759.22, 'Сатурне', elapsed)
  $('weeks').textContent = num(weekCount)
  $('weekUnit').textContent = word(weekCount, 'полная неделя', 'полные недели', 'полных недель')
  const milestone = (floor(days / 1000) + 1) * 1000
  $('milestone').textContent = num(milestone)
  $('nextDate').textContent = 'Отметь в календаре ' + niceDate(new Date(+born + milestone * day)) + '.'
  $('story').hidden = $('controls').hidden = false
  $('launch').hidden = true
  document.body.classList.add('flight')
  window.scrollTo(0, 0)
  stride = chapters[0].getBoundingClientRect().height
  active = -1
  roll = -0.045
  velocity = 0.28
  updateScene()
  timer = setInterval(tick, 1000)
  loadTerrain()
}
function tick() {
  if (!started || document.hidden) return
  const now = Date.now(),
    secs = floor((now - born) / 1000)
  if (scene === 'earth')
    $('seconds').textContent =
      'Это ' +
      num(secs) +
      ' ' +
      word(secs, 'секунда', 'секунды', 'секунд') +
      (withTime ? '.' : ' от полуночи в день рождения.')
  if (scene === 'heart') {
    const beats = floor((secs * 70) / 60)
    $('beats').textContent = num(beats)
    $('beatUnit').textContent = word(beats, 'удар', 'удара', 'ударов') + ' сердца'
  }
  if (scene === 'end') $('final').textContent = num(Math.round((now - started) * 0.02978)) + ' км'
}
function updateScene() {
  scrollFrame = 0
  if (!started || !stride) return
  const position = min(chapters.length - 1, max(0, scrollY / stride)),
    i = Math.round(position)
  const el = chapters[i].firstElementChild
  scrollPhase = position - i
  if (active !== i) {
    if (active === -1) chapters.forEach((s) => (s.firstElementChild.inert = true))
    const dir = i > active ? 1 : -1
    if (active >= 0) {
      const old = chapters[active].firstElementChild
      old.style.visibility = 'hidden'
      old.inert = true
    }
    active = i
    scene = chapters[i].dataset.art
    el.inert = false
    el.style.visibility = 'visible'
    el.style.opacity = 1
    nav.forEach((b, j) => {
      b.setAttribute('aria-current', j === i)
      b.classList.toggle('done', j < i)
    })
    $('counter').textContent = String(i + 1).padStart(2, '0') + ' / ' + chapters.length
    $('prev').disabled = !i
    $('next').disabled = i === chapters.length - 1
    tick()
    if (!reduced && light) {
      el.animate([{ opacity: 0.32 }, { opacity: 1 }], { duration: 245 })
    } else if (!reduced) {
      for (const [j, item] of Array.from(el.children).entries()) {
        item.getAnimations().forEach((a) => {
          a.cancel()
        })
        item.animate(
          [
            { opacity: 0, transform: 'translateY(' + dir * (26 + j * 4) + 'px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 380, delay: min(j * 45, 135), easing: 'cubic-bezier(.2,.72,.26,1)', fill: 'backwards' },
        )
      }
      zoom.getAnimations().forEach((a) => a.cancel())
      zoom.animate(
        [{ transform: 'translateY(' + dir * 6 + '%) scale(.79) rotate(' + dir * 9 + 'deg)' }, { opacity: 1 }],
        { duration: 500, easing: 'cubic-bezier(.18,.73,.23,1)' },
      )
    }
    wake()
  }
  if (reduced) return
  const t = smooth(abs(scrollPhase) * 2) * Math.sign(scrollPhase)
  el.style.transform = 'translate3d(0,calc(-50% - ' + t * 3 + 'svh),0)'
  zoom.style.transform =
    'translate3d(0,' +
    -t * 3 +
    '%,0)' +
    (light ? '' : ' scale(' + (1 + t * 0.13) + ') rotate(' + -t * 7 + 'deg)')
  if (!light) $('dust').style.transform = 'translate3d(0,' + -position * 2 + '%,0) scale(1.48)'
}
addEventListener(
  'scroll',
  () => {
    onScroll()
    if (started && !scrollFrame) scrollFrame = requestAnimationFrame(updateScene)
  },
  { passive: true },
)
let resizeTimer
addEventListener('resize', () => {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    const old = stage.offsetWidth
    if (
      innerWidth !== w ||
      Math.abs(innerHeight - h) > 155 ||
      Math.abs(S - min(1180, Math.round(old * min(devicePixelRatio, compact && cpuMode ? 1.13 : 1.8)))) > 2
    )
      size()
    if (started) {
      const nextStride = chapters[0].getBoundingClientRect().height
      if (stride !== nextStride) {
        stride = nextStride
        window.scrollTo(0, stride * active)
      }
      updateScene()
    }
  }, 140)
})
let prevX
addEventListener('pointerdown', (e) => {
  if (e.target.closest('button,input,form,dialog,a')) return
  prevX = e.clientX
})
addEventListener('pointermove', (e) => {
  if (!reduced && e.pointerType === 'mouse') {
    px = e.clientX / w - 0.5
    py = e.clientY / h - 0.5
    stage.style.transform = 'translate(calc(-50% + ' + px * 15 + 'px),calc(-50% + ' + py * 12 + 'px))'
  }
  if (prevX == null) return
  stopFilm()
  let change = ((prevX - e.clientX) / w) * 0.58
  roll += change
  velocity = change * 4
  prevX = e.clientX
  wake()
})
for (const evt of ['pointerup', 'pointercancel', 'blur']) addEventListener(evt, () => (prevX = null))
$('share').onclick = async () => {
  let poster = document.createElement('canvas'),
    g = poster.getContext('2d')
  poster.width = 1080
  poster.height = 1920
  g.fillStyle = '#030717'
  g.fillRect(0, 0, 1080, 1920)
  postcardArt(g)
  const shade = g.createLinearGradient(0, 780, 0, 1080)
  shade.addColorStop(0, '#03071700')
  shade.addColorStop(1, '#030717')
  g.fillStyle = shade
  g.fillRect(0, 780, 1080, 300)
  function line(text, y, f, c = '#fff6ed') {
    g.font = '600 ' + f + 'px Onest, Arial'
    g.fillStyle = c
    g.textAlign = 'center'
    g.fillText(text, 540, y, 960)
  }
  line('П О К А   Т Ы   Ж И Л', 1010, 38, '#ffb17a')
  line(num(days), 1240, 168)
  line($('dayUnit').textContent, 1320, 60)
  line('Мой возраст в годах других планет', 1490, 43, '#ffbb8b')
  line('Юпитер   ' + $('jupiter').textContent + '     Сатурн   ' + $('saturn').textContent, 1585, 51)
  line('ОРБИТА   /   ' + new Date().toLocaleDateString('ru-RU'), 1810, 32, '#c4d6ee')
  const blob = await new Promise((resolve) => poster.toBlob(resolve, 'image/png'))
  if (!blob) return
  const url = URL.createObjectURL(blob),
    card = $('postcard'),
    file = new File([blob], 'orbita.png', { type: 'image/png' })
  $('image').src = url
  $('save').href = url
  $('send').hidden = !navigator.canShare?.({ files: [file] })
  $('send').onclick = async () => {
    try {
      await navigator.share({ files: [file], title: 'Пока ты жил' })
    } catch (err) {
      if (err.name !== 'AbortError') $('save').focus()
    }
  }
  card.onclose = () => {
    wake()
    URL.revokeObjectURL(url)
    $('image').removeAttribute('src')
    $('save').removeAttribute('href')
    $('send').onclick = null
  }
  $('dismiss').onclick = () => card.close()
  card.showModal()
}
size()

tryFilm()
