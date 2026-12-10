import { useEffect, useRef, useState } from 'react';

/**
 * Oculta la barra de navegacion al bajar y la restaura al subir, con el mismo
 * comportamiento que la web principal del laboratorio.
 */
export function useNavbarVisibility() {
  const [isVisible, setIsVisible] = useState(true);
  const isVisibleRef = useRef(true);

  useEffect(() => {
    let lastScrollY = window.scrollY;
    let directionStartY = lastScrollY;
    let direction: 'up' | 'down' | null = null;
    let frameId: number | null = null;

    const updateVisibility = (nextVisible: boolean) => {
      if (isVisibleRef.current === nextVisible) return;
      isVisibleRef.current = nextVisible;
      setIsVisible(nextVisible);
    };

    const evaluateScroll = () => {
      frameId = null;
      const currentScrollY = window.scrollY;
      const difference = currentScrollY - lastScrollY;

      if (currentScrollY <= 24) {
        direction = null;
        directionStartY = currentScrollY;
        updateVisibility(true);
      } else if (difference !== 0) {
        const nextDirection = difference > 0 ? 'down' : 'up';
        if (nextDirection !== direction) {
          direction = nextDirection;
          directionStartY = lastScrollY;
        }

        const distance = Math.abs(currentScrollY - directionStartY);
        if (nextDirection === 'down' && currentScrollY > 96 && distance >= 28) {
          updateVisibility(false);
        }
        if (nextDirection === 'up' && distance >= 10) {
          updateVisibility(true);
        }
      }

      lastScrollY = currentScrollY;
    };

    const onScroll = () => {
      if (frameId === null) frameId = window.requestAnimationFrame(evaluateScroll);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, []);

  return isVisible;
}