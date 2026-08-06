import { Injectable, signal, computed } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Member } from '../models/group.model';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { 
  getAuth, 
  Auth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut as fbSignOut, 
  sendPasswordResetEmail,
  onAuthStateChanged,
  User as FirebaseUser,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  GithubAuthProvider
} from 'firebase/auth';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  // Signals for authentication state
  currentUser = signal<Member | null>(null);
  isAuthenticated = computed(() => this.currentUser() !== null);
  isFirebaseActive = signal<boolean>(false);
  authError = signal<string | null>(null);
  isLoading = signal<boolean>(true);

  private firebaseAuth: Auth | null = null;

  /**
   * Returns true if there is an active Firebase Auth session (real Firebase user).
   * Returns false for guest users or local simulation mode.
   */
  isFirebaseAuthUser(): boolean {
    return this.isFirebaseActive() && !!this.firebaseAuth?.currentUser;
  }

  constructor() {
    this.initAuth();
  }

  private async initAuth() {
    let config = environment.firebase;

    // Try to load dynamic configuration at runtime to avoid committing API keys to Git
    try {
      const res = await fetch('/firebase-config.json');
      if (res.ok) {
        const runtimeConfig = await res.json();
        if (runtimeConfig.apiKey && !runtimeConfig.apiKey.includes('PLACEholder')) {
          config = runtimeConfig;
        }
      }
    } catch (e) {
      // Ignore fetch error, fall back to environment.ts configuration
    }

    const isPlaceholder = !config.apiKey || config.apiKey.includes('PLACEholder');

    if (!isPlaceholder) {
      try {
        let app: FirebaseApp;
        if (getApps().length === 0) {
          app = initializeApp(config);
        } else {
          app = getApp();
        }
        this.firebaseAuth = getAuth(app);
        this.isFirebaseActive.set(true);

        // Listen for auth state changes
        onAuthStateChanged(this.firebaseAuth, (user) => {
          if (user) {
            this.currentUser.set({
              id: user.uid,
              name: user.displayName || user.email?.split('@')[0] || 'User',
              email: user.email || undefined,
              avatarColor: this.getRandomColor(user.uid)
            });
          } else {
            this.currentUser.set(null);
          }
          this.isLoading.set(false);
        });
        return;
      } catch (error) {
        console.error('Firebase Auth initialization failed. Falling back to local storage simulation.', error);
      }
    }

    // Local Storage Fallback Mode
    this.isFirebaseActive.set(false);
    this.loadLocalSession();
  }

  private loadLocalSession() {
    if (typeof window !== 'undefined') {
      const activeUser = localStorage.getItem('local_session_user');
      if (activeUser) {
        try {
          this.currentUser.set(JSON.parse(activeUser));
        } catch (e) {
          localStorage.removeItem('local_session_user');
        }
      }
    }
    this.isLoading.set(false);
  }

  async signUp(email: string, name: string, color?: string): Promise<void> {
    this.authError.set(null);
    this.isLoading.set(true);
    const resolvedColor = color || this.getRandomColor(email);

    if (this.isFirebaseActive() && this.firebaseAuth && email !== 'guest@example.com') {
      try {
        // Standard email signup with Firebase is handled via signUpWithPassword.
        // This is a stub for standard signups without password.
      } catch (err: any) {
        this.authError.set(err.message || 'Failed to sign up');
        this.isLoading.set(false);
        throw err;
      }
    } else {
      // Local simulation / Guest login
      const mockUser: Member = {
        id: email === 'guest@example.com' ? 'guest_user' : 'usr_' + Math.random().toString(36).substr(2, 9),
        name,
        email,
        avatarColor: resolvedColor
      };
      
      this.saveLocalUser(mockUser);
      this.currentUser.set(mockUser);
      this.isLoading.set(false);
    }
  }

  // Overloaded signup with password for Firebase
  async signUpWithPassword(email: string, name: string, color: string, password: string): Promise<void> {
    this.authError.set(null);
    this.isLoading.set(true);

    if (this.isFirebaseActive() && this.firebaseAuth) {
      try {
        const credentials = await createUserWithEmailAndPassword(this.firebaseAuth, email, password);
        await updateProfile(credentials.user, { displayName: name });
        const memberUser: Member = {
          id: credentials.user.uid,
          name,
          email,
          avatarColor: color
        };
        this.currentUser.set(memberUser);
        this.isLoading.set(false);
      } catch (err: any) {
        this.authError.set(err.message || 'Failed to sign up');
        this.isLoading.set(false);
        throw err;
      }
    } else {
      await this.signUp(email, name, color);
    }
  }

  async signIn(email: string, password: string): Promise<void> {
    this.authError.set(null);
    this.isLoading.set(true);

    if (this.isFirebaseActive() && this.firebaseAuth) {
      try {
        const credentials = await signInWithEmailAndPassword(this.firebaseAuth, email, password);
        this.currentUser.set({
          id: credentials.user.uid,
          name: credentials.user.displayName || credentials.user.email?.split('@')[0] || 'User',
          email: credentials.user.email || undefined,
          avatarColor: this.getRandomColor(credentials.user.uid)
        });
        this.isLoading.set(false);
      } catch (err: any) {
        this.authError.set(err.message || 'Failed to sign in');
        this.isLoading.set(false);
        throw err;
      }
    } else {
      // Local simulation: find in mock local database or create
      if (typeof window !== 'undefined') {
        const users = JSON.parse(localStorage.getItem('local_registered_users') || '[]');
        const found = users.find((u: Member) => u.email?.toLowerCase() === email.toLowerCase());
        
        if (found) {
          this.saveLocalUser(found);
          this.currentUser.set(found);
        } else {
          // Auto register on first mock sign in for easy local testing
          const newUser: Member = {
            id: 'usr_' + Math.random().toString(36).substr(2, 9),
            name: email.split('@')[0],
            email,
            avatarColor: this.getRandomColor(email)
          };
          users.push(newUser);
          localStorage.setItem('local_registered_users', JSON.stringify(users));
          this.saveLocalUser(newUser);
          this.currentUser.set(newUser);
        }
      }
      this.isLoading.set(false);
    }
  }

  async signInWithGoogle(): Promise<void> {
    this.authError.set(null);
    this.isLoading.set(true);

    if (this.isFirebaseActive() && this.firebaseAuth) {
      try {
        const provider = new GoogleAuthProvider();
        const credentials = await signInWithPopup(this.firebaseAuth, provider);
        const user = credentials.user;
        
        this.currentUser.set({
          id: user.uid,
          name: user.displayName || user.email?.split('@')[0] || 'Google User',
          email: user.email || undefined,
          avatarColor: this.getRandomColor(user.uid)
        });
        this.isLoading.set(false);
      } catch (err: any) {
        this.authError.set(this.formatAuthError(err, 'Failed to sign in with Google'));
        this.isLoading.set(false);
        throw err;
      }
    } else {
      // Local simulation: log in as a simulated Google User
      const mockGoogleUser: Member = {
        id: 'usr_google_sim',
        name: 'Google Guest',
        email: 'google-guest@example.com',
        avatarColor: '#EA4335' // Google Red
      };
      this.saveLocalUser(mockGoogleUser);
      this.currentUser.set(mockGoogleUser);
      this.isLoading.set(false);
    }
  }

  async signInWithGithub(): Promise<void> {
    this.authError.set(null);
    this.isLoading.set(true);

    if (this.isFirebaseActive() && this.firebaseAuth) {
      try {
        const provider = new GithubAuthProvider();
        const credentials = await signInWithPopup(this.firebaseAuth, provider);
        const user = credentials.user;
        
        this.currentUser.set({
          id: user.uid,
          name: user.displayName || user.email?.split('@')[0] || 'GitHub Developer',
          email: user.email || undefined,
          avatarColor: this.getRandomColor(user.uid)
        });
        this.isLoading.set(false);
      } catch (err: any) {
        this.authError.set(this.formatAuthError(err, 'Failed to sign in with GitHub'));
        this.isLoading.set(false);
        throw err;
      }
    } else {
      // Local simulation: log in as a simulated GitHub Developer
      const mockGithubUser: Member = {
        id: 'usr_github_sim',
        name: 'GitHub Dev',
        email: 'github-dev@example.com',
        avatarColor: '#181717' // GitHub Black
      };
      this.saveLocalUser(mockGithubUser);
      this.currentUser.set(mockGithubUser);
      this.isLoading.set(false);
    }
  }

  async signOut(): Promise<void> {
    this.isLoading.set(true);
    if (this.isFirebaseActive() && this.firebaseAuth) {
      try {
        await fbSignOut(this.firebaseAuth);
        this.currentUser.set(null);
        this.isLoading.set(false);
      } catch (err: any) {
        console.error('Failed to sign out from Firebase', err);
        this.isLoading.set(false);
      }
    } else {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('local_session_user');
      }
      this.currentUser.set(null);
      this.isLoading.set(false);
    }
  }

  async resetPassword(email: string): Promise<void> {
    this.authError.set(null);
    if (this.isFirebaseActive() && this.firebaseAuth) {
      try {
        await sendPasswordResetEmail(this.firebaseAuth, email);
      } catch (err: any) {
        this.authError.set(err.message || 'Failed to send password reset link');
        throw err;
      }
    } else {
      // Simulated link sent
      console.log(`[SIMULATED AUTH] Password reset link sent to ${email}`);
    }
  }

  private saveLocalUser(user: Member) {
    if (typeof window !== 'undefined') {
      localStorage.setItem('local_session_user', JSON.stringify(user));
      
      // Also add to mock registered users list
      const users = JSON.parse(localStorage.getItem('local_registered_users') || '[]');
      if (!users.some((u: Member) => u.email === user.email)) {
        users.push(user);
        localStorage.setItem('local_registered_users', JSON.stringify(users));
      }
    }
  }

  private getRandomColor(seed: string): string {
    const colors = [
      '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', 
      '#EC4899', '#06B6D4', '#14B8A6', '#84CC16', '#6366F1'
    ];
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = seed.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash % colors.length);
    return colors[index];
  }

  private formatAuthError(err: any, fallback: string): string | null {
    const code = err?.code || '';
    switch (code) {
      case 'auth/popup-closed-by-user':
        return 'The sign-in window was closed before completing authentication. Please try again.';
      case 'auth/popup-blocked':
        return 'The sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
      case 'auth/cancelled-popup-request':
        return null; // Silent reset for duplicate/cancelled popup requests
      case 'auth/account-exists-with-different-credential':
        return 'An account already exists with this email address using a different sign-in provider.';
      case 'auth/unauthorized-domain':
        return 'This domain is not authorized for OAuth sign-in in your Firebase Console.';
      case 'auth/operation-not-allowed':
        return 'This sign-in provider is not enabled in your Firebase Console.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Invalid email or password. Please check your credentials.';
      case 'auth/email-already-in-use':
        return 'An account with this email address already exists.';
      case 'auth/weak-password':
        return 'Password should be at least 6 characters long.';
      default:
        return err?.message || fallback;
    }
  }
}
