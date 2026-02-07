let currentAudio = null

export function playChord(audioFile) {
  return new Promise((resolve, reject) => {
    // Stop any currently playing audio
    if (currentAudio) {
      currentAudio.pause()
      currentAudio = null
    }

    currentAudio = new Audio(`/audio/${audioFile}`)

    currentAudio.onended = () => {
      currentAudio = null
      resolve()
    }

    currentAudio.onerror = (e) => {
      currentAudio = null
      reject(e)
    }

    currentAudio.play().catch(reject)
  })
}

export function stopAudio() {
  if (currentAudio) {
    currentAudio.pause()
    currentAudio = null
  }
}
