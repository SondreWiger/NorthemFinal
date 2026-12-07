import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return { name: 'Shot Data · Northem', short_name: 'Shot Data', start_url: '/', display: 'standalone', background_color: '#0a0a0a', theme_color: '#0a0a0a', icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }] };
}
