'use strict'

const $ = id => document.getElementById(id)
const page = $('page'), music = $('music')
const toc = $('toc')
const story = chapters.flatMap((chapter, chapterIndex) =>
  chapter.pages.map((entry, offset) => ({ ...entry, chapter, chapterIndex, offset }))
)
const last = story.length - 1
let index = -1

// The contents point to chapters, and the dots point to individual pages.
story.forEach(({ chapter, chapterIndex, offset, image }, i) => {
  if (offset === 0) {
    const row = document.createElement('button')
    const label = document.createElement('span')
    const number = document.createElement('small')
    const name = document.createElement('strong')
    name.textContent = chapter.title
    number.textContent = i ? chapter.label : '표지'
    label.append(number, name)
    const thumb = new Image()
    thumb.alt = ''
    thumb.fetchPriority = i ? 'low' : 'high'
    thumb.src = image
    row.append(thumb, label)
    row.onclick = () => { toc.close(); show(i) }
    $('toc-items').append(row)
  }
  if (i) {
    const dot = document.createElement('button')
    dot.setAttribute('aria-label', chapterIndex + '장 ' + chapter.title + ' ' + (offset + 1) + '쪽')
    dot.onclick = () => show(i)
    $('pages').append(dot)
  }
})
function setCurrent(container, selected) {
  Array.from(container.children).forEach((btn, i) => {
    if (i === selected) btn.setAttribute('aria-current', 'page')
    else btn.removeAttribute('aria-current')
  })
}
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
function show(to) {
  if (to < 0 || to > last || to === index) return
  const viaButton = document.activeElement?.closest('nav')
  const entry = story[to]
  const { chapter, chapterIndex } = entry
  index = to
  page.classList.toggle('cover', index === 0)
  $('picture').src = entry.image
  $('picture').alt = entry.alt
  setCurrent($('toc-items'), chapterIndex)
  setCurrent($('pages'), index - 1)
  $('title').textContent = chapter.title
  $('chapter').textContent = chapter.label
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
  if (window.scrollY > 10) window.scrollTo(0,0)
}
$('home').onclick = () => show(0)
$('start').onclick = () => show(1)
$('prev').onclick = () => show(index - 1)
$('next').onclick = () => show(index === last ? 0 : index + 1)
window.addEventListener('keydown', e => {
  if (toc.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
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

$('contents').onclick = () => toc.showModal()
toc.querySelector('.close').onclick = () => toc.close()
toc.addEventListener('click', e => {
  const box = toc.getBoundingClientRect()
  if (e.target === toc && (e.clientX < box.left || e.clientX > box.right ||
      e.clientY < box.top || e.clientY > box.bottom)) toc.close()
})

// The MP3 already has 50% gain so the same mix works on phones with fixed volume.
// If autoplay is blocked, try on the first reading gesture. Respect manual pauses.
let startOnGesture = music.paused
function syncSound() {
  $('sound').querySelector('span').textContent = music.paused ? '음악 켜기' : '음악 끄기'
  $('sound').setAttribute('aria-pressed', !music.paused)
}
function playMusic() {
  if (!music.paused) return
  $('notice').textContent = ''
  music.play().catch(error => {
    if (error.name === 'NotAllowedError') startOnGesture = true
    else if (error.name !== 'AbortError') {
      startOnGesture = false
      $('notice').textContent = '음악을 재생할 수 없어요. 브라우저의 소리 설정을 확인해 주세요.'
    }
    syncSound()
  })
}
music.onplay = () => {
  startOnGesture = false
  syncSound()
}
music.onpause = syncSound
$('sound').onclick = () => {
  startOnGesture = false
  if (music.paused) playMusic()
  else music.pause()
}
function unlockMusic(e) {
  if (!startOnGesture || $('sound').contains(e.target)) return
  if (e.type === 'keydown' && !['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(e.key)) return
  playMusic()
}
for (const event of ['click', 'touchend', 'keydown']) {
  document.addEventListener(event, unlockMusic, { capture: true, passive: true })
}
show(0)
syncSound()
playMusic()
