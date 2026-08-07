import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { 
  form, 
  FormField, 
  submit, 
  required, 
  email, 
  minLength 
} from '@angular/forms/signals';
import { AuthService } from '../../core/services/auth.service';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';
import { LogoComponent } from '../../shared/components/logo/logo.component';

import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'app-landing',
  imports: [
    CommonModule, 
    FormField, 
    ThemeToggleComponent, 
    LogoComponent,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatToolbarModule,
    MatFormFieldModule,
    MatInputModule
  ],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.css'
})
export class LandingComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  // Expose signals from authService
  currentUser = this.authService.currentUser;
  isAuthenticated = this.authService.isAuthenticated;
  isFirebaseActive = this.authService.isFirebaseActive;
  authError = this.authService.authError;
  isLoading = this.authService.isLoading;

  // View state signals
  showAuthModal = signal<boolean>(false);
  isSignUpMode = signal<boolean>(false);
  
  // Color palette for member avatars
  readonly avatarColors = [
    '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', 
    '#EC4899', '#06B6D4', '#14B8A6', '#84CC16', '#6366F1'
  ];

  // Forms model using Signals
  protected readonly formModel = signal({
    email: '',
    password: '',
    name: '',
    color: '#3B82F6'
  });

  // Create the Signal Form
  protected readonly authForm = form(this.formModel, (s) => {
    required(s.email, { message: 'Email is required' });
    email(s.email, { message: 'Invalid email address' });
    
    required(s.password, { message: 'Password is required' });
    minLength(s.password, 6, { message: 'Password must be at least 6 characters' });

    // Conditional rule: name and color are required only in signup mode
    // Signal Forms use dynamic validations. We validate name and color based on isSignUpMode signal
    required(s.name, {
      when: () => this.isSignUpMode(),
      message: 'Name is required'
    });
  });

  constructor() {
    // If user is already logged in, send them straight to dashboard
    if (this.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
    }
  }

  openAuthModal(signup = false) {
    this.authError.set(null);
    this.isSignUpMode.set(signup);
    // Reset form values in the model signal
    this.formModel.set({
      email: '',
      password: '',
      name: '',
      color: '#3B82F6'
    });
    this.showAuthModal.set(true);
  }

  closeAuthModal() {
    this.showAuthModal.set(false);
  }

  toggleAuthMode() {
    this.authError.set(null);
    this.isSignUpMode.update(val => !val);
  }

  selectColor(color: string) {
    this.formModel.update(m => ({ ...m, color }));
  }

  async tryAsGuest() {
    this.isLoading.set(true);
    // Simulated sign-in
    await this.authService.signUp('guest@example.com', 'Guest User', '#5B8DEF');
    this.router.navigate(['/dashboard']);
  }

  async onGoogleSignIn() {
    try {
      this.isLoading.set(true);
      await this.authService.signInWithGoogle();
      this.router.navigate(['/dashboard']);
    } catch {
      // authError signal is updated in AuthService
    } finally {
      this.isLoading.set(false);
    }
  }

  async onGithubSignIn() {
    try {
      this.isLoading.set(true);
      await this.authService.signInWithGithub();
      this.router.navigate(['/dashboard']);
    } catch {
      // authError signal is updated in AuthService
    } finally {
      this.isLoading.set(false);
    }
  }

  onSubmit() {
    // Submit using Angular Signal Forms helper
    submit(this.authForm, async () => {
      const data = this.formModel();
      try {
        if (this.isSignUpMode()) {
          await this.authService.signUpWithPassword(data.email, data.name, data.color, data.password);
        } else {
          await this.authService.signIn(data.email, data.password);
        }
        this.closeAuthModal();
        this.router.navigate(['/dashboard']);
      } catch (err) {
        console.error('Authentication action failed', err);
      }
    });
  }
}
