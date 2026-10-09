// System & Desktop Push Notification Utility for INTER EXT WORKFLOW ERP
// Supports HTML5 Notifications, Service Worker registration, and Audio Chimes (like WhatsApp)

let audioContextInstance = null;

// Audio Chime generator using Web Audio API (crisp WhatsApp/Slack style chime)
export const playNotificationChime = (type = 'chime') => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioContextInstance || audioContextInstance.state === 'closed') {
      audioContextInstance = new AudioCtx();
    }
    const ctx = audioContextInstance;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    if (type === 'urgent') {
      // 3-tone urgent alert chime
      const tones = [587.33, 739.99, 880]; // D5, F#5, A5
      tones.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0, now + idx * 0.12);
        gain.gain.linearRampToValueAtTime(0.25, now + idx * 0.12 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.28);
      });
    } else {
      // 2-tone melodic notification chime (E5 -> B5, smooth bell)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now); // E5
      gain1.gain.setValueAtTime(0, now);
      gain1.gain.linearRampToValueAtTime(0.3, now + 0.02);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.3);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(987.77, now + 0.1); // B5
      gain2.gain.setValueAtTime(0, now + 0.1);
      gain2.gain.linearRampToValueAtTime(0.35, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.1);
      osc2.stop(now + 0.48);
    }
  } catch (err) {
    console.warn('Audio notification chime could not play:', err);
  }
};

// Check if browser notifications are supported
export const isNotificationSupported = () => {
  return typeof window !== 'undefined' && 'Notification' in window;
};

// Get current permission status: 'default', 'granted', 'denied'
export const getNotificationPermission = () => {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
};

// Request Notification Permission from the user
export const requestNotificationPermission = async () => {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    const permission = await Notification.requestPermission();
    // Warm up the audio context on user interaction
    playNotificationChime('chime');
    return permission;
  } catch (err) {
    console.error('Error requesting notification permission:', err);
    return Notification.permission;
  }
};

// Register Service Worker for background system push
export const registerServiceWorker = async () => {
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      return reg;
    } catch (err) {
      console.warn('Service worker registration failed:', err);
      return null;
    }
  }
  return null;
};

// Display System / Desktop Push Notification (pops up in Windows Action Center / System Tray)
export const sendSystemNotification = async ({
  title,
  body,
  icon = '/logo.png',
  badge = '/favicon.png',
  tag = 'task-alert',
  url = '/',
  sound = true,
  urgent = false
}) => {
  if (sound) {
    playNotificationChime(urgent ? 'urgent' : 'chime');
  }

  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  try {
    // 1. Try service worker showNotification first (shows even if tab is minimized or in background)
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon,
          badge,
          tag,
          renotify: true,
          requireInteraction: urgent, // Stay on screen until user interacts if urgent
          data: { url }
        });
        return true;
      }
    }

    // 2. Fallback to standard Desktop HTML5 Notification
    const notif = new Notification(title, {
      body,
      icon,
      badge,
      tag,
      renotify: true,
      requireInteraction: urgent
    });

    notif.onclick = () => {
      window.focus();
      notif.close();
      if (url && url !== window.location.pathname) {
        window.location.href = url;
      }
    };

    return true;
  } catch (err) {
    console.warn('System push notification dispatch error:', err);
    return false;
  }
};
