'use client';

import { useEffect } from 'react';
import { registerServiceWorker } from '../../lib/pwa';

export default function AppBoot({ children }) {
  useEffect(() => {
    registerServiceWorker();
  }, []);

  return children;
}
