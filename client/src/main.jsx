import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Application Error Caught by Boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0d1117',
          color: '#e6edf3',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          padding: '20px'
        }}>
          <div style={{
            maxWidth: '500px',
            width: '100%',
            backgroundColor: '#161b22',
            border: '1px solid #30363d',
            borderRadius: '16px',
            padding: '28px',
            textAlign: 'center',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)'
          }}>
            <div style={{
              width: '48px',
              height: '48px',
              margin: '0 auto 16px',
              borderRadius: '12px',
              backgroundColor: 'rgba(239, 68, 68, 0.15)',
              color: '#ef4444',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '24px'
            }}>
              ⚠️
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: '800', marginBottom: '8px' }}>
              Something went wrong
            </h2>
            <p style={{ fontSize: '13px', color: '#8b949e', marginBottom: '20px', lineHeight: '1.5' }}>
              The application encountered an unexpected issue while loading this view.
            </p>
            {this.state.error && (
              <pre style={{ textAlign: 'left', color: '#f87171', fontSize: '11px', background: '#0d1117', border: '1px solid #30363d', padding: '12px', borderRadius: '8px', overflowX: 'auto', marginBottom: '16px', maxHeight: '200px' }}>
                {String(this.state.error?.stack || this.state.error?.message || this.state.error)}
              </pre>
            )}
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button
                onClick={() => window.location.reload()}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                Reload Page
              </button>
              <button
                onClick={() => {
                  try { localStorage.removeItem('designer_task_user'); } catch (e) {}
                  try { sessionStorage.removeItem('designer_task_user'); } catch (e) {}
                  window.location.href = '/login';
                }}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#21262d',
                  color: '#c9d1d9',
                  border: '1px solid #30363d',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                Go to Login
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Global Modal Backdrop Drag-Release Protection:
// Prevents modals from closing when dragging/selecting text inside a modal and releasing the mouse outside on the backdrop.
// Allows closing when clicking directly on the backdrop (both mousedown and mouseup on the backdrop).
if (typeof window !== 'undefined') {
  let lastPointerDownTarget = null;

  const isBackdropOverlay = (el) => {
    if (!el || !(el instanceof Element)) return false;
    if (el.classList.contains('modal-backdrop-overlay')) return true;
    if (el.classList.contains('fixed') && el.classList.contains('inset-0')) return true;
    try {
      const style = window.getComputedStyle(el);
      if (style.position === 'fixed') {
        const rect = el.getBoundingClientRect();
        if (
          rect.top <= 0 &&
          rect.left <= 0 &&
          rect.width >= window.innerWidth * 0.85 &&
          rect.height >= window.innerHeight * 0.85
        ) {
          return true;
        }
      }
    } catch (e) {}
    return false;
  };

  window.addEventListener('mousedown', (e) => {
    lastPointerDownTarget = e.target;
  }, true);

  window.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches[0]) {
      lastPointerDownTarget = e.touches[0].target;
    }
  }, true);

  window.addEventListener('click', (e) => {
    if (lastPointerDownTarget && lastPointerDownTarget !== e.target && e.target instanceof Element) {
      if (isBackdropOverlay(e.target) && e.target.contains(lastPointerDownTarget)) {
        // Drag gesture started inside modal content and released on backdrop. Stop accidental close!
        e.stopPropagation();
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }
    // Reset after click evaluates
    setTimeout(() => {
      lastPointerDownTarget = null;
    }, 50);
  }, true);
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
