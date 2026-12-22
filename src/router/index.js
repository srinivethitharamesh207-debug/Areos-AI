// src/router/index.js – HTML5 History API Router for Areos-AI

class Router {
  constructor() {
    this.routes = {};
    this.currentRoute = null;
    this.contentTarget = null;
    this.onRouteChanged = null;
    this.basePath = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

    // Listen to browser Back/Forward navigation
    window.addEventListener('popstate', () => {
      this.handleRoute(this.normalizePath(window.location.pathname), false);
    });

    // Intercept link clicks with data-link attribute
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[data-link]');
      if (link) {
        e.preventDefault();
        const href = link.getAttribute('href');
        if (href) {
          this.navigate(href);
        }
      }
    });
  }

  // Strip configured Vite BASE_URL prefix (e.g. /Areos-AI) for internal route matching
  normalizePath(rawPath = '/') {
    let p = rawPath || '/';
    if (this.basePath && (p === this.basePath || p.startsWith(`${this.basePath}/`))) {
      p = p.slice(this.basePath.length) || '/';
    }
    if (p.length > 1 && p.endsWith('/')) {
      p = p.slice(0, -1);
    }
    return p;
  }

  withBase(appPath = '/') {
    const clean = appPath.startsWith('/') ? appPath : `/${appPath}`;
    return `${this.basePath}${clean}` || '/';
  }

  // Register a route handler
  register(path, pageComponent) {
    this.routes[path] = pageComponent;
  }

  // Initialize router with target container element
  init(containerId, onRouteChanged) {
    this.contentTarget = document.getElementById(containerId);
    this.onRouteChanged = onRouteChanged;

    // Initial route handling
    const initialPath = this.normalizePath(window.location.pathname);
    this.handleRoute(initialPath, false);
  }

  // Programmatically navigate to a path
  navigate(path) {
    const normalized = this.normalizePath(path);
    const fullTarget = this.withBase(normalized);
    if (window.location.pathname === fullTarget) return;
    window.history.pushState(null, null, fullTarget);
    this.handleRoute(normalized, true);
  }

  // Handle current route rendering
  handleRoute(rawPath, isPush = true) {
    let path = this.normalizePath(rawPath);

    // Redirect root to /overview
    if (path === '/' || path === '') {
      path = '/overview';
      window.history.replaceState(null, null, this.withBase(path));
    }

    const pageComponent = this.routes[path] || this.routes['*'];
    this.currentRoute = path;

    const scrollContainer = document.getElementById('pageScrollContainer');
    const isAI = path === '/ai-intelligence';

    // Toggle scroll container padding & overflow for full-screen AI chat
    if (scrollContainer) {
      if (isAI) {
        scrollContainer.className = 'flex-1 overflow-hidden p-0 bg-obsidian-bg relative min-h-0 flex flex-col';
      } else {
        scrollContainer.className = 'flex-1 overflow-y-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 bg-[#060503] jarvis-reticle relative min-h-0';
      }
    }

    if (this.contentTarget && pageComponent) {
      // Apply subtle page transition
      this.contentTarget.style.opacity = '0';
      this.contentTarget.style.transform = 'translateY(4px)';
      this.contentTarget.style.transition = 'opacity 120ms ease-out, transform 120ms ease-out';

      setTimeout(() => {
        // Render new page content
        this.contentTarget.innerHTML = pageComponent.render();
        if (pageComponent.mount) {
          pageComponent.mount();
        }

        // Scroll to top on route change
        window.scrollTo(0, 0);
        if (scrollContainer) {
          scrollContainer.scrollTop = 0;
        }

        // Animate in
        this.contentTarget.style.opacity = '1';
        this.contentTarget.style.transform = 'translateY(0)';

        // Trigger callback for layout headers and bottom tabs
        if (this.onRouteChanged) {
          this.onRouteChanged(path);
        }
      }, 120);
    }
  }
}

export const router = new Router();
