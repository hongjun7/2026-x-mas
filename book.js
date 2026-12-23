'use strict'

const $ = id => document.getElementById(id)
const page = $('page'), music = $('music'), movie = $('movie')
const cinema = $('cinema'), toc = $('toc')
const story = chapters.flatMap((chapter, chapterIndex) =>
  chapter.pages.map((entry, offset) => ({ ...entry, chapter, chapterIndex, offset }))
)
const last = story.length - 1
let index = -1

// The contents point to chapters. The four dots below the text point to individual pages.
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
  $('film-label').textContent = chapterIndex ? chapterIndex + '장부터 보기' : '영상으로 보기'
  $('duration').textContent = timestamp(72 - chapter.start)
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
  if (toc.open || cinema.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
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

// The film has its own score. Suspend the book's music until the reader returns.
const syncSound = () => {
  $('sound').querySelector('span').textContent = music.paused ? '음악 켜기' : '음악 끄기'
  $('sound').setAttribute('aria-pressed', !music.paused)
}
function playMusic() {
  $('notice').textContent = ''
  music.play().catch(error => {
    if (error.name !== 'AbortError') $('notice').textContent = '음악을 재생할 수 없어요. 브라우저의 소리 설정을 확인해 주세요.'
    syncSound()
  })
}
music.onplay = music.onpause = syncSound
$('sound').onclick = () => music.paused ? playMusic() : music.pause()
let resumeMusic = false
$('contents').onclick = () => { toc.showModal() }
// Some static hosts ignore byte ranges, so seeking to chapter 2 resets to 0.
// On those hosts only, buffer the file locally when playback is requested.
const remoteFilm = /^https?:/.test(movie.src)
const needsBuffer = remoteFilm && fetch(movie.src, { method:'HEAD' })
  .then(response => response.ok && response.headers.get('Accept-Ranges') !== 'bytes')
  .catch(() => false)
let pendingFilm
async function prepareFilm(signal) {
  if (!needsBuffer || movie.src.startsWith('blob:') || !(await needsBuffer)) return
  const response = await fetch(movie.src, { signal })
  if (!response.ok) throw new Error('Video unavailable')
  const blob = await response.blob()
  if (!signal.aborted) movie.src = URL.createObjectURL(blob)
}
$('film').onclick = async () => {
  resumeMusic = !music.paused
  music.pause()
  const controller = pendingFilm = new AbortController()
  const start = story[index].chapter.start
  $('time').textContent = timestamp(start) + ' / 1:12'
  $('seek').value = start
  $('film-error').textContent = '영상을 불러오고 있어요.'
  $('toggle').disabled = $('seek').disabled = true
  cinema.showModal()
  try {
    if (remoteFilm) await prepareFilm(controller.signal)
    if (controller.signal.aborted || !cinema.open) return
    movie.currentTime = start
    playFilm()
  } catch (error) {
    if (error.name !== 'AbortError') $('film-error').textContent = '영상을 불러올 수 없어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    if (controller === pendingFilm) $('toggle').disabled = $('seek').disabled = false
  }
}
function playFilm() {
  $('film-error').textContent = ''
  movie.play().catch(e => {
    if (e.name !== 'AbortError') $('film-error').textContent = '영상이 시작되지 않으면 재생 버튼을 다시 눌러 줘.'
  })
}
const playIcon = 'M4 2L18 10 4 18Z'
const pauseIcon = 'M5 3h3.4v14H5zM11.6 3H15v14h-3.4z'
movie.onclick = $('toggle').onclick = () => {
  if (!$('toggle').disabled && !movie.controls) movie.paused ? playFilm() : movie.pause()
}
movie.onplay = movie.onpause = movie.onended = () => {
  $('toggle').setAttribute('aria-label',movie.paused ? '영상 재생' : '영상 일시 정지')
  $('toggle').querySelector('path').setAttribute('d',movie.paused ? playIcon : pauseIcon)
}
const timestamp = t => Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2, '0')
movie.onloadedmetadata = movie.onseeked = movie.ontimeupdate = () => {
  if (!Number.isFinite(movie.duration)) return
  $('seek').max = movie.duration
  $('seek').value = movie.currentTime
  $('time').textContent = timestamp(movie.currentTime) + ' / ' + timestamp(movie.duration)
  $('seek').setAttribute('aria-valuetext', $('time').textContent)
}
$('seek').oninput = e => { movie.currentTime = Number(e.target.value) }
$('mute').onclick = () => { movie.muted = !movie.muted }
movie.onvolumechange = () => {
  $('mute').setAttribute('aria-label',movie.muted ? '영상 소리 켜기' : '영상 소리 끄기')
  $('waves').setAttribute('d',movie.muted ? 'M16 9l6 6M22 9l-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14')
}
$('expand').hidden = !(document.fullscreenEnabled || movie.webkitEnterFullscreen)
$('expand').onclick = async () => {
  if (!document.fullscreenEnabled) return movie.webkitEnterFullscreen?.()
  try { await movie.requestFullscreen() }
  catch { movie.webkitEnterFullscreen?.() }
}
document.addEventListener('fullscreenchange', () => {
  movie.controls = document.fullscreenElement === movie
})
cinema.addEventListener('close', () => {
  pendingFilm?.abort()
  movie.pause()
  if (resumeMusic) playMusic()
})
for (const dialog of [toc,cinema]) {
  dialog.querySelector('.close').onclick = () => dialog.close()
  dialog.addEventListener('click', e => {
    const box = dialog.getBoundingClientRect()
    if (e.target === dialog && (e.clientX < box.left || e.clientX > box.right ||
        e.clientY < box.top || e.clientY > box.bottom)) dialog.close()
  })
}

show(0)
