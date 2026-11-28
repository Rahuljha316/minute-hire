import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { TOKEN_KEY } from '../api/client';
import { AppRoutes } from '../App';
import { AuthProvider } from '../auth/AuthContext';

let currentPath = '';
function LocationProbe() {
  currentPath = useLocation().pathname;
  return null;
}

/** Renders the real routes at `path`, optionally with a stored token. */
export function renderApp(path: string, { token }: { token?: string } = {}) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  const user = userEvent.setup();
  const utils = render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
        <LocationProbe />
      </AuthProvider>
    </MemoryRouter>,
  );
  return { ...utils, user, path: () => currentPath };
}
