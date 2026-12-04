/**
 * Detect video source type (youtube, youtube_shorts, instagram, or direct)
 * and return embed/playback metadata.
 */
export function parseVideoSource(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { type: 'unknown', label: 'Video', isPortrait: false, url: '' };
  }

  const url = rawUrl.trim();
  const lower = url.toLowerCase();

  // 1. YouTube / YouTube Shorts
  const ytMatch = url.match(
    /(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:[^/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|shorts\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch && ytMatch[1]) {
    const isShorts = lower.includes('youtube.com/shorts/');
    return {
      type: 'youtube',
      label: isShorts ? 'YouTube Shorts' : 'YouTube',
      isPortrait: isShorts,
      videoId: ytMatch[1],
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0`,
      url,
    };
  }

  // 2. Instagram (Reel, Post, TV)
  const igMatch = url.match(
    /(?:https?:\/\/)?(?:www\.)?instagram\.com\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i
  );
  if (igMatch && igMatch[2]) {
    const kind = igMatch[1].toLowerCase() === 'reels' ? 'reel' : igMatch[1].toLowerCase();
    const isPortrait = kind === 'reel' || kind === 'tv' || kind === 'p';
    return {
      type: 'instagram',
      label: kind === 'reel' ? 'Instagram Reel' : 'Instagram',
      isPortrait,
      shortcode: igMatch[2],
      embedUrl: `https://www.instagram.com/${kind}/${igMatch[2]}/embed/`,
      url,
    };
  }

  if (lower.includes('instagram.com')) {
    return {
      type: 'instagram',
      label: 'Instagram',
      isPortrait: true,
      embedUrl: null,
      url,
    };
  }

  // 3. Direct / R2 / MP4 / MOV / WEBM
  return {
    type: 'direct',
    label: 'Video',
    isPortrait: false,
    embedUrl: url,
    url,
  };
}
