import { Fragment, jsx as J, jsxs as JS } from 'react/jsx-runtime';
import { hazir } from './bol';
export { Fragment };
export const jsx: typeof J = (t, p, k) => J(t, hazir(t, p as never), k);
export const jsxs: typeof JS = (t, p, k) => { const q = hazir(t, p as never) as { children?: unknown }; return (Array.isArray(q?.children) ? JS : J)(t, q, k); };
