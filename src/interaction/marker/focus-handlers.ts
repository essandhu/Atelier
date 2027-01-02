import { sceneStore } from '@/store/scene-store';

/**
 * Focus handlers for the invisible control that stands in for an object.
 * A mouse click also moves focus, and the browser's own `:focus-visible` rule
 * decides when that should show.
 */
export const createFocusHandlers = (
  id: string,
): Pick<React.DOMAttributes<HTMLElement>, 'onFocus' | 'onBlur'> => ({
  onFocus: (event) => {
    if (event.currentTarget.matches(':focus-visible')) {
      sceneStore.getState().setFocused(id);
    }
  },
  onBlur: () => {
    if (sceneStore.getState().focusedObject === id) {
      sceneStore.getState().setFocused(null);
    }
  },
});
