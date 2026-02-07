const avatarModules = import.meta.glob('../assets/avatars/*', { eager: true, import: 'default' })

export function getAvatarUrl(name) {
  if (!name) return null
  for (const [path, url] of Object.entries(avatarModules)) {
    const filename = path.split('/').pop().split('.')[0]
    if (filename.toLowerCase() === name.toLowerCase()) {
      return url
    }
  }
  return null
}
