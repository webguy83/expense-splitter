import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // Allow access if authenticated in Firebase OR logged in as local simulation
  if (authService.isAuthenticated()) {
    return true;
  }

  if (typeof window !== 'undefined') {
    const localUser = localStorage.getItem('local_session_user');
    if (localUser) {
      try {
        const parsed = JSON.parse(localUser);
        if (parsed && parsed.id) {
          return true;
        }
      } catch (e) {
        localStorage.removeItem('local_session_user');
      }
    }
  }

  // Redirect to landing page
  return router.createUrlTree(['/']);
};
