/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

const RouterContext = createContext(null);
const RouteParamsContext = createContext({});

function parseHash(hashStr) {
  let clean = (hashStr || '').replace(/^#/, '');
  if (!clean.startsWith('/')) {
    clean = '/' + clean;
  }
  const [pathnameAndSearch] = clean.split('#');
  const [pathname = '/', search = ''] = pathnameAndSearch.split('?');
  return {
    pathname: pathname || '/',
    search: search ? '?' + search : '',
    hash: hashStr || '',
  };
}

export function HashRouter({ children }) {
  const [location, setLocation] = useState(() =>
    parseHash(typeof window !== 'undefined' ? window.location.hash : '')
  );

  useEffect(() => {
    const handleHashChange = () => {
      setLocation(parseHash(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = useCallback((to, options = {}) => {
    if (typeof to === 'number') {
      window.history.go(to);
      return;
    }
    const targetHash = to.startsWith('#')
      ? to
      : '#' + (to.startsWith('/') ? to : '/' + to);

    if (options.replace) {
      const url = new URL(window.location.href);
      url.hash = targetHash;
      window.location.replace(url.href);
    } else {
      window.location.hash = targetHash;
    }
    setLocation(parseHash(targetHash));
  }, []);

  const value = useMemo(() => ({ location, navigate }), [location, navigate]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function BrowserRouter({ children }) {
  return <HashRouter>{children}</HashRouter>;
}

export function useLocation() {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    return parseHash(typeof window !== 'undefined' ? window.location.hash : '');
  }
  return ctx.location;
}

export function useNavigate() {
  const ctx = useContext(RouterContext);
  return ctx ? ctx.navigate : () => {};
}

export function useParams() {
  return useContext(RouteParamsContext) || {};
}

export function useSearchParams() {
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = useMemo(() => {
    const s = location.search.startsWith('?')
      ? location.search.slice(1)
      : location.search;
    return new URLSearchParams(s);
  }, [location.search]);

  const setSearchParams = useCallback(
    (nextInit, options) => {
      const nextParams =
        typeof nextInit === 'function' ? nextInit(searchParams) : nextInit;
      const str =
        nextParams instanceof URLSearchParams
          ? nextParams.toString()
          : new URLSearchParams(nextParams).toString();
      const nextSearch = str ? '?' + str : '';
      const nextPath = location.pathname + nextSearch;
      navigate(nextPath, options);
    },
    [location.pathname, searchParams, navigate]
  );

  return [searchParams, setSearchParams];
}

export function Link({ to = '/', children, className = '', onClick, ...props }) {
  const navigate = useNavigate();
  const href = to.startsWith('#') ? to : '#' + (to.startsWith('/') ? to : '/' + to);

  const handleClick = (e) => {
    if (onClick) onClick(e);
    if (
      !e.defaultPrevented &&
      e.button === 0 &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.shiftKey &&
      !e.altKey
    ) {
      e.preventDefault();
      navigate(to);
    }
  };

  return (
    <a href={href} className={className} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}

export function NavLink({ to = '/', end = false, className = '', children, ...props }) {
  const location = useLocation();
  const targetPath = to.startsWith('#')
    ? to.slice(1).split('?')[0]
    : to.split('?')[0];
  const isActive = end
    ? location.pathname === targetPath
    : location.pathname.startsWith(targetPath);

  const resolvedClass =
    typeof className === 'function'
      ? className({ isActive })
      : `${className} ${isActive ? 'active' : ''}`.trim();

  return (
    <Link to={to} className={resolvedClass} {...props}>
      {typeof children === 'function' ? children({ isActive }) : children}
    </Link>
  );
}

function matchPath(pattern, pathname) {
  if (pattern === '*') return { matches: true, params: {} };
  const patternParts = pattern.split('/').filter(Boolean);
  const pathnameParts = pathname.split('/').filter(Boolean);

  if (patternParts.length !== pathnameParts.length) {
    return { matches: false, params: {} };
  }

  const params = {};
  for (let i = 0; i < patternParts.length; i++) {
    const p = patternParts[i];
    const u = pathnameParts[i];
    if (p.startsWith(':')) {
      params[p.slice(1)] = decodeURIComponent(u);
    } else if (p.toLowerCase() !== u.toLowerCase()) {
      return { matches: false, params: {} };
    }
  }
  return { matches: true, params };
}

export function Routes({ children }) {
  const location = useLocation();
  const childrenArray = React.Children.toArray(children);

  for (const child of childrenArray) {
    if (!React.isValidElement(child)) continue;
    const { path, element } = child.props;
    const { matches, params } = matchPath(path || '/', location.pathname);
    if (matches) {
      return (
        <RouteParamsContext.Provider value={params}>
          {element}
        </RouteParamsContext.Provider>
      );
    }
  }

  return null;
}

export function Route() {
  return null;
}

export function Navigate({ to = '/', replace = false }) {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(to, { replace });
  }, [to, replace, navigate]);
  return null;
}
