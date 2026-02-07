import api from './api'

let swRegistration = null

export async function initPushNotifications(userId) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    console.log('Push notifications not supported')
    return false
  }

  try {
    // Wait for service worker to be ready
    swRegistration = await navigator.serviceWorker.ready

    // Check permission
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') {
      console.log('Push notification permission denied')
      return false
    }

    // Get VAPID public key
    const { publicKey } = await api.getVapidPublicKey()

    // Subscribe to push
    const subscription = await swRegistration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey)
    })

    // Send subscription to server
    await api.subscribePush(userId, {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: arrayBufferToBase64(subscription.getKey('p256dh')),
        auth: arrayBufferToBase64(subscription.getKey('auth'))
      }
    })

    console.log('Push notifications enabled')
    return true
  } catch (error) {
    console.error('Failed to setup push notifications:', error)
    return false
  }
}

export async function unsubscribePushNotifications(userId) {
  if (!swRegistration) return

  try {
    const subscription = await swRegistration.pushManager.getSubscription()
    if (subscription) {
      await subscription.unsubscribe()
      await api.unsubscribePush(userId, subscription.endpoint)
    }
  } catch (error) {
    console.error('Failed to unsubscribe:', error)
  }
}

// Helper functions
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4)
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/')

  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return window.btoa(binary)
}
