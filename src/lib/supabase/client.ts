import { fakeClient } from './fake'
export function createClient() { return fakeClient(typeof document === 'undefined' ? '' : document.cookie.match(/tela=(\w+)/)?.[1] ?? '') }
