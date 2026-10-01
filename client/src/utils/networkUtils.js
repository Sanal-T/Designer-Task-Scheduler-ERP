// Client-side local workstation LAN IP detector (discovers 192.168.x.x via WebRTC ICE candidates)
let cachedWorkstationIp = null;

export async function getWorkstationIp() {
  if (cachedWorkstationIp) return cachedWorkstationIp;

  return new Promise((resolve) => {
    try {
      const RTCPeer = window.RTCPeerConnection || window.webkitRTCPeerConnection || window.mozRTCPeerConnection;
      if (!RTCPeer) {
        resolve(null);
        return;
      }

      const pc = new RTCPeer({ iceServers: [] });
      let done = false;

      const finish = (ip) => {
        if (done) return;
        done = true;
        try { pc.close(); } catch (e) {}
        if (ip) cachedWorkstationIp = ip;
        resolve(ip || null);
      };

      const timeout = setTimeout(() => finish(null), 800);

      pc.onicecandidate = (event) => {
        if (!event || !event.candidate || !event.candidate.candidate) return;
        const cand = event.candidate.candidate;
        const match = cand.match(/([0-9]{1,3}(\.[0-9]{1,3}){3})/);
        if (match && !match[1].startsWith('127.')) {
          clearTimeout(timeout);
          finish(match[1]);
        }
      };

      pc.createDataChannel('lan_detect');
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .catch(() => finish(null));
    } catch (e) {
      resolve(null);
    }
  });
}
