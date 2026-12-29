import { Fragment, jsxDEV as D } from 'react/jsx-dev-runtime';
import { hazir } from './bol';
export { Fragment };
export const jsxDEV = (t: React.ElementType, p: unknown, k: string | undefined, many: boolean, src: never, self: unknown) => { const q = hazir(t, p as never) as { children?: unknown }; return D(t, q, k, many && Array.isArray(q?.children), src, self); };
