// Siren Sound Service
export class SirenService {
  constructor() {
    this.audioContext = null;
    this.isPlaying = false;
    this.oscillator = null;
    this.gainNode = null;
    this.currentFreq = 800;
    this.direction = 1;
  }

  // Initialize audio context
  async initAudio() {
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      return true;
    } catch (error) {
      console.error('Audio context not supported:', error);
      return false;
    }
  }

  // Create siren sound using Web Audio API
  startSiren() {
    if (this.isPlaying) return;

    if (!this.audioContext) {
      this.initAudio();
    }

    try {
      // Resume audio context if suspended
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume();
      }

      // Create oscillator for siren sound
      this.oscillator = this.audioContext.createOscillator();
      this.gainNode = this.audioContext.createGain();

      // Connect nodes
      this.oscillator.connect(this.gainNode);
      this.gainNode.connect(this.audioContext.destination);

      // Configure siren properties
      this.oscillator.type = 'sine';
      this.oscillator.frequency.setValueAtTime(800, this.audioContext.currentTime);
      this.gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);

      // Start the oscillator
      this.oscillator.start();
      this.isPlaying = true;

      // Create the wailing siren effect
      this.createSirenEffect();

      console.log('🚨 SIREN STARTED');
    } catch (error) {
      console.error('Error starting siren:', error);
    }
  }

  // Create the characteristic wailing siren sound
  createSirenEffect() {
    if (!this.isPlaying || !this.oscillator) return;

    const interval = setInterval(() => {
      if (!this.isPlaying || !this.oscillator) {
        clearInterval(interval);
        return;
      }

      // Change frequency to create wailing effect
      this.currentFreq += this.direction * 20;

      // Reverse direction at frequency limits
      if (this.currentFreq >= 1200) {
        this.direction = -1;
      } else if (this.currentFreq <= 600) {
        this.direction = 1;
      }

      // Update oscillator frequency
      if (this.oscillator && this.audioContext) {
        this.oscillator.frequency.setValueAtTime(
          this.currentFreq, 
          this.audioContext.currentTime
        );
      }
    }, 50); // Update every 50ms for smooth effect

    // Store interval reference for cleanup
    this.sirenInterval = interval;
  }

  // Stop siren sound
  stopSiren() {
    if (!this.isPlaying) return;

    try {
      if (this.oscillator) {
        this.oscillator.stop();
        this.oscillator.disconnect();
        this.oscillator = null;
      }

      if (this.gainNode) {
        this.gainNode.disconnect();
        this.gainNode = null;
      }

      if (this.sirenInterval) {
        clearInterval(this.sirenInterval);
        this.sirenInterval = null;
      }

      this.isPlaying = false;
      this.currentFreq = 800;
      this.direction = 1;

      console.log('🔇 SIREN STOPPED');
    } catch (error) {
      console.error('Error stopping siren:', error);
    }
  }

  // Check if siren is currently playing
  isActive() {
    return this.isPlaying;
  }
}

// Create singleton instance
export const sirenService = new SirenService();
