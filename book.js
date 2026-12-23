'use strict'

const $ = id => document.getElementById(id)
const page = $('page'), music = $('music')
const story = chapters.flatMap((chapter, chapterIndex) =>
  chapter.pages.map((entry, offset) => ({ ...entry, chapter, chapterIndex, offset }))
)
const last = story.length - 1
let index = -1

story.forEach(({ chapter, chapterIndex, offset }, i) => {
  if (!i) return
  const dot = document.createElement('button')
  dot.setAttribute('aria-label', chapterIndex + '장 ' + chapter.title + ' ' + (offset + 1) + '쪽')
  dot.onclick = () => show(i)
  $('pages').append(dot)
})
function songList(songs) {
  const list = document.createElement('ol')
  list.className = 'songs'
  list.setAttribute('aria-label', '홍준이가 좋아하는 노래')
  for (const song of songs) {
    const item = document.createElement('li')
    const artist = document.createElement('span')
    const title = document.createElement('strong')
    artist.textContent = song.artist
    title.textContent = song.title
    item.append(artist, ' ', title)
    list.append(item)
  }
  return list
}
// Keep the outgoing card visible until the next picture is decoded.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
function snapshot() {
  const outgoing = $('book').querySelector('.turn')
  // Rapid taps can skip a picture that has not appeared yet.
  const keep = outgoing && getComputedStyle(outgoing.querySelector('.scene')).opacity > .5
  const previous = (keep ? outgoing : page).cloneNode(true)
  outgoing?.remove()
  previous.removeAttribute('id')
  previous.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'))
  previous.inert = true
  previous.setAttribute('aria-hidden', 'true')
  previous.classList.add('turn', 'waiting')
  return previous
}
async function dissolve(previous) {
  previous.style.top = page.offsetTop + 'px'
  page.after(previous)
  try {
    await $('picture').decode()
  } catch {
    previous.remove()
    return
  }
  if (!previous.isConnected) return
  const scene = previous.querySelector('.scene')
  scene.onanimationend = scene.onanimationcancel = () => previous.remove()
  previous.classList.remove('waiting')
}
reducedMotion.addEventListener('change', () => $('book').querySelector('.turn')?.remove())
function show(to) {
  if (to < 0 || to > last || to === index) return
  const previous = index >= 0 && !reducedMotion.matches ? snapshot() : null
  const viaButton = document.activeElement?.closest('nav')
  const entry = story[to]
  const { chapter } = entry
  index = to
  page.classList.toggle('cover', index === 0)
  $('picture').src = entry.image
  $('picture').alt = entry.alt
  $('home').disabled = index === 0
  $('pages').querySelector('[aria-current]')?.removeAttribute('aria-current')
  $('pages').children[index - 1]?.setAttribute('aria-current', 'page')
  $('date').hidden = index !== 0
  $('title').textContent = index === 0 ? chapter.title : chapter.label + ' ' + chapter.title
  $('copy').classList.toggle('closing', entry.offset === chapter.pages.length - 1)
  $('copy').replaceChildren(...entry.paragraphs.map(text => {
    const p = document.createElement('p')
    p.textContent = text
    return p
  }))
  if (entry.songs) $('copy').append(songList(entry.songs))
  $('next').setAttribute('aria-label', index === last ? '표지로 돌아가기' : '다음 쪽')
  $('next').querySelector('use').setAttribute('href',index === last ? '#back' : '#arrow')
  if (viaButton && !document.activeElement.getClientRects().length) {
    $(index ? 'next' : 'start').focus({ preventScroll:true })
  }
  if (previous) dissolve(previous)
  if (window.scrollY > 10) window.scrollTo(0,0)
}
$('home').onclick = () => show(0)
$('start').onclick = () => show(1)
$('prev').onclick = () => show(index - 1)
$('next').onclick = () => show(index === last ? 0 : index + 1)
window.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (e.key === 'ArrowRight') show(index + 1)
  if (e.key === 'ArrowLeft') show(index - 1)
})
let touch
page.addEventListener('touchstart', e => {
  touch = e.touches.length === 1 ? e.touches[0] : null
}, {passive:true})
page.addEventListener('touchend', e => {
  if (!touch || e.touches.length || window.visualViewport?.scale > 1) return
  const dx = e.changedTouches[0].clientX - touch.clientX
  const dy = e.changedTouches[0].clientY - touch.clientY
  if (Math.abs(dx) > Math.max(48, 1.6 * Math.abs(dy))) show(index + (dx < 0 ? 1 : -1))
  touch = null
}, {passive:true})
page.addEventListener('touchcancel', () => { touch = null })

// The MP3 is already mastered at 25% gain. Keep the listener's preference
// separate from playback while the browser waits for the first gesture.
const sound = $('sound')
function playMusic() {
  if (sound.getAttribute('aria-pressed') !== 'true' || !music.paused) return
  $('notice').textContent = ''
  music.play().catch(error => {
    if (error.name === 'NotAllowedError' || error.name === 'AbortError') return
    sound.setAttribute('aria-pressed', 'false')
    $('notice').textContent = '음악을 재생할 수 없어요. 브라우저의 소리 설정을 확인해 주세요.'
  })
}
sound.onclick = () => {
  const enabled = sound.getAttribute('aria-pressed') !== 'true'
  sound.setAttribute('aria-pressed', String(enabled))
  if (enabled) playMusic()
  else music.pause()
}
function unlockMusic(e) {
  if (sound.contains(e.target)) return
  if (e.type === 'keydown' && !['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(e.key)) return
  playMusic()
}
for (const event of ['click', 'touchend', 'keydown']) {
  document.addEventListener(event, unlockMusic, { capture: true, passive: true })
}

$('date').textContent = chapters[0].label
show(0)
playMusic()
